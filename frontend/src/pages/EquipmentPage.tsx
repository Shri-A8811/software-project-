import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ToastContext';
import { api } from '../services/api';
import { Machine } from '../types';
import {
  Plus,
  AlertTriangle,
  Filter,
  MapPin,
  Edit2,
  Clock,
} from 'lucide-react';
import {
  PageHeader,
  SurfaceCard,
  StatusPill,
  ModalShell,
  INPUT_CLS,
  TEXTAREA_CLS,
  SELECT_CLS,
  LABEL_CLS,
  BTN_PRIMARY,
  BTN_SECONDARY,
  BTN_DANGER,
} from '../components/ui';

export const EquipmentPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [machines, setMachines] = useState<Machine[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');

  // Modals
  const [showMachineModal, setShowMachineModal] = useState(false);
  const [editingMachine, setEditingMachine] = useState<Machine | null>(null);
  const [showBreakdownModal, setShowBreakdownModal] = useState(false);
  const [showHoursModal, setShowHoursModal] = useState(false);
  const [selectedMachine, setSelectedMachine] = useState<Machine | null>(null);

  // Machine form (Manager)
  const [machineCode, setMachineCode] = useState('');
  const [name, setName] = useState('');
  const [machineType, setMachineType] = useState('Grain Milling Unit');
  const [capacityPerHour, setCapacityPerHour] = useState('500');
  const [supportedCrops, setSupportedCrops] = useState('Maize, Wheat');
  const [windowStart, setWindowStart] = useState('08:00');
  const [windowEnd, setWindowEnd] = useState('18:00');
  const [location, setLocation] = useState('Factory Floor Bay A-1');
  const [notes, setNotes] = useState('');

  // Maintenance logs form (Technician)
  const [operatingHours, setOperatingHours] = useState('0');
  const [nextPMDate, setNextPMDate] = useState('');

  // Breakdown report form
  const [issueDescription, setIssueDescription] = useState('');
  const [faultCategory, setFaultCategory] = useState('Mechanical');
  const [priority, setPriority] = useState('High');
  const [maintenanceType, setMaintenanceType] = useState('Corrective Breakdown');

  const isManager = user?.role === 'factory_manager';
  const isMaintenance = user?.role === 'maintenance';

  const loadMachines = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.listMachines({ status_filter: statusFilter || undefined });
      setMachines(data);
    } catch (e: any) {
      showToast(e.response?.data?.detail || 'Failed to load equipment.', 'error');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, showToast]);

  useEffect(() => {
    loadMachines();
  }, [loadMachines]);

  const openAddModal = () => {
    setEditingMachine(null);
    setMachineCode('');
    setName('');
    setMachineType('Grain Milling Unit');
    setCapacityPerHour('500');
    setSupportedCrops('Maize, Wheat');
    setWindowStart('08:00');
    setWindowEnd('18:00');
    setLocation('Factory Floor Bay A-1');
    setNotes('');
    setShowMachineModal(true);
  };

  const openEditModal = (m: Machine) => {
    setEditingMachine(m);
    setMachineCode(m.machine_code);
    setName(m.name);
    setMachineType(m.machine_type);
    setCapacityPerHour(String(m.capacity_per_hour));
    setSupportedCrops(m.supported_crops);
    setWindowStart(m.operating_window_start || '08:00');
    setWindowEnd(m.operating_window_end || '18:00');
    setLocation(m.location);
    setNotes(m.notes || '');
    setShowMachineModal(true);
  };

  const handleSaveMachine = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingMachine) {
        await api.updateMachine(editingMachine.id, {
          name,
          machine_type: machineType,
          capacity_per_hour: parseFloat(capacityPerHour),
          supported_crops: supportedCrops,
          operating_window_start: windowStart,
          operating_window_end: windowEnd,
          location,
          notes,
        });
        showToast(`Updated machine ${editingMachine.machine_code}.`, 'success');
      } else {
        await api.createMachine({
          machine_code: machineCode,
          name,
          machine_type: machineType,
          capacity_per_hour: parseFloat(capacityPerHour),
          supported_crops: supportedCrops,
          operating_window_start: windowStart,
          operating_window_end: windowEnd,
          location,
          notes,
        });
        showToast(`Registered machine ${machineCode}.`, 'success');
      }
      setShowMachineModal(false);
      loadMachines();
    } catch (err: any) {
      showToast(err.response?.data?.detail || 'Failed to save machine.', 'error');
    }
  };

  const handleSaveTelemetry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMachine) return;
    try {
      await api.updateMachine(selectedMachine.id, {
        operating_hours: parseFloat(operatingHours),
        next_scheduled_maintenance_date: nextPMDate || undefined,
      });
      showToast(`Updated runtime telemetry for ${selectedMachine.machine_code}.`, 'success');
      setShowHoursModal(false);
      loadMachines();
    } catch (err: any) {
      showToast(err.response?.data?.detail || 'Failed to update equipment telemetry.', 'error');
    }
  };

  const handleReportBreakdown = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMachine) return;
    try {
      const task = await api.reportMaintenanceTask({
        machine_id: selectedMachine.id,
        issue_description: issueDescription,
        fault_category: faultCategory,
        priority,
        maintenance_type: maintenanceType,
      });
      showToast(`Ticket ${task.task_code} created for ${selectedMachine.name}.`, 'warning');
      setShowBreakdownModal(false);
      setIssueDescription('');
      loadMachines();
    } catch (err: any) {
      showToast(err.response?.data?.detail || 'Failed to report breakdown.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Equipment"
        subtitle="Throughput capacity, operating shifts, runtime hours, and preventive maintenance schedules."
        actions={
          isManager && (
            <button type="button" onClick={openAddModal} className={BTN_PRIMARY}>
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Add Equipment</span>
            </button>
          )
        }
      />

      {/* Filter Toolbar */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <Filter className="w-4 h-4 text-[var(--ink-muted)]" aria-hidden="true" />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className={SELECT_CLS}
            aria-label="Filter equipment by status"
          >
            <option value="">All Statuses</option>
            <option value="Available">Available</option>
            <option value="In Use">In Use</option>
            <option value="Under Maintenance">Under Maintenance</option>
            <option value="Breakdown">Breakdown</option>
            <option value="Inactive">Inactive</option>
          </select>
        </div>
        <span className="text-xs tabular-data text-[var(--ink-muted)]">{machines.length} units</span>
      </div>

      {/* Machine Cards Grid */}
      {loading ? (
        <SurfaceCard>
          <p className="py-12 text-center text-sm text-[var(--ink-muted)]">Loading equipment matrix...</p>
        </SurfaceCard>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {machines.map((m) => (
            <SurfaceCard key={m.id} className="flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-bold tabular-data text-[var(--ink-muted)] uppercase tracking-wider">
                    {m.machine_code}
                  </span>
                  <StatusPill status={m.status} />
                </div>

                <h3 className="text-base font-bold text-[var(--ink-primary)] leading-snug">{m.name}</h3>
                <p className="text-xs text-[var(--ink-secondary)] mt-0.5">{m.machine_type}</p>

                <div className="mt-4 pt-3 border-t border-[var(--border-subtle)] grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <span className="text-[11px] text-[var(--ink-muted)] block font-semibold uppercase">Capacity</span>
                    <span className="font-bold tabular-data text-[var(--ink-primary)]">{m.capacity_per_hour} kg/hr</span>
                  </div>
                  <div>
                    <span className="text-[11px] text-[var(--ink-muted)] block font-semibold uppercase">Shift Window</span>
                    <span className="font-bold tabular-data text-[var(--ink-primary)]">
                      {m.operating_window_start}–{m.operating_window_end}
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] text-[var(--ink-muted)] block font-semibold uppercase">Runtime</span>
                    <span className="font-bold tabular-data text-[var(--ink-primary)]">{m.operating_hours.toFixed(1)} hrs</span>
                  </div>
                  <div>
                    <span className="text-[11px] text-[var(--ink-muted)] block font-semibold uppercase">Next PM</span>
                    <span className="font-medium tabular-data text-[var(--ink-secondary)]">
                      {m.next_scheduled_maintenance_date || '—'}
                    </span>
                  </div>
                  <div className="col-span-2">
                    <span className="text-[11px] text-[var(--ink-muted)] block font-semibold uppercase">Supported Crops</span>
                    <span className="font-medium text-[var(--ink-primary)] truncate block">{m.supported_crops}</span>
                  </div>
                  <div className="col-span-2 flex items-center gap-1.5 text-[var(--ink-secondary)] text-xs">
                    <MapPin className="w-3.5 h-3.5 text-[var(--ink-muted)] shrink-0" aria-hidden="true" />
                    <span>{m.location}</span>
                  </div>
                </div>
              </div>

              <div className="mt-5 pt-3 border-t border-[var(--border-subtle)] flex items-center gap-2">
                {isManager && (
                  <button type="button" onClick={() => openEditModal(m)} className={`${BTN_SECONDARY} py-2 px-3 text-xs`}>
                    <Edit2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Specs</span>
                  </button>
                )}
                {isMaintenance && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedMachine(m);
                      setOperatingHours(String(m.operating_hours));
                      setNextPMDate(m.next_scheduled_maintenance_date || '');
                      setShowHoursModal(true);
                    }}
                    className="py-2 px-3 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-900 border border-blue-200 text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Log PM</span>
                  </button>
                )}

                {m.status !== 'Breakdown' && m.status !== 'Under Maintenance' ? (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedMachine(m);
                      setIssueDescription('');
                      setShowBreakdownModal(true);
                    }}
                    className="flex-1 py-2 px-3 rounded-xl bg-red-50 hover:bg-red-100 text-red-800 border border-red-200 text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1.5"
                  >
                    <AlertTriangle className="w-3.5 h-3.5 text-red-700" aria-hidden="true" />
                    <span>Report Fault</span>
                  </button>
                ) : (
                  <div className="flex-1 py-2 px-3 rounded-xl bg-amber-50 text-amber-900 border border-amber-200 text-xs font-semibold text-center">
                    Under Service Ticket
                  </div>
                )}
              </div>
            </SurfaceCard>
          ))}
        </div>
      )}

      {/* Register / Edit Machine Modal (Manager) */}
      <ModalShell
        open={showMachineModal}
        onClose={() => setShowMachineModal(false)}
        title={editingMachine ? `Edit ${editingMachine.machine_code}` : 'Register New Equipment'}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleSaveMachine} className="space-y-4">
          {!editingMachine && (
            <div>
              <label className={LABEL_CLS}>Machine Code</label>
              <input
                type="text"
                required
                value={machineCode}
                onChange={(e) => setMachineCode(e.target.value)}
                placeholder="e.g. MCH-DRY-06"
                className={INPUT_CLS}
              />
            </div>
          )}

          <div>
            <label className={LABEL_CLS}>Machine Name</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Precision Continuous Grain Dryer"
              className={INPUT_CLS}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={LABEL_CLS}>Machine Type</label>
              <input
                type="text"
                required
                value={machineType}
                onChange={(e) => setMachineType(e.target.value)}
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Capacity (kg/hr)</label>
              <input
                type="number"
                required
                min="1"
                value={capacityPerHour}
                onChange={(e) => setCapacityPerHour(e.target.value)}
                className={INPUT_CLS}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={LABEL_CLS}>Window Start</label>
              <input type="time" required value={windowStart} onChange={(e) => setWindowStart(e.target.value)} className={INPUT_CLS} />
            </div>
            <div>
              <label className={LABEL_CLS}>Window End</label>
              <input type="time" required value={windowEnd} onChange={(e) => setWindowEnd(e.target.value)} className={INPUT_CLS} />
            </div>
          </div>

          <div>
            <label className={LABEL_CLS}>Supported Crops</label>
            <input
              type="text"
              value={supportedCrops}
              onChange={(e) => setSupportedCrops(e.target.value)}
              placeholder="e.g. Maize, Wheat, Soybeans or All"
              className={INPUT_CLS}
            />
          </div>

          <div>
            <label className={LABEL_CLS}>Location / Plant Bay</label>
            <input type="text" value={location} onChange={(e) => setLocation(e.target.value)} className={INPUT_CLS} />
          </div>

          <div className="pt-2 flex justify-end gap-2.5">
            <button type="button" onClick={() => setShowMachineModal(false)} className={BTN_SECONDARY}>
              Cancel
            </button>
            <button type="submit" className={BTN_PRIMARY}>
              {editingMachine ? 'Save Changes' : 'Save Equipment'}
            </button>
          </div>
        </form>
      </ModalShell>

      {/* Telemetry / PM Date Modal (Technician) */}
      <ModalShell
        open={showHoursModal && !!selectedMachine}
        onClose={() => setShowHoursModal(false)}
        title="Update Maintenance Telemetry"
        subtitle={selectedMachine ? `${selectedMachine.name} (${selectedMachine.machine_code})` : undefined}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleSaveTelemetry} className="space-y-4">
          <div>
            <label className={LABEL_CLS}>Cumulative Operating Hours</label>
            <input
              type="number"
              min="0"
              step="0.5"
              value={operatingHours}
              onChange={(e) => setOperatingHours(e.target.value)}
              className={INPUT_CLS}
            />
          </div>
          <div>
            <label className={LABEL_CLS}>Next Scheduled Preventive Maintenance</label>
            <input type="date" value={nextPMDate} onChange={(e) => setNextPMDate(e.target.value)} className={INPUT_CLS} />
          </div>
          <div className="flex justify-end gap-2.5">
            <button type="button" onClick={() => setShowHoursModal(false)} className={BTN_SECONDARY}>
              Cancel
            </button>
            <button type="submit" className={BTN_PRIMARY}>
              Save Telemetry
            </button>
          </div>
        </form>
      </ModalShell>

      {/* Report Breakdown Modal */}
      <ModalShell
        open={showBreakdownModal && !!selectedMachine}
        onClose={() => setShowBreakdownModal(false)}
        title="Report Fault / Maintenance"
        subtitle={selectedMachine ? `${selectedMachine.name} (${selectedMachine.machine_code})` : undefined}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleReportBreakdown} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={LABEL_CLS}>Fault Category</label>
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
          </div>

          <div>
            <label className={LABEL_CLS}>Maintenance Type</label>
            <select value={maintenanceType} onChange={(e) => setMaintenanceType(e.target.value)} className={`${SELECT_CLS} w-full`}>
              <option value="Corrective Breakdown">Corrective Breakdown</option>
              <option value="Routine Scheduled">Routine Scheduled</option>
              <option value="Preventive">Preventive</option>
            </select>
          </div>

          <div>
            <label className={LABEL_CLS}>Issue Description &amp; Symptoms</label>
            <textarea
              required
              rows={3}
              value={issueDescription}
              onChange={(e) => setIssueDescription(e.target.value)}
              placeholder="e.g. Unusual grating noise from motor bearing, overheating to 95°C..."
              className={TEXTAREA_CLS}
            />
          </div>

          <div className="pt-2 flex justify-end gap-2.5">
            <button type="button" onClick={() => setShowBreakdownModal(false)} className={BTN_SECONDARY}>
              Cancel
            </button>
            <button type="submit" className={BTN_DANGER}>
              Submit Alert
            </button>
          </div>
        </form>
      </ModalShell>
    </div>
  );
};
