import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ToastContext';
import { api } from '../services/api';
import { MaintenanceTask, Machine, TechnicianDirectoryItem } from '../types';
import {
  Filter,
  Play,
  Check,
  Plus,
  Wrench,
} from 'lucide-react';
import {
  PageHeader,
  SurfaceCard,
  StatusPill,
  ModalShell,
  EmptyState,
  RuleStrip,
  INPUT_CLS,
  TEXTAREA_CLS,
  SELECT_CLS,
  LABEL_CLS,
  BTN_PRIMARY,
  BTN_SECONDARY,
} from '../components/ui';

export const MaintenancePage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [tasks, setTasks] = useState<MaintenanceTask[]>([]);
  const [machines, setMachines] = useState<Machine[]>([]);
  const [technicians, setTechnicians] = useState<TechnicianDirectoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');

  // Create Ticket Modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [machineId, setMachineId] = useState('');
  const [techId, setTechId] = useState('');
  const [faultCategory, setFaultCategory] = useState('Mechanical');
  const [priority, setPriority] = useState('High');
  const [maintenanceType, setMaintenanceType] = useState('Corrective Breakdown');
  const [issueDescription, setIssueDescription] = useState('');
  const [resourceReq, setResourceReq] = useState('');
  const [estMinutes, setEstMinutes] = useState('120');

  // Complete modal (Technician ONLY)
  const [selectedTask, setSelectedTask] = useState<MaintenanceTask | null>(null);
  const [repairAction, setRepairAction] = useState('');
  const [partsUsed, setPartsUsed] = useState('');
  const [cost, setCost] = useState('0');
  const [clearedForOperation, setClearedForOperation] = useState(true);

  const isTechnician = user?.role === 'maintenance';
  const isManager = user?.role === 'factory_manager';

  const loadTasks = useCallback(async () => {
    setLoading(true);
    try {
      const [tList, mList, techList] = await Promise.all([
        api.listMaintenanceTasks({ status_filter: statusFilter || undefined }),
        api.listMachines(),
        api.listTechnicians(),
      ]);
      setTasks(tList);
      setMachines(mList);
      setTechnicians(techList);
      if (mList.length > 0) {
        setMachineId((prev) => prev || String(mList[0].id));
      }
    } catch (e: any) {
      showToast(e.response?.data?.detail || 'Failed to load maintenance tickets.', 'error');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, showToast]);

  useEffect(() => {
    loadTasks();
  }, [loadTasks]);

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const created = await api.reportMaintenanceTask({
        machine_id: parseInt(machineId, 10),
        assigned_technician_id: techId ? parseInt(techId, 10) : undefined,
        fault_category: faultCategory,
        priority,
        maintenance_type: maintenanceType,
        issue_description: issueDescription,
        resource_requirements: resourceReq || undefined,
        estimated_repair_minutes: parseInt(estMinutes, 10) || 120,
      });
      showToast(`Maintenance ticket ${created.task_code} logged.`, 'warning');
      setShowCreateModal(false);
      setIssueDescription('');
      setResourceReq('');
      loadTasks();
    } catch (err: any) {
      showToast(err.response?.data?.detail || 'Failed to create maintenance ticket.', 'error');
    }
  };

  const handleStartTask = async (taskId: number) => {
    try {
      await api.updateMaintenanceTask(taskId, { status: 'In Progress' });
      showToast('Repair started — machine marked Under Maintenance.', 'info');
      loadTasks();
    } catch (err: any) {
      showToast(err.response?.data?.detail || 'Failed to start repair.', 'error');
    }
  };

  const handleCompleteTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTask) return;

    try {
      await api.completeMaintenanceTask(selectedTask.id, {
        repair_action: repairAction,
        parts_used: partsUsed || undefined,
        cost: parseFloat(cost) || 0,
        cleared_for_operation: clearedForOperation,
      });
      showToast(
        clearedForOperation
          ? `Task ${selectedTask.task_code} cleared — machine returned to Available!`
          : `Task ${selectedTask.task_code} completed (machine remains Under Maintenance).`,
        'success'
      );
      setSelectedTask(null);
      setRepairAction('');
      setPartsUsed('');
      setCost('0');
      loadTasks();
    } catch (err: any) {
      showToast(err.response?.data?.detail || 'Failed to complete task.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Maintenance"
        subtitle={
          isTechnician
            ? 'Execute repairs, log spare parts and downtime, and certify equipment clearance.'
            : 'Monitor fault tickets, downtime impact, and technician clearance status.'
        }
        actions={
          (isTechnician || isManager) && (
            <button type="button" onClick={() => setShowCreateModal(true)} className={BTN_PRIMARY}>
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Log Ticket</span>
            </button>
          )
        }
      />

      {isManager && (
        <RuleStrip
          icon={Wrench}
          tone="cobalt"
          label="Clearance Gate"
          items={[
            'Managers log & monitor tickets',
            'Technicians start repairs & certify units back to Available',
          ]}
        />
      )}

      {/* Filter Toolbar */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <Filter className="w-4 h-4 text-[var(--ink-muted)]" aria-hidden="true" />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className={SELECT_CLS}
            aria-label="Filter maintenance tasks by status"
          >
            <option value="">All Statuses</option>
            <option value="Reported">Reported</option>
            <option value="In Progress">In Progress</option>
            <option value="Completed">Completed</option>
            <option value="Cleared">Cleared &amp; In Service</option>
          </select>
        </div>
        <span className="text-xs tabular-data text-[var(--ink-muted)] font-medium">{tasks.length} tickets</span>
      </div>

      {/* Tasks Table */}
      <SurfaceCard noPadding>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="bg-[var(--surface-canvas)] border-b border-[var(--border-subtle)] text-[11px] text-[var(--ink-secondary)] font-semibold uppercase tracking-wider">
                <th className="py-3.5 px-4">Task</th>
                <th className="py-3.5 px-4">Machine</th>
                <th className="py-3.5 px-4">Category &amp; Priority</th>
                <th className="py-3.5 px-4">Issue &amp; Resources</th>
                <th className="py-3.5 px-4">Technician</th>
                <th className="py-3.5 px-4">Downtime</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-sm text-[var(--ink-muted)]">
                    Loading maintenance tasks...
                  </td>
                </tr>
              ) : tasks.length === 0 ? (
                <tr>
                  <td colSpan={8}>
                    <EmptyState
                      icon={Wrench}
                      title="No maintenance tickets found"
                      description="All machines are clear under the selected status filter."
                    />
                  </td>
                </tr>
              ) : (
                tasks.map((t) => (
                  <tr key={t.id} className="hover:bg-[var(--surface-canvas)]/70">
                    <td className="py-3 px-4 font-bold tabular-data text-[var(--ink-primary)]">{t.task_code}</td>
                    <td className="py-3 px-4 font-semibold text-[var(--ink-primary)]">
                      {t.machine?.name || `Machine #${t.machine_id}`}
                    </td>
                    <td className="py-3 px-4 space-y-1">
                      <StatusPill status={t.priority} />
                      <span className="block text-xs text-[var(--ink-secondary)]">{t.fault_category}</span>
                    </td>
                    <td className="py-3 px-4 text-xs text-[var(--ink-primary)] max-w-xs">
                      <p className="truncate font-medium" title={t.issue_description}>
                        {t.issue_description}
                      </p>
                      {t.resource_requirements && (
                        <p className="text-[11px] text-[var(--ink-muted)] truncate">
                          Resources: {t.resource_requirements}
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs text-[var(--ink-secondary)]">
                      {t.assigned_technician?.full_name || t.assigned_technician?.employee_id || 'Unassigned'}
                    </td>
                    <td className="py-3 px-4 font-semibold tabular-data text-xs text-[var(--ink-primary)]">
                      {t.downtime_minutes ? `${t.downtime_minutes} mins` : 'Accruing'}
                    </td>
                    <td className="py-3 px-4">
                      <StatusPill status={t.status} />
                    </td>
                    <td className="py-3 px-4 text-right">
                      {isTechnician && (
                        <div className="flex items-center justify-end gap-1.5">
                          {t.status === 'Reported' && (
                            <button
                              type="button"
                              onClick={() => handleStartTask(t.id)}
                              className="px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 font-semibold text-xs inline-flex items-center gap-1"
                            >
                              <Play className="w-3.5 h-3.5 text-amber-700" aria-hidden="true" />
                              <span>Start Repair</span>
                            </button>
                          )}

                          {(t.status === 'In Progress' || t.status === 'Completed') && !t.cleared_for_operation && (
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedTask(t);
                                setRepairAction(t.repair_action || '');
                                setPartsUsed(t.parts_used || '');
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200 font-semibold text-xs inline-flex items-center gap-1"
                            >
                              <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                              <span>Complete &amp; Clear</span>
                            </button>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </SurfaceCard>

      {/* Log Fault / Preventive Ticket Modal */}
      <ModalShell open={showCreateModal} onClose={() => setShowCreateModal(false)} title="Log Maintenance / Fault Ticket">
        <form onSubmit={handleCreateTicket} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={LABEL_CLS}>Machine</label>
              <select required value={machineId} onChange={(e) => setMachineId(e.target.value)} className={`${SELECT_CLS} w-full`}>
                {machines.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.machine_code} — {m.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={LABEL_CLS}>Assign Technician</label>
              <select value={techId} onChange={(e) => setTechId(e.target.value)} className={`${SELECT_CLS} w-full`}>
                <option value="">Auto / Unassigned</option>
                {technicians.map((tech) => (
                  <option key={tech.id} value={tech.id}>
                    {tech.full_name} ({tech.employee_id})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className={LABEL_CLS}>Category</label>
              <select value={faultCategory} onChange={(e) => setFaultCategory(e.target.value)} className={`${SELECT_CLS} w-full`}>
                <option value="Mechanical">Mechanical</option>
                <option value="Electrical & Sensors">Electrical &amp; Sensors</option>
                <option value="Hydraulic & Seals">Hydraulic &amp; Seals</option>
                <option value="Thermal / Cooling">Thermal / Cooling</option>
                <option value="Safety & Calibration">Safety &amp; Calibration</option>
              </select>
            </div>
            <div>
              <label className={LABEL_CLS}>Priority</label>
              <select value={priority} onChange={(e) => setPriority(e.target.value)} className={`${SELECT_CLS} w-full`}>
                <option value="Critical">Critical</option>
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
            </div>
            <div>
              <label className={LABEL_CLS}>Type</label>
              <select value={maintenanceType} onChange={(e) => setMaintenanceType(e.target.value)} className={`${SELECT_CLS} w-full`}>
                <option value="Corrective Breakdown">Corrective Breakdown</option>
                <option value="Routine Scheduled">Routine Scheduled</option>
                <option value="Preventive">Preventive</option>
              </select>
            </div>
          </div>

          <div>
            <label className={LABEL_CLS}>Fault / Issue Description</label>
            <textarea
              required
              rows={2}
              value={issueDescription}
              onChange={(e) => setIssueDescription(e.target.value)}
              placeholder="Describe fault symptoms or preventive scope..."
              className={TEXTAREA_CLS}
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className={LABEL_CLS}>Resource / Parts Needed</label>
              <input
                type="text"
                value={resourceReq}
                onChange={(e) => setResourceReq(e.target.value)}
                placeholder="e.g. SKF Bearing kit, multimeter"
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Est. Time (min)</label>
              <input type="number" min="15" value={estMinutes} onChange={(e) => setEstMinutes(e.target.value)} className={INPUT_CLS} />
            </div>
          </div>

          <div className="pt-2 flex justify-end gap-2.5">
            <button type="button" onClick={() => setShowCreateModal(false)} className={BTN_SECONDARY}>
              Cancel
            </button>
            <button type="submit" className={BTN_PRIMARY}>
              Submit Ticket
            </button>
          </div>
        </form>
      </ModalShell>

      {/* Complete Repair Modal (Technician Only) */}
      <ModalShell
        open={!!selectedTask}
        onClose={() => setSelectedTask(null)}
        title="Complete Maintenance & Certify Clearance"
        subtitle={selectedTask ? `Ticket: ${selectedTask.task_code} on ${selectedTask.machine?.name}` : undefined}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleCompleteTask} className="space-y-4">
          <div>
            <label className={LABEL_CLS}>Repair Action Taken</label>
            <textarea
              required
              rows={2}
              value={repairAction}
              onChange={(e) => setRepairAction(e.target.value)}
              placeholder="e.g. Replaced worn bearings, realigned motor coupling, tested load..."
              className={TEXTAREA_CLS}
            />
          </div>

          <div>
            <label className={LABEL_CLS}>Spare Parts Used</label>
            <input
              type="text"
              value={partsUsed}
              onChange={(e) => setPartsUsed(e.target.value)}
              placeholder="e.g. SKF 6205 bearing, 2x O-rings"
              className={INPUT_CLS}
            />
          </div>

          <div>
            <label className={LABEL_CLS}>Repair Cost (₹ INR)</label>
            <input type="number" min="0" step="1" value={cost} onChange={(e) => setCost(e.target.value)} className={INPUT_CLS} />
          </div>

          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-start gap-3">
            <input
              type="checkbox"
              id="clearedCheckbox"
              checked={clearedForOperation}
              onChange={(e) => setClearedForOperation(e.target.checked)}
              className="mt-0.5 rounded text-emerald-700 focus:ring-emerald-600"
            />
            <label htmlFor="clearedCheckbox" className="text-xs text-emerald-950 cursor-pointer leading-relaxed">
              <strong>Cleared for Active Operation:</strong> Machine passed post-repair safety checks and returns to{' '}
              <strong>Available</strong> status.
            </label>
          </div>

          <div className="pt-2 flex justify-end gap-2.5">
            <button type="button" onClick={() => setSelectedTask(null)} className={BTN_SECONDARY}>
              Cancel
            </button>
            <button type="submit" className={BTN_PRIMARY}>
              Submit &amp; Clear Equipment
            </button>
          </div>
        </form>
      </ModalShell>
    </div>
  );
};
