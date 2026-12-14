import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ToastContext';
import { api } from '../services/api';
import { User as UserIcon, CheckCircle2, Save, ShieldCheck, Check } from 'lucide-react';
import {
  PageHeader,
  SurfaceCard,
  StatusPill,
  INPUT_CLS,
  SELECT_CLS,
  LABEL_CLS,
  BTN_PRIMARY,
} from '../components/ui';

export const SettingsPage: React.FC = () => {
  const { user, refreshUser } = useAuth();
  const { showToast } = useToast();
  const [fullName, setFullName] = useState(user?.full_name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [farmName, setFarmName] = useState(user?.farmer_profile?.farm_name || '');
  const [location, setLocation] = useState(user?.farmer_profile?.location || '');
  const [farmSize, setFarmSize] = useState(String(user?.farmer_profile?.farm_size_acres || 0));
  const [primaryCrops, setPrimaryCrops] = useState(user?.farmer_profile?.primary_crops || '');
  const [department, setDepartment] = useState(user?.manager_profile?.department || '');
  const [shift, setShift] = useState(user?.manager_profile?.shift || 'Day');
  const [specialization, setSpecialization] = useState(user?.maintenance_profile?.specialization || '');
  const [availabilityStatus, setAvailabilityStatus] = useState(
    user?.maintenance_profile?.availability_status || 'Available'
  );
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [saving, setSaving] = useState(false);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaveSuccess(false);

    try {
      await api.updateProfile({
        full_name: fullName,
        phone,
        farm_name: farmName || undefined,
        location: location || undefined,
        farm_size_acres: user?.role === 'farmer' ? parseFloat(farmSize) || 0 : undefined,
        primary_crops: primaryCrops || undefined,
        department: department || undefined,
        shift: user?.role === 'factory_manager' ? shift : undefined,
        specialization: specialization || undefined,
        availability_status: user?.role === 'maintenance' ? availabilityStatus : undefined,
      });
      await refreshUser();
      setSaveSuccess(true);
      showToast('Profile settings saved.', 'success');
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err: any) {
      showToast(err.response?.data?.detail || 'Failed to update profile.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const isFarmer = user?.role === 'farmer';
  const isManager = user?.role === 'factory_manager';
  const isMaintenance = user?.role === 'maintenance';

  const roleLabel = isFarmer
    ? 'Registered Farmer'
    : isManager
    ? 'Factory Operations Lead'
    : 'Maintenance Team';

  const rolePermissions = isFarmer
    ? [
        'Submit, edit, and withdraw unreviewed harvest batches',
        'Reserve and cancel confirmed delivery dock slots',
        'Track live processing windows, spoilage risk, and farm analytics',
      ]
    : isManager
    ? [
        'Audit incoming harvests, record loss, and manage delivery slots',
        'Run What-If schedule previews, rebalance conflicts, and reassign jobs',
        'Govern crop perishability parameters, user accounts, and audit logs',
      ]
    : [
        'Inspect anonymized machine load windows to plan preventive work',
        'Log fault tickets, spare parts, repair downtime, and costs',
        'Certify equipment safety clearance back to Available status',
      ];

  return (
    <div className="space-y-6 max-w-4xl">
      <PageHeader
        title="Settings"
        subtitle="Manage your contact details and role-specific operational profile."
      />

      {saveSuccess && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center gap-2 font-medium">
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
          <span>Profile saved.</span>
        </div>
      )}

      <SurfaceCard
        title="Profile"
        subtitle={user?.email || undefined}
        rightAction={
          <div className="w-9 h-9 rounded-xl bg-[var(--surface-rail)] text-emerald-300 flex items-center justify-center">
            <UserIcon className="w-4 h-4" aria-hidden="true" />
          </div>
        }
      >
        <form onSubmit={handleSaveProfile} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={LABEL_CLS}>Full Name</label>
              <input type="text" required value={fullName} onChange={(e) => setFullName(e.target.value)} className={INPUT_CLS} />
            </div>

            <div>
              <label className={LABEL_CLS}>Phone Number</label>
              <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className={INPUT_CLS} />
            </div>
          </div>

          {isFarmer && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-[var(--border-subtle)]">
              <div>
                <label className={LABEL_CLS}>Farm Name</label>
                <input type="text" value={farmName} onChange={(e) => setFarmName(e.target.value)} className={INPUT_CLS} />
              </div>
              <div>
                <label className={LABEL_CLS}>Farm Location / Plot</label>
                <input type="text" value={location} onChange={(e) => setLocation(e.target.value)} className={INPUT_CLS} />
              </div>
              <div>
                <label className={LABEL_CLS}>Farm Size (Acres)</label>
                <input type="number" min="0" step="0.5" value={farmSize} onChange={(e) => setFarmSize(e.target.value)} className={INPUT_CLS} />
              </div>
              <div>
                <label className={LABEL_CLS}>Primary Crops</label>
                <input type="text" value={primaryCrops} onChange={(e) => setPrimaryCrops(e.target.value)} className={INPUT_CLS} />
              </div>
            </div>
          )}

          {isManager && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-[var(--border-subtle)]">
              <div>
                <label className={LABEL_CLS}>Department</label>
                <input type="text" value={department} onChange={(e) => setDepartment(e.target.value)} className={INPUT_CLS} />
              </div>
              <div>
                <label className={LABEL_CLS}>Operations Shift</label>
                <select value={shift} onChange={(e) => setShift(e.target.value)} className={`${SELECT_CLS} w-full`}>
                  <option value="Day">Day Shift</option>
                  <option value="Evening">Evening Shift</option>
                  <option value="Night">Night Shift</option>
                </select>
              </div>
            </div>
          )}

          {isMaintenance && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-[var(--border-subtle)]">
              <div>
                <label className={LABEL_CLS}>Specialization</label>
                <input type="text" value={specialization} onChange={(e) => setSpecialization(e.target.value)} className={INPUT_CLS} />
              </div>
              <div>
                <label className={LABEL_CLS}>Technician Availability</label>
                <select
                  value={availabilityStatus}
                  onChange={(e) => setAvailabilityStatus(e.target.value)}
                  className={`${SELECT_CLS} w-full`}
                >
                  <option value="Available">Available</option>
                  <option value="On Dispatch">On Dispatch</option>
                  <option value="Off Duty">Off Duty</option>
                </select>
              </div>
            </div>
          )}

          <div className="pt-2 flex justify-end">
            <button type="submit" disabled={saving} className={BTN_PRIMARY}>
              <Save className="w-4 h-4" aria-hidden="true" />
              <span>{saving ? 'Saving...' : 'Save Changes'}</span>
            </button>
          </div>
        </form>
      </SurfaceCard>

      <SurfaceCard
        title="Role & Permissions"
        rightAction={<StatusPill status={user?.is_active !== false ? 'Active' : 'Inactive'} />}
      >
        <div className="space-y-4">
          <div className="flex items-center gap-2.5 text-sm">
            <ShieldCheck className="w-4 h-4 text-[var(--brand-primary)] shrink-0" aria-hidden="true" />
            <span className="text-[var(--ink-secondary)]">Assigned Workspace:</span>
            <span className="font-semibold text-[var(--ink-primary)]">{roleLabel}</span>
          </div>
          <ul className="space-y-2 pt-2 border-t border-[var(--border-subtle)] text-xs text-[var(--ink-secondary)]">
            {rolePermissions.map((perm) => (
              <li key={perm} className="flex items-start gap-2">
                <Check className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{perm}</span>
              </li>
            ))}
          </ul>
        </div>
      </SurfaceCard>
    </div>
  );
};
