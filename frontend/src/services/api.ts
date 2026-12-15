import axios from 'axios';
import {
  AuthResponse,
  User,
  Harvest,
  DeliverySlot,
  Booking,
  Machine,
  MaintenanceTask,
  ProcessingSchedule,
  ScheduleItem,
  ScheduleInsights,
  ScheduleSimulation,
  RebalanceResult,
  Notification,
  NotificationFeed,
  AnalyticsReport,
  DashboardSummary,
  CropCategory,
  TechnicianDirectoryItem,
  AuditLogEntry,
} from '../types';

function resolveApiBaseUrl(): string {
  const configured = (import.meta.env.VITE_API_URL || '').trim();
  if (configured) {
    if (configured.startsWith('/')) {
      return configured.replace(/\/+$/, '');
    }
    const withScheme = /^https?:\/\//i.test(configured) ? configured : `https://${configured}`;
    const trimmed = withScheme.replace(/\/+$/, '');
    return /\/api\/v\d+$/i.test(trimmed) ? trimmed : `${trimmed}/api/v1`;
  }
  return import.meta.env.DEV ? 'http://localhost:8000/api/v1' : '/api/v1';
}

const API_BASE_URL = resolveApiBaseUrl();

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to attach JWT token
apiClient.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('agroflow_token');
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor to handle session expiry via SPA event (no broken hard redirect)
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      const requestUrl = error.config?.url || '';
      if (!requestUrl.includes('/auth/login')) {
        localStorage.removeItem('agroflow_token');
        localStorage.removeItem('agroflow_user');
        window.dispatchEvent(new CustomEvent('agroflow:unauthorized'));
      }
    }
    return Promise.reject(error);
  }
);

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}

export const api = {
  // Auth & Users
  login: async (credentials: { email: string; password: string }): Promise<AuthResponse> => {
    const { data } = await apiClient.post<AuthResponse>('/auth/login', credentials);
    return data;
  },
  register: async (userData: any): Promise<User> => {
    const { data } = await apiClient.post<User>('/auth/register', userData);
    return data;
  },
  getCurrentUser: async (): Promise<User> => {
    const { data } = await apiClient.get<User>('/auth/me');
    return data;
  },
  updateProfile: async (profileData: any): Promise<User> => {
    const { data } = await apiClient.put<User>('/users/profile', profileData);
    return data;
  },
  listUsers: async (): Promise<User[]> => {
    const { data } = await apiClient.get<User[]>('/users/');
    return data;
  },
  toggleUserStatus: async (userId: number, isActive: boolean): Promise<User> => {
    const { data } = await apiClient.patch<User>(`/users/${userId}/status`, { is_active: isActive });
    return data;
  },
  listTechnicians: async (): Promise<TechnicianDirectoryItem[]> => {
    const { data } = await apiClient.get<TechnicianDirectoryItem[]>('/users/technicians');
    return data;
  },
  listAuditLogs: async (params?: { action?: string; entity_type?: string; limit?: number }): Promise<AuditLogEntry[]> => {
    const { data } = await apiClient.get<AuditLogEntry[]>('/users/audit-logs', { params });
    return data;
  },

  // Crop Master Data
  listCrops: async (): Promise<CropCategory[]> => {
    const { data } = await apiClient.get<CropCategory[]>('/crops/');
    return data;
  },
  createCrop: async (crop: Partial<CropCategory>): Promise<CropCategory> => {
    const { data } = await apiClient.post<CropCategory>('/crops/', crop);
    return data;
  },
  updateCrop: async (cropId: number, crop: Partial<CropCategory>): Promise<CropCategory> => {
    const { data } = await apiClient.put<CropCategory>(`/crops/${cropId}`, crop);
    return data;
  },

  // Harvests
  listHarvests: async (params?: { crop?: string; status_filter?: string; farmer_id?: number }): Promise<Harvest[]> => {
    const { data } = await apiClient.get<Harvest[]>('/harvests/', { params });
    return data;
  },
  getHarvest: async (id: number): Promise<Harvest> => {
    const { data } = await apiClient.get<Harvest>(`/harvests/${id}`);
    return data;
  },
  createHarvest: async (harvest: any): Promise<Harvest> => {
    const { data } = await apiClient.post<Harvest>('/harvests/', harvest);
    return data;
  },
  updateHarvest: async (id: number, harvest: any): Promise<Harvest> => {
    const { data } = await apiClient.put<Harvest>(`/harvests/${id}`, harvest);
    return data;
  },
  deleteHarvest: async (id: number): Promise<void> => {
    await apiClient.delete(`/harvests/${id}`);
  },
  reviewHarvest: async (id: number, review: { status: string; rejection_reason?: string }): Promise<Harvest> => {
    const { data } = await apiClient.post<Harvest>(`/harvests/${id}/review`, review);
    return data;
  },
  recordLoss: async (id: number, loss: { loss_quantity: number; loss_reason?: string }): Promise<Harvest> => {
    const { data } = await apiClient.post<Harvest>(`/harvests/${id}/loss`, loss);
    return data;
  },

  // Bookings & Slots
  listSlots: async (params?: { slot_date?: string; only_available?: boolean }): Promise<DeliverySlot[]> => {
    const { data } = await apiClient.get<DeliverySlot[]>('/bookings/slots', { params });
    return data;
  },
  createSlot: async (slot: any): Promise<DeliverySlot> => {
    const { data } = await apiClient.post<DeliverySlot>('/bookings/slots', slot);
    return data;
  },
  updateSlot: async (slotId: number, slot: any): Promise<DeliverySlot> => {
    const { data } = await apiClient.put<DeliverySlot>(`/bookings/slots/${slotId}`, slot);
    return data;
  },
  deleteSlot: async (slotId: number): Promise<void> => {
    await apiClient.delete(`/bookings/slots/${slotId}`);
  },
  listBookings: async (params?: { status_filter?: string }): Promise<Booking[]> => {
    const { data } = await apiClient.get<Booking[]>('/bookings/', { params });
    return data;
  },
  getBooking: async (id: number): Promise<Booking> => {
    const { data } = await apiClient.get<Booking>(`/bookings/${id}`);
    return data;
  },
  createBooking: async (booking: any): Promise<Booking> => {
    const { data } = await apiClient.post<Booking>('/bookings/', booking);
    return data;
  },
  updateBookingStatus: async (
    id: number,
    update: { booking_status: string; cancellation_reason?: string; slot_id?: number; delivery_date?: string }
  ): Promise<Booking> => {
    const { data } = await apiClient.put<Booking>(`/bookings/${id}/status`, update);
    return data;
  },

  // Equipment & Maintenance
  listMachines: async (params?: { status_filter?: string }): Promise<Machine[]> => {
    const { data } = await apiClient.get<Machine[]>('/equipment/', { params });
    return data;
  },
  getMachine: async (id: number): Promise<Machine> => {
    const { data } = await apiClient.get<Machine>(`/equipment/${id}`);
    return data;
  },
  createMachine: async (machine: any): Promise<Machine> => {
    const { data } = await apiClient.post<Machine>('/equipment/', machine);
    return data;
  },
  updateMachine: async (id: number, machine: any): Promise<Machine> => {
    const { data } = await apiClient.put<Machine>(`/equipment/${id}`, machine);
    return data;
  },

  // Maintenance Tasks
  listMaintenanceTasks: async (params?: { status_filter?: string; machine_id?: number }): Promise<MaintenanceTask[]> => {
    const { data } = await apiClient.get<MaintenanceTask[]>('/maintenance/', { params });
    return data;
  },
  reportMaintenanceTask: async (task: any): Promise<MaintenanceTask> => {
    const { data } = await apiClient.post<MaintenanceTask>('/maintenance/', task);
    return data;
  },
  updateMaintenanceTask: async (id: number, update: any): Promise<MaintenanceTask> => {
    const { data } = await apiClient.put<MaintenanceTask>(`/maintenance/${id}`, update);
    return data;
  },
  completeMaintenanceTask: async (
    id: number,
    completion: { repair_action: string; parts_used?: string; cost?: number; cleared_for_operation: boolean }
  ): Promise<MaintenanceTask> => {
    const { data } = await apiClient.post<MaintenanceTask>(`/maintenance/${id}/complete`, completion);
    return data;
  },

  // Processing Schedules
  listSchedules: async (): Promise<ProcessingSchedule[]> => {
    const { data } = await apiClient.get<ProcessingSchedule[]>('/processing/schedules');
    return data;
  },
  getSchedule: async (id: number): Promise<ProcessingSchedule> => {
    const { data } = await apiClient.get<ProcessingSchedule>(`/processing/schedules/${id}`);
    return data;
  },
  autoGenerateSchedule: async (params?: {
    schedule_title?: string;
    target_date?: string;
    prioritize_perishability?: boolean;
  }): Promise<ProcessingSchedule> => {
    const { data } = await apiClient.post<ProcessingSchedule>('/processing/auto-generate', params || {});
    return data;
  },
  simulateSchedule: async (params?: {
    schedule_title?: string;
    target_date?: string;
    prioritize_perishability?: boolean;
  }): Promise<ScheduleSimulation> => {
    const { data } = await apiClient.post<ScheduleSimulation>('/processing/simulate', params || {});
    return data;
  },
  rebalanceSchedule: async (): Promise<RebalanceResult> => {
    const { data } = await apiClient.post<RebalanceResult>('/processing/rebalance');
    return data;
  },
  getScheduleInsights: async (): Promise<ScheduleInsights> => {
    const { data } = await apiClient.get<ScheduleInsights>('/processing/insights');
    return data;
  },
  listScheduleItems: async (params?: { machine_id?: number; status_filter?: string }): Promise<ScheduleItem[]> => {
    const { data } = await apiClient.get<ScheduleItem[]>('/processing/items', { params });
    return data;
  },
  rescheduleItem: async (id: number, update: any): Promise<ScheduleItem> => {
    const { data } = await apiClient.put<ScheduleItem>(`/processing/items/${id}`, update);
    return data;
  },

  // Reports & Dashboard Summary
  getDashboardSummary: async (): Promise<DashboardSummary> => {
    const { data } = await apiClient.get<DashboardSummary>('/reports/dashboard-summary');
    return data;
  },
  getAnalytics: async (params?: { start_date?: string; end_date?: string }): Promise<AnalyticsReport> => {
    const { data } = await apiClient.get<AnalyticsReport>('/reports/analytics', { params });
    return data;
  },
  downloadExportCsv: async (reportType: string = 'summary'): Promise<void> => {
    const response = await apiClient.get('/reports/export/csv', {
      params: { report_type: reportType },
      responseType: 'blob',
    });
    triggerBlobDownload(new Blob([response.data], { type: 'text/csv' }), `agroflow_${reportType}.csv`);
  },
  downloadExportPdf: async (reportType: string = 'summary'): Promise<void> => {
    const response = await apiClient.get('/reports/export/pdf', {
      params: { report_type: reportType },
      responseType: 'blob',
    });
    triggerBlobDownload(new Blob([response.data], { type: 'application/pdf' }), `agroflow_${reportType}.pdf`);
  },

  // Notifications
  getNotificationFeed: async (): Promise<NotificationFeed> => {
    const { data } = await apiClient.get<NotificationFeed>('/notifications/feed');
    return data;
  },
  listNotifications: async (): Promise<Notification[]> => {
    const { data } = await apiClient.get<Notification[]>('/notifications/');
    return data;
  },
  getUnreadNotificationCount: async (): Promise<{ unread_count: number }> => {
    const { data } = await apiClient.get<{ unread_count: number }>('/notifications/unread-count');
    return data;
  },
  markNotificationRead: async (id: number): Promise<void> => {
    await apiClient.put(`/notifications/${id}/read`);
  },
  markAllNotificationsRead: async (): Promise<void> => {
    await apiClient.put('/notifications/mark-all-read');
  },
};
