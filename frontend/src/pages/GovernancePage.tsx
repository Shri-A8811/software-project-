import React, { useState, useEffect, useCallback } from 'react';
import { useToast } from '../components/ToastContext';
import { api } from '../services/api';
import { CropCategory, User, AuditLogEntry } from '../types';
import {
  ShieldCheck,
  Sprout,
  Users,
  FileText,
  Plus,
  Edit2,
  UserCheck,
  UserX,
} from 'lucide-react';
import {
  PageHeader,
  SurfaceCard,
  StatusPill,
  ModalShell,
  INPUT_CLS,
  SELECT_CLS,
  LABEL_CLS,
  BTN_PRIMARY,
  BTN_SECONDARY,
} from '../components/ui';

export const GovernancePage: React.FC = () => {
  const { showToast } = useToast();
  const [subTab, setSubTab] = useState<'crops' | 'users' | 'audit'>('crops');
  const [crops, setCrops] = useState<CropCategory[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [entityFilter, setEntityFilter] = useState('');
  const [loading, setLoading] = useState(true);

  // Crop Modal
  const [showCropModal, setShowCropModal] = useState(false);
  const [editingCrop, setEditingCrop] = useState<CropCategory | null>(null);
  const [cropName, setCropName] = useState('');
  const [cropDesc, setCropDesc] = useState('');
  const [shelfLife, setShelfLife] = useState('7');
  const [lossRate, setLossRate] = useState('5');
  const [tier, setTier] = useState('Medium');
  const [storageTemp, setStorageTemp] = useState('Ambient (18-22°C)');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [cropList, userList, logList] = await Promise.all([
        api.listCrops(),
        api.listUsers(),
        api.listAuditLogs({ entity_type: entityFilter || undefined, limit: 100 }),
      ]);
      setCrops(cropList);
      setUsers(userList);
      setLogs(logList);
    } catch (e: any) {
      showToast(e.response?.data?.detail || 'Failed to load governance data.', 'error');
    } finally {
      setLoading(false);
    }
  }, [entityFilter, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openAddCrop = () => {
    setEditingCrop(null);
    setCropName('');
    setCropDesc('');
    setShelfLife('7');
    setLossRate('5');
    setTier('Medium');
    setStorageTemp('Ambient (18-22°C)');
    setShowCropModal(true);
  };

  const openEditCrop = (c: CropCategory) => {
    setEditingCrop(c);
    setCropName(c.name);
    setCropDesc(c.description || '');
    setShelfLife(String(c.default_shelf_life_days));
    setLossRate(String(c.standard_loss_rate_pct));
    setTier(c.perishability_tier);
    setStorageTemp(c.ideal_storage_temp || '');
    setShowCropModal(true);
  };

  const handleSaveCrop = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      name: cropName,
      description: cropDesc || undefined,
      default_shelf_life_days: parseInt(shelfLife, 10) || 7,
      standard_loss_rate_pct: parseFloat(lossRate) || 5.0,
      perishability_tier: tier,
      ideal_storage_temp: storageTemp,
    };
    try {
      if (editingCrop) {
        await api.updateCrop(editingCrop.id, payload);
        showToast(`Updated crop category '${cropName}'.`, 'success');
      } else {
        await api.createCrop(payload);
        showToast(`Created crop category '${cropName}'.`, 'success');
      }
      setShowCropModal(false);
      loadData();
    } catch (err: any) {
      showToast(err.response?.data?.detail || 'Failed to save crop category.', 'error');
    }
  };

  const handleToggleUser = async (target: User) => {
    try {
      await api.toggleUserStatus(target.id, !target.is_active);
      showToast(`${target.full_name} is now ${!target.is_active ? 'Active' : 'Deactivated'}.`, 'info');
      loadData();
    } catch (err: any) {
      showToast(err.response?.data?.detail || 'Failed to update user status.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Governance"
        subtitle="Crop shelf-life & loss baselines, user access control, and immutable audit logs."
        actions={
          subTab === 'crops' && (
            <button type="button" onClick={openAddCrop} className={BTN_PRIMARY}>
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Add Category</span>
            </button>
          )
        }
      />

      {/* Sub-Tabs */}
      <div className="inline-flex flex-wrap gap-1.5 p-1.5 rounded-2xl bg-[var(--surface-paper)] border border-[var(--border-subtle)]">
        <button
          type="button"
          onClick={() => setSubTab('crops')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition-colors ${
            subTab === 'crops'
              ? 'bg-[var(--surface-rail)] text-white'
              : 'text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)]'
          }`}
        >
          <Sprout className="w-4 h-4" aria-hidden="true" />
          <span>Crop Categories ({crops.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('users')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition-colors ${
            subTab === 'users'
              ? 'bg-[var(--surface-rail)] text-white'
              : 'text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)]'
          }`}
        >
          <Users className="w-4 h-4" aria-hidden="true" />
          <span>Users ({users.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('audit')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition-colors ${
            subTab === 'audit'
              ? 'bg-[var(--surface-rail)] text-white'
              : 'text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)]'
          }`}
        >
          <FileText className="w-4 h-4" aria-hidden="true" />
          <span>Audit Log ({logs.length})</span>
        </button>
      </div>

      {subTab === 'crops' && (
        <SurfaceCard noPadding>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="bg-[var(--surface-canvas)] border-b border-[var(--border-subtle)] text-[11px] text-[var(--ink-secondary)] font-semibold uppercase tracking-wider">
                  <th className="py-3.5 px-4">Category</th>
                  <th className="py-3.5 px-4">Perishability</th>
                  <th className="py-3.5 px-4">Shelf Life</th>
                  <th className="py-3.5 px-4">Baseline Loss %</th>
                  <th className="py-3.5 px-4">Ideal Storage</th>
                  <th className="py-3.5 px-4 text-right">Edit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {crops.map((c) => (
                  <tr key={c.id} className="hover:bg-[var(--surface-canvas)]/70">
                    <td className="py-3 px-4">
                      <p className="font-bold text-[var(--ink-primary)]">{c.name}</p>
                      <p className="text-xs text-[var(--ink-muted)]">{c.description}</p>
                    </td>
                    <td className="py-3 px-4">
                      <StatusPill status={c.perishability_tier} />
                    </td>
                    <td className="py-3 px-4 font-semibold tabular-data text-[var(--ink-primary)]">
                      {c.default_shelf_life_days} days
                    </td>
                    <td className="py-3 px-4 tabular-data text-[var(--ink-secondary)]">{c.standard_loss_rate_pct}%</td>
                    <td className="py-3 px-4 text-xs text-[var(--ink-secondary)]">{c.ideal_storage_temp}</td>
                    <td className="py-3 px-4 text-right">
                      <button type="button" onClick={() => openEditCrop(c)} className={`${BTN_SECONDARY} py-1.5 px-3 text-xs`}>
                        <Edit2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Edit</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SurfaceCard>
      )}

      {subTab === 'users' && (
        <SurfaceCard noPadding>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="bg-[var(--surface-canvas)] border-b border-[var(--border-subtle)] text-[11px] text-[var(--ink-secondary)] font-semibold uppercase tracking-wider">
                  <th className="py-3.5 px-4">User</th>
                  <th className="py-3.5 px-4">Role</th>
                  <th className="py-3.5 px-4">Operational Profile</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Account Control</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-[var(--surface-canvas)]/70">
                    <td className="py-3 px-4">
                      <p className="font-bold text-[var(--ink-primary)]">{u.full_name}</p>
                      <p className="text-xs text-[var(--ink-muted)]">{u.email}</p>
                    </td>
                    <td className="py-3 px-4 font-semibold tabular-data text-xs text-[var(--ink-secondary)]">{u.role}</td>
                    <td className="py-3 px-4 text-xs text-[var(--ink-secondary)]">
                      {u.farmer_profile && `${u.farmer_profile.farm_name} (${u.farmer_profile.location})`}
                      {u.manager_profile && `${u.manager_profile.employee_id} • ${u.manager_profile.department}`}
                      {u.maintenance_profile && `${u.maintenance_profile.employee_id} • ${u.maintenance_profile.specialization}`}
                    </td>
                    <td className="py-3 px-4">
                      <StatusPill status={u.is_active ? 'Active' : 'Deactivated'} />
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => handleToggleUser(u)}
                        className={`px-3 py-1.5 rounded-lg border font-semibold text-xs inline-flex items-center gap-1.5 ${
                          u.is_active
                            ? 'bg-red-50 hover:bg-red-100 text-red-800 border-red-200'
                            : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200'
                        }`}
                      >
                        {u.is_active ? <UserX className="w-3.5 h-3.5" aria-hidden="true" /> : <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />}
                        <span>{u.is_active ? 'Deactivate' : 'Activate'}</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SurfaceCard>
      )}

      {subTab === 'audit' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <span className="font-semibold text-sm text-[var(--ink-primary)] flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[var(--brand-primary)]" aria-hidden="true" />
              <span>Filter by Entity</span>
            </span>
            <select
              value={entityFilter}
              onChange={(e) => setEntityFilter(e.target.value)}
              className={SELECT_CLS}
              aria-label="Filter audit logs by entity type"
            >
              <option value="">All Entities</option>
              <option value="Harvest">Harvest</option>
              <option value="Booking">Booking</option>
              <option value="DeliverySlot">DeliverySlot</option>
              <option value="ProcessingSchedule">ProcessingSchedule</option>
              <option value="ScheduleItem">ScheduleItem</option>
              <option value="Machine">Machine</option>
              <option value="MaintenanceTask">MaintenanceTask</option>
              <option value="CropCategory">CropCategory</option>
              <option value="User">User</option>
            </select>
          </div>

          <SurfaceCard noPadding>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="bg-[var(--surface-canvas)] border-b border-[var(--border-subtle)] text-[11px] text-[var(--ink-secondary)] font-semibold uppercase tracking-wider">
                    <th className="py-3.5 px-4">Timestamp</th>
                    <th className="py-3.5 px-4">Actor</th>
                    <th className="py-3.5 px-4">Action</th>
                    <th className="py-3.5 px-4">Entity</th>
                    <th className="py-3.5 px-4">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {loading ? (
                    <tr>
                      <td colSpan={5} className="py-10 text-center text-sm text-[var(--ink-muted)]">
                        Loading audit logs...
                      </td>
                    </tr>
                  ) : (
                    logs.map((log) => (
                      <tr key={log.id} className="hover:bg-[var(--surface-canvas)]/70">
                        <td className="py-3 px-4 tabular-data text-xs text-[var(--ink-secondary)] whitespace-nowrap">
                          {new Date(log.timestamp).toLocaleString('en-IN', { dateStyle: 'short', timeStyle: 'short' })}
                        </td>
                        <td className="py-3 px-4 text-xs font-semibold text-[var(--ink-primary)]">
                          {log.actor_name}{' '}
                          <span className="font-normal text-[var(--ink-muted)]">({log.actor_role})</span>
                        </td>
                        <td className="py-3 px-4 font-bold tabular-data text-xs text-[var(--brand-primary)]">
                          {log.action}
                        </td>
                        <td className="py-3 px-4 tabular-data text-xs text-[var(--ink-secondary)]">
                          {log.entity_type} #{log.entity_id || '—'}
                        </td>
                        <td className="py-3 px-4 text-xs text-[var(--ink-primary)]">{log.details}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </SurfaceCard>
        </div>
      )}

      <ModalShell
        open={showCropModal}
        onClose={() => setShowCropModal(false)}
        title={editingCrop ? `Edit ${editingCrop.name}` : 'New Crop Category'}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleSaveCrop} className="space-y-4">
          <div>
            <label className={LABEL_CLS}>Name</label>
            <input type="text" required value={cropName} onChange={(e) => setCropName(e.target.value)} className={INPUT_CLS} />
          </div>
          <div>
            <label className={LABEL_CLS}>Description</label>
            <input type="text" value={cropDesc} onChange={(e) => setCropDesc(e.target.value)} className={INPUT_CLS} />
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className={LABEL_CLS}>Shelf Life (d)</label>
              <input
                type="number"
                required
                min="1"
                value={shelfLife}
                onChange={(e) => setShelfLife(e.target.value)}
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Loss %</label>
              <input
                type="number"
                required
                min="0"
                max="100"
                step="0.5"
                value={lossRate}
                onChange={(e) => setLossRate(e.target.value)}
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Tier</label>
              <select value={tier} onChange={(e) => setTier(e.target.value)} className={`${SELECT_CLS} w-full`}>
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
                <option value="Critical">Critical</option>
              </select>
            </div>
          </div>
          <div>
            <label className={LABEL_CLS}>Ideal Storage Temp</label>
            <input type="text" value={storageTemp} onChange={(e) => setStorageTemp(e.target.value)} className={INPUT_CLS} />
          </div>
          <div className="pt-2 flex justify-end gap-2.5">
            <button type="button" onClick={() => setShowCropModal(false)} className={BTN_SECONDARY}>
              Cancel
            </button>
            <button type="submit" className={BTN_PRIMARY}>
              Save Category
            </button>
          </div>
        </form>
      </ModalShell>
    </div>
  );
};
