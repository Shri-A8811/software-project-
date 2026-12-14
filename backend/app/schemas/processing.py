from typing import Optional, List
from datetime import datetime, date
from pydantic import BaseModel, Field
from app.schemas.booking import HarvestBrief


class ProcessingScheduleCreate(BaseModel):
    title: str = "Daily Agro-Processing Schedule"
    notes: Optional[str] = None


class ScheduleItemCreate(BaseModel):
    booking_id: int
    machine_id: int
    start_time: datetime
    estimated_duration_minutes: Optional[int] = None
    notes: Optional[str] = None


class ScheduleItemUpdate(BaseModel):
    machine_id: Optional[int] = None
    start_time: Optional[datetime] = None
    status: Optional[str] = None  # Scheduled, In Progress, Completed, Delayed, Cancelled, Rescheduled
    notes: Optional[str] = None


class AutoScheduleRequest(BaseModel):
    schedule_title: Optional[str] = "Auto-Optimized Processing Run"
    target_date: Optional[date] = None
    prioritize_perishability: bool = True


class ScheduleItemBookingBrief(BaseModel):
    id: int
    booking_code: str
    quantity_booked: float
    delivery_date: date
    harvest: Optional[HarvestBrief] = None

    class Config:
        from_attributes = True


class ScheduleItemMachineBrief(BaseModel):
    id: int
    machine_code: str
    name: str
    machine_type: str
    capacity_per_hour: float
    operating_window_start: str = "08:00"
    operating_window_end: str = "18:00"
    status: str

    class Config:
        from_attributes = True


class ScheduleItemOut(BaseModel):
    id: int
    schedule_id: int
    booking_id: int
    machine_id: Optional[int] = None
    priority_score: float
    start_time: datetime
    end_time: datetime
    estimated_duration_minutes: int
    waiting_minutes: int = 0
    predicted_spoilage_pct: float = 0.0
    spoilage_risk_level: str = "Low"
    status: str
    conflict_detected: bool
    conflict_reason: Optional[str] = None
    notes: Optional[str] = None
    created_at: datetime
    updated_at: datetime
    booking: Optional[ScheduleItemBookingBrief] = None
    machine: Optional[ScheduleItemMachineBrief] = None

    class Config:
        from_attributes = True


class ProcessingScheduleOut(BaseModel):
    id: int
    schedule_code: str
    title: str
    manager_id: Optional[int] = None
    status: str
    generated_at: datetime
    notes: Optional[str] = None
    created_at: datetime
    items: List[ScheduleItemOut] = []

    class Config:
        from_attributes = True


class MachineUtilizationInsight(BaseModel):
    machine_id: int
    machine_code: str
    machine_name: str
    status: str
    operating_window: str
    capacity_per_hour: float
    scheduled_jobs_count: int
    scheduled_minutes: int
    daily_capacity_minutes: int
    utilization_pct: float
    is_bottleneck: bool


class ScheduleInsightsOut(BaseModel):
    total_active_jobs: int
    conflict_jobs: int
    avg_waiting_minutes: float
    total_predicted_spoilage_kg: float
    high_risk_jobs: int
    bottleneck_machines: List[str]
    machine_utilization: List[MachineUtilizationInsight]
    recommendations: List[str]


class SimulatedScheduleItemOut(BaseModel):
    booking_id: int
    booking_code: str
    crop_name: str
    quantity_booked: float
    machine_id: Optional[int] = None
    machine_name: Optional[str] = None
    priority_score: float
    start_time: datetime
    end_time: datetime
    estimated_duration_minutes: int
    waiting_minutes: int
    predicted_spoilage_pct: float
    spoilage_risk_level: str
    conflict_detected: bool
    conflict_reason: Optional[str] = None


class ScheduleSimulationOut(BaseModel):
    pending_bookings_count: int
    planned_items: List[SimulatedScheduleItemOut]
    insights: ScheduleInsightsOut


class RebalanceResultOut(BaseModel):
    rebalanced_count: int
    remaining_conflicts: int
    updated_items: List[ScheduleItemOut]
    message: str
