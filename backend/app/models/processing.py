from datetime import datetime, timezone
import enum
from sqlalchemy import Column, Integer, String, Float, Text, DateTime, ForeignKey, Boolean, Index
from sqlalchemy.orm import relationship
from app.core.database import Base

class ScheduleStatus(str, enum.Enum):
    DRAFT = "Draft"
    ACTIVE = "Active"
    COMPLETED = "Completed"
    ARCHIVED = "Archived"

class ScheduleItemStatus(str, enum.Enum):
    SCHEDULED = "Scheduled"
    IN_PROGRESS = "In Progress"
    COMPLETED = "Completed"
    DELAYED = "Delayed"
    CANCELLED = "Cancelled"
    RESCHEDULED = "Rescheduled"

class ProcessingSchedule(Base):
    __tablename__ = "processing_schedules"

    id = Column(Integer, primary_key=True, index=True)
    schedule_code = Column(String(50), unique=True, index=True, nullable=False)
    title = Column(String(255), nullable=False)
    manager_id = Column(Integer, ForeignKey("factory_managers.id", ondelete="SET NULL"), nullable=True)
    status = Column(String(50), default=ScheduleStatus.ACTIVE.value, nullable=False, index=True)
    generated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

    manager = relationship("FactoryManager", back_populates="processing_schedules")
    items = relationship("ScheduleItem", back_populates="schedule", cascade="all, delete-orphan")

class ScheduleItem(Base):
    __tablename__ = "schedule_items"

    id = Column(Integer, primary_key=True, index=True)
    schedule_id = Column(Integer, ForeignKey("processing_schedules.id", ondelete="CASCADE"), nullable=False, index=True)
    booking_id = Column(Integer, ForeignKey("bookings.id", ondelete="CASCADE"), nullable=False, index=True)
    machine_id = Column(Integer, ForeignKey("machines.id", ondelete="RESTRICT"), nullable=True, index=True)
    priority_score = Column(Float, default=1.0)
    start_time = Column(DateTime, nullable=False, index=True)
    end_time = Column(DateTime, nullable=False, index=True)
    estimated_duration_minutes = Column(Integer, nullable=False)
    waiting_minutes = Column(Integer, default=0, nullable=False)
    predicted_spoilage_pct = Column(Float, default=0.0, nullable=False)
    spoilage_risk_level = Column(String(20), default="Low", nullable=False)
    status = Column(String(50), default=ScheduleItemStatus.SCHEDULED.value, nullable=False, index=True)
    conflict_detected = Column(Boolean, default=False)
    conflict_reason = Column(Text, nullable=True)
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

    schedule = relationship("ProcessingSchedule", back_populates="items")
    booking = relationship("Booking", back_populates="schedule_items")
    machine = relationship("Machine", back_populates="schedule_items")

    __table_args__ = (
        Index("ix_schedule_items_machine_status_time", "machine_id", "status", "start_time", "end_time"),
    )
