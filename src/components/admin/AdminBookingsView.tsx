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
  Mail,
  Layers,
  List,
  Ticket
} from 'lucide-react';
import { api, BookingCounts, notifyTripsRefresh } from '../../services/api';
import { Booking, BookingStatus } from '../../types/booking';
import type { Trip } from '../../types/trip';
import { BookingDetailModal } from './BookingDetailModal';
import { RowActionMenu, type RowActionItem } from './RowActionMenu';
import { ADMIN_BOOKINGS_UPDATED_EVENT } from './AdminLayout';

export const AdminBookingsView: React.FC = () => {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [trips, setTrips] = useState<Trip[]>([]);
  const [counts, setCounts] = useState<BookingCounts>({
    total: 0,
    pending: 0,
    confirmed: 0,
    rejected: 0,
    cancelled: 0
  });
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | BookingStatus>('All');
  const [tripFilter, setTripFilter] = useState<string>('All');
  const [groupByTrip, setGroupByTrip] = useState<boolean>(false);

  // Detail Modal State
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);

  // Rejection Modal State
  const [rejectCandidate, setRejectCandidate] = useState<Booking | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [noticeMessage, setNoticeMessage] = useState<string | null>(null);

  const showNotice = (msg: string) => {
    setNoticeMessage(msg);
    setTimeout(() => setNoticeMessage(null), 4000);
  };

  const fetchBookings = useCallback(async (showSpinner = false) => {
    if (showSpinner) setIsRefreshing(true);
    setErrorMessage(null);
    try {
      const [res, adminTrips] = await Promise.all([
        api.getAdminBookings(),
        api.getAdminTrips().catch(() => [] as Trip[])
      ]);
      setBookings(res.bookings);
      setCounts(res.counts);
      if (adminTrips.length > 0) {
        setTrips(adminTrips);
      }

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

  const handleQuickApprove = async (booking: Booking) => {
    setUpdatingId(booking.id);
    setErrorMessage(null);
    try {
      const res = await api.approveBooking(booking.id, 'Approved via bookings inbox');
      await fetchBookings(false);
      window.dispatchEvent(new Event(ADMIN_BOOKINGS_UPDATED_EVENT));
      notifyTripsRefresh();
      showNotice(
        res.alreadyConfirmed
          ? `Booking ${booking.bookingReference} is already Confirmed.`
          : `Booking ${booking.bookingReference} approved & Boarding Pass sent to ${booking.email}.`
      );
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to approve booking.');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleConfirmReject = async () => {
    if (!rejectCandidate) return;
    const trimmed = rejectReason.trim();
    if (!trimmed) {
      setErrorMessage('Please enter a rejection reason.');
      return;
    }
    setUpdatingId(rejectCandidate.id);
    setErrorMessage(null);
    try {
      await api.rejectBooking(rejectCandidate.id, trimmed);
      await fetchBookings(false);
      window.dispatchEvent(new Event(ADMIN_BOOKINGS_UPDATED_EVENT));
      notifyTripsRefresh();
      showNotice(`Booking ${rejectCandidate.bookingReference} rejected and traveler notified.`);
      setRejectCandidate(null);
      setRejectReason('');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to reject booking.');
    } finally {
      setUpdatingId(null);
    }
  };

  const renderBookingRows = (list: Booking[]) =>
    list.map((b) => {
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

      if (b.bookingStatus === 'Confirmed') {
        menuItems.push({
          label: 'Download Boarding Pass PDF',
          icon: <Ticket className="w-3.5 h-3.5 text-indigo-600" />,
          onClick: () => void api.downloadBoardingPassPdf(b.id, b.bookingReference)
        });
      }

      if (b.bookingStatus === 'Pending') {
        menuItems.push({
          label: 'Reject Booking',
          icon: <XCircle className="w-3.5 h-3.5" />,
          danger: true,
          disabled: updatingId === b.id,
          onClick: () => {
            setRejectCandidate(b);
            setRejectReason('');
          }
        });
      }

      const hasReceiptWaiting = b.bookingStatus === 'Pending' && Boolean(b.paymentReceiptUrl);

      return (
        <tr
          key={b.id}
          className="hover:bg-slate-50/80 transition-colors cursor-pointer"
          onClick={() => handleOpenDetails(b)}
        >
          <td className="px-5 py-4">
            <div className="font-semibold text-slate-900 text-sm">{b.customerName}</div>
            <div className="text-[11px] text-slate-500 mt-0.5 flex items-center space-x-2">
              <span>{b.phoneNumber}</span>
              <span>·</span>
              <span className="font-mono text-slate-600">{b.bookingReference}</span>
              {b.formVersionNumber && (
                <>
                  <span>·</span>
                  <span className="text-indigo-700 font-semibold">v{b.formVersionNumber}</span>
                </>
              )}
            </div>
          </td>

          <td className="px-5 py-4">
            <div className="font-semibold text-slate-800 max-w-[220px] truncate">{b.tripTitle}</div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              {b.numberOfParticipants} {b.numberOfParticipants === 1 ? 'participant' : 'participants'} · {dateStr}
            </div>
          </td>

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

          <td className="px-5 py-4 text-right" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-end space-x-2">
              {b.bookingStatus === 'Pending' ? (
                <button
                  disabled={updatingId === b.id}
                  onClick={() => void handleQuickApprove(b)}
                  className={`px-3 py-1.5 rounded-lg text-white font-semibold text-xs transition-colors disabled:opacity-50 ${
                    hasReceiptWaiting
                      ? 'bg-indigo-600 hover:bg-indigo-700'
                      : 'bg-emerald-600 hover:bg-emerald-700'
                  }`}
                >
                  {updatingId === b.id ? 'Saving...' : hasReceiptWaiting ? 'Verify & Approve' : 'Approve'}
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
    });

  // Group filtered bookings by tripId
  const groupedByTrip = filteredBookings.reduce<Record<string, { tripTitle: string; items: Booking[] }>>(
    (acc, b) => {
      if (!acc[b.tripId]) {
        acc[b.tripId] = { tripTitle: b.tripTitle, items: [] };
      }
      acc[b.tripId].items.push(b);
      return acc;
    },
    {}
  );

  return (
    <div className="space-y-6 animate-fadeIn font-poppins">
      {noticeMessage && (
        <div className="p-4 rounded-2xl bg-[#0F162A] text-white text-xs sm:text-sm flex items-center justify-between shadow-lg border border-slate-700 animate-fadeIn">
          <div className="flex items-center space-x-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
            <span>{noticeMessage}</span>
          </div>
          <button onClick={() => setNoticeMessage(null)} className="text-slate-400 hover:text-white text-sm px-2">
            ✕
          </button>
        </div>
      )}

      {errorMessage && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs sm:text-sm flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{errorMessage}</span>
          </div>
          <button onClick={() => void fetchBookings(true)} className="text-xs font-semibold underline ml-4">
            Retry
          </button>
        </div>
      )}

      {counts.pending > 0 && statusFilter === 'All' && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center space-x-3">
            <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
              <Clock className="w-4 h-4" />
            </div>
            <div>
              <p className="text-xs sm:text-sm font-bold text-amber-950">
                {counts.pending} {counts.pending === 1 ? 'registration needs' : 'registrations need'} manual verification
              </p>
              <p className="text-xs text-amber-800">
                Review payment receipts and approve bookings to issue personalized Boarding Pass PDFs.
              </p>
            </div>
          </div>
          <button
            onClick={() => setStatusFilter('Pending')}
            className="self-start sm:self-auto px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold transition-colors shrink-0"
          >
            Review Pending ({counts.pending})
          </button>
        </div>
      )}

      {/* Metrics Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        {[
          {
            key: 'All' as const,
            label: 'All Bookings',
            count: counts.total,
            activeClass: 'bg-slate-900 text-white border-slate-900',
            textClass: 'text-slate-900',
            labelClass: 'text-slate-500',
            icon: CalendarCheck
          },
          {
            key: 'Pending' as const,
            label: 'Pending',
            count: counts.pending,
            activeClass: 'bg-amber-600 text-white border-amber-600',
            textClass: 'text-amber-900',
            labelClass: 'text-amber-700',
            icon: Clock
          },
          {
            key: 'Confirmed' as const,
            label: 'Confirmed',
            count: counts.confirmed,
            activeClass: 'bg-emerald-700 text-white border-emerald-700',
            textClass: 'text-emerald-900',
            labelClass: 'text-emerald-700',
            icon: CheckCircle
          },
          {
            key: 'Rejected' as const,
            label: 'Rejected',
            count: counts.rejected,
            activeClass: 'bg-rose-700 text-white border-rose-700',
            textClass: 'text-rose-900',
            labelClass: 'text-rose-700',
            icon: XCircle
          }
        ].map((card) => {
          const Icon = card.icon;
          const isActive = statusFilter === card.key;
          return (
            <button
              key={card.key}
              type="button"
              onClick={() => setStatusFilter(card.key)}
              className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
                isActive ? `${card.activeClass} shadow-sm` : 'bg-white border-slate-200/80 hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <span className={`text-[11px] font-semibold uppercase tracking-wider ${isActive ? 'text-white/85' : card.labelClass}`}>
                  {card.label}
                </span>
                <Icon className={`w-4 h-4 ${isActive ? 'text-white/85' : card.labelClass}`} />
              </div>
              <div className={`font-volkhov font-bold text-2xl ${isActive ? 'text-white' : card.textClass}`}>
                {card.count}
              </div>
            </button>
          );
        })}
      </div>

      {/* Search, Trip Filter & Grouping Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs space-y-3">
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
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

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={tripFilter}
              onChange={(e) => setTripFilter(e.target.value)}
              className="px-3 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 bg-white"
            >
              <option value="All">All Trips</option>
              {trips.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title} ({t.status})
                </option>
              ))}
            </select>

            <div className="flex items-center bg-slate-100 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setGroupByTrip(false)}
                className={`inline-flex items-center space-x-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold ${
                  !groupByTrip ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                <List className="w-3.5 h-3.5" />
                <span>List</span>
              </button>
              <button
                type="button"
                onClick={() => setGroupByTrip(true)}
                className={`inline-flex items-center space-x-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold ${
                  groupByTrip ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Group by Trip</span>
              </button>
            </div>

            <button
              onClick={() => void fetchBookings(true)}
              disabled={isRefreshing}
              className="inline-flex items-center space-x-1.5 px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span>{isRefreshing ? 'Refreshing...' : 'Refresh'}</span>
            </button>
          </div>
        </div>

        {tripFilter !== 'All' && (
          <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-slate-500 font-medium">Quick tools for selected trip:</span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => void api.downloadTripManifestCsv(tripFilter)}
                className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-semibold"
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
                className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 text-xs font-semibold"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copy Confirmed Phones</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Bookings Display: Grouped by Trip or Flat List */}
      {isLoading ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-10 text-center text-slate-400 text-xs">
          Loading bookings...
        </div>
      ) : filteredBookings.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-10 text-center text-slate-400">
          <CalendarCheck className="w-8 h-8 text-slate-300 mx-auto mb-2" />
          <p className="text-sm font-semibold text-slate-600">No bookings found</p>
          <p className="text-xs text-slate-400 mt-1">
            Try clearing your search or switching the status filter above.
          </p>
        </div>
      ) : groupByTrip ? (
        <div className="space-y-4">
          {Object.entries(groupedByTrip).map(([tId, group]) => {
            const pendingInGroup = group.items.filter((i) => i.bookingStatus === 'Pending').length;
            const confirmedInGroup = group.items.filter((i) => i.bookingStatus === 'Confirmed').length;
            return (
              <div key={tId} className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
                <div className="px-5 py-4 bg-slate-50 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-volkhov font-bold text-base text-slate-900">{group.tripTitle}</h3>
                    <p className="text-[11px] text-slate-500">
                      {group.items.length} registration(s) · {pendingInGroup} pending · {confirmedInGroup} confirmed
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void api.downloadTripManifestCsv(tId)}
                    className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-xs font-semibold text-slate-700"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export CSV</span>
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <tbody className="divide-y divide-slate-100 font-medium">
                      {renderBookingRows(group.items)}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold border-b border-slate-100">
                <tr>
                  <th className="px-5 py-3.5">Traveler</th>
                  <th className="px-5 py-3.5">Trip &amp; Participants</th>
                  <th className="px-5 py-3.5">Payment</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {renderBookingRows(filteredBookings)}
              </tbody>
            </table>
          </div>
        </div>
      )}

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
        }}
      />

      {/* Rejection Reason Modal */}
      {rejectCandidate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-100 space-y-4 font-poppins">
            <div className="flex items-center space-x-3 text-rose-600">
              <div className="p-3 bg-rose-50 rounded-xl">
                <XCircle className="w-6 h-6" />
              </div>
              <h4 className="font-volkhov font-bold text-lg text-slate-900">
                Reject Registration?
              </h4>
            </div>

            <p className="text-sm text-slate-600 leading-relaxed">
              Rejecting <strong className="font-mono text-slate-900">{rejectCandidate.bookingReference}</strong> for{' '}
              <strong>{rejectCandidate.customerName}</strong> will email them your rejection reason.
            </p>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Rejection Reason *
              </label>
              <textarea
                rows={3}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="e.g. Receipt image is unreadable or payment amount does not match..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-rose-500/30"
              />
            </div>

            <div className="flex items-center justify-end space-x-3 pt-2">
              <button
                onClick={() => setRejectCandidate(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                disabled={updatingId === rejectCandidate.id || !rejectReason.trim()}
                onClick={() => void handleConfirmReject()}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs sm:text-sm font-semibold shadow-sm disabled:opacity-50"
              >
                {updatingId === rejectCandidate.id ? 'Rejecting...' : 'Confirm Rejection'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
