from datetime import datetime, timezone, date
import enum
from sqlalchemy import Column, Integer, String, Float, Text, Date, DateTime, ForeignKey, Boolean
from sqlalchemy.orm import relationship
from app.core.database import Base

class MachineStatus(str, enum.Enum):
    AVAILABLE = "Available"
    IN_USE = "In Use"
    UNDER_MAINTENANCE = "Under Maintenance"
    BREAKDOWN = "Breakdown"
    INACTIVE = "Inactive"

class MaintenancePriority(str, enum.Enum):
    LOW = "Low"
    MEDIUM = "Medium"
    HIGH = "High"
    CRITICAL = "Critical"

class MaintenanceStatus(str, enum.Enum):
    REPORTED = "Reported"
    IN_PROGRESS = "In Progress"
    COMPLETED = "Completed"
    CLEARED = "Cleared"

class Machine(Base):
    __tablename__ = "machines"

    id = Column(Integer, primary_key=True, index=True)
    machine_code = Column(String(50), unique=True, index=True, nullable=False)
    name = Column(String(255), nullable=False)
    machine_type = Column(String(100), nullable=False)
    capacity_per_hour = Column(Float, nullable=False)  # in kg/hr
    supported_crops = Column(String(255), default="All", nullable=False) # e.g. "Maize, Wheat, Rice" or "Tomatoes, Apples"
    operating_window_start = Column(String(10), default="08:00", nullable=False)
    operating_window_end = Column(String(10), default="18:00", nullable=False)
    status = Column(String(50), default=MachineStatus.AVAILABLE.value, nullable=False, index=True)
    last_maintenance_date = Column(Date, nullable=True)
    next_scheduled_maintenance_date = Column(Date, nullable=True)
    operating_hours = Column(Float, default=0.0)
    location = Column(String(100), default="Factory Floor Alpha")
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

    maintenance_tasks = relationship("MaintenanceTask", back_populates="machine", cascade="all, delete-orphan")
    schedule_items = relationship("ScheduleItem", back_populates="machine")

class MaintenanceTask(Base):
    __tablename__ = "maintenance_tasks"

    id = Column(Integer, primary_key=True, index=True)
    task_code = Column(String(50), unique=True, index=True, nullable=False)
    machine_id = Column(Integer, ForeignKey("machines.id", ondelete="CASCADE"), nullable=False, index=True)
    assigned_technician_id = Column(Integer, ForeignKey("maintenance_team_members.id", ondelete="SET NULL"), nullable=True)
    reported_by_user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    issue_description = Column(Text, nullable=False)
    fault_category = Column(String(100), default="Mechanical", nullable=False)
    priority = Column(String(50), default=MaintenancePriority.MEDIUM.value, nullable=False)
    maintenance_type = Column(String(50), default="Corrective Breakdown", nullable=False)
    status = Column(String(50), default=MaintenanceStatus.REPORTED.value, nullable=False, index=True)
    resource_requirements = Column(Text, nullable=True)
    estimated_repair_minutes = Column(Integer, default=120, nullable=False)
    
    reported_time = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    start_time = Column(DateTime, nullable=True)
    completion_time = Column(DateTime, nullable=True)
    downtime_minutes = Column(Integer, default=0)
    repair_action = Column(Text, nullable=True)
    parts_used = Column(Text, nullable=True)
    cost = Column(Float, default=0.0)
    cleared_for_operation = Column(Boolean, default=False)
    
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

    machine = relationship("Machine", back_populates="maintenance_tasks")
    assigned_technician = relationship("MaintenanceTeamMember", back_populates="assigned_tasks")
