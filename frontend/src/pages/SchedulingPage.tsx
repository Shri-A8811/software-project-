import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ToastContext';
import { api } from '../services/api';
import { formatINDateTime, formatINTime, formatINNumber } from '../utils/formatters';
import {
  ProcessingSchedule,
  ScheduleItem,
  Machine,
  ScheduleInsights,
  ScheduleSimulation,
} from '../types';
import {
  Sparkles,
  AlertTriangle,
  Cpu,
  RefreshCw,
  Info,
  Activity,
  Eye,
  LayoutGrid,
  List,
  Clock,
  Layers,
  ShieldAlert,
} from 'lucide-react';
import {
  PageHeader,
  SurfaceCard,
  MetricTile,
  StatusPill,
  ModalShell,
  EmptyState,
  RuleStrip,
  INPUT_CLS,
  SELECT_CLS,
  LABEL_CLS,
  BTN_PRIMARY,
  BTN_SECONDARY,
} from '../components/ui';

const AXIS_START_MIN = 6 * 60; // 06:00
const AXIS_END_MIN = 20 * 60; // 20:00
const AXIS_SPAN_MIN = AXIS_END_MIN - AXIS_START_MIN; // 840 min
const AXIS_TICKS = ['06:00', '08:00', '10:00', '12:00', '14:00', '16:00', '18:00', '20:00'];

function hhmmToMinutes(val?: string, fallback: number = 8 * 60): number {
  if (!val || !val.includes(':')) return fallback;
  const [h, m] = val.split(':').map((n) => parseInt(n, 10));
  if (Number.isNaN(h) || Number.isNaN(m)) return fallback;
  return h * 60 + m;
}

function isoToDayMinutes(iso: string): number {
  const d = new Date(iso);
  return d.getHours() * 60 + d.getMinutes();
}

function computeTrackPct(startMin: number, endMin: number) {
  const clampedStart = Math.max(AXIS_START_MIN, Math.min(AXIS_END_MIN, startMin));
  const clampedEnd = Math.max(clampedStart + 25, Math.min(AXIS_END_MIN, endMin));
  const left = ((clampedStart - AXIS_START_MIN) / AXIS_SPAN_MIN) * 100;
  const width = Math.max(6, ((clampedEnd - clampedStart) / AXIS_SPAN_MIN) * 100);
  return { leftPct: left, widthPct: Math.min(100 - left, width) };
}

export const SchedulingPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [schedules, setSchedules] = useState<ProcessingSchedule[]>([]);
  const [items, setItems] = useState<ScheduleItem[]>([]);
  const [machines, setMachines] = useState<Machine[]>([]);
  const [insights, setInsights] = useState<ScheduleInsights | null>(null);
  const [simulation, setSimulation] = useState<ScheduleSimulation | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [rebalancing, setRebalancing] = useState(false);
  const [viewMode, setViewMode] = useState<'gantt' | 'table'>('gantt');
  const [selectedGanttDate, setSelectedGanttDate] = useState<string>('');

  // Reschedule Modal
  const [selectedItem, setSelectedItem] = useState<ScheduleItem | null>(null);
  const [targetMachineId, setTargetMachineId] = useState<string>('');
  const [newStartTime, setNewStartTime] = useState<string>('');
  const [jobStatus, setJobStatus] = useState<string>('Scheduled');
  const [rescheduleError, setRescheduleError] = useState<string | null>(null);

  const isManager = user?.role === 'factory_manager';
  const isFarmer = user?.role === 'farmer';
  const isMaintenance = user?.role === 'maintenance';

  const loadSchedulingData = useCallback(async () => {
    setLoading(true);
    try {
      if (isManager) {
        const [sList, iList, mList, ins] = await Promise.all([
          api.listSchedules(),
          api.listScheduleItems(),
          api.listMachines(),
          api.getScheduleInsights(),
        ]);
        setSchedules(sList);
        setItems(iList);
        setMachines(mList);
        setInsights(ins);
      } else if (isMaintenance) {
        const [iList, mList] = await Promise.all([api.listScheduleItems(), api.listMachines()]);
        setItems(iList);
        setMachines(mList);
      } else {
        const iList = await api.listScheduleItems();
        setItems(iList);
      }
    } catch (e: any) {
      showToast(e.response?.data?.detail || 'Failed to load scheduling data.', 'error');
    } finally {
      setLoading(false);
    }
  }, [isManager, isMaintenance, showToast]);

  useEffect(() => {
    loadSchedulingData();
  }, [loadSchedulingData]);

  const uniqueDates = useMemo(() => {
    const dates = Array.from(new Set(items.map((it) => it.start_time.slice(0, 10)))).sort();
    return dates;
  }, [items]);

  const activeGanttDate =
    selectedGanttDate && uniqueDates.includes(selectedGanttDate) ? selectedGanttDate : uniqueDates[0] || '';

  const handleRunOptimizer = async () => {
    setGenerating(true);
    try {
      const created = await api.autoGenerateSchedule({
        schedule_title: `Run ${new Date().toLocaleDateString('en-IN', { month: 'short', day: 'numeric' })} Dynamic Schedule`,
      });
      showToast(`Generated ${created.schedule_code} with ${created.items.length} job(s).`, 'success');
      setSimulation(null);
      loadSchedulingData();
    } catch (err: any) {
      showToast(
        err.response?.data?.detail || 'Schedule generation failed. Ensure there are pending confirmed bookings.',
        'warning'
      );
    } finally {
      setGenerating(false);
    }
  };

  const handleSimulate = async () => {
    try {
      const sim = await api.simulateSchedule({});
      setSimulation(sim);
      if (sim.pending_bookings_count === 0) {
        showToast('No pending unscheduled bookings available to simulate.', 'info');
      }
    } catch (err: any) {
      showToast(err.response?.data?.detail || 'Simulation failed.', 'error');
    }
  };

  const handleRebalance = async () => {
    setRebalancing(true);
    try {
      const res = await api.rebalanceSchedule();
      showToast(res.message, res.remaining_conflicts > 0 ? 'warning' : 'success');
      loadSchedulingData();
    } catch (err: any) {
      showToast(err.response?.data?.detail || 'Conflict rebalance failed.', 'error');
    } finally {
      setRebalancing(false);
    }
  };

  const openRescheduleModal = (item: ScheduleItem) => {
    setSelectedItem(item);
    setTargetMachineId(item.machine_id?.toString() || '');
    setNewStartTime(item.start_time ? item.start_time.slice(0, 16) : '');
    setJobStatus(item.status);
    setRescheduleError(null);
  };

  const handleReschedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedItem) return;
    setRescheduleError(null);

    try {
      await api.rescheduleItem(selectedItem.id, {
        machine_id: targetMachineId ? parseInt(targetMachineId) : undefined,
        start_time: newStartTime || undefined,
        status: jobStatus,
      });
      showToast(`Updated processing job #${selectedItem.id}.`, 'success');
      setSelectedItem(null);
      loadSchedulingData();
    } catch (err: any) {
      setRescheduleError(err.response?.data?.detail || 'Rescheduling collision detected.');
    }
  };

  // FARMER PROCESSING TRACKER VIEW
  if (isFarmer) {
    const farmerSteps = ['Scheduled', 'In Progress', 'Completed'];
    return (
      <div className="space-y-6">
        <PageHeader
          title="Processing Tracker"
          subtitle="Live processing windows, wait times, and spoilage risk for your booked deliveries."
        />

        {loading ? (
          <SurfaceCard>
            <p className="py-12 text-center text-sm text-[var(--ink-muted)]">Loading your processing tracker...</p>
          </SurfaceCard>
        ) : items.length === 0 ? (
          <SurfaceCard>
            <EmptyState
              icon={Activity}
              title="No queued batches yet"
              description="Once your accepted harvest is booked into a delivery slot and scheduled by the factory, its processing window will appear here."
            />
          </SurfaceCard>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {items.map((job) => {
              const currentIdx = job.status === 'Completed' ? 2 : job.status === 'In Progress' ? 1 : 0;
              return (
                <SurfaceCard key={job.id}>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="text-xs font-bold tabular-data text-[var(--ink-muted)]">
                        {job.booking?.booking_code}
                      </span>
                      <h3 className="text-base font-bold text-[var(--ink-primary)] mt-0.5">
                        {job.booking?.harvest?.crop_name || 'Produce Batch'}
                      </h3>
                      <p className="text-xs text-[var(--ink-secondary)] tabular-data mt-0.5">
                        {job.booking ? formatINNumber(job.booking.quantity_booked, 0) : 0} kg • Est.{' '}
                        {job.estimated_duration_minutes} mins
                      </p>
                    </div>
                    <StatusPill status={job.status} />
                  </div>

                  {/* Stepper */}
                  <div className="mt-4 pt-4 border-t border-[var(--border-subtle)] grid grid-cols-3 gap-2">
                    {farmerSteps.map((st, idx) => {
                      const active = currentIdx >= idx && job.status !== 'Delayed' && job.status !== 'Cancelled';
                      return (
                        <div key={st}>
                          <div className={`h-1.5 rounded-full mb-1.5 ${active ? 'bg-emerald-700' : 'bg-[var(--surface-subtle)]'}`} />
                          <span className={`text-[11px] font-semibold ${active ? 'text-[var(--ink-primary)]' : 'text-[var(--ink-muted)]'}`}>
                            {st}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 text-[var(--ink-secondary)] tabular-data">
                      <Clock className="w-3.5 h-3.5 text-[var(--ink-muted)]" aria-hidden="true" />
                      {formatINDateTime(job.start_time)} — {formatINTime(job.end_time)}
                    </span>
                    <StatusPill
                      status={job.spoilage_risk_level}
                      label={`Risk: ${job.spoilage_risk_level} (${job.predicted_spoilage_pct}%)`}
                    />
                  </div>
                </SurfaceCard>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // MAINTENANCE TEAM MACHINE LOAD VIEW (Zero farmer PII)
  if (isMaintenance) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Machine Load & Maintenance Windows"
          subtitle="Occupied processing commitments per unit to plan preventive maintenance safely."
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {machines.map((m) => {
            const mItems = items.filter(
              (it) => it.machine_id === m.id && it.status !== 'Completed' && it.status !== 'Cancelled'
            );
            return (
              <SurfaceCard key={m.id}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="text-[11px] font-bold tabular-data text-[var(--ink-muted)] uppercase">
                      {m.machine_code}
                    </span>
                    <h3 className="font-bold text-base text-[var(--ink-primary)]">{m.name}</h3>
                    <p className="text-xs text-[var(--ink-secondary)] tabular-data mt-0.5">
                      Shift: {m.operating_window_start}–{m.operating_window_end} • Next PM:{' '}
                      {m.next_scheduled_maintenance_date || 'Unscheduled'}
                    </p>
                  </div>
                  <StatusPill status={m.status} />
                </div>

                <div className="mt-4 pt-3 border-t border-[var(--border-subtle)]">
                  {mItems.length === 0 ? (
                    <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 text-xs font-medium text-emerald-900">
                      No active jobs queued — clear window for preventive maintenance.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {mItems.map((it) => (
                        <div
                          key={it.id}
                          className="p-2.5 rounded-xl bg-[var(--surface-canvas)] border border-[var(--border-subtle)] text-xs flex items-center justify-between gap-2"
                        >
                          <div className="flex items-center gap-2 tabular-data text-[var(--ink-primary)]">
                            <Clock className="w-3.5 h-3.5 text-[var(--ink-muted)]" aria-hidden="true" />
                            <span>
                              {formatINDateTime(it.start_time)} ({it.estimated_duration_minutes}m)
                            </span>
                          </div>
                          <StatusPill status={it.status} />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </SurfaceCard>
            );
          })}
        </div>
      </div>
    );
  }

  // FACTORY MANAGER FULL SCHEDULER & HORIZONTAL GANTT TIMELINE
  const conflictItems = items.filter((i) => i.conflict_detected);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Processing Schedule"
        subtitle="Shift-aware machine scheduling prioritizing perishable batches and minimizing dock waits."
        actions={
          <>
            {conflictItems.length > 0 && (
              <button
                type="button"
                onClick={handleRebalance}
                disabled={rebalancing}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-700 hover:bg-amber-800 text-white text-sm font-semibold shadow-xs disabled:opacity-50"
              >
                <RefreshCw className={`w-4 h-4 ${rebalancing ? 'animate-spin' : ''}`} aria-hidden="true" />
                <span>{rebalancing ? 'Rebalancing...' : `Rebalance (${conflictItems.length})`}</span>
              </button>
            )}
            <button type="button" onClick={handleSimulate} className={BTN_SECONDARY}>
              <Eye className="w-4 h-4 text-[var(--brand-primary)]" aria-hidden="true" />
              <span>Simulate</span>
            </button>
            <button type="button" onClick={handleRunOptimizer} disabled={generating} className={BTN_PRIMARY}>
              <Sparkles className="w-4 h-4" aria-hidden="true" />
              <span>{generating ? 'Optimizing...' : 'Run Engine'}</span>
            </button>
          </>
        }
      />

      {/* Telemetry KPI Strip */}
      {insights && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <MetricTile
            label="Queued Jobs"
            value={insights.total_active_jobs}
            subtext={`${schedules.length} schedule runs`}
            icon={Layers}
            accent="emerald"
          />
          <MetricTile
            label="Avg Dock Wait"
            value={`${insights.avg_waiting_minutes} min`}
            subtext="Dock to line"
            icon={Clock}
            accent="cobalt"
          />
          <MetricTile
            label="Spoilage Exposure"
            value={`${insights.total_predicted_spoilage_kg} kg`}
            subtext={`${insights.high_risk_jobs} high-risk`}
            icon={AlertTriangle}
            accent="harvest"
            highlightSubtext={insights.high_risk_jobs > 0 ? 'warn' : 'neutral'}
          />
          <MetricTile
            label="Bottlenecks"
            value={insights.bottleneck_machines.length}
            subtext={
              insights.bottleneck_machines.length > 0
                ? insights.bottleneck_machines.join(', ')
                : 'Balanced'
            }
            icon={ShieldAlert}
            accent={insights.bottleneck_machines.length > 0 ? 'danger' : 'emerald'}
            highlightSubtext={insights.bottleneck_machines.length > 0 ? 'danger' : 'ok'}
          />
        </div>
      )}

      <RuleStrip
        icon={Info}
        label="Scheduler Rules"
        items={[
          'Delivery arrival times',
          'Per-machine shift windows',
          '15m sanitization buffer',
          'Shelf-life priority',
          'Excludes down machines',
        ]}
      />

      {/* Actionable Conflict Banner */}
      {conflictItems.length > 0 && (
        <div className="p-4 sm:p-5 rounded-2xl bg-amber-50 border border-amber-200 space-y-3">
          <div className="flex items-center gap-2 text-amber-950 font-bold text-sm">
            <AlertTriangle className="w-4 h-4 text-amber-700" aria-hidden="true" />
            <span>
              Actionable Conflict Notice ({conflictItems.length} Job{conflictItems.length === 1 ? '' : 's'} Affected)
            </span>
          </div>
          <div className="space-y-2">
            {conflictItems.map((item) => (
              <div
                key={item.id}
                className="p-3 bg-white rounded-xl border border-amber-200 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div>
                  <span className="font-bold tabular-data text-[var(--ink-primary)]">
                    {item.booking?.booking_code}:{' '}
                  </span>
                  <span className="text-[var(--ink-secondary)]">{item.conflict_reason}</span>
                </div>
                <button
                  type="button"
                  onClick={() => openRescheduleModal(item)}
                  className="px-3 py-1.5 rounded-lg bg-amber-700 hover:bg-amber-800 text-white font-semibold text-xs whitespace-nowrap self-start sm:self-auto"
                >
                  Reassign Manually
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* View Switcher & Date Selector */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {viewMode === 'gantt' && uniqueDates.length > 0 && (
            <>
              <span className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-secondary)] mr-1">
                Schedule Day:
              </span>
              {uniqueDates.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setSelectedGanttDate(d)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold tabular-data border transition-colors ${
                    activeGanttDate === d
                      ? 'bg-[var(--brand-primary)] text-white border-[var(--brand-primary)]'
                      : 'bg-[var(--surface-paper)] text-[var(--ink-secondary)] border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  {d}
                </button>
              ))}
            </>
          )}
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--surface-paper)] border border-[var(--border-subtle)] self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setViewMode('gantt')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors ${
              viewMode === 'gantt'
                ? 'bg-[var(--surface-rail)] text-white'
                : 'text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)]'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Horizontal Gantt</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('table')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors ${
              viewMode === 'table'
                ? 'bg-[var(--surface-rail)] text-white'
                : 'text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)]'
            }`}
          >
            <List className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Jobs Table ({items.length})</span>
          </button>
        </div>
      </div>

      {/* TRUE HORIZONTAL TIME-AXIS GANTT */}
      {viewMode === 'gantt' && (
        <SurfaceCard
          title="Line Allocation (06:00 – 20:00)"
          subtitle={
            activeGanttDate
              ? `${activeGanttDate} · Click any job bar to reassign or update status`
              : 'Run the engine to generate machine allocations.'
          }
          noPadding
        >
          <div className="overflow-x-auto">
            <div className="min-w-[880px]">
              {/* Time Axis Header */}
              <div className="grid grid-cols-12 border-b border-[var(--border-subtle)] bg-[var(--surface-canvas)]">
                <div className="col-span-4 px-4 py-2.5 text-[11px] font-bold uppercase tracking-wider text-[var(--ink-secondary)] border-r border-[var(--border-subtle)]">
                  Machinery &amp; Shift Window
                </div>
                <div className="col-span-8 relative h-9">
                  {AXIS_TICKS.map((tick, idx) => {
                    const pct = (idx / (AXIS_TICKS.length - 1)) * 100;
                    return (
                      <div
                        key={tick}
                        style={{ left: `${pct}%` }}
                        className="absolute top-0 bottom-0 flex items-center -translate-x-1/2 first:translate-x-1 last:-translate-x-full"
                      >
                        <span className="text-[11px] tabular-data font-semibold text-[var(--ink-secondary)]">{tick}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Machine Rows */}
              <div className="divide-y divide-[var(--border-subtle)]">
                {machines.map((machine) => {
                  const util = insights?.machine_utilization.find((u) => u.machine_id === machine.id);
                  const dayJobs = items.filter(
                    (it) =>
                      it.machine_id === machine.id &&
                      (!activeGanttDate || it.start_time.slice(0, 10) === activeGanttDate)
                  );
                  const winStartMin = hhmmToMinutes(machine.operating_window_start, 8 * 60);
                  const winEndMin = hhmmToMinutes(machine.operating_window_end, 18 * 60);
                  const preShiftPct = Math.max(0, ((winStartMin - AXIS_START_MIN) / AXIS_SPAN_MIN) * 100);
                  const postShiftPct = Math.max(0, ((AXIS_END_MIN - winEndMin) / AXIS_SPAN_MIN) * 100);

                  return (
                    <div key={machine.id} className="grid grid-cols-12 items-stretch min-h-[82px]">
                      {/* Pinned Machine Info Column */}
                      <div className="col-span-4 px-4 py-3 border-r border-[var(--border-subtle)] flex flex-col justify-between gap-2 bg-white">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <span className="text-[10px] font-bold tabular-data text-[var(--ink-muted)] uppercase">
                              {machine.machine_code}
                            </span>
                            <h4 className="text-xs font-bold text-[var(--ink-primary)] truncate">{machine.name}</h4>
                          </div>
                          <StatusPill status={machine.status} />
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-[var(--ink-secondary)] tabular-data">
                          <span>
                            Shift {machine.operating_window_start}–{machine.operating_window_end}
                          </span>
                          <span className="font-semibold">
                            Load: {util ? `${util.utilization_pct}%` : '0%'}
                            {util?.is_bottleneck ? ' (Bottleneck)' : ''}
                          </span>
                        </div>
                      </div>

                      {/* Horizontal Time Track */}
                      <div className="col-span-8 relative py-3 px-1 bg-[var(--surface-paper)] flex items-center">
                        {/* Vertical Hour Gridlines */}
                        {AXIS_TICKS.map((tick, idx) => {
                          const pct = (idx / (AXIS_TICKS.length - 1)) * 100;
                          return (
                            <div
                              key={tick}
                              style={{ left: `${pct}%` }}
                              className="absolute top-0 bottom-0 w-px bg-[var(--border-subtle)]/70 pointer-events-none"
                            />
                          );
                        })}

                        {/* Off-Shift Hatched Bands */}
                        {preShiftPct > 0 && (
                          <div
                            style={{ width: `${preShiftPct}%` }}
                            className="absolute left-0 top-0 bottom-0 bg-hatch-offshift border-r border-dashed border-[var(--border-strong)] pointer-events-none"
                            title="Outside machine operating window"
                          />
                        )}
                        {postShiftPct > 0 && (
                          <div
                            style={{ width: `${postShiftPct}%` }}
                            className="absolute right-0 top-0 bottom-0 bg-hatch-offshift border-l border-dashed border-[var(--border-strong)] pointer-events-none"
                            title="Outside machine operating window"
                          />
                        )}

                        {dayJobs.length === 0 ? (
                          <span className="relative z-10 px-3 text-xs text-[var(--ink-muted)]">Idle</span>
                        ) : (
                          <div className="relative z-10 w-full h-12">
                            {dayJobs.map((job) => {
                              const startM = isoToDayMinutes(job.start_time);
                              const endM = isoToDayMinutes(job.end_time);
                              const { leftPct, widthPct } = computeTrackPct(startM, endM);
                              const barStyle = job.conflict_detected
                                ? 'bg-red-700 hover:bg-red-800 border-red-900 text-white'
                                : job.status === 'Completed'
                                ? 'bg-teal-700 hover:bg-teal-800 border-teal-900 text-white'
                                : job.status === 'In Progress'
                                ? 'bg-amber-600 hover:bg-amber-700 border-amber-800 text-white'
                                : 'bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] border-emerald-950 text-white';

                              return (
                                <button
                                  key={job.id}
                                  type="button"
                                  onClick={() => openRescheduleModal(job)}
                                  style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                                  title={`${job.booking?.booking_code} • ${job.booking?.harvest?.crop_name} (${formatINTime(job.start_time)}–${formatINTime(job.end_time)})`}
                                  className={`absolute top-0.5 bottom-0.5 rounded-lg border px-2 py-1 text-left shadow-xs transition-all overflow-hidden flex flex-col justify-center ${barStyle}`}
                                >
                                  <span className="text-[11px] font-bold tabular-data truncate leading-tight">
                                    {job.booking?.booking_code} • {job.booking?.harvest?.crop_name || 'Batch'}
                                  </span>
                                  <span className="text-[10px] opacity-90 tabular-data truncate leading-tight">
                                    {formatINTime(job.start_time)}–{formatINTime(job.end_time)} • Risk:{' '}
                                    {job.spoilage_risk_level}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </SurfaceCard>
      )}

      {/* Jobs Table View */}
      {viewMode === 'table' && (
        <SurfaceCard noPadding>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="bg-[var(--surface-canvas)] border-b border-[var(--border-subtle)] text-[11px] text-[var(--ink-secondary)] font-semibold uppercase tracking-wider">
                  <th className="py-3.5 px-4">Booking</th>
                  <th className="py-3.5 px-4">Assigned Machine</th>
                  <th className="py-3.5 px-4">Priority</th>
                  <th className="py-3.5 px-4">Scheduled Window</th>
                  <th className="py-3.5 px-4">Spoilage Risk</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-sm text-[var(--ink-muted)]">
                      Loading processing runs...
                    </td>
                  </tr>
                ) : items.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-sm text-[var(--ink-muted)]">
                      No processing jobs scheduled yet.
                    </td>
                  </tr>
                ) : (
                  items.map((job) => (
                    <tr key={job.id} className="hover:bg-[var(--surface-canvas)]/70">
                      <td className="py-3 px-4">
                        <span className="font-bold tabular-data text-[var(--ink-primary)]">
                          {job.booking?.booking_code || `BKG-#${job.booking_id}`}
                        </span>
                        <span className="block text-xs text-[var(--ink-secondary)]">
                          {job.booking?.harvest?.crop_name}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        {job.machine ? (
                          <div className="flex items-center gap-2">
                            <Cpu className="w-4 h-4 text-[var(--ink-muted)]" aria-hidden="true" />
                            <span className="font-semibold text-[var(--ink-primary)]">{job.machine.name}</span>
                          </div>
                        ) : (
                          <span className="text-red-700 font-semibold text-xs">Unassigned / Conflict</span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-bold tabular-data bg-emerald-50 text-emerald-900 border border-emerald-200">
                          {job.priority_score.toFixed(0)} pts
                        </span>
                      </td>
                      <td className="py-3 px-4 tabular-data text-xs text-[var(--ink-secondary)]">
                        {formatINDateTime(job.start_time)} — {formatINTime(job.end_time)}
                      </td>
                      <td className="py-3 px-4">
                        <StatusPill
                          status={job.spoilage_risk_level}
                          label={`${job.spoilage_risk_level} (${job.predicted_spoilage_pct}%)`}
                        />
                      </td>
                      <td className="py-3 px-4">
                        <StatusPill status={job.status} />
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => openRescheduleModal(job)}
                          className="px-3 py-1.5 rounded-lg text-[var(--brand-primary)] hover:bg-emerald-50 font-semibold text-xs border border-emerald-200"
                        >
                          Reschedule
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </SurfaceCard>
      )}

      {/* What-If Simulation Preview Modal */}
      <ModalShell
        open={!!simulation}
        onClose={() => setSimulation(null)}
        title="What-If Schedule Simulation Preview"
        subtitle={
          simulation
            ? `Dry-run for ${simulation.pending_bookings_count} pending booking(s) — no changes persisted yet`
            : undefined
        }
        maxWidthClass="max-w-2xl"
      >
        {simulation && (
          <div className="space-y-4">
            {simulation.planned_items.length === 0 ? (
              <p className="text-sm text-[var(--ink-muted)] py-6 text-center">
                No unscheduled confirmed bookings pending.
              </p>
            ) : (
              <div className="space-y-2.5">
                {simulation.planned_items.map((p) => (
                  <div
                    key={p.booking_id}
                    className="p-3.5 rounded-xl bg-[var(--surface-canvas)] border border-[var(--border-subtle)] text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div>
                      <p className="font-bold text-[var(--ink-primary)] tabular-data">
                        {p.booking_code} — {p.crop_name} ({p.quantity_booked} kg)
                      </p>
                      <p className="text-[var(--ink-secondary)] mt-0.5">
                        Machine: <strong>{p.machine_name || 'Unassigned'}</strong> •{' '}
                        <span className="tabular-data">{formatINDateTime(p.start_time)}</span>
                      </p>
                      {p.conflict_reason && <p className="text-red-700 mt-1">{p.conflict_reason}</p>}
                    </div>
                    <StatusPill
                      status={p.spoilage_risk_level}
                      label={`${p.spoilage_risk_level} (${p.predicted_spoilage_pct}%)`}
                    />
                  </div>
                ))}
              </div>
            )}

            <div className="pt-2 flex justify-end gap-2.5">
              <button type="button" onClick={() => setSimulation(null)} className={BTN_SECONDARY}>
                Close Preview
              </button>
              {simulation.planned_items.length > 0 && (
                <button type="button" onClick={handleRunOptimizer} className={BTN_PRIMARY}>
                  Commit &amp; Publish Schedule
                </button>
              )}
            </div>
          </div>
        )}
      </ModalShell>

      {/* Reschedule Modal */}
      <ModalShell
        open={!!selectedItem}
        onClose={() => setSelectedItem(null)}
        title={selectedItem ? `Reschedule Job #${selectedItem.id}` : 'Reschedule Job'}
        subtitle={
          selectedItem?.booking
            ? `${selectedItem.booking.booking_code} • ${selectedItem.booking.harvest?.crop_name || ''}`
            : undefined
        }
        maxWidthClass="max-w-md"
      >
        {selectedItem && (
          <form onSubmit={handleReschedule} className="space-y-4">
            {rescheduleError && (
              <div className="p-3 rounded-xl bg-red-50 text-red-800 text-xs border border-red-200">
                {rescheduleError}
              </div>
            )}

            <div>
              <label className={LABEL_CLS}>Assign Machine</label>
              <select
                required
                value={targetMachineId}
                onChange={(e) => setTargetMachineId(e.target.value)}
                className={`${SELECT_CLS} w-full`}
              >
                <option value="">-- Choose Eligible Machine --</option>
                {machines.map((m) => (
                  <option key={m.id} value={m.id} disabled={m.status !== 'Available' && m.status !== 'In Use'}>
                    {m.name} ({m.operating_window_start}–{m.operating_window_end}) — {m.status}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={LABEL_CLS}>Adjust Start Time</label>
              <input
                type="datetime-local"
                value={newStartTime}
                onChange={(e) => setNewStartTime(e.target.value)}
                className={INPUT_CLS}
              />
            </div>

            <div>
              <label className={LABEL_CLS}>Job Execution Status</label>
              <select value={jobStatus} onChange={(e) => setJobStatus(e.target.value)} className={`${SELECT_CLS} w-full`}>
                <option value="Scheduled">Scheduled</option>
                <option value="In Progress">In Progress</option>
                <option value="Completed">Completed</option>
                <option value="Delayed">Delayed</option>
                <option value="Cancelled">Cancelled</option>
              </select>
            </div>

            <div className="pt-2 flex justify-end gap-2.5">
              <button type="button" onClick={() => setSelectedItem(null)} className={BTN_SECONDARY}>
                Cancel
              </button>
              <button type="submit" className={BTN_PRIMARY}>
                Save Schedule Changes
              </button>
            </div>
          </form>
        )}
      </ModalShell>
    </div>
  );
};
