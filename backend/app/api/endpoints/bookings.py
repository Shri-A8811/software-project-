from typing import List, Optional
from datetime import date
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.api.deps import require_role
from app.models.user import User, UserRole
from app.schemas.booking import (
    DeliverySlotCreate,
    DeliverySlotUpdate,
    DeliverySlotOut,
    BookingCreate,
    BookingStatusUpdate,
    BookingOut,
)
from app.modules.booking_management.service import BookingService

router = APIRouter()


@router.post("/slots", response_model=DeliverySlotOut, status_code=status.HTTP_201_CREATED)
def create_slot(
    data: DeliverySlotCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role([UserRole.FACTORY_MANAGER.value])),
):
    return BookingService.create_slot(db, current_user, data)


@router.put("/slots/{slot_id}", response_model=DeliverySlotOut)
def update_slot(
    slot_id: int,
    data: DeliverySlotUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role([UserRole.FACTORY_MANAGER.value])),
):
    return BookingService.update_slot(db, current_user, slot_id, data)


@router.delete("/slots/{slot_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_slot(
    slot_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role([UserRole.FACTORY_MANAGER.value])),
):
    BookingService.delete_slot(db, current_user, slot_id)


@router.get("/slots", response_model=List[DeliverySlotOut])
def list_slots(
    slot_date: Optional[date] = Query(None, description="Filter slots by date"),
    only_available: bool = Query(False, description="Show only slots with remaining capacity"),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role([UserRole.FARMER.value, UserRole.FACTORY_MANAGER.value])),
):
    return BookingService.list_slots(db, target_date=slot_date, only_available=only_available)


@router.post("/", response_model=BookingOut, status_code=status.HTTP_201_CREATED)
def create_booking(
    data: BookingCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role([UserRole.FARMER.value])),
):
    return BookingService.create_booking(db, current_user, data)


@router.get("/", response_model=List[BookingOut])
def list_bookings(
    status_filter: Optional[str] = Query(None, description="Filter by booking status"),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role([UserRole.FARMER.value, UserRole.FACTORY_MANAGER.value])),
):
    return BookingService.list_bookings(db, current_user, status_filter=status_filter)


@router.get("/{booking_id}", response_model=BookingOut)
def get_booking(
    booking_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role([UserRole.FARMER.value, UserRole.FACTORY_MANAGER.value])),
):
    booking = BookingService.get_by_id(db, booking_id)
    if not booking:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Booking not found.")

    if current_user.role == UserRole.FARMER.value:
        if not current_user.farmer_profile or booking.farmer_id != current_user.farmer_profile.id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied.")
    return booking


@router.put("/{booking_id}/status", response_model=BookingOut)
def update_booking_status(
    booking_id: int,
    update: BookingStatusUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role([UserRole.FARMER.value, UserRole.FACTORY_MANAGER.value])),
):
    return BookingService.cancel_or_update_booking(db, current_user, booking_id, update)
