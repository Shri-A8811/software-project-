from datetime import datetime, timezone, date
import enum
from sqlalchemy import Column, Integer, String, Float, Text, Date, DateTime, ForeignKey, Index
from sqlalchemy.orm import relationship
from app.core.database import Base
from app.core.utils import normalize_quantity_to_kg

class HarvestStatus(str, enum.Enum):
    SUBMITTED = "Submitted"
    UNDER_REVIEW = "Under Review"
    ACCEPTED = "Accepted"
    REJECTED = "Rejected"
    SCHEDULED = "Scheduled"
    DELIVERED = "Delivered"
    PROCESSED = "Processed"

class Harvest(Base):
    __tablename__ = "harvests"

    id = Column(Integer, primary_key=True, index=True)
    harvest_code = Column(String(50), unique=True, index=True, nullable=False)
    farmer_id = Column(Integer, ForeignKey("farmers.id", ondelete="CASCADE"), nullable=False, index=True)
    crop_name = Column(String(100), nullable=False, index=True)
    crop_category_id = Column(Integer, ForeignKey("crop_categories.id", ondelete="SET NULL"), nullable=True)
    crop_category = Column(String(100), nullable=False)
    quantity = Column(Float, nullable=False)
    unit = Column(String(20), default="kg", nullable=False)
    quantity_kg = Column(Float, nullable=True)
    harvest_date = Column(Date, nullable=False)
    expected_delivery_date = Column(Date, nullable=False)
    quality_grade = Column(String(50), default="Grade A")
    storage_conditions = Column(String(100), default="Ambient Dry")
    harvest_location = Column(String(255), nullable=True)
    notes = Column(Text, nullable=True)
    
    status = Column(String(50), default=HarvestStatus.SUBMITTED.value, nullable=False, index=True)
    rejection_reason = Column(Text, nullable=True)
    
    # Real post-harvest loss measurement tracking
    loss_quantity = Column(Float, default=0.0)
    loss_reason = Column(String(255), nullable=True)

    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

    farmer = relationship("Farmer", back_populates="harvests")
    category_rel = relationship("CropCategory", back_populates="harvests")
    bookings = relationship("Booking", back_populates="harvest", cascade="all, delete-orphan")

    __table_args__ = (
        Index("ix_harvests_farmer_status", "farmer_id", "status"),
    )

    @staticmethod
    def normalize_to_kg(qty: float, unit: str) -> float:
        return normalize_quantity_to_kg(qty, unit)
