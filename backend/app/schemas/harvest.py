from typing import Optional
from datetime import date, datetime
from pydantic import BaseModel, Field


class HarvestCreate(BaseModel):
    crop_name: str = Field(..., min_length=2)
    crop_category: str = Field(..., min_length=2)
    crop_category_id: Optional[int] = None
    quantity: float = Field(..., gt=0)
    unit: str = "kg"
    harvest_date: date
    expected_delivery_date: date
    quality_grade: str = "Grade A"
    storage_conditions: str = "Ambient Dry"
    harvest_location: Optional[str] = None
    notes: Optional[str] = None


class HarvestUpdate(BaseModel):
    crop_name: Optional[str] = Field(None, min_length=2)
    crop_category: Optional[str] = None
    crop_category_id: Optional[int] = None
    quantity: Optional[float] = Field(None, gt=0)
    unit: Optional[str] = None
    harvest_date: Optional[date] = None
    expected_delivery_date: Optional[date] = None
    quality_grade: Optional[str] = None
    storage_conditions: Optional[str] = None
    harvest_location: Optional[str] = None
    notes: Optional[str] = None


class HarvestReview(BaseModel):
    status: str  # Accepted, Rejected, Under Review
    rejection_reason: Optional[str] = None


class HarvestLossRecord(BaseModel):
    loss_quantity: float = Field(..., ge=0)
    loss_reason: Optional[str] = None


class HarvestFarmerBrief(BaseModel):
    id: int
    farm_name: str
    location: str

    class Config:
        from_attributes = True


class HarvestOut(BaseModel):
    id: int
    harvest_code: str
    farmer_id: int
    crop_name: str
    crop_category: str
    crop_category_id: Optional[int] = None
    quantity: float
    unit: str
    quantity_kg: Optional[float] = None
    harvest_date: date
    expected_delivery_date: date
    quality_grade: str
    storage_conditions: str
    harvest_location: Optional[str] = None
    notes: Optional[str] = None
    status: str
    rejection_reason: Optional[str] = None
    loss_quantity: float
    loss_reason: Optional[str] = None
    created_at: datetime
    updated_at: datetime
    farmer: Optional[HarvestFarmerBrief] = None
    # Computed pipeline tracking fields for FR-03
    shelf_life_days: Optional[int] = None
    perishability_tier: Optional[str] = None
    pipeline_stage: Optional[str] = None
    active_booking_code: Optional[str] = None
    scheduled_start: Optional[datetime] = None
    scheduled_end: Optional[datetime] = None

    class Config:
        from_attributes = True
