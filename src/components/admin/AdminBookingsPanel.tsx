import { useMemo, useState } from 'react';
import { CalendarCheck, CheckCircle2, Clock, Search, XCircle } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import type { BookingStatus } from '../../types/finance';
import { maskEmail } from '../../utils/format';

export function AdminBookingsPanel() {
  const { allBookings, securitySettings, adminUpdateBookingStatus } = useFinance();

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | BookingStatus>('all');
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const filteredBookings = useMemo(() => {
    return allBookings.filter((b) => {
      if (statusFilter !== 'all' && b.status !== statusFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        if (
          !b.userName.toLowerCase().includes(q) &&
          !b.userEmail.toLowerCase().includes(q) &&
          !b.serviceType.toLowerCase().includes(q) &&
          !b.advisorName.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [allBookings, statusFilter, searchQuery]);

  const summary = useMemo(() => {
    const confirmed = allBookings.filter((b) => b.status === 'confirmed').length;
    const completed = allBookings.filter((b) => b.status === 'completed').length;
    const cancelled = allBookings.filter((b) => b.status === 'cancelled').length;
    return { total: allBookings.length, confirmed, completed, cancelled };
  }, [allBookings]);

  const handleStatusChange = async (
    booking: (typeof allBookings)[number],
    status: BookingStatus,
  ) => {
    setUpdatingId(booking.id);
    try {
      await adminUpdateBookingStatus(booking, status);
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Total Appointments</p>
          <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums mt-1.5">
            {summary.total}
          </p>
          <p className="text-xs text-slate-500 mt-1">Across all user accounts</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Confirmed</p>
          <p className="font-mono text-2xl font-semibold text-teal-800 tabular-nums mt-1.5">
            {summary.confirmed}
          </p>
          <p className="text-xs text-slate-500 mt-1">Awaiting consultation</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Completed</p>
          <p className="font-mono text-2xl font-semibold text-emerald-700 tabular-nums mt-1.5">
            {summary.completed}
          </p>
          <p className="text-xs text-slate-500 mt-1">Sessions fulfilled</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Cancelled</p>
          <p className="font-mono text-2xl font-semibold text-slate-700 tabular-nums mt-1.5">
            {summary.cancelled}
          </p>
          <p className="text-xs text-slate-500 mt-1">Cancelled by user or admin</p>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="relative min-w-[220px] flex-1 max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search client, email, advisor, service..."
            aria-label="Search all bookings"
            className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
          {(['all', 'confirmed', 'completed', 'cancelled'] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize transition-colors whitespace-nowrap shrink-0 ${
                statusFilter === status
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {status}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">All Scheduled Bookings</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Showing {filteredBookings.length} of {allBookings.length} appointments
            </p>
          </div>
          <CalendarCheck className="w-4 h-4 text-slate-400" />
        </div>

        {filteredBookings.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No bookings match the current filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-500">
                  <th className="py-2.5 px-6 whitespace-nowrap">Date &amp; Time</th>
                  <th className="py-2.5 px-4">Client</th>
                  <th className="py-2.5 px-4">Service &amp; Advisor</th>
                  <th className="py-2.5 px-4 whitespace-nowrap">Status</th>
                  <th className="py-2.5 px-6 text-right whitespace-nowrap">Update Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredBookings.map((booking) => (
                  <tr key={booking.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-6 font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                      {booking.date} · {booking.timeSlot}
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-slate-900">{booking.userName}</p>
                      <p className="font-mono text-xs text-slate-500">
                        {maskEmail(booking.userEmail, securitySettings.dataMaskingEnabled)}
                      </p>
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-slate-900">{booking.serviceType}</p>
                      <p className="text-xs text-slate-500">{booking.advisorName}</p>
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
                      <select
                        value={booking.status}
                        disabled={updatingId === booking.id}
                        onChange={(e) =>
                          void handleStatusChange(booking, e.target.value as BookingStatus)
                        }
                        aria-label={`Status for ${booking.userName}`}
                        className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-700/20"
                      >
                        <option value="confirmed">Confirmed</option>
                        <option value="completed">Completed</option>
                        <option value="cancelled">Cancelled</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
