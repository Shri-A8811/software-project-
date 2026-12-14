import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ToastContext';
import { ConfirmModal } from '../components/ConfirmModal';
import { api } from '../services/api';
import { DeliverySlot, Booking, Harvest } from '../types';
import { formatINNumber, formatQuintals } from '../utils/formatters';
import {
  Plus,
  Clock,
  Truck,
  Edit2,
  Trash2,
  CheckCircle2,
  RefreshCw,
} from 'lucide-react';
import {
  PageHeader,
  SurfaceCard,
  StatusPill,
  ModalShell,
  EmptyState,
  INPUT_CLS,
  SELECT_CLS,
  LABEL_CLS,
  BTN_PRIMARY,
  BTN_SECONDARY,
} from '../components/ui';

export const BookingsPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [slots, setSlots] = useState<DeliverySlot[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [eligibleHarvests, setEligibleHarvests] = useState<Harvest[]>([]);
  const [loading, setLoading] = useState(true);
  const [dateFilter, setDateFilter] = useState('');

  // Modals
  const [showBookModal, setShowBookModal] = useState(false);
  const [showSlotModal, setShowSlotModal] = useState(false);
  const [editingSlot, setEditingSlot] = useState<DeliverySlot | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<DeliverySlot | null>(null);
  const [cancelTarget, setCancelTarget] = useState<Booking | null>(null);
  const [deleteSlotTarget, setDeleteSlotTarget] = useState<DeliverySlot | null>(null);
  const [rescheduleTarget, setRescheduleTarget] = useState<Booking | null>(null);
  const [rescheduleSlotId, setRescheduleSlotId] = useState('');

  // Booking form
  const [selectedHarvestId, setSelectedHarvestId] = useState<string>('');
  const [bookQuantity, setBookQuantity] = useState('2000');
  const [bookNotes, setBookNotes] = useState('');
  const [bookingError, setBookingError] = useState<string | null>(null);

  // Create / Edit slot form (Manager)
  const [slotDate, setSlotDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [slotStart, setSlotStart] = useState('08:00');
  const [slotEnd, setSlotEnd] = useState('11:30');
  const [slotCapacity, setSlotCapacity] = useState('6000');
  const [slotStatus, setSlotStatus] = useState('Available');
  const [slotNotes, setSlotNotes] = useState('');

  const isFarmer = user?.role === 'farmer';
  const isManager = user?.role === 'factory_manager';

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [slotData, bookingData, harvestData] = await Promise.all([
        api.listSlots({ slot_date: dateFilter || undefined }),
        api.listBookings(),
        isFarmer ? api.listHarvests({ status_filter: 'Accepted' }) : Promise.resolve([]),
      ]);
      setSlots(slotData);
      setBookings(bookingData);
      setEligibleHarvests(harvestData);
    } catch (e: any) {
      showToast(e.response?.data?.detail || 'Failed to load delivery slots.', 'error');
    } finally {
      setLoading(false);
    }
  }, [dateFilter, isFarmer, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSelectHarvest = (harvestIdStr: string) => {
    setSelectedHarvestId(harvestIdStr);
    const chosen = eligibleHarvests.find((h) => h.id === parseInt(harvestIdStr, 10));
    if (chosen && selectedSlot) {
      const maxHarvestKg = chosen.quantity_kg || chosen.quantity;
      const maxAllowed = Math.min(selectedSlot.remaining_capacity, maxHarvestKg);
      setBookQuantity(String(Math.max(1, Math.floor(maxAllowed))));
    }
  };

  const handleCreateBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSlot || !selectedHarvestId) return;
    setBookingError(null);

    try {
      const created = await api.createBooking({
        harvest_id: parseInt(selectedHarvestId, 10),
        slot_id: selectedSlot.id,
        delivery_date: selectedSlot.slot_date,
        quantity_booked: parseFloat(bookQuantity),
        notes: bookNotes,
      });
      showToast(`Booking ${created.booking_code} confirmed for ${created.quantity_booked} kg.`, 'success');
      setShowBookModal(false);
      setSelectedHarvestId('');
      setBookQuantity('2000');
      setBookNotes('');
      loadData();
    } catch (err: any) {
      setBookingError(err.response?.data?.detail || 'Failed to confirm booking.');
    }
  };

  const openCreateSlotModal = () => {
    setEditingSlot(null);
    setSlotDate(new Date().toISOString().split('T')[0]);
    setSlotStart('08:00');
    setSlotEnd('11:30');
    setSlotCapacity('6000');
    setSlotStatus('Available');
    setSlotNotes('');
    setShowSlotModal(true);
  };

  const openEditSlotModal = (slot: DeliverySlot) => {
    setEditingSlot(slot);
    setSlotDate(slot.slot_date);
    setSlotStart(slot.start_time);
    setSlotEnd(slot.end_time);
    setSlotCapacity(String(slot.max_capacity));
    setSlotStatus(slot.status === 'Closed' ? 'Closed' : 'Available');
    setSlotNotes(slot.notes || '');
    setShowSlotModal(true);
  };

  const handleSaveSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingSlot) {
        await api.updateSlot(editingSlot.id, {
          slot_date: slotDate,
          start_time: slotStart,
          end_time: slotEnd,
          max_capacity: parseFloat(slotCapacity),
          status: slotStatus,
          notes: slotNotes,
        });
        showToast('Delivery slot updated.', 'success');
      } else {
        await api.createSlot({
          slot_date: slotDate,
          start_time: slotStart,
          end_time: slotEnd,
          max_capacity: parseFloat(slotCapacity),
          notes: slotNotes,
        });
        showToast('New delivery slot published.', 'success');
      }
      setShowSlotModal(false);
      loadData();
    } catch (err: any) {
      showToast(err.response?.data?.detail || 'Failed to save delivery slot.', 'error');
    }
  };

  const handleDeleteSlot = async () => {
    if (!deleteSlotTarget) return;
    try {
      await api.deleteSlot(deleteSlotTarget.id);
      showToast('Empty delivery slot deleted.', 'info');
      setDeleteSlotTarget(null);
      loadData();
    } catch (err: any) {
      showToast(err.response?.data?.detail || 'Cannot delete delivery slot.', 'error');
    }
  };

  const handleCancelBooking = async (reason: string) => {
    if (!cancelTarget) return;
    try {
      await api.updateBookingStatus(cancelTarget.id, {
        booking_status: 'Cancelled',
        cancellation_reason: reason || 'Schedule adjustment',
      });
      showToast(`Booking ${cancelTarget.booking_code} cancelled and slot capacity restored.`, 'info');
      setCancelTarget(null);
      loadData();
    } catch (err: any) {
      showToast(err.response?.data?.detail || 'Cancellation failed.', 'error');
    }
  };

  const handleMarkCompleted = async (b: Booking) => {
    try {
      await api.updateBookingStatus(b.id, { booking_status: 'Completed' });
      showToast(`Booking ${b.booking_code} checked in as Delivered.`, 'success');
      loadData();
    } catch (err: any) {
      showToast(err.response?.data?.detail || 'Status update failed.', 'error');
    }
  };

  const handleRescheduleBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rescheduleTarget || !rescheduleSlotId) return;
    const chosenSlot = slots.find((s) => s.id === parseInt(rescheduleSlotId, 10));
    try {
      await api.updateBookingStatus(rescheduleTarget.id, {
        booking_status: 'Rescheduled',
        slot_id: parseInt(rescheduleSlotId, 10),
        delivery_date: chosenSlot?.slot_date,
      });
      showToast(`Booking ${rescheduleTarget.booking_code} moved to ${chosenSlot?.slot_date}.`, 'success');
      setRescheduleTarget(null);
      setRescheduleSlotId('');
      loadData();
    } catch (err: any) {
      showToast(err.response?.data?.detail || 'Rescheduling booking failed.', 'error');
    }
  };

  return (
    <div className="space-y-8">
      <PageHeader
        title="Delivery Slots"
        subtitle="Reserve capacity-checked intake windows to prevent dock queues and spoilage."
        actions={
          <>
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className={`${INPUT_CLS} w-44`}
              aria-label="Filter slots by date"
            />
            {dateFilter && (
              <button type="button" onClick={() => setDateFilter('')} className={BTN_SECONDARY}>
                Clear Date
              </button>
            )}
            {isManager && (
              <button type="button" onClick={openCreateSlotModal} className={BTN_PRIMARY}>
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Add Slot</span>
              </button>
            )}
          </>
        }
      />

      {/* Available Slots Capacity Grid */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-sm text-[var(--ink-primary)]">Available Windows</h2>
          <span className="text-xs tabular-data text-[var(--ink-muted)]">{slots.length} slots</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {slots.map((slot) => {
            const usagePct = (slot.booked_capacity / slot.max_capacity) * 100;
            const isFull = slot.booked_capacity >= slot.max_capacity || slot.status !== 'Available';
            const displayStatus =
              slot.status === 'Available' && slot.booked_capacity >= slot.max_capacity ? 'Fully Booked' : slot.status;

            return (
              <SurfaceCard key={slot.id} className="flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-base font-bold tabular-data text-[var(--ink-primary)]">{slot.slot_date}</span>
                    <StatusPill status={displayStatus} />
                  </div>

                  <p className="text-xs font-medium tabular-data text-[var(--ink-secondary)] flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-[var(--ink-muted)]" aria-hidden="true" />
                    <span>
                      {slot.start_time} – {slot.end_time}
                    </span>
                  </p>

                  <div className="mt-4">
                    <div className="flex justify-between text-xs mb-1.5 tabular-data">
                      <span className="font-semibold text-[var(--ink-primary)]">
                        {formatINNumber(slot.booked_capacity, 0)} / {formatINNumber(slot.max_capacity, 0)} kg
                      </span>
                      <span className="text-[var(--ink-secondary)]">
                        {formatINNumber(slot.remaining_capacity, 0)} kg ({formatQuintals(slot.remaining_capacity)}) free
                      </span>
                    </div>
                    <div className="w-full bg-[var(--surface-subtle)] rounded-full h-2 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          usagePct > 90 ? 'bg-red-600' : usagePct > 60 ? 'bg-amber-600' : 'bg-emerald-700'
                        }`}
                        style={{ width: `${Math.min(100, usagePct)}%` }}
                      />
                    </div>
                    {slot.notes && (
                      <p className="text-xs text-[var(--ink-muted)] mt-2.5 truncate" title={slot.notes}>
                        {slot.notes}
                      </p>
                    )}
                  </div>
                </div>

                {isFarmer && (
                  <button
                    type="button"
                    disabled={isFull}
                    onClick={() => {
                      setSelectedSlot(slot);
                      setBookingError(null);
                      setShowBookModal(true);
                    }}
                    className={`mt-5 w-full ${isFull ? BTN_SECONDARY : BTN_PRIMARY}`}
                  >
                    {slot.status === 'Closed' ? 'Slot Closed' : isFull ? 'Slot Full' : 'Book Delivery'}
                  </button>
                )}

                {isManager && (
                  <div className="mt-5 pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => openEditSlotModal(slot)}
                      className={`${BTN_SECONDARY} flex-1 py-2 text-xs`}
                    >
                      <Edit2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Edit Slot</span>
                    </button>
                    <button
                      type="button"
                      disabled={slot.booked_capacity > 0}
                      onClick={() => setDeleteSlotTarget(slot)}
                      className="p-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 disabled:opacity-40"
                      title={slot.booked_capacity > 0 ? 'Cannot delete slot with active bookings' : 'Delete empty slot'}
                      aria-label={`Delete slot ${slot.slot_date} ${slot.start_time}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </SurfaceCard>
            );
          })}
        </div>
      </div>

      {/* Confirmed Delivery Bookings Table */}
      <SurfaceCard
        title={isFarmer ? 'My Bookings' : 'Bookings Register'}
        noPadding
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="bg-[var(--surface-canvas)] border-b border-[var(--border-subtle)] text-[11px] text-[var(--ink-secondary)] font-semibold uppercase tracking-wider">
                <th className="py-3.5 px-4">Booking Code</th>
                {isManager && <th className="py-3.5 px-4">Farm</th>}
                <th className="py-3.5 px-4">Harvest Batch</th>
                <th className="py-3.5 px-4">Delivery Window</th>
                <th className="py-3.5 px-4">Quantity</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {loading ? (
                <tr>
                  <td colSpan={isManager ? 7 : 6} className="py-12 text-center text-sm text-[var(--ink-muted)]">
                    Loading bookings...
                  </td>
                </tr>
              ) : bookings.length === 0 ? (
                <tr>
                  <td colSpan={isManager ? 7 : 6}>
                    <EmptyState
                      icon={Truck}
                      title="No delivery bookings yet"
                      description="Accepted harvest batches can be reserved against any available delivery slot above."
                    />
                  </td>
                </tr>
              ) : (
                bookings.map((b) => (
                  <tr key={b.id} className="hover:bg-[var(--surface-canvas)]/70">
                    <td className="py-3 px-4 font-bold tabular-data text-[var(--ink-primary)]">{b.booking_code}</td>
                    {isManager && (
                      <td className="py-3 px-4 text-[var(--ink-secondary)] font-medium">{b.farmer?.farm_name || '—'}</td>
                    )}
                    <td className="py-3 px-4 font-medium text-[var(--ink-primary)]">
                      {b.harvest?.crop_name || 'Crop Batch'}{' '}
                      <span className="text-xs tabular-data text-[var(--ink-muted)]">({b.harvest?.harvest_code})</span>
                    </td>
                    <td className="py-3 px-4 tabular-data text-xs text-[var(--ink-secondary)]">
                      {b.delivery_date} ({b.slot?.start_time} – {b.slot?.end_time})
                    </td>
                    <td className="py-3 px-4 font-semibold tabular-data text-[var(--ink-primary)]">
                      {formatINNumber(b.quantity_booked, 0)} kg
                    </td>
                    <td className="py-3 px-4">
                      <StatusPill status={b.booking_status} />
                    </td>
                    <td className="py-3 px-4 text-right">
                      {b.booking_status === 'Confirmed' && (
                        <div className="flex items-center justify-end gap-1.5">
                          {isManager && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleMarkCompleted(b)}
                                className="px-2.5 py-1 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-900 border border-teal-200 font-semibold text-xs inline-flex items-center gap-1"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Check In</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setRescheduleTarget(b);
                                  setRescheduleSlotId(String(b.slot_id));
                                }}
                                className="px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 font-semibold text-xs inline-flex items-center gap-1"
                              >
                                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Move</span>
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => setCancelTarget(b)}
                            className="px-2.5 py-1 rounded-lg text-red-700 hover:bg-red-50 font-semibold text-xs border border-red-200 transition-colors"
                          >
                            Cancel
                          </button>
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

      {/* Book Delivery Modal (Farmer) */}
      <ModalShell
        open={showBookModal && !!selectedSlot}
        onClose={() => setShowBookModal(false)}
        title="Book Delivery Slot"
        subtitle={
          selectedSlot
            ? `${selectedSlot.slot_date} (${selectedSlot.start_time}–${selectedSlot.end_time}) • ${formatINNumber(selectedSlot.remaining_capacity, 0)} kg remaining`
            : undefined
        }
        maxWidthClass="max-w-md"
      >
        {selectedSlot && (
          <form onSubmit={handleCreateBooking} className="space-y-4">
            {bookingError && (
              <div className="p-3 rounded-xl bg-red-50 text-red-800 text-xs border border-red-200">{bookingError}</div>
            )}

            <div>
              <label className={LABEL_CLS}>Select Accepted Harvest Batch</label>
              <select
                required
                value={selectedHarvestId}
                onChange={(e) => handleSelectHarvest(e.target.value)}
                className={`${SELECT_CLS} w-full`}
              >
                <option value="">-- Choose Harvest Batch --</option>
                {eligibleHarvests.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.harvest_code} — {h.crop_name} ({formatINNumber(h.quantity_kg || h.quantity, 0)} kg)
                  </option>
                ))}
              </select>
              {eligibleHarvests.length === 0 && (
                <p className="text-xs text-amber-800 mt-1.5">
                  Only Accepted harvest batches can book delivery. Submit and get a batch approved first.
                </p>
              )}
            </div>

            <div>
              <label className={LABEL_CLS}>Quantity to Deliver (kg)</label>
              <input
                type="number"
                required
                min="1"
                max={selectedSlot.remaining_capacity}
                value={bookQuantity}
                onChange={(e) => setBookQuantity(e.target.value)}
                className={INPUT_CLS}
              />
            </div>

            <div>
              <label className={LABEL_CLS}>Delivery Truck / Driver Notes</label>
              <input
                type="text"
                value={bookNotes}
                onChange={(e) => setBookNotes(e.target.value)}
                placeholder="e.g. Vehicle MH-12-AB-4321, tractor-trolley or tempo"
                className={INPUT_CLS}
              />
            </div>

            <div className="pt-2 flex justify-end gap-2.5">
              <button type="button" onClick={() => setShowBookModal(false)} className={BTN_SECONDARY}>
                Cancel
              </button>
              <button type="submit" disabled={!selectedHarvestId} className={BTN_PRIMARY}>
                Confirm Delivery Booking
              </button>
            </div>
          </form>
        )}
      </ModalShell>

      {/* Create / Edit Delivery Slot Modal (Manager) */}
      <ModalShell
        open={showSlotModal}
        onClose={() => setShowSlotModal(false)}
        title={editingSlot ? 'Update Delivery Slot' : 'Configure Delivery Slot'}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleSaveSlot} className="space-y-4">
          <div>
            <label className={LABEL_CLS}>Slot Date</label>
            <input type="date" required value={slotDate} onChange={(e) => setSlotDate(e.target.value)} className={INPUT_CLS} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={LABEL_CLS}>Start Time</label>
              <input type="time" required value={slotStart} onChange={(e) => setSlotStart(e.target.value)} className={INPUT_CLS} />
            </div>
            <div>
              <label className={LABEL_CLS}>End Time</label>
              <input type="time" required value={slotEnd} onChange={(e) => setSlotEnd(e.target.value)} className={INPUT_CLS} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={LABEL_CLS}>Max Capacity (kg)</label>
              <input
                type="number"
                required
                min={editingSlot ? Math.max(100, editingSlot.booked_capacity) : 100}
                value={slotCapacity}
                onChange={(e) => setSlotCapacity(e.target.value)}
                className={INPUT_CLS}
              />
            </div>
            {editingSlot && (
              <div>
                <label className={LABEL_CLS}>Status</label>
                <select value={slotStatus} onChange={(e) => setSlotStatus(e.target.value)} className={`${SELECT_CLS} w-full`}>
                  <option value="Available">Available</option>
                  <option value="Closed">Closed</option>
                </select>
              </div>
            )}
          </div>

          <div>
            <label className={LABEL_CLS}>Intake Gate / Bay Instructions</label>
            <input
              type="text"
              value={slotNotes}
              onChange={(e) => setSlotNotes(e.target.value)}
              placeholder="e.g. Weighbridge Gate 2, cold-chain produce bay"
              className={INPUT_CLS}
            />
          </div>

          <div className="pt-2 flex justify-end gap-2.5">
            <button type="button" onClick={() => setShowSlotModal(false)} className={BTN_SECONDARY}>
              Cancel
            </button>
            <button type="submit" className={BTN_PRIMARY}>
              {editingSlot ? 'Save Changes' : 'Publish Slot'}
            </button>
          </div>
        </form>
      </ModalShell>

      {/* Reschedule Booking Modal (Manager) */}
      <ModalShell
        open={!!rescheduleTarget}
        onClose={() => setRescheduleTarget(null)}
        title={rescheduleTarget ? `Move Booking ${rescheduleTarget.booking_code}` : 'Move Booking'}
        maxWidthClass="max-w-md"
      >
        {rescheduleTarget && (
          <form onSubmit={handleRescheduleBooking} className="space-y-4">
            <div>
              <label className={LABEL_CLS}>
                Select Target Delivery Slot (needs {rescheduleTarget.quantity_booked} kg)
              </label>
              <select
                required
                value={rescheduleSlotId}
                onChange={(e) => setRescheduleSlotId(e.target.value)}
                className={`${SELECT_CLS} w-full`}
              >
                {slots
                  .filter((s) => s.status === 'Available' && s.remaining_capacity >= rescheduleTarget.quantity_booked)
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.slot_date} ({s.start_time}–{s.end_time}) — {formatINNumber(s.remaining_capacity, 0)} kg free
                    </option>
                  ))}
              </select>
            </div>
            <div className="flex justify-end gap-2.5">
              <button type="button" onClick={() => setRescheduleTarget(null)} className={BTN_SECONDARY}>
                Cancel
              </button>
              <button type="submit" className={BTN_PRIMARY}>
                Move Booking
              </button>
            </div>
          </form>
        )}
      </ModalShell>

      <ConfirmModal
        open={!!cancelTarget}
        title="Cancel Delivery Booking"
        description={`Cancel booking ${cancelTarget?.booking_code}? Reserved slot capacity (${cancelTarget?.quantity_booked} kg) will be immediately restored.`}
        confirmLabel="Confirm Cancellation"
        requireReason
        reasonLabel="Cancellation Reason"
        reasonPlaceholder="e.g. Logistics truck delay or slot adjustment"
        defaultReason="Schedule adjustment"
        onConfirm={handleCancelBooking}
        onCancel={() => setCancelTarget(null)}
      />

      <ConfirmModal
        open={!!deleteSlotTarget}
        title="Delete Empty Delivery Slot"
        description={`Delete delivery slot on ${deleteSlotTarget?.slot_date} (${deleteSlotTarget?.start_time}–${deleteSlotTarget?.end_time})?`}
        confirmLabel="Delete Slot"
        onConfirm={handleDeleteSlot}
        onCancel={() => setDeleteSlotTarget(null)}
      />
    </div>
  );
};
