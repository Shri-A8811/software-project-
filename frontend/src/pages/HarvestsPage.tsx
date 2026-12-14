import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ToastContext';
import { ConfirmModal } from '../components/ConfirmModal';
import { api } from '../services/api';
import { Harvest, CropCategory } from '../types';
import { formatINNumber, formatINDateTime } from '../utils/formatters';
import {
  Plus,
  Search,
  Filter,
  CheckCircle2,
  XCircle,
  Eye,
  Edit2,
  Trash2,
  Clock,
  Sprout,
} from 'lucide-react';
import {
  PageHeader,
  SurfaceCard,
  StatusPill,
  ModalShell,
  EmptyState,
  INPUT_CLS,
  TEXTAREA_CLS,
  SELECT_CLS,
  LABEL_CLS,
  BTN_PRIMARY,
  BTN_SECONDARY,
  BTN_DANGER,
} from '../components/ui';

export const HarvestsPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [harvests, setHarvests] = useState<Harvest[]>([]);
  const [categories, setCategories] = useState<CropCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  // Modals state
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [editingHarvest, setEditingHarvest] = useState<Harvest | null>(null);
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [showLossModal, setShowLossModal] = useState(false);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [withdrawTarget, setWithdrawTarget] = useState<Harvest | null>(null);
  const [selectedHarvest, setSelectedHarvest] = useState<Harvest | null>(null);

  // Form states
  const [cropName, setCropName] = useState('');
  const [cropCategory, setCropCategory] = useState('Grains & Cereals');
  const [quantity, setQuantity] = useState('5000');
  const [unit, setUnit] = useState('kg');
  const [harvestDate, setHarvestDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [expectedDeliveryDate, setExpectedDeliveryDate] = useState(() =>
    new Date(Date.now() + 86400000 * 2).toISOString().split('T')[0]
  );
  const [qualityGrade, setQualityGrade] = useState('Grade A');
  const [storageConditions, setStorageConditions] = useState('Ambient Dry Silo');
  const [harvestLocation, setHarvestLocation] = useState('');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  // Review states
  const [reviewStatus, setReviewStatus] = useState<'Accepted' | 'Under Review' | 'Rejected'>('Accepted');
  const [rejectionReason, setRejectionReason] = useState('');

  // Loss states
  const [lossQuantity, setLossQuantity] = useState('100');
  const [lossReason, setLossReason] = useState('Moisture condensation during storage');

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchInput), 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const loadCategories = useCallback(async () => {
    try {
      const cats = await api.listCrops();
      setCategories(cats);
    } catch {
      // non-fatal fallback
    }
  }, []);

  const loadHarvests = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.listHarvests({
        crop: debouncedSearch || undefined,
        status_filter: statusFilter || undefined,
      });
      setHarvests(data);
    } catch (e: any) {
      showToast(e.response?.data?.detail || 'Failed to load harvests.', 'error');
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, statusFilter, showToast]);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  useEffect(() => {
    loadHarvests();
  }, [loadHarvests]);

  const unitMultiplier: Record<string, number> = { kg: 1, quintals: 100, tons: 1000, crates: 25 };
  const normalizedKgPreview = (parseFloat(quantity) || 0) * (unitMultiplier[unit] || 1);

  const openCreateModal = () => {
    setEditingHarvest(null);
    setCropName('');
    setCropCategory(categories[0]?.name || 'Grains & Cereals');
    setQuantity('5000');
    setUnit('kg');
    setHarvestDate(new Date().toISOString().split('T')[0]);
    setExpectedDeliveryDate(new Date(Date.now() + 86400000 * 2).toISOString().split('T')[0]);
    setQualityGrade('Grade A');
    setStorageConditions('Ambient Dry Silo');
    setHarvestLocation('');
    setNotes('');
    setFormError(null);
    setShowSubmitModal(true);
  };

  const openEditModal = (h: Harvest) => {
    setEditingHarvest(h);
    setCropName(h.crop_name);
    setCropCategory(h.crop_category);
    setQuantity(String(h.quantity));
    setUnit(h.unit);
    setHarvestDate(h.harvest_date);
    setExpectedDeliveryDate(h.expected_delivery_date);
    setQualityGrade(h.quality_grade);
    setStorageConditions(h.storage_conditions);
    setHarvestLocation(h.harvest_location || '');
    setNotes(h.notes || '');
    setFormError(null);
    setShowSubmitModal(true);
  };

  const handleSaveHarvest = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const matchedCat = categories.find((c) => c.name === cropCategory);
    const payload = {
      crop_name: cropName,
      crop_category: cropCategory,
      crop_category_id: matchedCat?.id,
      quantity: parseFloat(quantity),
      unit,
      harvest_date: harvestDate,
      expected_delivery_date: expectedDeliveryDate,
      quality_grade: qualityGrade,
      storage_conditions: storageConditions,
      harvest_location: harvestLocation || undefined,
      notes: notes || undefined,
    };

    try {
      if (editingHarvest) {
        await api.updateHarvest(editingHarvest.id, payload);
        showToast(`Harvest batch ${editingHarvest.harvest_code} updated.`, 'success');
      } else {
        const created = await api.createHarvest(payload);
        showToast(`Harvest batch ${created.harvest_code} submitted for intake audit.`, 'success');
      }
      setShowSubmitModal(false);
      loadHarvests();
    } catch (err: any) {
      setFormError(err.response?.data?.detail || 'Failed to save harvest batch.');
    }
  };

  const handleWithdrawHarvest = async () => {
    if (!withdrawTarget) return;
    try {
      await api.deleteHarvest(withdrawTarget.id);
      showToast(`Harvest batch ${withdrawTarget.harvest_code} withdrawn.`, 'info');
      setWithdrawTarget(null);
      loadHarvests();
    } catch (err: any) {
      showToast(err.response?.data?.detail || 'Unable to withdraw harvest.', 'error');
    }
  };

  const handleReviewHarvest = async () => {
    if (!selectedHarvest) return;
    try {
      await api.reviewHarvest(selectedHarvest.id, {
        status: reviewStatus,
        rejection_reason: reviewStatus === 'Rejected' ? rejectionReason : undefined,
      });
      showToast(`Batch ${selectedHarvest.harvest_code} marked as ${reviewStatus}.`, 'success');
      setShowReviewModal(false);
      setRejectionReason('');
      loadHarvests();
    } catch (err: any) {
      showToast(err.response?.data?.detail || 'Review submission failed.', 'error');
    }
  };

  const handleRecordLoss = async () => {
    if (!selectedHarvest) return;
    try {
      await api.recordLoss(selectedHarvest.id, {
        loss_quantity: parseFloat(lossQuantity) || 0,
        loss_reason: lossReason,
      });
      showToast(`Loss metric saved for ${selectedHarvest.harvest_code}.`, 'success');
      setShowLossModal(false);
      loadHarvests();
    } catch (err: any) {
      showToast(err.response?.data?.detail || 'Recording loss failed.', 'error');
    }
  };

  const isFarmer = user?.role === 'farmer';
  const isManager = user?.role === 'factory_manager';
  const pipelineSteps = ['Submitted', 'Accepted', 'Scheduled', 'Delivered', 'Processed'];

  return (
    <div className="space-y-6">
      <PageHeader
        title={isFarmer ? 'My Harvests' : 'Harvest Intake'}
        subtitle={
          isFarmer
            ? 'Submit batches in kg, quintals, tonnes, or crates and track QA acceptance.'
            : 'Audit incoming batches, approve delivery eligibility, and record post-harvest loss.'
        }
        actions={
          isFarmer && (
            <button type="button" onClick={openCreateModal} className={BTN_PRIMARY}>
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Submit Harvest</span>
            </button>
          )
        }
      />

      {/* Filter Toolbar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-[var(--ink-muted)] absolute left-3.5 top-3" aria-hidden="true" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search crop name..."
            className={`${INPUT_CLS} pl-10`}
          />
        </div>

        <div className="flex items-center gap-2.5 w-full sm:w-auto">
          <Filter className="w-4 h-4 text-[var(--ink-muted)] shrink-0" aria-hidden="true" />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className={`${SELECT_CLS} w-full sm:w-48`}
            aria-label="Filter by harvest status"
          >
            <option value="">All Statuses</option>
            <option value="Submitted">Submitted</option>
            <option value="Under Review">Under Review</option>
            <option value="Accepted">Accepted</option>
            <option value="Rejected">Rejected</option>
            <option value="Scheduled">Scheduled</option>
            <option value="Delivered">Delivered</option>
            <option value="Processed">Processed</option>
          </select>
          <span className="text-xs tabular-data text-[var(--ink-muted)] whitespace-nowrap">
            {harvests.length} batches
          </span>
        </div>
      </div>

      {/* Harvests Table */}
      <SurfaceCard noPadding>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="bg-[var(--surface-canvas)] border-b border-[var(--border-subtle)] text-[11px] text-[var(--ink-secondary)] font-semibold uppercase tracking-wider">
                <th className="py-3.5 px-4">Harvest Code</th>
                {isManager && <th className="py-3.5 px-4">Farm / Supplier</th>}
                <th className="py-3.5 px-4">Crop Name</th>
                <th className="py-3.5 px-4">Category</th>
                <th className="py-3.5 px-4">Quantity</th>
                <th className="py-3.5 px-4">Grade</th>
                <th className="py-3.5 px-4">Pipeline Stage</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {loading ? (
                <tr>
                  <td colSpan={isManager ? 8 : 7} className="py-12 text-center text-sm text-[var(--ink-muted)]">
                    Loading harvest batches...
                  </td>
                </tr>
              ) : harvests.length === 0 ? (
                <tr>
                  <td colSpan={isManager ? 8 : 7}>
                    <EmptyState
                      icon={Sprout}
                      title="No harvest batches found"
                      description="Try clearing your search filter or submit a new harvest batch."
                    />
                  </td>
                </tr>
              ) : (
                harvests.map((h) => (
                  <tr key={h.id} className="hover:bg-[var(--surface-canvas)]/70 transition-colors">
                    <td className="py-3 px-4 font-bold tabular-data text-[var(--ink-primary)]">{h.harvest_code}</td>
                    {isManager && (
                      <td className="py-3 px-4 text-[var(--ink-secondary)] font-medium">
                        {h.farmer?.farm_name || `Farmer #${h.farmer_id}`}
                      </td>
                    )}
                    <td className="py-3 px-4 font-semibold text-[var(--ink-primary)]">{h.crop_name}</td>
                    <td className="py-3 px-4 text-xs text-[var(--ink-secondary)]">{h.crop_category}</td>
                    <td className="py-3 px-4 font-semibold tabular-data text-[var(--ink-primary)]">
                      {formatINNumber(h.quantity, 1)} {h.unit}
                      {h.unit !== 'kg' && h.quantity_kg && (
                        <span className="block text-[11px] font-normal text-[var(--ink-muted)]">
                          ({formatINNumber(h.quantity_kg, 0)} kg)
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs font-medium text-[var(--ink-secondary)]">{h.quality_grade}</td>
                    <td className="py-3 px-4">
                      <StatusPill status={h.status} label={h.pipeline_stage || h.status} />
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedHarvest(h);
                            setShowDetailModal(true);
                          }}
                          className="p-1.5 rounded-lg text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)]"
                          title="View Details & Pipeline"
                          aria-label={`Inspect ${h.harvest_code}`}
                        >
                          <Eye className="w-4 h-4" />
                        </button>

                        {isFarmer && (h.status === 'Submitted' || h.status === 'Under Review') && (
                          <button
                            type="button"
                            onClick={() => openEditModal(h)}
                            className="p-1.5 rounded-lg text-emerald-800 hover:bg-emerald-50"
                            title="Edit Batch"
                            aria-label={`Edit ${h.harvest_code}`}
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                        )}

                        {isFarmer && h.status === 'Submitted' && (
                          <button
                            type="button"
                            onClick={() => setWithdrawTarget(h)}
                            className="p-1.5 rounded-lg text-red-700 hover:bg-red-50"
                            title="Withdraw Submission"
                            aria-label={`Withdraw ${h.harvest_code}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}

                        {isManager && (
                          <>
                            {(h.status === 'Submitted' || h.status === 'Under Review') && (
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedHarvest(h);
                                  setReviewStatus('Accepted');
                                  setShowReviewModal(true);
                                }}
                                className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-900 hover:bg-emerald-100 border border-emerald-200 font-semibold text-xs"
                              >
                                Review
                              </button>
                            )}

                            {(h.status === 'Delivered' ||
                              h.status === 'Processed' ||
                              h.status === 'Accepted' ||
                              h.status === 'Scheduled') && (
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedHarvest(h);
                                  setLossQuantity(h.loss_quantity?.toString() || '0');
                                  setLossReason(h.loss_reason || '');
                                  setShowLossModal(true);
                                }}
                                className="px-2.5 py-1 rounded-lg bg-red-50 text-red-800 hover:bg-red-100 border border-red-200 font-semibold text-xs"
                                title="Record Post-Harvest Loss"
                              >
                                Loss
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </SurfaceCard>

      {/* Submit / Edit Harvest Modal */}
      <ModalShell
        open={showSubmitModal}
        onClose={() => setShowSubmitModal(false)}
        title={editingHarvest ? `Edit Batch ${editingHarvest.harvest_code}` : 'Submit Harvest Batch'}
      >
        {formError && (
          <div className="mb-4 p-3 rounded-xl bg-red-50 text-red-800 text-xs border border-red-200">{formError}</div>
        )}

        <form onSubmit={handleSaveHarvest} className="space-y-4">
          <div>
            <label className={LABEL_CLS}>Crop Name</label>
            <input
              type="text"
              required
              value={cropName}
              onChange={(e) => setCropName(e.target.value)}
              placeholder="e.g. Sharbati Wheat or Nashik Tomatoes"
              className={INPUT_CLS}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={LABEL_CLS}>Category</label>
              <select value={cropCategory} onChange={(e) => setCropCategory(e.target.value)} className={`${SELECT_CLS} w-full`}>
                {(categories.length > 0
                  ? categories.map((c) => c.name)
                  : ['Grains & Cereals', 'Fruits & Berries', 'Tubers & Roots', 'Oilseeds & Pulses', 'Vegetables']
                ).map((catName) => (
                  <option key={catName} value={catName}>
                    {catName}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={LABEL_CLS}>Quantity &amp; Unit</label>
              <div className="flex gap-2">
                <input
                  type="number"
                  required
                  min="1"
                  step="any"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  className={INPUT_CLS}
                />
                <select value={unit} onChange={(e) => setUnit(e.target.value)} className={SELECT_CLS}>
                  <option value="kg">kg</option>
                  <option value="quintals">quintals</option>
                  <option value="tons">tonnes</option>
                  <option value="crates">crates</option>
                </select>
              </div>
              {unit !== 'kg' && (
                <p className="text-[11px] text-emerald-800 mt-1 font-semibold tabular-data">
                  Normalized intake weight: {formatINNumber(normalizedKgPreview, 0)} kg
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={LABEL_CLS}>Harvest Date</label>
              <input
                type="date"
                required
                value={harvestDate}
                onChange={(e) => setHarvestDate(e.target.value)}
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Expected Delivery Date</label>
              <input
                type="date"
                required
                value={expectedDeliveryDate}
                onChange={(e) => setExpectedDeliveryDate(e.target.value)}
                className={INPUT_CLS}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={LABEL_CLS}>Quality Grade</label>
              <select value={qualityGrade} onChange={(e) => setQualityGrade(e.target.value)} className={`${SELECT_CLS} w-full`}>
                <option value="Grade A">Grade A (Premium)</option>
                <option value="Grade B">Grade B (Standard)</option>
                <option value="Grade C">Grade C (Processing only)</option>
              </select>
            </div>

            <div>
              <label className={LABEL_CLS}>Storage Conditions</label>
              <input
                type="text"
                value={storageConditions}
                onChange={(e) => setStorageConditions(e.target.value)}
                placeholder="e.g. Dry Godown / Cold Room 4°C"
                className={INPUT_CLS}
              />
            </div>
          </div>

          <div>
            <label className={LABEL_CLS}>Location / Farm Sector</label>
            <input
              type="text"
              value={harvestLocation}
              onChange={(e) => setHarvestLocation(e.target.value)}
              placeholder="e.g. Baramati, Plot 4"
              className={INPUT_CLS}
            />
          </div>

          <div>
            <label className={LABEL_CLS}>Notes</label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              placeholder="Moisture % or handling precautions..."
              className={TEXTAREA_CLS}
            />
          </div>

          <div className="pt-2 flex justify-end gap-2.5">
            <button type="button" onClick={() => setShowSubmitModal(false)} className={BTN_SECONDARY}>
              Cancel
            </button>
            <button type="submit" className={BTN_PRIMARY}>
              {editingHarvest ? 'Save Changes' : 'Confirm Submission'}
            </button>
          </div>
        </form>
      </ModalShell>

      {/* Review Harvest Modal (Factory Manager) */}
      <ModalShell
        open={showReviewModal && !!selectedHarvest}
        onClose={() => setShowReviewModal(false)}
        title={selectedHarvest ? `Audit Harvest Batch: ${selectedHarvest.harvest_code}` : 'Audit Harvest'}
        subtitle={
          selectedHarvest
            ? `${selectedHarvest.crop_name} (${selectedHarvest.quantity} ${selectedHarvest.unit}) — ${selectedHarvest.quality_grade}`
            : undefined
        }
        maxWidthClass="max-w-md"
      >
        <div className="space-y-4">
          <div>
            <label className={LABEL_CLS}>Review Decision</label>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setReviewStatus('Accepted')}
                className={`py-2.5 px-2 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 ${
                  reviewStatus === 'Accepted'
                    ? 'bg-emerald-50 border-emerald-600 text-emerald-900'
                    : 'border-[var(--border-subtle)] text-[var(--ink-secondary)]'
                }`}
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                <span>Accept</span>
              </button>

              <button
                type="button"
                onClick={() => setReviewStatus('Under Review')}
                className={`py-2.5 px-2 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 ${
                  reviewStatus === 'Under Review'
                    ? 'bg-amber-50 border-amber-600 text-amber-900'
                    : 'border-[var(--border-subtle)] text-[var(--ink-secondary)]'
                }`}
              >
                <Clock className="w-4 h-4 text-amber-700" aria-hidden="true" />
                <span>Hold QA</span>
              </button>

              <button
                type="button"
                onClick={() => setReviewStatus('Rejected')}
                className={`py-2.5 px-2 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 ${
                  reviewStatus === 'Rejected'
                    ? 'bg-red-50 border-red-600 text-red-900'
                    : 'border-[var(--border-subtle)] text-[var(--ink-secondary)]'
                }`}
              >
                <XCircle className="w-4 h-4 text-red-700" aria-hidden="true" />
                <span>Reject</span>
              </button>
            </div>
          </div>

          {reviewStatus === 'Rejected' && (
            <div>
              <label className="block text-xs font-semibold text-red-800 uppercase tracking-wider mb-1.5">
                Mandatory Rejection Reason
              </label>
              <textarea
                required
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                rows={3}
                placeholder="Specify defect (e.g. Moisture > 14%, mold contamination)..."
                className={TEXTAREA_CLS}
              />
            </div>
          )}

          <div className="pt-2 flex justify-end gap-2.5">
            <button type="button" onClick={() => setShowReviewModal(false)} className={BTN_SECONDARY}>
              Cancel
            </button>
            <button
              type="button"
              onClick={handleReviewHarvest}
              disabled={reviewStatus === 'Rejected' && !rejectionReason.trim()}
              className={BTN_PRIMARY}
            >
              Submit Audit Decision
            </button>
          </div>
        </div>
      </ModalShell>

      {/* Record Loss Modal */}
      <ModalShell
        open={showLossModal && !!selectedHarvest}
        onClose={() => setShowLossModal(false)}
        title="Record Post-Harvest Loss"
        subtitle={selectedHarvest ? `Batch: ${selectedHarvest.harvest_code} (${selectedHarvest.crop_name})` : undefined}
        maxWidthClass="max-w-md"
      >
        {selectedHarvest && (
          <div className="space-y-4">
            <div>
              <label className={LABEL_CLS}>Measured Spoilage / Loss ({selectedHarvest.unit})</label>
              <input
                type="number"
                min="0"
                max={selectedHarvest.quantity}
                value={lossQuantity}
                onChange={(e) => setLossQuantity(e.target.value)}
                className={INPUT_CLS}
              />
            </div>

            <div>
              <label className={LABEL_CLS}>Specific Spoilage / Loss Cause</label>
              <input
                type="text"
                value={lossReason}
                onChange={(e) => setLossReason(e.target.value)}
                placeholder="e.g. Ambient heat spoilage during transport delay"
                className={INPUT_CLS}
              />
            </div>

            <div className="pt-2 flex justify-end gap-2.5">
              <button type="button" onClick={() => setShowLossModal(false)} className={BTN_SECONDARY}>
                Cancel
              </button>
              <button type="button" onClick={handleRecordLoss} className={BTN_DANGER}>
                Save Loss Metric
              </button>
            </div>
          </div>
        )}
      </ModalShell>

      {/* Details Drawer Modal */}
      <ModalShell
        open={showDetailModal && !!selectedHarvest}
        onClose={() => setShowDetailModal(false)}
        title={selectedHarvest ? `Batch Inspection: ${selectedHarvest.harvest_code}` : 'Batch Details'}
      >
        {selectedHarvest && (
          <div className="space-y-5">
            {selectedHarvest.status !== 'Rejected' && (
              <div className="p-4 rounded-xl bg-[var(--surface-canvas)] border border-[var(--border-subtle)]">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)] mb-2.5">
                  Processing Status Pipeline
                </p>
                <div className="flex items-center justify-between gap-1.5">
                  {pipelineSteps.map((step, idx) => {
                    const currentIdx = pipelineSteps.indexOf(selectedHarvest.status);
                    const reached = currentIdx >= idx;
                    return (
                      <div key={step} className="flex-1 text-center">
                        <div className={`h-1.5 rounded-full mb-1.5 ${reached ? 'bg-emerald-700' : 'bg-[var(--border-subtle)]'}`} />
                        <span className={`text-[11px] font-semibold ${reached ? 'text-[var(--ink-primary)]' : 'text-[var(--ink-muted)]'}`}>
                          {step}
                        </span>
                      </div>
                    );
                  })}
                </div>
                {selectedHarvest.scheduled_start && (
                  <p className="text-xs text-emerald-900 font-semibold mt-3 tabular-data">
                    Scheduled Window: {formatINDateTime(selectedHarvest.scheduled_start)}
                  </p>
                )}
              </div>
            )}

            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <span className="text-xs text-[var(--ink-muted)] block">Crop</span>
                <span className="font-semibold text-[var(--ink-primary)]">{selectedHarvest.crop_name}</span>
              </div>
              <div>
                <span className="text-xs text-[var(--ink-muted)] block">Category &amp; Shelf Life</span>
                <span className="font-semibold text-[var(--ink-primary)]">
                  {selectedHarvest.crop_category}
                  {selectedHarvest.shelf_life_days ? ` (${selectedHarvest.shelf_life_days}d)` : ''}
                </span>
              </div>
              <div>
                <span className="text-xs text-[var(--ink-muted)] block">Quantity</span>
                <span className="font-semibold tabular-data text-[var(--ink-primary)]">
                  {formatINNumber(selectedHarvest.quantity, 1)} {selectedHarvest.unit}
                  {selectedHarvest.quantity_kg ? ` (${formatINNumber(selectedHarvest.quantity_kg, 0)} kg)` : ''}
                </span>
              </div>
              <div>
                <span className="text-xs text-[var(--ink-muted)] block">Quality Grade</span>
                <span className="font-semibold text-[var(--ink-primary)]">{selectedHarvest.quality_grade}</span>
              </div>
              <div>
                <span className="text-xs text-[var(--ink-muted)] block">Harvest Date</span>
                <span className="tabular-data text-[var(--ink-primary)]">{selectedHarvest.harvest_date}</span>
              </div>
              <div>
                <span className="text-xs text-[var(--ink-muted)] block">Expected Delivery</span>
                <span className="tabular-data text-[var(--ink-primary)]">{selectedHarvest.expected_delivery_date}</span>
              </div>
              <div>
                <span className="text-xs text-[var(--ink-muted)] block">Storage Condition</span>
                <span className="text-[var(--ink-primary)]">{selectedHarvest.storage_conditions}</span>
              </div>
              <div>
                <span className="text-xs text-[var(--ink-muted)] block">Booking Reference</span>
                <span className="tabular-data text-[var(--ink-primary)]">
                  {selectedHarvest.active_booking_code || 'Not yet booked'}
                </span>
              </div>
            </div>

            {selectedHarvest.rejection_reason && (
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-900">
                <strong className="block mb-0.5">Rejection Reason</strong>
                <span>{selectedHarvest.rejection_reason}</span>
              </div>
            )}

            {selectedHarvest.loss_quantity > 0 && (
              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950">
                <strong className="block mb-0.5">Measured Spoilage / Loss</strong>
                <span className="tabular-data">
                  {selectedHarvest.loss_quantity} {selectedHarvest.unit} ({selectedHarvest.loss_reason || 'N/A'})
                </span>
              </div>
            )}

            <div className="pt-2 flex justify-end">
              <button type="button" onClick={() => setShowDetailModal(false)} className={BTN_SECONDARY}>
                Close Record
              </button>
            </div>
          </div>
        )}
      </ModalShell>

      <ConfirmModal
        open={!!withdrawTarget}
        title="Withdraw Harvest Submission"
        description={`Are you sure you want to withdraw ${withdrawTarget?.harvest_code} (${withdrawTarget?.crop_name})? This action cannot be undone.`}
        confirmLabel="Withdraw Batch"
        onConfirm={handleWithdrawHarvest}
        onCancel={() => setWithdrawTarget(null)}
      />
    </div>
  );
};
