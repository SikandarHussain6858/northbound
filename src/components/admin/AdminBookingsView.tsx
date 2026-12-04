import React, { useState, useEffect, useCallback } from 'react';
import {
  Search,
  CalendarCheck,
  Clock,
  CheckCircle,
  XCircle,
  Eye,
  AlertCircle,
  CheckCircle2,
  RefreshCw,
  Download,
  MessageCircle,
  Copy,
  Mail
} from 'lucide-react';
import { api, BookingCounts, notifyTripsRefresh, usePublicTrips } from '../../services/api';
import { Booking, BookingStatus } from '../../types/booking';
import { BookingDetailModal } from './BookingDetailModal';
import { RowActionMenu, type RowActionItem } from './RowActionMenu';
import { ADMIN_BOOKINGS_UPDATED_EVENT } from './AdminLayout';

export const AdminBookingsView: React.FC = () => {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [counts, setCounts] = useState<BookingCounts>({
    total: 0,
    pending: 0,
    confirmed: 0,
    cancelled: 0
  });
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const { trips } = usePublicTrips();

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | BookingStatus>('All');
  const [tripFilter, setTripFilter] = useState<string>('All');

  // Detail Modal State
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);

  // Cancellation Confirmation Dialog State
  const [cancelCandidate, setCancelCandidate] = useState<Booking | null>(null);
  const [noticeMessage, setNoticeMessage] = useState<string | null>(null);

  const showNotice = (msg: string) => {
    setNoticeMessage(msg);
    setTimeout(() => setNoticeMessage(null), 4000);
  };

  const fetchBookings = useCallback(async (showSpinner = false) => {
    if (showSpinner) setIsRefreshing(true);
    setErrorMessage(null);
    try {
      const res = await api.getAdminBookings();
      setBookings(res.bookings);
      setCounts(res.counts);

      // Handle deep-linking `#/admin/bookings?id=...` or `#/admin/bookings?tripId=...`
      const hash = window.location.hash;
      const queryIndex = hash.indexOf('?');
      if (queryIndex !== -1) {
        const params = new URLSearchParams(hash.slice(queryIndex + 1));
        const targetId = params.get('id');
        if (targetId) {
          const found = res.bookings.find((b) => b.id === targetId);
          if (found) {
            setSelectedBooking(found);
            setIsDetailOpen(true);
          }
        }
        const targetTripId = params.get('tripId');
        if (targetTripId) {
          setTripFilter(targetTripId);
        }
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to load bookings.');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void fetchBookings(false);
  }, [fetchBookings]);

  const filteredBookings = bookings.filter((b) => {
    const term = searchTerm.toLowerCase();
    const matchesSearch =
      b.customerName.toLowerCase().includes(term) ||
      b.phoneNumber.includes(term) ||
      b.bookingReference.toLowerCase().includes(term) ||
      b.email.toLowerCase().includes(term);

    const matchesStatus = statusFilter === 'All' || b.bookingStatus === statusFilter;
    const matchesTrip = tripFilter === 'All' || b.tripId === tripFilter;

    return matchesSearch && matchesStatus && matchesTrip;
  });

  const handleOpenDetails = (booking: Booking) => {
    setSelectedBooking(booking);
    setIsDetailOpen(true);
  };

  const handleQuickConfirm = async (booking: Booking) => {
    setUpdatingId(booking.id);
    setErrorMessage(null);
    try {
      await api.updateBookingStatus(booking.id, 'Confirmed', 'Confirmed via quick action');
      await fetchBookings(false);
      window.dispatchEvent(new Event(ADMIN_BOOKINGS_UPDATED_EVENT));
      notifyTripsRefresh();
      showNotice(`Booking ${booking.bookingReference} for ${booking.customerName} confirmed.`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to confirm booking.');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancelCandidate) return;
    setUpdatingId(cancelCandidate.id);
    setErrorMessage(null);
    try {
      await api.updateBookingStatus(cancelCandidate.id, 'Cancelled', 'Cancelled by admin');
      await fetchBookings(false);
      window.dispatchEvent(new Event(ADMIN_BOOKINGS_UPDATED_EVENT));
      notifyTripsRefresh();
      showNotice(`Booking ${cancelCandidate.bookingReference} cancelled and seats released.`);
      setCancelCandidate(null);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to cancel booking.');
    } finally {
      setUpdatingId(null);
    }
  };

  const totalCount = counts.total;
  const pendingCount = counts.pending;
  const confirmedCount = counts.confirmed;
  const cancelledCount = counts.cancelled;

  return (
    <div className="space-y-6 animate-fadeIn font-poppins">
      {/* Notice Banner */}
      {noticeMessage && (
        <div className="p-4 rounded-2xl bg-[#0F162A] text-white text-xs sm:text-sm flex items-center justify-between shadow-lg border border-slate-700 animate-fadeIn">
          <div className="flex items-center space-x-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
            <span>{noticeMessage}</span>
          </div>
          <button
            onClick={() => setNoticeMessage(null)}
            className="text-slate-400 hover:text-white text-sm px-2"
          >
            ✕
          </button>
        </div>
      )}

      {/* Error Banner */}
      {errorMessage && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs sm:text-sm flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{errorMessage}</span>
          </div>
          <button
            onClick={() => void fetchBookings(true)}
            className="text-xs font-semibold underline ml-4"
          >
            Retry
          </button>
        </div>
      )}

      {/* Needs Attention Callout */}
      {pendingCount > 0 && statusFilter === 'All' && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center space-x-3">
            <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
              <Clock className="w-4 h-4" />
            </div>
            <div>
              <p className="text-xs sm:text-sm font-bold text-amber-950">
                {pendingCount} {pendingCount === 1 ? 'booking needs' : 'bookings need'} your review
              </p>
              <p className="text-xs text-amber-800">
                Verify payment receipts or confirm seats so travelers get their confirmation email.
              </p>
            </div>
          </div>
          <button
            onClick={() => setStatusFilter('Pending')}
            className="self-start sm:self-auto px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold transition-colors shrink-0"
          >
            Review Pending ({pendingCount})
          </button>
        </div>
      )}

      {/* Metrics Row (Click to Filter) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        <button
          type="button"
          onClick={() => setStatusFilter('All')}
          className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
            statusFilter === 'All'
              ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
              : 'bg-white border-slate-200/80 hover:bg-slate-50 text-slate-900'
          }`}
        >
          <div className="flex items-center justify-between mb-1">
            <span
              className={`text-[11px] font-semibold uppercase tracking-wider ${
                statusFilter === 'All' ? 'text-white/80' : 'text-slate-500'
              }`}
            >
              All Bookings
            </span>
            <CalendarCheck
              className={`w-4 h-4 ${statusFilter === 'All' ? 'text-white/80' : 'text-slate-400'}`}
            />
          </div>
          <div className="font-volkhov font-bold text-2xl">{totalCount}</div>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('Pending')}
          className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
            statusFilter === 'Pending'
              ? 'bg-amber-600 text-white border-amber-600 shadow-sm'
              : 'bg-white border-slate-200/80 hover:bg-slate-50 text-slate-900'
          }`}
        >
          <div className="flex items-center justify-between mb-1">
            <span
              className={`text-[11px] font-semibold uppercase tracking-wider ${
                statusFilter === 'Pending' ? 'text-white/85' : 'text-amber-700'
              }`}
            >
              Pending
            </span>
            <Clock
              className={`w-4 h-4 ${statusFilter === 'Pending' ? 'text-white/85' : 'text-amber-600'}`}
            />
          </div>
          <div
            className={`font-volkhov font-bold text-2xl ${
              statusFilter === 'Pending' ? 'text-white' : 'text-amber-900'
            }`}
          >
            {pendingCount}
          </div>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('Confirmed')}
          className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
            statusFilter === 'Confirmed'
              ? 'bg-emerald-700 text-white border-emerald-700 shadow-sm'
              : 'bg-white border-slate-200/80 hover:bg-slate-50 text-slate-900'
          }`}
        >
          <div className="flex items-center justify-between mb-1">
            <span
              className={`text-[11px] font-semibold uppercase tracking-wider ${
                statusFilter === 'Confirmed' ? 'text-white/85' : 'text-emerald-700'
              }`}
            >
              Confirmed
            </span>
            <CheckCircle
              className={`w-4 h-4 ${
                statusFilter === 'Confirmed' ? 'text-white/85' : 'text-emerald-600'
              }`}
            />
          </div>
          <div
            className={`font-volkhov font-bold text-2xl ${
              statusFilter === 'Confirmed' ? 'text-white' : 'text-emerald-900'
            }`}
          >
            {confirmedCount}
          </div>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('Cancelled')}
          className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
            statusFilter === 'Cancelled'
              ? 'bg-rose-700 text-white border-rose-700 shadow-sm'
              : 'bg-white border-slate-200/80 hover:bg-slate-50 text-slate-900'
          }`}
        >
          <div className="flex items-center justify-between mb-1">
            <span
              className={`text-[11px] font-semibold uppercase tracking-wider ${
                statusFilter === 'Cancelled' ? 'text-white/85' : 'text-rose-700'
              }`}
            >
              Cancelled
            </span>
            <XCircle
              className={`w-4 h-4 ${
                statusFilter === 'Cancelled' ? 'text-white/85' : 'text-rose-600'
              }`}
            />
          </div>
          <div
            className={`font-volkhov font-bold text-2xl ${
              statusFilter === 'Cancelled' ? 'text-white' : 'text-rose-900'
            }`}
          >
            {cancelledCount}
          </div>
        </button>
      </div>

      {/* Search & Filter Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs space-y-3">
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          {/* Search Input */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search traveler name, phone, email, or NB reference..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/30"
            />
          </div>

          {/* Filter Controls */}
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={tripFilter}
              onChange={(e) => setTripFilter(e.target.value)}
              className="px-3 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-900/30 bg-white"
            >
              <option value="All">All Trips</option>
              {trips.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </select>

            <button
              onClick={() => void fetchBookings(true)}
              disabled={isRefreshing}
              className="inline-flex items-center space-x-1.5 px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-all disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span>{isRefreshing ? 'Refreshing...' : 'Refresh'}</span>
            </button>
          </div>
        </div>

        {/* Contextual Trip Actions */}
        {tripFilter !== 'All' && (
          <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-slate-500 font-medium">
              Quick tools for selected trip:
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => void api.downloadTripManifestCsv(tripFilter)}
                className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-semibold transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Passenger List (CSV)</span>
              </button>
              <button
                onClick={async () => {
                  try {
                    const res = await api.getConfirmedPhones(tripFilter);
                    if (res.phones.length === 0) {
                      showNotice('No confirmed phone numbers for this trip yet.');
                      return;
                    }
                    await navigator.clipboard.writeText(res.phones.join(', '));
                    showNotice(`Copied ${res.count} confirmed phone number(s) to clipboard.`);
                  } catch (err) {
                    showNotice(err instanceof Error ? err.message : 'Failed to copy phone numbers.');
                  }
                }}
                className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 text-xs font-semibold transition-colors"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copy Confirmed Phones</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Bookings Data Table (5 Scannable Columns) */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold border-b border-slate-100">
              <tr>
                <th className="px-5 py-3.5">Traveler</th>
                <th className="px-5 py-3.5">Trip &amp; Seats</th>
                <th className="px-5 py-3.5">Payment</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {isLoading ? (
                <tr>
                  <td colSpan={5} className="p-10 text-center text-slate-400">
                    Loading bookings...
                  </td>
                </tr>
              ) : filteredBookings.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-10 text-center text-slate-400">
                    <CalendarCheck className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                    <p className="text-sm font-semibold text-slate-600">No bookings found</p>
                    <p className="text-xs text-slate-400 mt-1">
                      Try clearing your search or switching the status filter above.
                    </p>
                  </td>
                </tr>
              ) : (
                filteredBookings.map((b) => {
                  const dateStr = new Date(b.bookingDate).toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric'
                  });
                  const digits = b.phoneNumber.replace(/\D/g, '');
                  const waNum = digits.startsWith('92')
                    ? digits
                    : digits.startsWith('0')
                    ? `92${digits.slice(1)}`
                    : digits;
                  const trip = trips.find((t) => t.id === b.tripId);
                  const groupPart = trip?.whatsappGroupLink
                    ? ` Join our trip WhatsApp group: ${trip.whatsappGroupLink}`
                    : '';
                  const waHref = `https://wa.me/${waNum}?text=${encodeURIComponent(
                    `Assalam-o-Alaikum ${b.customerName}, regarding your Northbound booking ${b.bookingReference} (${b.tripTitle}).${groupPart}`
                  )}`;

                  const menuItems: RowActionItem[] = [
                    {
                      label: 'View Full Details',
                      icon: <Eye className="w-3.5 h-3.5" />,
                      onClick: () => handleOpenDetails(b)
                    },
                    {
                      label: 'Message on WhatsApp',
                      icon: <MessageCircle className="w-3.5 h-3.5 text-emerald-600" />,
                      href: waHref
                    },
                    {
                      label: 'Resend Email',
                      icon: <Mail className="w-3.5 h-3.5 text-slate-500" />,
                      onClick: async () => {
                        try {
                          await api.resendBookingEmail(b.id);
                          showNotice(`Resent email to ${b.email}.`);
                        } catch (err) {
                          showNotice(err instanceof Error ? err.message : 'Failed to resend email.');
                        }
                      }
                    }
                  ];

                  if (b.bookingStatus !== 'Cancelled') {
                    menuItems.push({
                      label: 'Cancel Booking',
                      icon: <XCircle className="w-3.5 h-3.5" />,
                      danger: true,
                      disabled: updatingId === b.id,
                      onClick: () => setCancelCandidate(b)
                    });
                  }

                  const hasReceiptWaiting = b.bookingStatus === 'Pending' && Boolean(b.paymentReceiptUrl);

                  return (
                    <tr
                      key={b.id}
                      className="hover:bg-slate-50/80 transition-colors cursor-pointer"
                      onClick={() => handleOpenDetails(b)}
                    >
                      {/* Traveler */}
                      <td className="px-5 py-4">
                        <div className="font-semibold text-slate-900 text-sm">{b.customerName}</div>
                        <div className="text-[11px] text-slate-500 mt-0.5 flex items-center space-x-2">
                          <span>{b.phoneNumber}</span>
                          <span>·</span>
                          <span className="font-mono text-slate-600">{b.bookingReference}</span>
                        </div>
                      </td>

                      {/* Trip & Seats */}
                      <td className="px-5 py-4">
                        <div className="font-semibold text-slate-800 max-w-[220px] truncate">
                          {b.tripTitle}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {b.numberOfParticipants} {b.numberOfParticipants === 1 ? 'seat' : 'seats'} · Booked {dateStr}
                        </div>
                      </td>

                      {/* Payment */}
                      <td className="px-5 py-4">
                        <div className="font-bold text-slate-900">
                          {b.formattedAmount || `PKR ${b.totalBookingAmount.toLocaleString()}`}
                        </div>
                        <div className="mt-1">
                          {hasReceiptWaiting ? (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
                              Receipt Uploaded
                            </span>
                          ) : b.payment.status === 'Paid' ? (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700">
                              Paid
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-600">
                              Unpaid
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Status */}
                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold ${
                            b.bookingStatus === 'Confirmed'
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                              : b.bookingStatus === 'Pending'
                              ? 'bg-amber-50 text-amber-800 border border-amber-200'
                              : 'bg-rose-50 text-rose-800 border border-rose-200'
                          }`}
                        >
                          {b.bookingStatus}
                        </span>
                      </td>

                      {/* Single Primary Action + More Menu */}
                      <td
                        className="px-5 py-4 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="flex items-center justify-end space-x-2">
                          {hasReceiptWaiting ? (
                            <button
                              disabled={updatingId === b.id}
                              onClick={async () => {
                                try {
                                  setUpdatingId(b.id);
                                  await api.verifyBookingPayment(b.id);
                                  await fetchBookings(false);
                                  notifyTripsRefresh();
                                  showNotice(`Payment verified & booking ${b.bookingReference} confirmed!`);
                                } catch (err) {
                                  showNotice(err instanceof Error ? err.message : 'Failed to verify payment.');
                                } finally {
                                  setUpdatingId(null);
                                }
                              }}
                              className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs transition-colors disabled:opacity-50"
                            >
                              {updatingId === b.id ? 'Saving...' : 'Verify & Confirm'}
                            </button>
                          ) : b.bookingStatus === 'Pending' ? (
                            <button
                              disabled={updatingId === b.id}
                              onClick={() => void handleQuickConfirm(b)}
                              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs transition-colors disabled:opacity-50"
                            >
                              {updatingId === b.id ? 'Saving...' : 'Confirm'}
                            </button>
                          ) : (
                            <button
                              onClick={() => handleOpenDetails(b)}
                              className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-xs transition-colors"
                            >
                              View
                            </button>
                          )}

                          <RowActionMenu items={menuItems} />
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Booking Detail Modal */}
      <BookingDetailModal
        booking={selectedBooking}
        trip={selectedBooking ? trips.find((t) => t.id === selectedBooking.tripId) : null}
        isOpen={isDetailOpen}
        onClose={() => {
          setIsDetailOpen(false);
          setSelectedBooking(null);
        }}
        onStatusChanged={(updated) => {
          setSelectedBooking(updated);
          void fetchBookings(false);
          showNotice(`Booking ${updated.bookingReference} updated to ${updated.bookingStatus}.`);
        }}
      />

      {/* Cancellation Confirmation Dialog */}
      {cancelCandidate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-100 space-y-4 font-poppins">
            <div className="flex items-center space-x-3 text-rose-600">
              <div className="p-3 bg-rose-50 rounded-xl">
                <AlertCircle className="w-6 h-6" />
              </div>
              <h4 className="font-volkhov font-bold text-lg text-slate-900">
                Cancel Reservation?
              </h4>
            </div>

            <p className="text-sm text-slate-600 leading-relaxed">
              Are you sure you want to cancel booking{' '}
              <strong className="text-slate-900 font-mono">
                {cancelCandidate.bookingReference}
              </strong>{' '}
              for <strong>{cancelCandidate.customerName}</strong>?
            </p>

            <p className="text-xs text-slate-500 bg-slate-50 p-3 rounded-xl border border-slate-100">
              This will update the booking status to <strong>Cancelled</strong> and automatically release{' '}
              <strong>{cancelCandidate.numberOfParticipants} seats</strong> back to the available inventory for{' '}
              <em>{cancelCandidate.tripTitle}</em>.
            </p>

            <div className="flex items-center justify-end space-x-3 pt-2">
              <button
                onClick={() => setCancelCandidate(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
              >
                Keep Booking
              </button>
              <button
                onClick={handleConfirmCancel}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs sm:text-sm font-semibold shadow-sm transition-colors"
              >
                Confirm Cancellation
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
