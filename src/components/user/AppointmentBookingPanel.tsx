import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { CalendarCheck, CheckCircle2, Clock, Pencil, Plus, Trash2, X, XCircle } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import {
  type AppointmentBooking,
  BOOKING_ADVISORS,
  BOOKING_SERVICES,
  BOOKING_TIME_SLOTS,
  type BookingAdvisor,
  type BookingService,
  type BookingStatus,
  type BookingTimeSlot,
  SCHEMA_LIMITS,
} from '../../types/finance';
import { todayIsoDate } from '../../utils/format';
import { ConfirmDialog } from '../ConfirmDialog';

export function AppointmentBookingPanel() {
  const {
    bookings,
    userProfile,
    firebaseUser,
    pendingBookingDraft,
    setPendingBookingDraft,
    systemSettings,
    isAdmin,
    createBooking,
    updateBooking,
    cancelBooking,
    deleteBooking,
  } = useFinance();

  const writesDisabled = systemSettings.maintenanceMode && !isAdmin;

  const [statusFilter, setStatusFilter] = useState<'all' | BookingStatus>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingBooking, setEditingBooking] = useState<AppointmentBooking | null>(null);

  const [serviceType, setServiceType] = useState<BookingService>('Financial Planning Review');
  const [advisorName, setAdvisorName] = useState<BookingAdvisor>('Elena Vance, CFP');
  const [date, setDate] = useState(todayIsoDate());
  const [timeSlot, setTimeSlot] = useState<BookingTimeSlot>('10:30 AM');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [cancelTarget, setCancelTarget] = useState<AppointmentBooking | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AppointmentBooking | null>(null);
  const [processingAction, setProcessingAction] = useState(false);

  // If user initiated a booking before signing in, open the booking modal pre-filled
  useEffect(() => {
    if (!pendingBookingDraft) return;
    setEditingBooking(null);
    setServiceType(pendingBookingDraft.serviceType);
    setAdvisorName(pendingBookingDraft.advisorName);
    setDate(pendingBookingDraft.date);
    setTimeSlot(pendingBookingDraft.timeSlot);
    setNotes(pendingBookingDraft.notes);
    setFormError('');
    setModalOpen(true);
    setPendingBookingDraft(null);
  }, [pendingBookingDraft, setPendingBookingDraft]);

  const filteredBookings = useMemo(
    () => bookings.filter((b) => statusFilter === 'all' || b.status === statusFilter),
    [bookings, statusFilter],
  );

  const summary = useMemo(() => {
    const confirmed = bookings.filter((b) => b.status === 'confirmed').length;
    const completed = bookings.filter((b) => b.status === 'completed').length;
    const cancelled = bookings.filter((b) => b.status === 'cancelled').length;
    return { total: bookings.length, confirmed, completed, cancelled };
  }, [bookings]);

  const openCreateModal = () => {
    setEditingBooking(null);
    setServiceType('Financial Planning Review');
    setAdvisorName('Elena Vance, CFP');
    setDate(todayIsoDate());
    setTimeSlot('10:30 AM');
    setNotes('');
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (booking: AppointmentBooking) => {
    setEditingBooking(booking);
    setServiceType(booking.serviceType);
    setAdvisorName(booking.advisorName);
    setDate(booking.date);
    setTimeSlot(booking.timeSlot);
    setNotes(booking.notes);
    setFormError('');
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!SCHEMA_LIMITS.date.pattern.test(date)) {
      setFormError('Please pick a valid appointment date.');
      return;
    }
    if (notes.trim().length > SCHEMA_LIMITS.bookingNotes.maxLength) {
      setFormError(`Notes cannot exceed ${SCHEMA_LIMITS.bookingNotes.maxLength} characters.`);
      return;
    }

    setSubmitting(true);
    try {
      if (editingBooking) {
        await updateBooking(editingBooking.id, {
          serviceType,
          advisorName,
          date,
          timeSlot,
          notes: notes.trim(),
        });
      } else {
        await createBooking({
          serviceType,
          advisorName,
          date,
          timeSlot,
          notes: notes.trim(),
        });
      }
      setModalOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    setProcessingAction(true);
    try {
      await cancelBooking(cancelTarget);
      setCancelTarget(null);
    } finally {
      setProcessingAction(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setProcessingAction(true);
    try {
      await deleteBooking(deleteTarget.id);
      setDeleteTarget(null);
    } finally {
      setProcessingAction(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* KPI Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Total Bookings</p>
          <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums mt-1.5">
            {summary.total}
          </p>
          <p className="text-xs text-slate-500 mt-1">Stored under your profile</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Confirmed Upcoming</p>
          <p className="font-mono text-2xl font-semibold text-teal-800 tabular-nums mt-1.5">
            {summary.confirmed}
          </p>
          <p className="text-xs text-slate-500 mt-1">Active scheduled sessions</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Completed</p>
          <p className="font-mono text-2xl font-semibold text-emerald-700 tabular-nums mt-1.5">
            {summary.completed}
          </p>
          <p className="text-xs text-slate-500 mt-1">Finished consultations</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Cancelled</p>
          <p className="font-mono text-2xl font-semibold text-slate-700 tabular-nums mt-1.5">
            {summary.cancelled}
          </p>
          <p className="text-xs text-slate-500 mt-1">Cancelled reservations</p>
        </div>
      </div>

      {/* Filter & Primary CTA */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
          {(
            [
              ['all', 'All Bookings'],
              ['confirmed', 'Confirmed'],
              ['completed', 'Completed'],
              ['cancelled', 'Cancelled'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setStatusFilter(key)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                statusFilter === key
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <button
          type="button"
          disabled={writesDisabled}
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Book Appointment
        </button>
      </div>

      {/* Bookings Ledger */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Your Appointment Bookings</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Booked as {userProfile?.name || firebaseUser?.displayName || 'Member'} (
              {userProfile?.email || firebaseUser?.email})
            </p>
          </div>
          <CalendarCheck className="w-4 h-4 text-slate-400" />
        </div>

        {filteredBookings.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-slate-900">No appointments booked yet</p>
            <p className="text-xs text-slate-500 mt-1 mb-5">
              Schedule a financial planning review, tax audit, or budget strategy session.
            </p>
            <button
              type="button"
              disabled={writesDisabled}
              onClick={openCreateModal}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Book First Appointment
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-500">
                  <th className="py-2.5 px-6 whitespace-nowrap">Date &amp; Time</th>
                  <th className="py-2.5 px-4">Service</th>
                  <th className="py-2.5 px-4 whitespace-nowrap">Advisor</th>
                  <th className="py-2.5 px-4 whitespace-nowrap">Status</th>
                  <th className="py-2.5 px-6 text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredBookings.map((booking) => (
                  <tr key={booking.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-6 font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                      {booking.date} · {booking.timeSlot}
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-slate-900">{booking.serviceType}</p>
                      {booking.notes && (
                        <p className="text-xs text-slate-500 truncate max-w-xs">{booking.notes}</p>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-700 whitespace-nowrap">
                      {booking.advisorName}
                    </td>
                    <td className="py-3 px-4 text-xs font-medium whitespace-nowrap">
                      {booking.status === 'confirmed' && (
                        <span className="inline-flex items-center gap-1 text-teal-800">
                          <Clock className="w-3.5 h-3.5" />
                          Confirmed
                        </span>
                      )}
                      {booking.status === 'completed' && (
                        <span className="inline-flex items-center gap-1 text-emerald-700">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Completed
                        </span>
                      )}
                      {booking.status === 'cancelled' && (
                        <span className="inline-flex items-center gap-1 text-slate-500">
                          <XCircle className="w-3.5 h-3.5" />
                          Cancelled
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-6 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        {booking.status !== 'completed' && (
                          <button
                            type="button"
                            disabled={writesDisabled}
                            onClick={() => openEditModal(booking)}
                            aria-label={`Reschedule ${booking.serviceType}`}
                            className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md disabled:opacity-40 transition-colors"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {booking.status === 'confirmed' && (
                          <button
                            type="button"
                            disabled={writesDisabled}
                            onClick={() => setCancelTarget(booking)}
                            aria-label={`Cancel ${booking.serviceType}`}
                            className="px-2 py-1 text-xs font-medium text-amber-800 hover:bg-amber-50 rounded-md disabled:opacity-40 transition-colors"
                          >
                            Cancel
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={writesDisabled}
                          onClick={() => setDeleteTarget(booking)}
                          aria-label={`Delete ${booking.serviceType}`}
                          className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-md disabled:opacity-40 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Book / Reschedule Appointment Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="booking-modal-title"
        >
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6">
            <div className="flex items-center justify-between gap-4 mb-5">
              <h3 id="booking-modal-title" className="text-base font-semibold text-slate-900">
                {editingBooking ? 'Reschedule Appointment' : 'Confirm Appointment Booking'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close modal"
                className="p-1 text-slate-400 hover:text-slate-700 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
              {formError && (
                <p className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                  {formError}
                </p>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Consultation Service
                </label>
                <select
                  value={serviceType}
                  onChange={(e) => setServiceType(e.target.value as BookingService)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                >
                  {BOOKING_SERVICES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Advisor</label>
                <select
                  value={advisorName}
                  onChange={(e) => setAdvisorName(e.target.value as BookingAdvisor)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                >
                  {BOOKING_ADVISORS.map((a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Date</label>
                  <input
                    type="date"
                    required
                    min={todayIsoDate()}
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Time Slot</label>
                  <select
                    value={timeSlot}
                    onChange={(e) => setTimeSlot(e.target.value as BookingTimeSlot)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                  >
                    {BOOKING_TIME_SLOTS.map((slot) => (
                      <option key={slot} value={slot}>
                        {slot}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Notes (Optional)
                </label>
                <textarea
                  rows={2}
                  maxLength={SCHEMA_LIMITS.bookingNotes.maxLength}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Share goals or questions ahead of your session"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
                >
                  {submitting
                    ? 'Saving...'
                    : editingBooking
                      ? 'Save Changes'
                      : 'Confirm Booking'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title="Cancel Appointment"
        description={`Cancel your ${cancelTarget?.serviceType ?? ''} session scheduled on ${cancelTarget?.date ?? ''} at ${cancelTarget?.timeSlot ?? ''}?`}
        confirmLabel="Cancel Appointment"
        onConfirm={() => void handleConfirmCancel()}
        onCancel={() => setCancelTarget(null)}
        loading={processingAction}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Appointment Record"
        description={`Remove this ${deleteTarget?.serviceType ?? ''} booking from your appointment history?`}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeleteTarget(null)}
        loading={processingAction}
      />
    </div>
  );
}
