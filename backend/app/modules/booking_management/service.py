from datetime import datetime, timezone, date
from typing import List, Optional
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import update as sql_update
from fastapi import HTTPException, status
from app.core.utils import (
    generate_unique_code,
    normalize_enum_value,
    normalize_quantity_to_kg,
    validate_hhmm_time,
)
from app.models.booking import DeliverySlot, Booking, SlotStatus, BookingStatus
from app.models.harvest import Harvest, HarvestStatus
from app.models.processing import ScheduleItem, ScheduleItemStatus
from app.models.user import User, UserRole
from app.models.notification import Notification
from app.models.audit import AuditLog
from app.schemas.booking import (
    DeliverySlotCreate,
    DeliverySlotUpdate,
    BookingCreate,
    BookingStatusUpdate,
)


class BookingService:
    @staticmethod
    def generate_booking_code(db: Session) -> str:
        return generate_unique_code(db, Booking, "booking_code", "BKG")

    # Delivery Slot Management (Factory Manager)
    @staticmethod
    def create_slot(db: Session, user: User, data: DeliverySlotCreate) -> DeliverySlot:
        if user.role != UserRole.FACTORY_MANAGER.value:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only Factory Managers can configure delivery slots.",
            )

        start_t = validate_hhmm_time(data.start_time, "start_time")
        end_t = validate_hhmm_time(data.end_time, "end_time")
        if start_t >= end_t:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Slot end_time must be strictly after start_time.",
            )

        slot = DeliverySlot(
            slot_date=data.slot_date,
            start_time=start_t,
            end_time=end_t,
            max_capacity=data.max_capacity,
            booked_capacity=0.0,
            status=SlotStatus.AVAILABLE.value,
            notes=data.notes,
        )
        db.add(slot)
        db.flush()
        db.add(
            AuditLog(
                user_id=user.id,
                action="SLOT_CREATED",
                entity_type="DeliverySlot",
                entity_id=slot.id,
                details=f"Created slot on {slot.slot_date} ({start_t}-{end_t}) with {slot.max_capacity} kg capacity",
            )
        )
        db.commit()
        db.refresh(slot)
        return slot

    @staticmethod
    def update_slot(db: Session, user: User, slot_id: int, data: DeliverySlotUpdate) -> DeliverySlot:
        if user.role != UserRole.FACTORY_MANAGER.value:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only Factory Managers can update delivery slots.",
            )

        slot = db.query(DeliverySlot).filter(DeliverySlot.id == slot_id).first()
        if not slot:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Delivery slot not found.")

        start_t = validate_hhmm_time(data.start_time, "start_time") if data.start_time is not None else slot.start_time
        end_t = validate_hhmm_time(data.end_time, "end_time") if data.end_time is not None else slot.end_time
        if start_t >= end_t:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Slot end_time must be strictly after start_time.",
            )

        if data.max_capacity is not None:
            if data.max_capacity < slot.booked_capacity:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Max capacity ({data.max_capacity} kg) cannot be less than already booked capacity ({slot.booked_capacity} kg).",
                )
            slot.max_capacity = data.max_capacity

        if data.slot_date is not None:
            slot.slot_date = data.slot_date
        slot.start_time = start_t
        slot.end_time = end_t
        if data.notes is not None:
            slot.notes = data.notes

        if data.status is not None:
            new_status = normalize_enum_value(data.status, SlotStatus)
            if new_status == SlotStatus.AVAILABLE.value and slot.booked_capacity >= slot.max_capacity:
                slot.status = SlotStatus.FULLY_BOOKED.value
            else:
                slot.status = new_status
        else:
            # Automatically reconcile Available <-> Fully Booked if capacity increased/decreased
            if slot.status in [SlotStatus.AVAILABLE.value, SlotStatus.FULLY_BOOKED.value]:
                slot.status = (
                    SlotStatus.FULLY_BOOKED.value
                    if slot.booked_capacity >= slot.max_capacity
                    else SlotStatus.AVAILABLE.value
                )

        db.add(
            AuditLog(
                user_id=user.id,
                action="SLOT_UPDATED",
                entity_type="DeliverySlot",
                entity_id=slot.id,
                details=f"Updated slot #{slot.id} ({slot.slot_date} {slot.start_time}-{slot.end_time}, max={slot.max_capacity}kg, status={slot.status})",
            )
        )
        db.commit()
        db.refresh(slot)
        return slot

    @staticmethod
    def delete_slot(db: Session, user: User, slot_id: int) -> None:
        if user.role != UserRole.FACTORY_MANAGER.value:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only Factory Managers can remove delivery slots.",
            )

        slot = db.query(DeliverySlot).filter(DeliverySlot.id == slot_id).first()
        if not slot:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Delivery slot not found.")

        active_booking = db.query(Booking).filter(
            Booking.slot_id == slot.id,
            Booking.booking_status != BookingStatus.CANCELLED.value,
        ).first()
        if active_booking:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Cannot delete slot with active booking {active_booking.booking_code}. Cancel or reschedule bookings first.",
            )

        db.add(
            AuditLog(
                user_id=user.id,
                action="SLOT_DELETED",
                entity_type="DeliverySlot",
                entity_id=slot.id,
                details=f"Deleted empty slot on {slot.slot_date} ({slot.start_time}-{slot.end_time})",
            )
        )
        db.delete(slot)
        db.commit()

    @staticmethod
    def list_slots(db: Session, target_date: Optional[date] = None, only_available: bool = False) -> List[DeliverySlot]:
        query = db.query(DeliverySlot)
        if target_date:
            query = query.filter(DeliverySlot.slot_date == target_date)
        if only_available:
            query = query.filter(
                DeliverySlot.status == SlotStatus.AVAILABLE.value,
                DeliverySlot.booked_capacity < DeliverySlot.max_capacity,
            )
        return query.order_by(DeliverySlot.slot_date.asc(), DeliverySlot.start_time.asc()).all()

    @staticmethod
    def _atomic_reserve_slot(db: Session, slot_id: int, qty: float) -> DeliverySlot:
        """Atomically reserves capacity on SQLite/SQL without race conditions."""
        res = db.execute(
            sql_update(DeliverySlot)
            .where(
                DeliverySlot.id == slot_id,
                DeliverySlot.status == SlotStatus.AVAILABLE.value,
                (DeliverySlot.max_capacity - DeliverySlot.booked_capacity) >= qty,
            )
            .values(booked_capacity=DeliverySlot.booked_capacity + qty)
        )
        if res.rowcount == 0:
            slot = db.query(DeliverySlot).filter(DeliverySlot.id == slot_id).first()
            if not slot:
                raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Selected delivery slot does not exist.")
            if slot.status != SlotStatus.AVAILABLE.value:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"This delivery slot is currently {slot.status}.",
                )
            remaining = max(0.0, slot.max_capacity - slot.booked_capacity)
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Insufficient slot capacity. Requested: {qty} kg, Remaining available: {remaining:.1f} kg.",
            )

        slot = db.query(DeliverySlot).filter(DeliverySlot.id == slot_id).first()
        if slot.booked_capacity >= slot.max_capacity:
            slot.status = SlotStatus.FULLY_BOOKED.value
        return slot

    @staticmethod
    def _atomic_release_slot(db: Session, slot_id: int, qty: float) -> Optional[DeliverySlot]:
        slot = db.query(DeliverySlot).filter(DeliverySlot.id == slot_id).first()
        if not slot:
            return None
        slot.booked_capacity = max(0.0, slot.booked_capacity - qty)
        if slot.status == SlotStatus.FULLY_BOOKED.value and slot.booked_capacity < slot.max_capacity:
            slot.status = SlotStatus.AVAILABLE.value
        return slot

    # Booking Creation (Farmer) with atomic capacity enforcement
    @staticmethod
    def create_booking(db: Session, user: User, data: BookingCreate) -> Booking:
        if user.role != UserRole.FARMER.value or not user.farmer_profile:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only registered farmers can book delivery slots.",
            )

        harvest = db.query(Harvest).filter(Harvest.id == data.harvest_id).first()
        if not harvest:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Harvest record not found.")

        if harvest.farmer_id != user.farmer_profile.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You can only book deliveries for your own harvest batches.",
            )

        if harvest.status != HarvestStatus.ACCEPTED.value:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Only accepted harvests can be booked for delivery. Current status is '{harvest.status}'.",
            )

        existing_active = db.query(Booking).filter(
            Booking.harvest_id == harvest.id,
            Booking.booking_status.in_([BookingStatus.CONFIRMED.value, BookingStatus.PENDING.value]),
        ).first()
        if existing_active:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"An active booking ({existing_active.booking_code}) already exists for this harvest.",
            )

        harvest_kg = harvest.quantity_kg or normalize_quantity_to_kg(harvest.quantity, harvest.unit)
        if data.quantity_booked > harvest_kg:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Booked quantity ({data.quantity_booked} kg) cannot exceed total harvest batch ({harvest_kg:.1f} kg).",
            )

        slot = BookingService._atomic_reserve_slot(db, data.slot_id, data.quantity_booked)

        booking_code = BookingService.generate_booking_code(db)
        booking = Booking(
            booking_code=booking_code,
            harvest_id=harvest.id,
            farmer_id=user.farmer_profile.id,
            slot_id=slot.id,
            delivery_date=slot.slot_date,
            quantity_booked=data.quantity_booked,
            booking_status=BookingStatus.CONFIRMED.value,
            confirmation_timestamp=datetime.now(timezone.utc),
            notes=data.notes,
        )
        db.add(booking)
        db.flush()

        harvest.status = HarvestStatus.SCHEDULED.value

        db.add(
            AuditLog(
                user_id=user.id,
                action="BOOKING_CONFIRMED",
                entity_type="Booking",
                entity_id=booking.id,
                details=f"Booked {data.quantity_booked} kg of {harvest.crop_name} for slot on {slot.slot_date} ({slot.start_time}-{slot.end_time})",
            )
        )

        db.add(
            Notification(
                user_id=user.id,
                title="Delivery Booking Confirmed",
                message=f"Booking {booking_code} confirmed for {data.quantity_booked} kg of {harvest.crop_name} on {slot.slot_date} ({slot.start_time}-{slot.end_time}).",
                category="booking",
                link_url="bookings",
            )
        )

        managers = db.query(User).filter(User.role == UserRole.FACTORY_MANAGER.value, User.is_active == True).all()
        for mgr in managers:
            db.add(
                Notification(
                    user_id=mgr.id,
                    title="New Delivery Slot Booked",
                    message=f"{user.full_name} booked {data.quantity_booked} kg ({booking_code}) for {slot.slot_date} ({slot.start_time}-{slot.end_time}).",
                    category="booking",
                    link_url="bookings",
                )
            )

        db.commit()
        return BookingService.get_by_id(db, booking.id)

    @staticmethod
    def list_bookings(db: Session, user: User, status_filter: Optional[str] = None) -> List[Booking]:
        if user.role not in [UserRole.FARMER.value, UserRole.FACTORY_MANAGER.value]:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Access forbidden: Maintenance team cannot access delivery bookings.",
            )

        query = db.query(Booking).options(
            joinedload(Booking.harvest),
            joinedload(Booking.slot),
            joinedload(Booking.farmer),
        )
        if user.role == UserRole.FARMER.value:
            if not user.farmer_profile:
                return []
            query = query.filter(Booking.farmer_id == user.farmer_profile.id)
        if status_filter:
            query = query.filter(Booking.booking_status == status_filter)
        return query.order_by(Booking.delivery_date.desc(), Booking.created_at.desc()).all()

    @staticmethod
    def get_by_id(db: Session, booking_id: int) -> Optional[Booking]:
        return (
            db.query(Booking)
            .options(
                joinedload(Booking.harvest),
                joinedload(Booking.slot),
                joinedload(Booking.farmer),
            )
            .filter(Booking.id == booking_id)
            .first()
        )

    @staticmethod
    def cancel_or_update_booking(db: Session, user: User, booking_id: int, update: BookingStatusUpdate) -> Booking:
        if user.role not in [UserRole.FARMER.value, UserRole.FACTORY_MANAGER.value]:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Access forbidden: Maintenance team cannot modify delivery bookings.",
            )

        booking = (
            db.query(Booking)
            .options(joinedload(Booking.harvest), joinedload(Booking.farmer))
            .filter(Booking.id == booking_id)
            .first()
        )
        if not booking:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Booking not found.")

        target_status = normalize_enum_value(update.booking_status, BookingStatus)

        if user.role == UserRole.FARMER.value:
            if not user.farmer_profile or booking.farmer_id != user.farmer_profile.id:
                raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied.")
            if target_status != BookingStatus.CANCELLED.value:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Farmers can only cancel their own bookings. Contact a Factory Manager to mark deliveries completed or reschedule.",
                )
            active_processing = db.query(ScheduleItem).filter(
                ScheduleItem.booking_id == booking.id,
                ScheduleItem.status.in_([ScheduleItemStatus.IN_PROGRESS.value, ScheduleItemStatus.COMPLETED.value]),
            ).first()
            if active_processing:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Cannot cancel booking because processing is already '{active_processing.status}'.",
                )

        # Cancellation with atomic capacity restoration & schedule cleanup
        if target_status == BookingStatus.CANCELLED.value:
            if booking.booking_status == BookingStatus.CANCELLED.value:
                return BookingService.get_by_id(db, booking.id)

            BookingService._atomic_release_slot(db, booking.slot_id, booking.quantity_booked)

            if booking.harvest and booking.harvest.status not in [HarvestStatus.DELIVERED.value, HarvestStatus.PROCESSED.value]:
                booking.harvest.status = HarvestStatus.ACCEPTED.value

            # Cancel any non-completed schedule items linked to this booking
            linked_items = db.query(ScheduleItem).filter(
                ScheduleItem.booking_id == booking.id,
                ScheduleItem.status.in_([ScheduleItemStatus.SCHEDULED.value, ScheduleItemStatus.DELAYED.value]),
            ).all()
            for item in linked_items:
                item.status = ScheduleItemStatus.CANCELLED.value
                item.conflict_detected = False
                item.conflict_reason = "Booking cancelled."

            booking.booking_status = BookingStatus.CANCELLED.value
            booking.cancellation_reason = update.cancellation_reason or f"Cancelled by {user.full_name}"

            db.add(
                AuditLog(
                    user_id=user.id,
                    action="BOOKING_CANCELLED",
                    entity_type="Booking",
                    entity_id=booking.id,
                    details=f"Cancelled booking {booking.booking_code}. Reason: {booking.cancellation_reason}",
                )
            )

            farmer_user_id = booking.farmer.user_id if booking.farmer else None
            if farmer_user_id:
                db.add(
                    Notification(
                        user_id=farmer_user_id,
                        title="Booking Cancelled",
                        message=f"Booking {booking.booking_code} has been cancelled. Reason: {booking.cancellation_reason}",
                        category="booking",
                        link_url="bookings",
                    )
                )

        elif target_status == BookingStatus.COMPLETED.value:
            if booking.booking_status == BookingStatus.CANCELLED.value:
                raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Cannot complete a cancelled booking.")
            booking.booking_status = BookingStatus.COMPLETED.value
            if booking.harvest and booking.harvest.status != HarvestStatus.PROCESSED.value:
                booking.harvest.status = HarvestStatus.DELIVERED.value

            db.add(
                AuditLog(
                    user_id=user.id,
                    action="BOOKING_COMPLETED",
                    entity_type="Booking",
                    entity_id=booking.id,
                    details=f"Marked booking {booking.booking_code} delivered & completed.",
                )
            )
            farmer_user_id = booking.farmer.user_id if booking.farmer else None
            if farmer_user_id:
                db.add(
                    Notification(
                        user_id=farmer_user_id,
                        title="Delivery Received at Factory",
                        message=f"Booking {booking.booking_code} has arrived and been checked in at the factory.",
                        category="booking",
                        link_url="bookings",
                    )
                )

        elif target_status == BookingStatus.RESCHEDULED.value:
            if not update.slot_id:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Target slot_id is required when rescheduling a booking.",
                )
            if booking.booking_status == BookingStatus.CANCELLED.value:
                raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Cannot reschedule a cancelled booking.")

            if update.slot_id != booking.slot_id:
                new_slot = BookingService._atomic_reserve_slot(db, update.slot_id, booking.quantity_booked)
                BookingService._atomic_release_slot(db, booking.slot_id, booking.quantity_booked)
                booking.slot_id = new_slot.id
                booking.delivery_date = update.delivery_date or new_slot.slot_date
            elif update.delivery_date:
                booking.delivery_date = update.delivery_date

            booking.booking_status = BookingStatus.CONFIRMED.value
            if update.cancellation_reason:
                booking.notes = update.cancellation_reason

            # Flag existing scheduled items for rebalance
            existing_items = db.query(ScheduleItem).filter(
                ScheduleItem.booking_id == booking.id,
                ScheduleItem.status == ScheduleItemStatus.SCHEDULED.value,
            ).all()
            for item in existing_items:
                item.conflict_detected = True
                item.conflict_reason = "Delivery slot rescheduled; run schedule rebalance to align processing window."

            db.add(
                AuditLog(
                    user_id=user.id,
                    action="BOOKING_RESCHEDULED",
                    entity_type="Booking",
                    entity_id=booking.id,
                    details=f"Rescheduled {booking.booking_code} to slot #{booking.slot_id} on {booking.delivery_date}",
                )
            )
            farmer_user_id = booking.farmer.user_id if booking.farmer else None
            if farmer_user_id:
                db.add(
                    Notification(
                        user_id=farmer_user_id,
                        title="Delivery Slot Rescheduled",
                        message=f"Booking {booking.booking_code} has been moved to {booking.delivery_date}.",
                        category="booking",
                        link_url="bookings",
                    )
                )
        else:
            booking.booking_status = target_status

        db.commit()
        return BookingService.get_by_id(db, booking.id)
