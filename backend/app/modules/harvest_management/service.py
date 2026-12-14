from datetime import datetime, timezone
from typing import List, Optional
from sqlalchemy.orm import Session, joinedload
from fastapi import HTTPException, status
from app.core.utils import (
    generate_unique_code,
    normalize_enum_value,
    normalize_quantity_to_kg,
)
from app.models.crop import CropCategory
from app.models.harvest import Harvest, HarvestStatus
from app.models.booking import Booking, BookingStatus
from app.models.user import User, UserRole
from app.models.notification import Notification
from app.models.audit import AuditLog
from app.schemas.harvest import HarvestCreate, HarvestUpdate, HarvestReview, HarvestLossRecord


def _attach_pipeline_fields(harvest: Harvest) -> Harvest:
    """Computes transient shelf-life and FR-03 pipeline tracking fields from loaded relations."""
    if harvest.quantity_kg is None:
        harvest.quantity_kg = normalize_quantity_to_kg(harvest.quantity, harvest.unit)

    cat = harvest.category_rel
    harvest.shelf_life_days = cat.default_shelf_life_days if cat else None
    harvest.perishability_tier = cat.perishability_tier if cat else None

    active_booking = None
    if harvest.bookings:
        non_cancelled = [b for b in harvest.bookings if b.booking_status != BookingStatus.CANCELLED.value]
        if non_cancelled:
            active_booking = sorted(non_cancelled, key=lambda b: b.id, reverse=True)[0]

    harvest.active_booking_code = active_booking.booking_code if active_booking else None
    harvest.scheduled_start = None
    harvest.scheduled_end = None

    stage = harvest.status
    if active_booking and active_booking.schedule_items:
        active_items = [
            it for it in active_booking.schedule_items if it.status != "Cancelled"
        ]
        if active_items:
            latest_item = sorted(active_items, key=lambda it: it.id, reverse=True)[0]
            harvest.scheduled_start = latest_item.start_time
            harvest.scheduled_end = latest_item.end_time
            if latest_item.status == "Completed":
                stage = "Processed"
            elif latest_item.status == "In Progress":
                stage = "Processing"
            elif latest_item.status == "Delayed":
                stage = "Delayed"
            elif latest_item.status in ["Scheduled", "Rescheduled"]:
                stage = "Queued for Processing"

    harvest.pipeline_stage = stage
    return harvest


class HarvestService:
    @staticmethod
    def generate_harvest_code(db: Session) -> str:
        return generate_unique_code(db, Harvest, "harvest_code", "HRV")

    @staticmethod
    def _resolve_category(db: Session, category_id: Optional[int], category_name: str) -> Optional[CropCategory]:
        if category_id:
            cat = db.query(CropCategory).filter(CropCategory.id == category_id).first()
            if cat:
                return cat
        if category_name:
            return db.query(CropCategory).filter(CropCategory.name.ilike(category_name.strip())).first()
        return None

    @staticmethod
    def create_harvest(db: Session, user: User, data: HarvestCreate) -> Harvest:
        if user.role != UserRole.FARMER.value or not user.farmer_profile:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only registered farmers can submit harvest batches.",
            )

        if data.harvest_date > data.expected_delivery_date:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Expected delivery date cannot be earlier than the harvest date.",
            )

        matched_cat = HarvestService._resolve_category(db, data.crop_category_id, data.crop_category)
        code = HarvestService.generate_harvest_code(db)
        qty_kg = normalize_quantity_to_kg(data.quantity, data.unit)

        harvest = Harvest(
            harvest_code=code,
            farmer_id=user.farmer_profile.id,
            crop_name=data.crop_name.strip(),
            crop_category_id=matched_cat.id if matched_cat else data.crop_category_id,
            crop_category=matched_cat.name if matched_cat else data.crop_category.strip(),
            quantity=data.quantity,
            unit=data.unit,
            quantity_kg=qty_kg,
            harvest_date=data.harvest_date,
            expected_delivery_date=data.expected_delivery_date,
            quality_grade=data.quality_grade,
            storage_conditions=data.storage_conditions,
            harvest_location=data.harvest_location or user.farmer_profile.location,
            notes=data.notes,
            status=HarvestStatus.SUBMITTED.value,
        )
        db.add(harvest)
        db.flush()

        db.add(
            AuditLog(
                user_id=user.id,
                action="HARVEST_SUBMITTED",
                entity_type="Harvest",
                entity_id=harvest.id,
                details=f"Submitted {harvest.quantity} {harvest.unit} ({qty_kg} kg) of {harvest.crop_name}",
            )
        )

        managers = db.query(User).filter(User.role == UserRole.FACTORY_MANAGER.value, User.is_active == True).all()
        for mgr in managers:
            db.add(
                Notification(
                    user_id=mgr.id,
                    title="New Harvest Submitted",
                    message=f"Farmer {user.full_name} submitted {harvest.quantity} {harvest.unit} of {harvest.crop_name} ({harvest.harvest_code}).",
                    category="harvest",
                    link_url="harvests",
                )
            )

        db.commit()
        return HarvestService.get_by_id(db, harvest.id)

    @staticmethod
    def get_by_id(db: Session, harvest_id: int) -> Optional[Harvest]:
        harvest = (
            db.query(Harvest)
            .options(
                joinedload(Harvest.farmer),
                joinedload(Harvest.category_rel),
                joinedload(Harvest.bookings).joinedload(Booking.schedule_items),
            )
            .filter(Harvest.id == harvest_id)
            .first()
        )
        return _attach_pipeline_fields(harvest) if harvest else None

    @staticmethod
    def list_harvests(
        db: Session,
        user: User,
        crop: Optional[str] = None,
        status_filter: Optional[str] = None,
        farmer_id: Optional[int] = None,
    ) -> List[Harvest]:
        if user.role not in [UserRole.FARMER.value, UserRole.FACTORY_MANAGER.value]:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Access forbidden: Maintenance team cannot access harvest records.",
            )

        query = db.query(Harvest).options(
            joinedload(Harvest.farmer),
            joinedload(Harvest.category_rel),
            joinedload(Harvest.bookings).joinedload(Booking.schedule_items),
        )

        if user.role == UserRole.FARMER.value:
            if not user.farmer_profile:
                return []
            query = query.filter(Harvest.farmer_id == user.farmer_profile.id)
        elif farmer_id is not None:
            query = query.filter(Harvest.farmer_id == farmer_id)

        if crop:
            query = query.filter(Harvest.crop_name.ilike(f"%{crop}%"))
        if status_filter:
            query = query.filter(Harvest.status == status_filter)

        harvests = query.order_by(Harvest.created_at.desc()).all()
        return [_attach_pipeline_fields(h) for h in harvests]

    @staticmethod
    def update_harvest(db: Session, user: User, harvest_id: int, data: HarvestUpdate) -> Harvest:
        if user.role not in [UserRole.FARMER.value, UserRole.FACTORY_MANAGER.value]:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only Farmers or Factory Managers can update harvest records.",
            )

        harvest = db.query(Harvest).filter(Harvest.id == harvest_id).first()
        if not harvest:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Harvest record not found.")

        if user.role == UserRole.FARMER.value:
            if not user.farmer_profile or harvest.farmer_id != user.farmer_profile.id:
                raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied.")
            if harvest.status not in [HarvestStatus.SUBMITTED.value, HarvestStatus.UNDER_REVIEW.value]:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Cannot edit harvest with status '{harvest.status}'.",
                )

        new_harvest_date = data.harvest_date if data.harvest_date is not None else harvest.harvest_date
        new_delivery_date = data.expected_delivery_date if data.expected_delivery_date is not None else harvest.expected_delivery_date
        if new_harvest_date > new_delivery_date:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Expected delivery date cannot be earlier than the harvest date.",
            )

        if data.crop_name is not None:
            harvest.crop_name = data.crop_name.strip()
        if data.crop_category is not None or data.crop_category_id is not None:
            cat_name = data.crop_category or harvest.crop_category
            matched_cat = HarvestService._resolve_category(db, data.crop_category_id, cat_name)
            harvest.crop_category_id = matched_cat.id if matched_cat else data.crop_category_id
            harvest.crop_category = matched_cat.name if matched_cat else cat_name.strip()
        if data.quantity is not None:
            harvest.quantity = data.quantity
        if data.unit is not None:
            harvest.unit = data.unit
        harvest.quantity_kg = normalize_quantity_to_kg(harvest.quantity, harvest.unit)
        harvest.harvest_date = new_harvest_date
        harvest.expected_delivery_date = new_delivery_date
        if data.quality_grade is not None:
            harvest.quality_grade = data.quality_grade
        if data.storage_conditions is not None:
            harvest.storage_conditions = data.storage_conditions
        if data.harvest_location is not None:
            harvest.harvest_location = data.harvest_location
        if data.notes is not None:
            harvest.notes = data.notes

        db.add(
            AuditLog(
                user_id=user.id,
                action="HARVEST_UPDATED",
                entity_type="Harvest",
                entity_id=harvest.id,
                details=f"Updated harvest {harvest.harvest_code}",
            )
        )
        db.commit()
        return HarvestService.get_by_id(db, harvest.id)

    @staticmethod
    def delete_harvest(db: Session, user: User, harvest_id: int) -> None:
        if user.role != UserRole.FARMER.value or not user.farmer_profile:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only the owning farmer can withdraw a submitted harvest.",
            )
        harvest = db.query(Harvest).filter(Harvest.id == harvest_id).first()
        if not harvest:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Harvest record not found.")
        if harvest.farmer_id != user.farmer_profile.id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied.")
        if harvest.status != HarvestStatus.SUBMITTED.value:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Only 'Submitted' harvests can be withdrawn. Current status: '{harvest.status}'.",
            )

        code = harvest.harvest_code
        db.add(
            AuditLog(
                user_id=user.id,
                action="HARVEST_WITHDRAWN",
                entity_type="Harvest",
                entity_id=harvest.id,
                details=f"Farmer withdrew harvest {code}",
            )
        )
        db.delete(harvest)
        db.commit()

    @staticmethod
    def review_harvest(db: Session, user: User, harvest_id: int, review: HarvestReview) -> Harvest:
        if user.role != UserRole.FACTORY_MANAGER.value:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only Factory Managers can accept or reject harvest submissions.",
            )

        harvest = db.query(Harvest).options(joinedload(Harvest.farmer)).filter(Harvest.id == harvest_id).first()
        if not harvest:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Harvest record not found.")

        new_status = normalize_enum_value(review.status, HarvestStatus)
        if new_status not in [
            HarvestStatus.ACCEPTED.value,
            HarvestStatus.REJECTED.value,
            HarvestStatus.UNDER_REVIEW.value,
        ]:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Review status must be 'Accepted', 'Rejected', or 'Under Review'.",
            )

        if new_status == HarvestStatus.REJECTED.value and not (review.rejection_reason and review.rejection_reason.strip()):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="A clear rejection reason is mandatory when rejecting a harvest.",
            )

        harvest.status = new_status
        harvest.rejection_reason = review.rejection_reason.strip() if new_status == HarvestStatus.REJECTED.value else None

        db.add(
            AuditLog(
                user_id=user.id,
                action=f"HARVEST_{new_status.upper().replace(' ', '_')}",
                entity_type="Harvest",
                entity_id=harvest.id,
                details=f"Reviewed by {user.full_name}: {new_status}. Reason: {review.rejection_reason or 'N/A'}",
            )
        )

        farmer_user_id = harvest.farmer.user_id if harvest.farmer else None
        if farmer_user_id:
            if new_status == HarvestStatus.ACCEPTED.value:
                msg = f"Your harvest batch {harvest.harvest_code} ({harvest.crop_name}) has been ACCEPTED. You can now book a delivery slot."
            elif new_status == HarvestStatus.UNDER_REVIEW.value:
                msg = f"Your harvest batch {harvest.harvest_code} ({harvest.crop_name}) is currently UNDER REVIEW by Factory QA."
            else:
                msg = f"Your harvest batch {harvest.harvest_code} was REJECTED. Reason: {review.rejection_reason}"
            db.add(
                Notification(
                    user_id=farmer_user_id,
                    title=f"Harvest Review: {new_status}",
                    message=msg,
                    category="harvest",
                    link_url="harvests",
                )
            )

        db.commit()
        return HarvestService.get_by_id(db, harvest.id)

    @staticmethod
    def record_loss(db: Session, user: User, harvest_id: int, data: HarvestLossRecord) -> Harvest:
        if user.role != UserRole.FACTORY_MANAGER.value:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only Factory Managers can record post-harvest loss.")

        harvest = db.query(Harvest).filter(Harvest.id == harvest_id).first()
        if not harvest:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Harvest record not found.")

        if data.loss_quantity > harvest.quantity:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Loss quantity ({data.loss_quantity}) cannot exceed batch total quantity ({harvest.quantity}).",
            )

        harvest.loss_quantity = data.loss_quantity
        harvest.loss_reason = data.loss_reason

        db.add(
            AuditLog(
                user_id=user.id,
                action="HARVEST_LOSS_RECORDED",
                entity_type="Harvest",
                entity_id=harvest.id,
                details=f"Recorded loss: {data.loss_quantity} {harvest.unit}. Reason: {data.loss_reason or 'Spoilage/Degradation'}",
            )
        )
        db.commit()
        return HarvestService.get_by_id(db, harvest.id)
