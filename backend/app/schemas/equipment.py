from typing import Optional
from datetime import date, datetime
from pydantic import BaseModel, Field


class MachineCreate(BaseModel):
    machine_code: str = Field(..., min_length=2)
    name: str = Field(..., min_length=2)
    machine_type: str = Field(..., min_length=2)
    capacity_per_hour: float = Field(..., gt=0)
    supported_crops: str = "All"
    operating_window_start: str = "08:00"
    operating_window_end: str = "18:00"
    location: Optional[str] = "Factory Floor Alpha"
    notes: Optional[str] = None
    next_scheduled_maintenance_date: Optional[date] = None


class MachineUpdate(BaseModel):
    name: Optional[str] = None
    machine_type: Optional[str] = None
    capacity_per_hour: Optional[float] = Field(None, gt=0)
    supported_crops: Optional[str] = None
    operating_window_start: Optional[str] = None
    operating_window_end: Optional[str] = None
    status: Optional[str] = None  # Available, In Use, Under Maintenance, Breakdown, Inactive
    last_maintenance_date: Optional[date] = None
    next_scheduled_maintenance_date: Optional[date] = None
    operating_hours: Optional[float] = Field(None, ge=0)
    location: Optional[str] = None
    notes: Optional[str] = None


class MachineBrief(BaseModel):
    id: int
    machine_code: str
    name: str
    machine_type: str
    status: str
    capacity_per_hour: float
    operating_window_start: str = "08:00"
    operating_window_end: str = "18:00"

    class Config:
        from_attributes = True


class MachineOut(BaseModel):
    id: int
    machine_code: str
    name: str
    machine_type: str
    capacity_per_hour: float
    supported_crops: str
    operating_window_start: str = "08:00"
    operating_window_end: str = "18:00"
    status: str
    last_maintenance_date: Optional[date] = None
    next_scheduled_maintenance_date: Optional[date] = None
    operating_hours: float
    location: str
    notes: Optional[str] = None
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class MaintenanceTaskCreate(BaseModel):
    machine_id: int
    assigned_technician_id: Optional[int] = None
    issue_description: str = Field(..., min_length=3)
    fault_category: str = "Mechanical"  # Mechanical, Electrical & Sensors, Hydraulic & Seals, Thermal / Cooling, Safety & Calibration
    priority: str = "Medium"  # Low, Medium, High, Critical
    maintenance_type: str = "Corrective Breakdown"  # Corrective Breakdown, Routine Scheduled, Preventive
    resource_requirements: Optional[str] = None
    estimated_repair_minutes: int = Field(120, ge=15, le=10080)


class MaintenanceTaskUpdate(BaseModel):
    assigned_technician_id: Optional[int] = None
    issue_description: Optional[str] = None
    fault_category: Optional[str] = None
    priority: Optional[str] = None
    maintenance_type: Optional[str] = None
    status: Optional[str] = None  # Reported, In Progress, Completed, Cleared
    resource_requirements: Optional[str] = None
    estimated_repair_minutes: Optional[int] = Field(None, ge=15, le=10080)
    repair_action: Optional[str] = None
    parts_used: Optional[str] = None
    cost: Optional[float] = Field(None, ge=0)
    cleared_for_operation: Optional[bool] = None


class MaintenanceTaskComplete(BaseModel):
    repair_action: str = Field(..., min_length=3)
    parts_used: Optional[str] = None
    cost: float = Field(0.0, ge=0)
    cleared_for_operation: bool = True


class TechnicianBrief(BaseModel):
    id: int
    employee_id: str
    specialization: str
    availability_status: str
    full_name: Optional[str] = None

    class Config:
        from_attributes = True


class MaintenanceTaskOut(BaseModel):
    id: int
    task_code: str
    machine_id: int
    assigned_technician_id: Optional[int] = None
    reported_by_user_id: Optional[int] = None
    issue_description: str
    fault_category: str = "Mechanical"
    priority: str
    maintenance_type: str
    status: str
    resource_requirements: Optional[str] = None
    estimated_repair_minutes: int = 120
    reported_time: datetime
    start_time: Optional[datetime] = None
    completion_time: Optional[datetime] = None
    downtime_minutes: int
    repair_action: Optional[str] = None
    parts_used: Optional[str] = None
    cost: float
    cleared_for_operation: bool
    created_at: datetime
    updated_at: datetime
    machine: Optional[MachineBrief] = None
    assigned_technician: Optional[TechnicianBrief] = None

    class Config:
        from_attributes = True
