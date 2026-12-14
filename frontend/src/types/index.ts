export type UserRole = 'farmer' | 'factory_manager' | 'maintenance';

export interface FarmerProfile {
  id: number;
  farm_name: string;
  location: string;
  farm_size_acres: number;
  primary_crops: string;
}

export interface ManagerProfile {
  id: number;
  employee_id: string;
  department: string;
  shift: string;
}

export interface MaintenanceProfile {
  id: number;
  employee_id: string;
  specialization: string;
  availability_status: string;
}

export interface User {
  id: number;
  email: string;
  full_name: string;
  role: UserRole;
  phone?: string;
  is_active: boolean;
  created_at: string;
  farmer_profile?: FarmerProfile;
  manager_profile?: ManagerProfile;
  maintenance_profile?: MaintenanceProfile;
}

export interface TechnicianDirectoryItem {
  id: number;
  user_id: number;
  full_name: string;
  email: string;
  employee_id: string;
  specialization: string;
  availability_status: string;
}

export interface AuditLogEntry {
  id: number;
  user_id?: number;
  actor_name?: string;
  actor_role?: string;
  action: string;
  entity_type: string;
  entity_id?: number;
  details?: string;
  timestamp: string;
}

export interface CropCategory {
  id: number;
  name: string;
  description?: string;
  default_shelf_life_days: number;
  standard_loss_rate_pct: number;
  perishability_tier: string;
  ideal_storage_temp?: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  role: UserRole;
  user_id: number;
  full_name: string;
  email: string;
}

export type HarvestStatus = 'Submitted' | 'Under Review' | 'Accepted' | 'Rejected' | 'Scheduled' | 'Delivered' | 'Processed';

export interface Harvest {
  id: number;
  harvest_code: string;
  farmer_id: number;
  crop_name: string;
  crop_category: string;
  crop_category_id?: number;
  quantity: number;
  unit: string;
  quantity_kg?: number;
  harvest_date: string;
  expected_delivery_date: string;
  quality_grade: string;
  storage_conditions: string;
  harvest_location?: string;
  notes?: string;
  status: HarvestStatus;
  rejection_reason?: string;
  loss_quantity: number;
  loss_reason?: string;
  created_at: string;
  updated_at: string;
  farmer?: {
    id: number;
    farm_name: string;
    location: string;
  };
  shelf_life_days?: number;
  perishability_tier?: string;
  pipeline_stage?: string;
  active_booking_code?: string;
  scheduled_start?: string;
  scheduled_end?: string;
}

export type SlotStatus = 'Available' | 'Fully Booked' | 'Closed' | 'Cancelled';

export interface DeliverySlot {
  id: number;
  slot_date: string;
  start_time: string;
  end_time: string;
  max_capacity: number;
  booked_capacity: number;
  remaining_capacity: number;
  status: SlotStatus;
  notes?: string;
  created_at: string;
}

export type BookingStatus = 'Pending' | 'Confirmed' | 'Completed' | 'Cancelled' | 'Rescheduled';

export interface Booking {
  id: number;
  booking_code: string;
  harvest_id: number;
  farmer_id: number;
  slot_id: number;
  delivery_date: string;
  quantity_booked: number;
  booking_status: BookingStatus;
  confirmation_timestamp?: string;
  cancellation_reason?: string;
  notes?: string;
  created_at: string;
  updated_at: string;
  harvest?: {
    id: number;
    harvest_code: string;
    crop_name: string;
    crop_category: string;
    quantity: number;
    unit: string;
    quantity_kg?: number;
    quality_grade: string;
    status: string;
  };
  slot?: {
    id: number;
    slot_date: string;
    start_time: string;
    end_time: string;
    max_capacity: number;
    booked_capacity: number;
  };
  farmer?: {
    id: number;
    farm_name: string;
    location: string;
  };
}

export type MachineStatus = 'Available' | 'In Use' | 'Under Maintenance' | 'Breakdown' | 'Inactive';

export interface Machine {
  id: number;
  machine_code: string;
  name: string;
  machine_type: string;
  capacity_per_hour: number;
  supported_crops: string;
  operating_window_start: string;
  operating_window_end: string;
  status: MachineStatus;
  last_maintenance_date?: string;
  next_scheduled_maintenance_date?: string;
  operating_hours: number;
  location: string;
  notes?: string;
  created_at: string;
  updated_at: string;
}

export type MaintenancePriority = 'Low' | 'Medium' | 'High' | 'Critical';
export type MaintenanceStatus = 'Reported' | 'In Progress' | 'Completed' | 'Cleared';

export interface MaintenanceTask {
  id: number;
  task_code: string;
  machine_id: number;
  assigned_technician_id?: number;
  reported_by_user_id?: number;
  issue_description: string;
  fault_category: string;
  priority: MaintenancePriority;
  maintenance_type: string;
  status: MaintenanceStatus;
  resource_requirements?: string;
  estimated_repair_minutes: number;
  reported_time: string;
  start_time?: string;
  completion_time?: string;
  downtime_minutes: number;
  repair_action?: string;
  parts_used?: string;
  cost: number;
  cleared_for_operation: boolean;
  created_at: string;
  updated_at: string;
  machine?: {
    id: number;
    machine_code: string;
    name: string;
    machine_type: string;
    status: string;
    capacity_per_hour: number;
    operating_window_start?: string;
    operating_window_end?: string;
  };
  assigned_technician?: {
    id: number;
    employee_id: string;
    specialization: string;
    availability_status: string;
    full_name?: string;
  };
}

export type ScheduleItemStatus = 'Scheduled' | 'In Progress' | 'Completed' | 'Delayed' | 'Cancelled' | 'Rescheduled';

export interface ScheduleItem {
  id: number;
  schedule_id: number;
  booking_id: number;
  machine_id?: number;
  priority_score: number;
  start_time: string;
  end_time: string;
  estimated_duration_minutes: number;
  waiting_minutes: number;
  predicted_spoilage_pct: number;
  spoilage_risk_level: string;
  status: ScheduleItemStatus;
  conflict_detected: boolean;
  conflict_reason?: string;
  notes?: string;
  created_at: string;
  updated_at?: string;
  booking?: {
    id: number;
    booking_code: string;
    quantity_booked: number;
    delivery_date: string;
    harvest?: any;
  };
  machine?: {
    id: number;
    machine_code: string;
    name: string;
    machine_type: string;
    capacity_per_hour: number;
    operating_window_start?: string;
    operating_window_end?: string;
    status: string;
  };
}

export interface ProcessingSchedule {
  id: number;
  schedule_code: string;
  title: string;
  manager_id?: number;
  status: string;
  generated_at: string;
  notes?: string;
  created_at: string;
  items: ScheduleItem[];
}

export interface MachineUtilizationInsight {
  machine_id: number;
  machine_code: string;
  machine_name: string;
  status: string;
  operating_window: string;
  capacity_per_hour: number;
  scheduled_jobs_count: number;
  scheduled_minutes: number;
  daily_capacity_minutes: number;
  utilization_pct: number;
  is_bottleneck: boolean;
}

export interface ScheduleInsights {
  total_active_jobs: number;
  conflict_jobs: number;
  avg_waiting_minutes: number;
  total_predicted_spoilage_kg: number;
  high_risk_jobs: number;
  bottleneck_machines: string[];
  machine_utilization: MachineUtilizationInsight[];
  recommendations: string[];
}

export interface ScheduleSimulation {
  pending_bookings_count: number;
  planned_items: Array<{
    booking_id: number;
    booking_code: string;
    crop_name: string;
    quantity_booked: number;
    machine_id?: number;
    machine_name?: string;
    priority_score: number;
    start_time: string;
    end_time: string;
    estimated_duration_minutes: number;
    waiting_minutes: number;
    predicted_spoilage_pct: number;
    spoilage_risk_level: string;
    conflict_detected: boolean;
    conflict_reason?: string;
  }>;
  insights: ScheduleInsights;
}

export interface RebalanceResult {
  rebalanced_count: number;
  remaining_conflicts: number;
  updated_items: ScheduleItem[];
  message: string;
}

export interface Notification {
  id: number;
  user_id: number;
  title: string;
  message: string;
  category: string;
  link_url?: string;
  is_read: boolean;
  created_at: string;
}

export interface NotificationFeed {
  items: Notification[];
  unread_count: number;
}

export interface OverviewKPIs {
  total_harvests: number;
  total_harvest_kg: number;
  accepted_harvests: number;
  rejected_harvests: number;
  acceptance_rate_pct: number;
  total_bookings: number;
  confirmed_bookings: number;
  total_booked_kg: number;
  booking_utilization_pct: number;
  total_jobs: number;
  completed_jobs: number;
  delayed_jobs: number;
  total_machines: number;
  available_machines: number;
  breakdown_machines: number;
  maintenance_machines: number;
  total_downtime_hours: number;
  mttr_hours: number;
  fleet_uptime_pct: number;
  total_maintenance_cost: number;
  open_maintenance_tasks: number;
  measured_loss_kg: number;
  post_harvest_loss_pct: number;
  insufficient_loss_data: boolean;
}

export interface AnalyticsReport {
  role_scope: string;
  kpis: OverviewKPIs;
  crop_distribution: Array<{ crop_name: string; quantity_kg: number; percentage: number }>;
  status_distribution: Array<{ status: string; count: number }>;
  machine_downtime: Array<{ machine_name: string; machine_code: string; downtime_hours: number; tasks_count: number }>;
  slot_utilization: Array<{ slot_date: string; max_capacity: number; booked_capacity: number; utilization_pct: number }>;
  fault_category_distribution: Array<{ category: string; count: number; downtime_hours: number }>;
}

export interface DashboardSummary {
  role: UserRole;
  kpis: OverviewKPIs;
  recent_harvests: any[];
  upcoming_bookings: any[];
  machines_summary: any[];
  open_tasks: any[];
  conflict_alerts: any[];
  recommendations: string[];
}
