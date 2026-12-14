from datetime import datetime, timezone, timedelta
from typing import List, Optional, Dict
from sqlalchemy.orm import Session, joinedload
from fastapi import HTTPException, status
from app.core.utils import generate_unique_code, normalize_enum_value
from app.models.processing import ProcessingSchedule, ScheduleItem, ScheduleStatus, ScheduleItemStatus
from app.models.booking import Booking, BookingStatus
from app.models.harvest import HarvestStatus
from app.models.equipment import Machine, MachineStatus
from app.models.user import User, UserRole
from app.models.notification import Notification
from app.models.audit import AuditLog
from app.schemas.processing import (
    ScheduleItemUpdate,
    AutoScheduleRequest,
    ScheduleInsightsOut,
    ScheduleSimulationOut,
    SimulatedScheduleItemOut,
    RebalanceResultOut,
)
from app.modules.processing.scheduler import SchedulingEngine, _parse_hhmm


class ProcessingService:
    @staticmethod
    def generate_schedule_code(db: Session) -> str:
        return generate_unique_code(db, ProcessingSchedule, "schedule_code", "SCH")

    @staticmethod
    def _get_pending_bookings(db: Session, target_date=None) -> List[Booking]:
        already_scheduled_ids = db.query(ScheduleItem.booking_id).filter(
            ScheduleItem.status.in_(
                [
                    ScheduleItemStatus.SCHEDULED.value,
                    ScheduleItemStatus.IN_PROGRESS.value,
                    ScheduleItemStatus.COMPLETED.value,
                    ScheduleItemStatus.DELAYED.value,
                ]
            )
        ).scalar_subquery()

        query = (
            db.query(Booking)
            .options(joinedload(Booking.harvest), joinedload(Booking.slot), joinedload(Booking.farmer))
            .filter(
                Booking.booking_status == BookingStatus.CONFIRMED.value,
                ~Booking.id.in_(already_scheduled_ids),
            )
        )
        if target_date:
            query = query.filter(Booking.delivery_date >= target_date)
        return query.all()

    @staticmethod
    def _base_time(req: AutoScheduleRequest) -> datetime:
        if req.target_date:
            return datetime.combine(req.target_date, datetime.min.time()).replace(hour=8, minute=0)
        return datetime.now(timezone.utc).replace(second=0, microsecond=0, tzinfo=None)

    @staticmethod
    def auto_generate_schedule(db: Session, user: User, req: AutoScheduleRequest) -> ProcessingSchedule:
        if user.role != UserRole.FACTORY_MANAGER.value:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only Factory Managers can generate processing schedules.",
            )

        pending_bookings = ProcessingService._get_pending_bookings(db, target_date=req.target_date)
        if not pending_bookings:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="No pending confirmed bookings available for schedule generation.",
            )

        base_time = ProcessingService._base_time(req)
        planned_items = SchedulingEngine.schedule_bookings(
            db,
            pending_bookings,
            base_time,
            prioritize_perishability=req.prioritize_perishability,
        )

        schedule_code = ProcessingService.generate_schedule_code(db)
        manager_id = user.manager_profile.id if user.manager_profile else None

        schedule = ProcessingSchedule(
            schedule_code=schedule_code,
            title=req.schedule_title or f"Processing Run {schedule_code}",
            manager_id=manager_id,
            status=ScheduleStatus.ACTIVE.value,
            generated_at=datetime.now(timezone.utc),
            notes=f"Generated with Scheduling Engine V2 (operating windows & perishability modeling) for {len(planned_items)} jobs.",
        )
        db.add(schedule)
        db.flush()

        notified_farmers = set()
        for plan in planned_items:
            m = plan["machine"]
            booking = plan["booking"]
            item = ScheduleItem(
                schedule_id=schedule.id,
                booking_id=booking.id,
                machine_id=m.id if m else None,
                priority_score=plan["priority_score"],
                start_time=plan["start_time"],
                end_time=plan["end_time"],
                estimated_duration_minutes=plan["estimated_duration_minutes"],
                waiting_minutes=plan["waiting_minutes"],
                predicted_spoilage_pct=plan["predicted_spoilage_pct"],
                spoilage_risk_level=plan["spoilage_risk_level"],
                status=ScheduleItemStatus.DELAYED.value if (m is None) else ScheduleItemStatus.SCHEDULED.value,
                conflict_detected=plan["conflict_detected"],
                conflict_reason=plan["conflict_reason"],
            )
            db.add(item)

            farmer_user_id = booking.farmer.user_id if booking.farmer else None
            if farmer_user_id and farmer_user_id not in notified_farmers:
                notified_farmers.add(farmer_user_id)
                db.add(
                    Notification(
                        user_id=farmer_user_id,
                        title="Processing Slot Assigned",
                        message=f"Your booking {booking.booking_code} ({booking.harvest.crop_name if booking.harvest else 'Produce'}) is scheduled for processing on {plan['start_time'].strftime('%Y-%m-%d %H:%M')}.",
                        category="schedule",
                        link_url="tracker",
                    )
                )

        db.add(
            AuditLog(
                user_id=user.id,
                action="SCHEDULE_GENERATED",
                entity_type="ProcessingSchedule",
                entity_id=schedule.id,
                details=f"Generated schedule {schedule_code} with {len(planned_items)} items.",
            )
        )
        db.commit()
        return ProcessingService.get_schedule(db, schedule.id)

    @staticmethod
    def simulate_schedule(db: Session, user: User, req: AutoScheduleRequest) -> ScheduleSimulationOut:
        if user.role != UserRole.FACTORY_MANAGER.value:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only Factory Managers can run schedule simulations.",
            )

        pending_bookings = ProcessingService._get_pending_bookings(db, target_date=req.target_date)
        base_time = ProcessingService._base_time(req)
        planned = (
            SchedulingEngine.schedule_bookings(
                db,
                pending_bookings,
                base_time,
                prioritize_perishability=req.prioritize_perishability,
            )
            if pending_bookings
            else []
        )

        machines = db.query(Machine).order_by(Machine.id.asc()).all()
        sim_items = [
            SimulatedScheduleItemOut(
                booking_id=p["booking"].id,
                booking_code=p["booking"].booking_code,
                crop_name=p["booking"].harvest.crop_name if p["booking"].harvest else "Produce",
                quantity_booked=p["booking"].quantity_booked,
                machine_id=p["machine"].id if p["machine"] else None,
                machine_name=p["machine"].name if p["machine"] else None,
                priority_score=p["priority_score"],
                start_time=p["start_time"],
                end_time=p["end_time"],
                estimated_duration_minutes=p["estimated_duration_minutes"],
                waiting_minutes=p["waiting_minutes"],
                predicted_spoilage_pct=p["predicted_spoilage_pct"],
                spoilage_risk_level=p["spoilage_risk_level"],
                conflict_detected=p["conflict_detected"],
                conflict_reason=p["conflict_reason"],
            )
            for p in planned
        ]

        insight_dicts = [
            {
                "machine_id": p["machine"].id if p["machine"] else None,
                "estimated_duration_minutes": p["estimated_duration_minutes"],
                "waiting_minutes": p["waiting_minutes"],
                "predicted_spoilage_pct": p["predicted_spoilage_pct"],
                "spoilage_risk_level": p["spoilage_risk_level"],
                "quantity_booked": p["booking"].quantity_booked,
                "conflict_detected": p["conflict_detected"],
            }
            for p in planned
        ]
        insights = SchedulingEngine.compute_insights(machines, insight_dicts)

        return ScheduleSimulationOut(
            pending_bookings_count=len(pending_bookings),
            planned_items=sim_items,
            insights=insights,
        )

    @staticmethod
    def rebalance_conflicts(db: Session, user: User) -> RebalanceResultOut:
        """FR-14: Re-optimizes conflicted or delayed schedule items onto currently available machines."""
        if user.role != UserRole.FACTORY_MANAGER.value:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only Factory Managers can rebalance schedules.",
            )

        conflicted_items = (
            db.query(ScheduleItem)
            .options(
                joinedload(ScheduleItem.booking).joinedload(Booking.harvest),
                joinedload(ScheduleItem.booking).joinedload(Booking.slot),
                joinedload(ScheduleItem.booking).joinedload(Booking.farmer),
            )
            .filter(
                (ScheduleItem.conflict_detected == True) | (ScheduleItem.status == ScheduleItemStatus.DELAYED.value),
                ScheduleItem.status.notin_([ScheduleItemStatus.COMPLETED.value, ScheduleItemStatus.CANCELLED.value]),
            )
            .all()
        )

        if not conflicted_items:
            return RebalanceResultOut(
                rebalanced_count=0,
                remaining_conflicts=0,
                updated_items=[],
                message="No conflicted or delayed processing jobs require rebalancing.",
            )

        exclude_ids = {it.id for it in conflicted_items}
        booking_to_item: Dict[int, ScheduleItem] = {
            it.booking_id: it for it in conflicted_items if it.booking and it.booking.booking_status != BookingStatus.CANCELLED.value
        }
        bookings = [it.booking for it in booking_to_item.values()]

        base_time = datetime.now(timezone.utc).replace(second=0, microsecond=0, tzinfo=None)
        plans = SchedulingEngine.schedule_bookings(
            db, bookings, base_time, prioritize_perishability=True, exclude_item_ids=exclude_ids
        )

        rebalanced_count = 0
        remaining_conflicts = 0
        updated_ids: List[int] = []

        for plan in plans:
            b = plan["booking"]
            item = booking_to_item[b.id]
            m = plan["machine"]
            item.machine_id = m.id if m else None
            item.priority_score = plan["priority_score"]
            item.start_time = plan["start_time"]
            item.end_time = plan["end_time"]
            item.estimated_duration_minutes = plan["estimated_duration_minutes"]
            item.waiting_minutes = plan["waiting_minutes"]
            item.predicted_spoilage_pct = plan["predicted_spoilage_pct"]
            item.spoilage_risk_level = plan["spoilage_risk_level"]
            item.conflict_detected = plan["conflict_detected"]
            item.conflict_reason = plan["conflict_reason"]

            if m is not None and not plan["conflict_detected"]:
                item.status = ScheduleItemStatus.SCHEDULED.value
                rebalanced_count += 1
            elif m is not None:
                item.status = ScheduleItemStatus.SCHEDULED.value
                remaining_conflicts += 1
            else:
                item.status = ScheduleItemStatus.DELAYED.value
                remaining_conflicts += 1
            updated_ids.append(item.id)

        db.add(
            AuditLog(
                user_id=user.id,
                action="SCHEDULE_REBALANCED",
                entity_type="ProcessingSchedule",
                entity_id=None,
                details=f"Rebalanced {rebalanced_count} conflicted job(s); {remaining_conflicts} conflict(s) remaining.",
            )
        )
        db.commit()

        updated_items = (
            db.query(ScheduleItem)
            .options(
                joinedload(ScheduleItem.booking).joinedload(Booking.harvest),
                joinedload(ScheduleItem.machine),
            )
            .filter(ScheduleItem.id.in_(updated_ids))
            .all()
        )
        return RebalanceResultOut(
            rebalanced_count=rebalanced_count,
            remaining_conflicts=remaining_conflicts,
            updated_items=updated_items,
            message=f"Rebalanced {rebalanced_count} job(s); {remaining_conflicts} unresolved conflict(s) remaining.",
        )

    @staticmethod
    def get_insights(db: Session) -> ScheduleInsightsOut:
        machines = db.query(Machine).order_by(Machine.id.asc()).all()
        active_items = (
            db.query(ScheduleItem)
            .options(joinedload(ScheduleItem.booking))
            .filter(
                ScheduleItem.status.in_(
                    [ScheduleItemStatus.SCHEDULED.value, ScheduleItemStatus.IN_PROGRESS.value, ScheduleItemStatus.DELAYED.value]
                )
            )
            .all()
        )
        item_dicts = [
            {
                "machine_id": it.machine_id,
                "estimated_duration_minutes": it.estimated_duration_minutes,
                "waiting_minutes": it.waiting_minutes,
                "predicted_spoilage_pct": it.predicted_spoilage_pct,
                "spoilage_risk_level": it.spoilage_risk_level,
                "quantity_booked": it.booking.quantity_booked if it.booking else 0.0,
                "conflict_detected": it.conflict_detected,
            }
            for it in active_items
        ]
        return SchedulingEngine.compute_insights(machines, item_dicts)

    @staticmethod
    def list_schedules(db: Session) -> List[ProcessingSchedule]:
        return (
            db.query(ProcessingSchedule)
            .options(
                joinedload(ProcessingSchedule.items).joinedload(ScheduleItem.booking).joinedload(Booking.harvest),
                joinedload(ProcessingSchedule.items).joinedload(ScheduleItem.machine),
            )
            .order_by(ProcessingSchedule.id.desc())
            .all()
        )

    @staticmethod
    def get_schedule(db: Session, schedule_id: int) -> Optional[ProcessingSchedule]:
        return (
            db.query(ProcessingSchedule)
            .options(
                joinedload(ProcessingSchedule.items).joinedload(ScheduleItem.booking).joinedload(Booking.harvest),
                joinedload(ProcessingSchedule.items).joinedload(ScheduleItem.machine),
            )
            .filter(ProcessingSchedule.id == schedule_id)
            .first()
        )

    @staticmethod
    def list_schedule_items(
        db: Session,
        user: User,
        machine_id: Optional[int] = None,
        status_filter: Optional[str] = None,
    ) -> List[ScheduleItem]:
        query = db.query(ScheduleItem).options(
            joinedload(ScheduleItem.booking).joinedload(Booking.harvest),
            joinedload(ScheduleItem.machine),
        )

        if user.role == UserRole.FARMER.value:
            if not user.farmer_profile:
                return []
            query = query.join(Booking, ScheduleItem.booking_id == Booking.id).filter(
                Booking.farmer_id == user.farmer_profile.id
            )

        if machine_id:
            query = query.filter(ScheduleItem.machine_id == machine_id)
        if status_filter:
            query = query.filter(ScheduleItem.status == status_filter)

        items = query.order_by(ScheduleItem.start_time.asc()).all()

        # Redact farmer crop/booking details for Maintenance Team (only machine slot & job duration needed)
        if user.role == UserRole.MAINTENANCE.value:
            for it in items:
                it.booking = None

        return items

    @staticmethod
    def reschedule_item(db: Session, user: User, item_id: int, data: ScheduleItemUpdate) -> ScheduleItem:
        if user.role != UserRole.FACTORY_MANAGER.value:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only Factory Managers can reschedule processing jobs.",
            )

        item = (
            db.query(ScheduleItem)
            .options(joinedload(ScheduleItem.booking).joinedload(Booking.harvest), joinedload(ScheduleItem.booking).joinedload(Booking.farmer))
            .filter(ScheduleItem.id == item_id)
            .first()
        )
        if not item:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Schedule item not found.")

        target_machine_id = data.machine_id if data.machine_id is not None else item.machine_id
        target_start = data.start_time.replace(tzinfo=None) if data.start_time else item.start_time

        duration_mins = item.estimated_duration_minutes
        machine = None
        if target_machine_id:
            machine = db.query(Machine).filter(Machine.id == target_machine_id).first()
            if not machine:
                raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Machine not found.")
            if machine.status in [
                MachineStatus.BREAKDOWN.value,
                MachineStatus.UNDER_MAINTENANCE.value,
                MachineStatus.INACTIVE.value,
            ]:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Cannot assign job to machine '{machine.name}' in {machine.status} status.",
                )

            # Recompute duration if machine changed
            if item.booking and data.machine_id is not None and data.machine_id != item.machine_id:
                duration_mins = int(round(max(0.5, item.booking.quantity_booked / max(1.0, machine.capacity_per_hour)) * 60))

            target_end = target_start + timedelta(minutes=duration_mins)

            # Verify operating window compliance on new start_time
            if data.start_time is not None or data.machine_id is not None:
                sh, sm = _parse_hhmm(machine.operating_window_start, 8, 0)
                eh, em = _parse_hhmm(machine.operating_window_end, 18, 0)
                win_start = target_start.replace(hour=sh, minute=sm, second=0, microsecond=0)
                win_end = target_start.replace(hour=eh, minute=em, second=0, microsecond=0)
                shift_mins = (eh * 60 + em) - (sh * 60 + sm)
                if target_start < win_start or (duration_mins <= shift_mins and target_end > win_end):
                    raise HTTPException(
                        status_code=status.HTTP_400_BAD_REQUEST,
                        detail=f"Scheduled window falls outside {machine.name}'s operating window ({machine.operating_window_start}–{machine.operating_window_end}).",
                    )

            # Overlap check on target machine excluding current item
            overlapping = db.query(ScheduleItem).filter(
                ScheduleItem.machine_id == target_machine_id,
                ScheduleItem.id != item.id,
                ScheduleItem.status.in_([ScheduleItemStatus.SCHEDULED.value, ScheduleItemStatus.IN_PROGRESS.value]),
                ScheduleItem.start_time < target_end,
                ScheduleItem.end_time > target_start,
            ).first()
            if overlapping:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Time collision with existing job on machine {machine.name} between {overlapping.start_time} and {overlapping.end_time}.",
                )

            item.machine_id = target_machine_id
            item.estimated_duration_minutes = duration_mins
            item.conflict_detected = False
            item.conflict_reason = None
        else:
            target_end = target_start + timedelta(minutes=duration_mins)

        item.start_time = target_start
        item.end_time = target_end

        if data.status:
            new_status = normalize_enum_value(data.status, ScheduleItemStatus)
            item.status = new_status
            if machine:
                if new_status == ScheduleItemStatus.IN_PROGRESS.value:
                    machine.status = MachineStatus.IN_USE.value
                elif new_status in [ScheduleItemStatus.COMPLETED.value, ScheduleItemStatus.CANCELLED.value]:
                    other_running = db.query(ScheduleItem).filter(
                        ScheduleItem.machine_id == machine.id,
                        ScheduleItem.id != item.id,
                        ScheduleItem.status == ScheduleItemStatus.IN_PROGRESS.value,
                    ).count()
                    if other_running == 0 and machine.status == MachineStatus.IN_USE.value:
                        machine.status = MachineStatus.AVAILABLE.value

            if new_status == ScheduleItemStatus.COMPLETED.value and item.booking:
                item.booking.booking_status = BookingStatus.COMPLETED.value
                if item.booking.harvest:
                    item.booking.harvest.status = HarvestStatus.PROCESSED.value
                if item.booking.farmer:
                    db.add(
                        Notification(
                            user_id=item.booking.farmer.user_id,
                            title="Batch Processing Completed",
                            message=f"Your batch {item.booking.harvest.harvest_code if item.booking.harvest else item.booking.booking_code} has completed factory processing.",
                            category="schedule",
                            link_url="tracker",
                        )
                    )

        if data.notes is not None:
            item.notes = data.notes

        db.add(
            AuditLog(
                user_id=user.id,
                action="SCHEDULE_ITEM_UPDATED",
                entity_type="ScheduleItem",
                entity_id=item.id,
                details=f"Updated job #{item.id}: machine={item.machine_id}, status={item.status}, start={item.start_time}",
            )
        )
        db.commit()
        return (
            db.query(ScheduleItem)
            .options(joinedload(ScheduleItem.booking).joinedload(Booking.harvest), joinedload(ScheduleItem.machine))
            .filter(ScheduleItem.id == item.id)
            .first()
        )
