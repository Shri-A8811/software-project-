import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { DashboardSummary } from '../types';
import { formatINR, formatINNumber, formatQuintals } from '../utils/formatters';
import {
  Sprout,
  Clock,
  AlertTriangle,
  CalendarCheck,
  Cpu,
  Wrench,
  TrendingUp,
  TrendingDown,
  Plus,
  RefreshCw,
  ChevronRight,
  Layers,
  Activity,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import {
  PageHeader,
  SurfaceCard,
  MetricTile,
  StatusPill,
  BTN_PRIMARY,
  BTN_SECONDARY,
  BTN_DANGER,
} from '../components/ui';

interface DashboardPageProps {
  onNavigateTab: (tab: string) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({ onNavigateTab }) => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState<DashboardSummary | null>(null);

  const loadDashboardData = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.getDashboardSummary();
      setSummary(data);
    } catch (e) {
      console.error('Error fetching dashboard summary:', e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboardData();
  }, [user?.id, loadDashboardData]);

  if (loading || !summary) {
    return (
      <div className="flex flex-col items-center justify-center py-24 space-y-3">
        <RefreshCw className="w-7 h-7 text-[var(--brand-emerald)] animate-spin" />
        <p className="text-xs font-semibold text-[var(--ink-secondary)] uppercase tracking-wider">
          Loading live operational telemetry...
        </p>
      </div>
    );
  }

  const { kpis, recent_harvests, upcoming_bookings, machines_summary, open_tasks, conflict_alerts, recommendations } = summary;
  const isFarmer = user?.role === 'farmer';
  const isManager = user?.role === 'factory_manager';
  const isMaintenance = user?.role === 'maintenance';

  const firstName = user?.full_name?.split(' ')[0] || 'Back';
  const headerSubtitle = isFarmer
    ? 'Track harvest approvals, reserved delivery slots, and batch processing.'
    : isManager
    ? 'Monitor plant intake, active schedule conflicts, and machinery status.'
    : 'Track open fault tickets, fleet uptime, and pending repair clearances.';

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome, ${firstName}`}
        subtitle={headerSubtitle}
        actions={
          <>
            {isFarmer && (
              <>
                <button type="button" onClick={() => onNavigateTab('harvests')} className={BTN_PRIMARY}>
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>Submit Harvest</span>
                </button>
                <button type="button" onClick={() => onNavigateTab('bookings')} className={BTN_SECONDARY}>
                  <CalendarCheck className="w-4 h-4 text-[var(--brand-primary)]" aria-hidden="true" />
                  <span>Book Delivery</span>
                </button>
              </>
            )}
            {isManager && (
              <>
                <button type="button" onClick={() => onNavigateTab('scheduling')} className={BTN_PRIMARY}>
                  <Layers className="w-4 h-4" aria-hidden="true" />
                  <span>Open Scheduler</span>
                </button>
                <button type="button" onClick={() => onNavigateTab('analytics')} className={BTN_SECONDARY}>
                  <TrendingUp className="w-4 h-4 text-[var(--brand-primary)]" aria-hidden="true" />
                  <span>Reports</span>
                </button>
              </>
            )}
            {isMaintenance && (
              <>
                <button type="button" onClick={() => onNavigateTab('maintenance')} className={BTN_PRIMARY}>
                  <Wrench className="w-4 h-4" aria-hidden="true" />
                  <span>Work Queue</span>
                </button>
                <button type="button" onClick={() => onNavigateTab('machine_slots')} className={BTN_SECONDARY}>
                  <Activity className="w-4 h-4 text-[var(--brand-cobalt)]" aria-hidden="true" />
                  <span>Machine Load</span>
                </button>
              </>
            )}
          </>
        }
      />

      {/* Operational Recommendations Strip */}
      {recommendations.length > 0 && (
        <div className="px-4 py-3 rounded-xl bg-emerald-50/70 border border-emerald-200 flex items-start gap-2.5">
          <Sparkles className="w-4 h-4 text-emerald-800 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-1 text-xs text-emerald-950">
            {recommendations.map((rec, idx) => (
              <p key={idx} className="text-[13px] font-medium text-emerald-950/90 flex items-center gap-2">
                {idx === 0 && (
                  <span className="px-1.5 py-0.5 rounded bg-emerald-800 text-white text-[10px] font-bold uppercase tracking-wider shrink-0">
                    Advisory
                  </span>
                )}
                <span>{rec}</span>
              </p>
            ))}
          </div>
        </div>
      )}

      {/* FARMER VIEW */}
      {isFarmer && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <MetricTile
              label="Harvests"
              value={kpis.total_harvests}
              subtext={`${formatINNumber(kpis.total_harvest_kg, 0)} kg (${formatQuintals(kpis.total_harvest_kg)}) • ${kpis.acceptance_rate_pct}% accepted`}
              icon={Sprout}
              accent="emerald"
              highlightSubtext="ok"
            />
            <MetricTile
              label="Bookings"
              value={kpis.confirmed_bookings}
              subtext={`${formatINNumber(kpis.total_booked_kg, 0)} kg (${formatQuintals(kpis.total_booked_kg)}) reserved`}
              icon={CalendarCheck}
              accent="harvest"
              highlightSubtext="warn"
            />
            <MetricTile
              label="Pipeline"
              value={`${kpis.completed_jobs} / ${kpis.total_jobs}`}
              subtext={kpis.delayed_jobs > 0 ? `${kpis.delayed_jobs} delayed` : 'On schedule'}
              icon={Activity}
              accent="cobalt"
              highlightSubtext={kpis.delayed_jobs > 0 ? 'danger' : 'neutral'}
            />
            <MetricTile
              label="Recorded Loss"
              value={`${formatINNumber(kpis.measured_loss_kg, 0)} kg`}
              subtext={`${kpis.post_harvest_loss_pct}% loss rate`}
              icon={TrendingDown}
              accent="danger"
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8">
              <SurfaceCard
                title="Recent Harvests"
                noPadding
                rightAction={
                  <button
                    type="button"
                    onClick={() => onNavigateTab('harvests')}
                    className="text-xs text-[var(--brand-primary)] hover:underline font-semibold inline-flex items-center gap-1"
                  >
                    <span>View All</span>
                    <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                }
              >
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="bg-[var(--surface-canvas)] border-b border-[var(--border-subtle)] text-[11px] text-[var(--ink-secondary)] font-semibold uppercase tracking-wider">
                        <th className="py-3 px-4">Batch</th>
                        <th className="py-3 px-4">Crop</th>
                        <th className="py-3 px-4">Quantity</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4">Expected Delivery</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)]">
                      {recent_harvests.map((h) => (
                        <tr key={h.id} className="hover:bg-[var(--surface-canvas)]/70">
                          <td className="py-3 px-4 font-semibold tabular-data text-[var(--ink-primary)]">{h.harvest_code}</td>
                          <td className="py-3 px-4 font-medium text-[var(--ink-primary)]">{h.crop_name}</td>
                          <td className="py-3 px-4 tabular-data text-[var(--ink-secondary)]">
                            {formatINNumber(h.quantity, 1)} {h.unit}
                          </td>
                          <td className="py-3 px-4">
                            <StatusPill status={h.status} />
                          </td>
                          <td className="py-3 px-4 tabular-data text-[var(--ink-secondary)]">{h.expected_delivery_date}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </SurfaceCard>
            </div>

            <div className="lg:col-span-4">
              <SurfaceCard
                title="Upcoming Deliveries"
                rightAction={
                  <button
                    type="button"
                    onClick={() => onNavigateTab('bookings')}
                    className="text-xs text-[var(--brand-primary)] hover:underline font-semibold"
                  >
                    Manage
                  </button>
                }
              >
                <div className="space-y-3">
                  {upcoming_bookings.length === 0 ? (
                    <p className="text-xs text-[var(--ink-muted)] py-6 text-center">No active bookings yet.</p>
                  ) : (
                    upcoming_bookings.map((b) => (
                      <div key={b.id} className="p-3.5 rounded-xl bg-[var(--surface-canvas)] border border-[var(--border-subtle)]">
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="font-bold tabular-data text-[var(--ink-primary)]">{b.booking_code}</span>
                          <span className="tabular-data text-emerald-800 font-semibold">
                            {formatINNumber(b.quantity_booked, 0)} kg
                          </span>
                        </div>
                        <p className="text-sm font-medium text-[var(--ink-primary)] truncate">{b.crop_name}</p>
                        <div className="flex items-center gap-1.5 text-xs text-[var(--ink-secondary)] mt-1.5 tabular-data">
                          <Clock className="w-3.5 h-3.5 text-[var(--ink-muted)]" aria-hidden="true" />
                          <span>
                            {b.delivery_date} ({b.slot_window})
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </SurfaceCard>
            </div>
          </div>
        </>
      )}

      {/* FACTORY MANAGER VIEW */}
      {isManager && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <MetricTile
              label="Plant Intake"
              value={formatQuintals(kpis.total_harvest_kg)}
              subtext={`${formatINNumber(kpis.total_harvest_kg, 0)} kg • ${kpis.acceptance_rate_pct}% accepted`}
              icon={Sprout}
              accent="emerald"
              highlightSubtext="ok"
            />
            <MetricTile
              label="Bookings"
              value={kpis.total_bookings}
              subtext={`${kpis.booking_utilization_pct}% slot usage`}
              icon={CalendarCheck}
              accent="harvest"
              highlightSubtext="warn"
            />
            <MetricTile
              label="Machinery"
              value={`${kpis.available_machines} / ${kpis.total_machines}`}
              subtext={kpis.breakdown_machines ? `${kpis.breakdown_machines} down` : 'All online'}
              icon={Cpu}
              accent="cobalt"
              highlightSubtext={kpis.breakdown_machines ? 'danger' : 'ok'}
            />
            <MetricTile
              label="Recorded Loss"
              value={`${formatINNumber(kpis.measured_loss_kg, 0)} kg`}
              subtext={`${kpis.post_harvest_loss_pct}% loss rate`}
              icon={TrendingDown}
              accent="danger"
            />
          </div>

          {conflict_alerts.length > 0 && (
            <div className="p-4 sm:p-5 rounded-2xl bg-red-50 border border-red-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-red-700 text-white flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-4 h-4" aria-hidden="true" />
                </div>
                <div>
                  <h4 className="font-bold text-sm text-red-950">
                    Schedule Conflict Alert ({conflict_alerts.length} Job{conflict_alerts.length === 1 ? '' : 's'} Impacted)
                  </h4>
                  <p className="text-xs text-red-800 mt-0.5">{conflict_alerts[0].conflict_reason}</p>
                </div>
              </div>
              <button type="button" onClick={() => onNavigateTab('scheduling')} className={BTN_DANGER}>
                Rebalance Schedule
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8">
              <SurfaceCard
                title="Recent Harvests"
                noPadding
                rightAction={
                  <button
                    type="button"
                    onClick={() => onNavigateTab('harvests')}
                    className="text-xs text-[var(--brand-primary)] hover:underline font-semibold inline-flex items-center gap-1"
                  >
                    <span>View All</span>
                    <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                }
              >
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="bg-[var(--surface-canvas)] border-b border-[var(--border-subtle)] text-[11px] text-[var(--ink-secondary)] font-semibold uppercase tracking-wider">
                        <th className="py-3 px-4">Batch</th>
                        <th className="py-3 px-4">Crop</th>
                        <th className="py-3 px-4">Quantity</th>
                        <th className="py-3 px-4">Grade</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4">Delivery</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)]">
                      {recent_harvests.map((h) => (
                        <tr key={h.id} className="hover:bg-[var(--surface-canvas)]/70">
                          <td className="py-3 px-4 font-semibold tabular-data text-[var(--ink-primary)]">{h.harvest_code}</td>
                          <td className="py-3 px-4 font-medium text-[var(--ink-primary)]">{h.crop_name}</td>
                          <td className="py-3 px-4 tabular-data text-[var(--ink-secondary)]">
                            {formatINNumber(h.quantity, 1)} {h.unit}
                          </td>
                          <td className="py-3 px-4 text-xs font-medium text-[var(--ink-secondary)]">{h.quality_grade}</td>
                          <td className="py-3 px-4">
                            <StatusPill status={h.status} />
                          </td>
                          <td className="py-3 px-4 tabular-data text-[var(--ink-secondary)]">{h.expected_delivery_date}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </SurfaceCard>
            </div>

            <div className="lg:col-span-4 space-y-6">
              <SurfaceCard
                title="Upcoming Deliveries"
                rightAction={
                  <button
                    type="button"
                    onClick={() => onNavigateTab('bookings')}
                    className="text-xs text-[var(--brand-primary)] hover:underline font-semibold"
                  >
                    Manage
                  </button>
                }
              >
                <div className="space-y-3">
                  {upcoming_bookings.slice(0, 3).map((b) => (
                    <div key={b.id} className="p-3 rounded-xl bg-[var(--surface-canvas)] border border-[var(--border-subtle)]">
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="font-bold tabular-data text-[var(--ink-primary)]">{b.booking_code}</span>
                        <span className="tabular-data text-emerald-800 font-semibold">
                          {formatINNumber(b.quantity_booked, 0)} kg
                        </span>
                      </div>
                      <p className="text-sm font-medium text-[var(--ink-primary)] truncate">{b.crop_name}</p>
                      <p className="text-xs text-[var(--ink-secondary)] tabular-data mt-1">
                        {b.delivery_date} ({b.slot_window})
                      </p>
                    </div>
                  ))}
                </div>
              </SurfaceCard>

              <SurfaceCard
                title="Equipment Matrix"
                rightAction={
                  <button
                    type="button"
                    onClick={() => onNavigateTab('equipment')}
                    className="text-xs text-[var(--brand-primary)] hover:underline font-semibold"
                  >
                    Inspect
                  </button>
                }
              >
                <div className="space-y-2">
                  {machines_summary.map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[var(--surface-canvas)] border border-[var(--border-subtle)]"
                    >
                      <span className="text-xs font-semibold text-[var(--ink-primary)] truncate">{m.name}</span>
                      <StatusPill status={m.status} />
                    </div>
                  ))}
                </div>
              </SurfaceCard>
            </div>
          </div>
        </>
      )}

      {/* MAINTENANCE TEAM VIEW */}
      {isMaintenance && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <MetricTile
              label="Fleet Uptime"
              value={`${kpis.fleet_uptime_pct}%`}
              subtext={`${kpis.available_machines} of ${kpis.total_machines} online`}
              icon={ShieldCheck}
              accent="emerald"
              highlightSubtext="ok"
            />
            <MetricTile
              label="Open Tickets"
              value={kpis.open_maintenance_tasks}
              subtext={`${kpis.breakdown_machines} breakdown • ${kpis.maintenance_machines} active`}
              icon={AlertTriangle}
              accent="danger"
              highlightSubtext={kpis.open_maintenance_tasks > 0 ? 'danger' : 'ok'}
            />
            <MetricTile
              label="MTTR"
              value={`${kpis.mttr_hours} hrs`}
              subtext={`${kpis.total_downtime_hours} hrs total downtime`}
              icon={Clock}
              accent="cobalt"
            />
            <MetricTile
              label="Repair Spend"
              value={formatINR(kpis.total_maintenance_cost)}
              subtext="Parts & labor"
              icon={Wrench}
              accent="harvest"
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8">
              <SurfaceCard
                title="Maintenance Work Queue"
                rightAction={
                  <button
                    type="button"
                    onClick={() => onNavigateTab('maintenance')}
                    className="text-xs text-[var(--brand-primary)] hover:underline font-semibold inline-flex items-center gap-1"
                  >
                    <span>Open Hub</span>
                    <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                }
              >
                {open_tasks.length === 0 ? (
                  <p className="text-sm text-[var(--ink-muted)] py-8 text-center">
                    No open maintenance tickets. All lines operational.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {open_tasks.map((t) => (
                      <div
                        key={t.id}
                        className="p-4 rounded-xl bg-[var(--surface-canvas)] border border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-xs tabular-data text-[var(--ink-primary)]">{t.task_code}</span>
                            <StatusPill status={t.priority} />
                            <span className="text-xs font-medium text-[var(--ink-secondary)]">{t.fault_category}</span>
                          </div>
                          <p className="text-sm font-semibold text-[var(--ink-primary)]">{t.machine_name}</p>
                          <p className="text-xs text-[var(--ink-secondary)]">{t.issue_description}</p>
                        </div>
                        <StatusPill status={t.status} />
                      </div>
                    ))}
                  </div>
                )}
              </SurfaceCard>
            </div>

            <div className="lg:col-span-4">
              <SurfaceCard
                title="Equipment Health Matrix"
                rightAction={
                  <button
                    type="button"
                    onClick={() => onNavigateTab('equipment')}
                    className="text-xs text-[var(--brand-primary)] hover:underline font-semibold"
                  >
                    Inspect
                  </button>
                }
              >
                <div className="space-y-2.5">
                  {machines_summary.map((m) => (
                    <div
                      key={m.id}
                      className="p-3 rounded-xl bg-[var(--surface-canvas)] border border-[var(--border-subtle)] space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[var(--ink-primary)] truncate">{m.name}</span>
                        <StatusPill status={m.status} />
                      </div>
                      <p className="text-[11px] tabular-data text-[var(--ink-secondary)]">
                        Window: {m.operating_window}
                        {m.next_scheduled_maintenance_date ? ` • Next PM: ${m.next_scheduled_maintenance_date}` : ''}
                      </p>
                    </div>
                  ))}
                </div>
              </SurfaceCard>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
