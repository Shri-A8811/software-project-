from typing import Optional
from datetime import date, datetime
from pydantic import BaseModel, Field


class DeliverySlotCreate(BaseModel):
    slot_date: date
    start_time: str = "08:00"
    end_time: str = "11:00"
    max_capacity: float = Field(..., gt=0)
    notes: Optional[str] = None


class DeliverySlotUpdate(BaseModel):
    slot_date: Optional[date] = None
    start_time: Optional[str] = None
    end_time: Optional[str] = None
    max_capacity: Optional[float] = Field(None, gt=0)
    status: Optional[str] = None  # Available, Closed, Cancelled
    notes: Optional[str] = None


class DeliverySlotOut(BaseModel):
    id: int
    slot_date: date
    start_time: str
    end_time: str
    max_capacity: float
    booked_capacity: float
    remaining_capacity: float
    status: str
    notes: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True


class BookingCreate(BaseModel):
    harvest_id: int
    slot_id: int
    delivery_date: date
    quantity_booked: float = Field(..., gt=0)
    notes: Optional[str] = None


class BookingStatusUpdate(BaseModel):
    booking_status: str  # Confirmed, Cancelled, Completed, Rescheduled
    cancellation_reason: Optional[str] = None
    slot_id: Optional[int] = None
    delivery_date: Optional[date] = None


class HarvestBrief(BaseModel):
    id: int
    harvest_code: str
    crop_name: str
    crop_category: str
    quantity: float
    unit: str
    quantity_kg: Optional[float] = None
    quality_grade: str
    status: str

    class Config:
        from_attributes = True


class SlotBrief(BaseModel):
    id: int
    slot_date: date
    start_time: str
    end_time: str
    max_capacity: float
    booked_capacity: float

    class Config:
        from_attributes = True


class FarmerBrief(BaseModel):
    id: int
    farm_name: str
    location: str

    class Config:
        from_attributes = True


class BookingOut(BaseModel):
    id: int
    booking_code: str
    harvest_id: int
    farmer_id: int
    slot_id: int
    delivery_date: date
    quantity_booked: float
    booking_status: str
    confirmation_timestamp: Optional[datetime] = None
    cancellation_reason: Optional[str] = None
    notes: Optional[str] = None
    created_at: datetime
    updated_at: datetime
    harvest: Optional[HarvestBrief] = None
    slot: Optional[SlotBrief] = None
    farmer: Optional[FarmerBrief] = None

    class Config:
        from_attributes = True
