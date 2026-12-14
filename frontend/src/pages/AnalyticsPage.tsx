import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ToastContext';
import { api } from '../services/api';
import { AnalyticsReport } from '../types';
import { formatINR, formatINNumber, formatQuintals } from '../utils/formatters';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
} from 'recharts';
import {
  Download,
  Calendar,
  FileSpreadsheet,
  FileText,
  TrendingDown,
  TrendingUp,
  RefreshCw,
  Cpu,
  Clock,
  ShieldCheck,
} from 'lucide-react';
import {
  PageHeader,
  SurfaceCard,
  MetricTile,
  INPUT_CLS,
  BTN_PRIMARY,
  BTN_SECONDARY,
} from '../components/ui';

export const AnalyticsPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [analytics, setAnalytics] = useState<AnalyticsReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.getAnalytics({
        start_date: startDate || undefined,
        end_date: endDate || undefined,
      });
      setAnalytics(data);
    } catch (e: any) {
      showToast(e.response?.data?.detail || 'Failed to load analytics.', 'error');
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate, showToast]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics, user?.id]);

  const handleExportCsv = async (type: string) => {
    try {
      await api.downloadExportCsv(type);
      showToast(`Downloaded ${type} CSV report.`, 'success');
    } catch (err: any) {
      showToast(err.response?.data?.detail || 'CSV export failed.', 'error');
    }
  };

  const handleExportPdf = async (type: string) => {
    try {
      await api.downloadExportPdf(type);
      showToast(`Downloaded ${type} PDF report.`, 'success');
    } catch (err: any) {
      showToast(err.response?.data?.detail || 'PDF export failed.', 'error');
    }
  };

  const COLORS = ['#14532D', '#15803D', '#B45309', '#1D4ED8', '#0F766E', '#64756B'];
  const STATUS_COLORS: Record<string, string> = {
    Accepted: '#15803D',
    Submitted: '#1D4ED8',
    'Under Review': '#B45309',
    Rejected: '#B91C1C',
    Scheduled: '#4338CA',
    Delivered: '#0F766E',
    Processed: '#4B5563',
  };

  if (loading || !analytics) {
    return (
      <div className="flex flex-col items-center justify-center py-24 space-y-3">
        <RefreshCw className="w-7 h-7 text-[var(--brand-emerald)] animate-spin" />
        <p className="text-xs font-semibold text-[var(--ink-secondary)] uppercase tracking-wider">
          Aggregating role-scoped analytics...
        </p>
      </div>
    );
  }

  const { kpis, crop_distribution, status_distribution, machine_downtime, slot_utilization, fault_category_distribution } = analytics;
  const isFarmer = user?.role === 'farmer';
  const isMaintenance = user?.role === 'maintenance';
  const isManager = user?.role === 'factory_manager';

  const defaultExportType = isFarmer ? 'harvests' : isMaintenance ? 'maintenance' : 'summary';

  return (
    <div className="space-y-6">
      <PageHeader
        title={isMaintenance ? 'Reliability Analytics' : 'Analytics'}
        subtitle={
          isFarmer
            ? 'Submitted harvest volume, acceptance rate, and recorded post-harvest loss.'
            : isMaintenance
            ? 'Fleet availability, MTTR, repair spend, and fault breakdown categories.'
            : 'Post-harvest loss, machinery downtime, slot utilization, and CSV/PDF reports.'
        }
        actions={
          <>
            <button type="button" onClick={() => handleExportCsv(defaultExportType)} className={BTN_SECONDARY}>
              <FileSpreadsheet className="w-4 h-4 text-[var(--brand-primary)]" aria-hidden="true" />
              <span>Export CSV</span>
            </button>
            <button type="button" onClick={() => handleExportPdf(defaultExportType)} className={BTN_PRIMARY}>
              <FileText className="w-4 h-4" aria-hidden="true" />
              <span>Export PDF</span>
            </button>
          </>
        }
      />

      {/* Date Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 text-sm">
          <Calendar className="w-4 h-4 text-[var(--ink-muted)]" aria-hidden="true" />
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className={`${INPUT_CLS} w-40`}
            aria-label="Analytics start date"
          />
          <span className="text-[var(--ink-muted)] text-xs">to</span>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className={`${INPUT_CLS} w-40`}
            aria-label="Analytics end date"
          />
        </div>
        {(startDate || endDate) && (
          <button
            type="button"
            onClick={() => {
              setStartDate('');
              setEndDate('');
            }}
            className="text-xs text-[var(--brand-primary)] hover:underline font-semibold"
          >
            Reset Dates
          </button>
        )}
      </div>

      {/* Role-Specific KPI Highlights */}
      {isFarmer && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <MetricTile
            label="My Post-Harvest Loss"
            value={`${kpis.post_harvest_loss_pct.toFixed(1)}%`}
            subtext={`${formatINNumber(kpis.measured_loss_kg, 0)} kg of ${formatINNumber(kpis.total_harvest_kg, 0)} kg submitted`}
            icon={TrendingDown}
            accent="danger"
          />
          <MetricTile
            label="Batch Acceptance Rate"
            value={`${kpis.acceptance_rate_pct.toFixed(1)}%`}
            subtext={`${kpis.accepted_harvests} accepted / ${kpis.rejected_harvests} rejected`}
            icon={ShieldCheck}
            accent="emerald"
            highlightSubtext="ok"
          />
          <MetricTile
            label="Confirmed Delivery Volume"
            value={formatQuintals(kpis.total_booked_kg)}
            subtext={`${formatINNumber(kpis.total_booked_kg, 0)} kg · ${kpis.confirmed_bookings} booking(s)`}
            icon={TrendingUp}
            accent="harvest"
          />
        </div>
      )}

      {isMaintenance && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <MetricTile
            label="Fleet Availability"
            value={`${kpis.fleet_uptime_pct.toFixed(1)}%`}
            subtext={`${kpis.available_machines} of ${kpis.total_machines} machines Available`}
            icon={ShieldCheck}
            accent="emerald"
            highlightSubtext="ok"
          />
          <MetricTile
            label="Mean Time To Repair (MTTR)"
            value={`${kpis.mttr_hours.toFixed(1)} hrs`}
            subtext={`Total downtime: ${kpis.total_downtime_hours.toFixed(1)} hrs`}
            icon={Clock}
            accent="cobalt"
          />
          <MetricTile
            label="Total Repair Cost"
            value={formatINR(kpis.total_maintenance_cost)}
            subtext={`${kpis.open_maintenance_tasks} open ticket(s)`}
            icon={Cpu}
            accent="harvest"
          />
        </div>
      )}

      {isManager && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <MetricTile
            label="Measured Post-Harvest Loss"
            value={`${kpis.post_harvest_loss_pct.toFixed(1)}%`}
            subtext={`${formatINNumber(kpis.measured_loss_kg, 0)} kg of ${formatINNumber(kpis.total_harvest_kg, 0)} kg`}
            icon={TrendingDown}
            accent="danger"
          />
          <MetricTile
            label="Total Equipment Downtime"
            value={`${kpis.total_downtime_hours.toFixed(1)} hrs`}
            subtext={`MTTR: ${kpis.mttr_hours.toFixed(1)} hrs • ${kpis.open_maintenance_tasks} open ticket(s)`}
            icon={Cpu}
            accent="harvest"
          />
          <MetricTile
            label="Slot Capacity Utilization"
            value={`${kpis.booking_utilization_pct.toFixed(1)}%`}
            subtext={`Confirmed: ${formatINNumber(kpis.total_booked_kg, 0)} kg (${formatQuintals(kpis.total_booked_kg)})`}
            icon={TrendingUp}
            accent="emerald"
            highlightSubtext="ok"
          />
        </div>
      )}

      {/* Role-Scoped Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {(isFarmer || isManager) && (
          <SurfaceCard
            title="Crop Volume (kg)"
            rightAction={
              <button
                type="button"
                onClick={() => handleExportCsv('harvests')}
                className="text-xs text-[var(--brand-primary)] hover:underline font-semibold inline-flex items-center gap-1"
              >
                <span>CSV</span>
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            }
          >
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={crop_distribution}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2DFD3" />
                  <XAxis dataKey="crop_name" tick={{ fontSize: 11, fill: '#43574C' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#43574C' }} />
                  <Tooltip
                    formatter={(val: any) => [`${formatINNumber(Number(val), 0)} kg (${formatQuintals(Number(val))})`, 'Volume']}
                    contentStyle={{ borderRadius: '10px', fontSize: '12px', border: '1px solid #E2DFD3' }}
                  />
                  <Bar dataKey="quantity_kg" fill="#14532D" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </SurfaceCard>
        )}

        {(isFarmer || isManager) && (
          <SurfaceCard title="Batch Status">
            <div className="h-64 flex items-center justify-center">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={status_distribution}
                    dataKey="count"
                    nameKey="status"
                    cx="50%"
                    cy="50%"
                    innerRadius={45}
                    outerRadius={80}
                    label={(entry: any) => `${entry.status || entry.name}: ${((entry.percent || 0) * 100).toFixed(0)}%`}
                  >
                    {status_distribution.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={STATUS_COLORS[entry.status] || COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ borderRadius: '10px', fontSize: '12px', border: '1px solid #E2DFD3' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </SurfaceCard>
        )}

        {(isMaintenance || isManager) && (
          <SurfaceCard
            title="Downtime by Unit (hrs)"
            rightAction={
              <button
                type="button"
                onClick={() => handleExportCsv('maintenance')}
                className="text-xs text-[var(--brand-primary)] hover:underline font-semibold inline-flex items-center gap-1"
              >
                <span>CSV</span>
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            }
          >
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={machine_downtime}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2DFD3" />
                  <XAxis dataKey="machine_code" tick={{ fontSize: 11, fill: '#43574C' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#43574C' }} />
                  <Tooltip
                    formatter={(val: any) => [`${Number(val).toFixed(1)} hrs`, 'Downtime']}
                    contentStyle={{ borderRadius: '10px', fontSize: '12px', border: '1px solid #E2DFD3' }}
                  />
                  <Bar dataKey="downtime_hours" fill="#B45309" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </SurfaceCard>
        )}

        {isMaintenance && (
          <SurfaceCard title="Fault Categories">
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={fault_category_distribution}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2DFD3" />
                  <XAxis dataKey="category" tick={{ fontSize: 11, fill: '#43574C' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#43574C' }} />
                  <Tooltip contentStyle={{ borderRadius: '10px', fontSize: '12px', border: '1px solid #E2DFD3' }} />
                  <Bar dataKey="count" fill="#1D4ED8" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </SurfaceCard>
        )}

        {isManager && (
          <SurfaceCard title="Slot Utilization (%)">
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={slot_utilization}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2DFD3" />
                  <XAxis dataKey="slot_date" tick={{ fontSize: 10, fill: '#43574C' }} />
                  <YAxis unit="%" tick={{ fontSize: 11, fill: '#43574C' }} />
                  <Tooltip
                    formatter={(val: any) => [`${val}%`, 'Capacity Used']}
                    contentStyle={{ borderRadius: '10px', fontSize: '12px', border: '1px solid #E2DFD3' }}
                  />
                  <Line type="monotone" dataKey="utilization_pct" stroke="#15803D" strokeWidth={2.5} dot={{ r: 4 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </SurfaceCard>
        )}
      </div>
    </div>
  );
};
