from datetime import datetime, timezone, date
import enum
from sqlalchemy import Column, Integer, String, Float, Text, Date, DateTime, ForeignKey, CheckConstraint, Index
from sqlalchemy.orm import relationship
from app.core.database import Base

class SlotStatus(str, enum.Enum):
    AVAILABLE = "Available"
    FULLY_BOOKED = "Fully Booked"
    CLOSED = "Closed"
    CANCELLED = "Cancelled"

class BookingStatus(str, enum.Enum):
    PENDING = "Pending"
    CONFIRMED = "Confirmed"
    COMPLETED = "Completed"
    CANCELLED = "Cancelled"
    RESCHEDULED = "Rescheduled"

class DeliverySlot(Base):
    __tablename__ = "delivery_slots"

    id = Column(Integer, primary_key=True, index=True)
    slot_date = Column(Date, nullable=False, index=True)
    start_time = Column(String(10), nullable=False)  # "08:00"
    end_time = Column(String(10), nullable=False)    # "11:00"
    max_capacity = Column(Float, nullable=False)      # e.g., 5000 kg
    booked_capacity = Column(Float, default=0.0, nullable=False)
    status = Column(String(50), default=SlotStatus.AVAILABLE.value, nullable=False)
    notes = Column(String(255), nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

    bookings = relationship("Booking", back_populates="slot", cascade="all, delete-orphan")

    __table_args__ = (
        CheckConstraint("booked_capacity >= 0", name="ck_slot_booked_nonneg"),
        Index("ix_slots_date_status", "slot_date", "status"),
    )

    @property
    def remaining_capacity(self) -> float:
        return max(0.0, self.max_capacity - self.booked_capacity)

class Booking(Base):
    __tablename__ = "bookings"

    id = Column(Integer, primary_key=True, index=True)
    booking_code = Column(String(50), unique=True, index=True, nullable=False)
    harvest_id = Column(Integer, ForeignKey("harvests.id", ondelete="CASCADE"), nullable=False, index=True)
    farmer_id = Column(Integer, ForeignKey("farmers.id", ondelete="CASCADE"), nullable=False, index=True)
    slot_id = Column(Integer, ForeignKey("delivery_slots.id", ondelete="RESTRICT"), nullable=False, index=True)
    delivery_date = Column(Date, nullable=False, index=True)
    quantity_booked = Column(Float, nullable=False)
    booking_status = Column(String(50), default=BookingStatus.CONFIRMED.value, nullable=False, index=True)
    confirmation_timestamp = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    cancellation_reason = Column(Text, nullable=True)
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

    harvest = relationship("Harvest", back_populates="bookings")
    farmer = relationship("Farmer", back_populates="bookings")
    slot = relationship("DeliverySlot", back_populates="bookings")
    schedule_items = relationship("ScheduleItem", back_populates="booking")

    __table_args__ = (
        Index("ix_bookings_farmer_status", "farmer_id", "booking_status"),
    )
