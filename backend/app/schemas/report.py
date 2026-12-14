from typing import Optional, List, Dict, Any
from pydantic import BaseModel


class OverviewKPIs(BaseModel):
    total_harvests: int = 0
    total_harvest_kg: float = 0.0
    accepted_harvests: int = 0
    rejected_harvests: int = 0
    acceptance_rate_pct: float = 0.0
    total_bookings: int = 0
    confirmed_bookings: int = 0
    total_booked_kg: float = 0.0
    booking_utilization_pct: float = 0.0
    total_jobs: int = 0
    completed_jobs: int = 0
    delayed_jobs: int = 0
    total_machines: int = 0
    available_machines: int = 0
    breakdown_machines: int = 0
    maintenance_machines: int = 0
    total_downtime_hours: float = 0.0
    mttr_hours: float = 0.0
    fleet_uptime_pct: float = 100.0
    total_maintenance_cost: float = 0.0
    open_maintenance_tasks: int = 0
    measured_loss_kg: float = 0.0
    post_harvest_loss_pct: float = 0.0
    insufficient_loss_data: bool = False


class CropQuantityChartItem(BaseModel):
    crop_name: str
    quantity_kg: float
    percentage: float


class AcceptanceChartItem(BaseModel):
    status: str
    count: int


class MachineDowntimeChartItem(BaseModel):
    machine_name: str
    machine_code: str
    downtime_hours: float
    tasks_count: int


class SlotUtilizationChartItem(BaseModel):
    slot_date: str
    max_capacity: float
    booked_capacity: float
    utilization_pct: float


class FaultCategoryChartItem(BaseModel):
    category: str
    count: int
    downtime_hours: float


class AnalyticsReportOut(BaseModel):
    role_scope: str
    kpis: OverviewKPIs
    crop_distribution: List[CropQuantityChartItem] = []
    status_distribution: List[AcceptanceChartItem] = []
    machine_downtime: List[MachineDowntimeChartItem] = []
    slot_utilization: List[SlotUtilizationChartItem] = []
    fault_category_distribution: List[FaultCategoryChartItem] = []


class DashboardSummaryOut(BaseModel):
    role: str
    kpis: OverviewKPIs
    recent_harvests: List[Dict[str, Any]] = []
    upcoming_bookings: List[Dict[str, Any]] = []
    machines_summary: List[Dict[str, Any]] = []
    open_tasks: List[Dict[str, Any]] = []
    conflict_alerts: List[Dict[str, Any]] = []
    recommendations: List[str] = []
