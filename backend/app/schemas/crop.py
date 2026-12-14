from typing import Optional
from pydantic import BaseModel, Field


class CropCategoryCreate(BaseModel):
    name: str = Field(..., min_length=2)
    description: Optional[str] = None
    default_shelf_life_days: int = Field(7, ge=1)
    standard_loss_rate_pct: float = Field(5.0, ge=0.0, le=100.0)
    perishability_tier: str = "Medium"  # Low, Medium, High, Critical
    ideal_storage_temp: Optional[str] = "Ambient (18-22°C)"


class CropCategoryUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=2)
    description: Optional[str] = None
    default_shelf_life_days: Optional[int] = Field(None, ge=1)
    standard_loss_rate_pct: Optional[float] = Field(None, ge=0.0, le=100.0)
    perishability_tier: Optional[str] = None
    ideal_storage_temp: Optional[str] = None


class CropCategoryOut(CropCategoryCreate):
    id: int

    class Config:
        from_attributes = True
