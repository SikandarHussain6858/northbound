import React, { useState, useEffect, useCallback, useMemo } from 'react';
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
  FileSpreadsheet,
  MessageCircle,
  Copy,
  Mail,
  Table2,
  List,
  Ticket,
  Edit2,
  Trash2
} from 'lucide-react';
import { api, BookingCounts, notifyTripsRefresh } from '../../services/api';
import { Booking, BookingStatus } from '../../types/booking';
import type { Trip } from '../../types/trip';
import { BookingDetailModal } from './BookingDetailModal';
import { EditRegistrationModal } from './EditRegistrationModal';
import { RowActionMenu, type RowActionItem } from './RowActionMenu';
import { ReceiptThumbnail } from './ReceiptThumbnail';
import { ExportExcelModal } from './ExportExcelModal';
import { ADMIN_BOOKINGS_UPDATED_EVENT } from './AdminLayout';

function formatCellAnswer(ans?: NonNullable<Booking['customAnswers']>[number]): string {
  if (!ans) return '—';
  if (Array.isArray(ans.value)) return ans.value.length > 0 ? ans.value.join(', ') : '—';
  if (typeof ans.value === 'boolean') return ans.value ? 'Yes' : 'No';
  if (ans.fileName) return ans.fileName;
  if (ans.value === undefined || ans.value === null || String(ans.value).trim() === '') return '—';
  return String(ans.value);
}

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
  const [isExportingExcel, setIsExportingExcel] = useState(false);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | BookingStatus>('All');
  const [tripFilter, setTripFilter] = useState<string>('All');
  const [viewMode, setViewMode] = useState<'spreadsheet' | 'list'>('spreadsheet');

  // Detail / Edit / Delete / Reject Modal States
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [editCandidate, setEditCandidate] = useState<Booking | null>(null);
  const [deleteCandidate, setDeleteCandidate] = useState<Booking | null>(null);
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
      setErrorMessage(err instanceof Error ? err.message : 'Failed to load registrations.');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void fetchBookings(false);
  }, [fetchBookings]);

  const filteredBookings = useMemo(() => {
    const term = searchTerm.toLowerCase().trim();
    return bookings.filter((b) => {
      const matchesSearch =
        !term ||
        b.customerName.toLowerCase().includes(term) ||
        b.phoneNumber.includes(term) ||
        b.bookingReference.toLowerCase().includes(term) ||
        b.email.toLowerCase().includes(term);

      const matchesStatus = statusFilter === 'All' || b.bookingStatus === statusFilter;
      const matchesTrip = tripFilter === 'All' || b.tripId === tripFilter;

      return matchesSearch && matchesStatus && matchesTrip;
    });
  }, [bookings, searchTerm, statusFilter, tripFilter]);

  const selectedTripObj = useMemo(
    () => (tripFilter !== 'All' ? trips.find((t) => t.id === tripFilter) || null : null),
    [trips, tripFilter]
  );

  // Discover dynamic spreadsheet columns for all custom form questions in the current view
  const customColumns = useMemo(() => {
    const cols: Array<{ key: string; label: string }> = [];
    const seen = new Set<string>();

    if (selectedTripObj?.customFields) {
      for (const f of selectedTripObj.customFields) {
        const key = `id:${f.id}`;
        if (!seen.has(key)) {
          seen.add(key);
          cols.push({ key, label: f.label });
        }
      }
    } else if (trips.length > 0) {
      const tripMap = new Map(trips.map((t) => [t.id, t]));
      for (const b of filteredBookings) {
        const t = tripMap.get(b.tripId);
        if (t?.customFields) {
          for (const f of t.customFields) {
            const key = `label:${f.label.trim().toLowerCase()}`;
            if (!seen.has(key)) {
              seen.add(key);
              cols.push({ key, label: f.label });
            }
          }
        }
      }
    }

    for (const b of filteredBookings) {
      for (const ans of b.customAnswers ?? []) {
        const key = selectedTripObj
          ? `id:${ans.fieldId}`
          : `label:${(ans.label || ans.fieldId).trim().toLowerCase()}`;
        if (!seen.has(key)) {
          seen.add(key);
          cols.push({ key, label: ans.label || ans.fieldId });
        }
      }
    }

    return cols;
  }, [selectedTripObj, trips, filteredBookings]);

  const handleOpenDetails = (booking: Booking) => {
    setSelectedBooking(booking);
    setIsDetailOpen(true);
  };

  const handleQuickApprove = async (booking: Booking) => {
    setUpdatingId(booking.id);
    setErrorMessage(null);
    try {
      const res = await api.approveBooking(booking.id, 'Approved via registrations sheet');
      await fetchBookings(false);
      window.dispatchEvent(new Event(ADMIN_BOOKINGS_UPDATED_EVENT));
      notifyTripsRefresh();
      showNotice(
        res.alreadyConfirmed
          ? `Registration ${booking.bookingReference} is already Confirmed.`
          : `Registration ${booking.bookingReference} approved & Boarding Pass sent to ${booking.email}.`
      );
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to approve registration.');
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
      showNotice(`Registration ${rejectCandidate.bookingReference} rejected and traveler notified.`);
      setRejectCandidate(null);
      setRejectReason('');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to reject registration.');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteCandidate) return;
    setUpdatingId(deleteCandidate.id);
    setErrorMessage(null);
    try {
      await api.deleteAdminBooking(deleteCandidate.id);
      if (selectedBooking?.id === deleteCandidate.id) {
        setIsDetailOpen(false);
        setSelectedBooking(null);
      }
      await fetchBookings(false);
      window.dispatchEvent(new Event(ADMIN_BOOKINGS_UPDATED_EVENT));
      notifyTripsRefresh();
      showNotice(`Deleted registration ${deleteCandidate.bookingReference} (${deleteCandidate.customerName}).`);
      setDeleteCandidate(null);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to delete registration.');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleExportExcel = async (selectedColumns: string[]) => {
    setIsExportingExcel(true);
    setErrorMessage(null);
    try {
      await api.downloadRegistrationsExcel({
        tripId: tripFilter,
        status: statusFilter,
        search: searchTerm,
        columns: selectedColumns
      });
      setIsExportModalOpen(false);
      showNotice(
        `Excel (.xlsx) workbook downloaded (${selectedColumns.length} column${
          selectedColumns.length === 1 ? '' : 's'
        }).`
      );
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to export Excel workbook.');
    } finally {
      setIsExportingExcel(false);
    }
  };

  const buildRowActions = (b: Booking): RowActionItem[] => {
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
      `Assalam-o-Alaikum ${b.customerName}, regarding your Northbound registration ${b.bookingReference} (${b.tripTitle}).${groupPart}`
    )}`;

    const items: RowActionItem[] = [
      {
        label: 'View Full Details & Receipt',
        icon: <Eye className="w-3.5 h-3.5" />,
        onClick: () => handleOpenDetails(b)
      },
      {
        label: 'Edit Row',
        icon: <Edit2 className="w-3.5 h-3.5 text-slate-700" />,
        onClick: () => setEditCandidate(b)
      },
      {
        label: 'Message on WhatsApp',
        icon: <MessageCircle className="w-3.5 h-3.5 text-emerald-600" />,
        dividerBefore: true,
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
      items.push({
        label: 'Download Boarding Pass PDF',
        icon: <Ticket className="w-3.5 h-3.5 text-indigo-600" />,
        onClick: () => void api.downloadBoardingPassPdf(b.id, b.bookingReference)
      });
    }

    if (b.bookingStatus === 'Pending') {
      items.push({
        label: 'Reject Registration',
        icon: <XCircle className="w-3.5 h-3.5" />,
        danger: true,
        dividerBefore: true,
        disabled: updatingId === b.id,
        onClick: () => {
          setRejectCandidate(b);
          setRejectReason('');
        }
      });
    }

    items.push({
      label: 'Delete Row',
      icon: <Trash2 className="w-3.5 h-3.5" />,
      danger: true,
      dividerBefore: b.bookingStatus !== 'Pending',
      disabled: updatingId === b.id,
      onClick: () => setDeleteCandidate(b)
    });

    return items;
  };

  return (
    <div className="space-y-5 animate-fadeIn font-poppins">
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
                Review form answers &amp; receipts, then approve to issue Boarding Pass PDFs.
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
            label: 'All Responses',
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

      {/* Search, Trip Filter, View Switcher & Excel Export Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs space-y-3">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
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
              className="px-3 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 bg-white max-w-[240px]"
            >
              <option value="All">All Trips ({bookings.length})</option>
              {trips.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title} ({t.status})
                </option>
              ))}
            </select>

            <div className="flex items-center bg-slate-100 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setViewMode('spreadsheet')}
                className={`inline-flex items-center space-x-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold ${
                  viewMode === 'spreadsheet' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                <Table2 className="w-3.5 h-3.5" />
                <span>Spreadsheet</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`inline-flex items-center space-x-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold ${
                  viewMode === 'list' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                <List className="w-3.5 h-3.5" />
                <span>Compact</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setIsExportModalOpen(true)}
              disabled={isExportingExcel || filteredBookings.length === 0}
              className="inline-flex items-center space-x-1.5 px-3.5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold disabled:opacity-50 transition-colors"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>{isExportingExcel ? 'Exporting...' : 'Export Excel (.xlsx)'}</span>
            </button>

            <button
              onClick={() => void fetchBookings(true)}
              disabled={isRefreshing}
              className="inline-flex items-center space-x-1.5 px-3 py-2.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">{isRefreshing ? 'Refreshing...' : 'Refresh'}</span>
            </button>
          </div>
        </div>

        {tripFilter !== 'All' && (
          <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-slate-500 font-medium">
              Showing {filteredBookings.length} row(s) · {customColumns.length} custom form column(s)
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => void api.downloadTripManifestCsv(tripFilter, 'All')}
                className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 text-xs font-semibold"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export CSV</span>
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

      {/* Main Data Surface */}
      {isLoading ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-10 text-center text-slate-400 text-xs">
          Loading registrations...
        </div>
      ) : filteredBookings.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-10 text-center text-slate-400">
          <CalendarCheck className="w-8 h-8 text-slate-300 mx-auto mb-2" />
          <p className="text-sm font-semibold text-slate-600">No registrations found</p>
          <p className="text-xs text-slate-400 mt-1">
            Try clearing your search or switching the status/trip filter above.
          </p>
        </div>
      ) : viewMode === 'spreadsheet' ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50 text-slate-600 uppercase tracking-wider font-semibold border-b border-slate-200">
                <tr>
                  <th className="px-3 py-3 border-r border-slate-200/70 w-10 text-center">#</th>
                  <th className="px-4 py-3 border-r border-slate-200/70 sticky left-0 z-10 bg-slate-50 min-w-[190px]">
                    Traveler &amp; Ref
                  </th>
                  <th className="px-3.5 py-3 border-r border-slate-200/70 whitespace-nowrap">Status</th>
                  <th className="px-3.5 py-3 border-r border-slate-200/70 whitespace-nowrap">Submitted</th>
                  {tripFilter === 'All' && (
                    <th className="px-3.5 py-3 border-r border-slate-200/70 min-w-[170px]">Trip</th>
                  )}
                  <th className="px-3.5 py-3 border-r border-slate-200/70 whitespace-nowrap">Phone / WhatsApp</th>
                  <th className="px-3.5 py-3 border-r border-slate-200/70 min-w-[170px]">Email</th>
                  <th className="px-3 py-3 border-r border-slate-200/70 text-center whitespace-nowrap">Seats</th>
                  <th className="px-3.5 py-3 border-r border-slate-200/70 whitespace-nowrap">Amount</th>
                  <th className="px-3.5 py-3 border-r border-slate-200/70 whitespace-nowrap">Payment Ref</th>
                  <th className="px-3.5 py-3 border-r border-slate-200/70 whitespace-nowrap">Receipt</th>
                  <th className="px-3.5 py-3 border-r border-slate-200/70 min-w-[160px]">Special Notes</th>
                  {customColumns.map((col) => (
                    <th
                      key={col.key}
                      className="px-3.5 py-3 border-r border-slate-200/70 min-w-[160px] max-w-[260px]"
                    >
                      <span className="line-clamp-2">{col.label}</span>
                    </th>
                  ))}
                  <th className="px-4 py-3 text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredBookings.map((b, idx) => {
                  const answerMap = new Map<string, NonNullable<Booking['customAnswers']>[number]>();
                  for (const ans of b.customAnswers ?? []) {
                    const key = selectedTripObj
                      ? `id:${ans.fieldId}`
                      : `label:${(ans.label || ans.fieldId).trim().toLowerCase()}`;
                    answerMap.set(key, ans);
                  }
                  const hasReceiptWaiting = b.bookingStatus === 'Pending' && Boolean(b.paymentReceiptUrl);
                  const dateLabel = new Date(b.bookingDate).toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric',
                    year: '2-digit'
                  });

                  return (
                    <tr
                      key={b.id}
                      onClick={() => handleOpenDetails(b)}
                      className="hover:bg-slate-50/90 transition-colors cursor-pointer group"
                    >
                      <td className="px-3 py-3 border-r border-slate-100 text-center text-slate-400 font-mono">
                        {idx + 1}
                      </td>
                      <td className="px-4 py-3 border-r border-slate-100 sticky left-0 z-10 bg-white group-hover:bg-slate-50">
                        <div className="font-semibold text-slate-900 truncate max-w-[180px]">
                          {b.customerName}
                        </div>
                        <div className="text-[11px] font-mono text-slate-500">{b.bookingReference}</div>
                      </td>
                      <td className="px-3.5 py-3 border-r border-slate-100 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ${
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
                      <td className="px-3.5 py-3 border-r border-slate-100 whitespace-nowrap text-slate-600">
                        {dateLabel}
                      </td>
                      {tripFilter === 'All' && (
                        <td className="px-3.5 py-3 border-r border-slate-100 max-w-[200px] truncate text-slate-800 font-medium">
                          {b.tripTitle}
                        </td>
                      )}
                      <td className="px-3.5 py-3 border-r border-slate-100 whitespace-nowrap font-mono text-slate-700">
                        {b.phoneNumber}
                      </td>
                      <td className="px-3.5 py-3 border-r border-slate-100 text-slate-700 max-w-[200px] truncate">
                        {b.email}
                      </td>
                      <td className="px-3 py-3 border-r border-slate-100 text-center font-semibold text-slate-900">
                        {b.numberOfParticipants}
                      </td>
                      <td className="px-3.5 py-3 border-r border-slate-100 whitespace-nowrap font-semibold text-slate-900">
                        {b.formattedAmount || `PKR ${b.totalBookingAmount.toLocaleString()}`}
                      </td>
                      <td className="px-3.5 py-3 border-r border-slate-100 whitespace-nowrap font-mono text-slate-600">
                        {b.paymentReference || '—'}
                      </td>
                      <td
                        className="px-3.5 py-2 border-r border-slate-100 whitespace-nowrap"
                        onClick={b.paymentReceiptUrl ? (e) => e.stopPropagation() : undefined}
                      >
                        {b.paymentReceiptUrl ? (
                          <ReceiptThumbnail
                            receiptUrl={b.paymentReceiptUrl}
                            bookingReference={b.bookingReference}
                            customerName={b.customerName}
                            paymentReference={b.paymentReference}
                          />
                        ) : (
                          <span className="text-slate-400">None</span>
                        )}
                      </td>
                      <td className="px-3.5 py-3 border-r border-slate-100 max-w-[200px] truncate text-slate-600">
                        {b.specialRequests || '—'}
                      </td>
                      {customColumns.map((col) => (
                        <td
                          key={col.key}
                          className="px-3.5 py-3 border-r border-slate-100 max-w-[240px] truncate text-slate-700"
                          title={formatCellAnswer(answerMap.get(col.key))}
                        >
                          {formatCellAnswer(answerMap.get(col.key))}
                        </td>
                      ))}
                      <td
                        className="px-4 py-3 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center space-x-1.5">
                          {b.bookingStatus === 'Pending' && (
                            <button
                              type="button"
                              disabled={updatingId === b.id}
                              onClick={() => void handleQuickApprove(b)}
                              className={`px-2.5 py-1 rounded-lg text-white font-semibold text-[11px] transition-colors disabled:opacity-50 ${
                                hasReceiptWaiting
                                  ? 'bg-indigo-600 hover:bg-indigo-700'
                                  : 'bg-emerald-600 hover:bg-emerald-700'
                              }`}
                            >
                              {updatingId === b.id ? '...' : 'Approve'}
                            </button>
                          )}
                          <button
                            type="button"
                            title="Edit row"
                            onClick={() => setEditCandidate(b)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            title="Delete row"
                            onClick={() => setDeleteCandidate(b)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                          <RowActionMenu items={buildRowActions(b)} />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold border-b border-slate-100">
                <tr>
                  <th className="px-5 py-3.5">Traveler</th>
                  <th className="px-5 py-3.5">Trip &amp; Participants</th>
                  <th className="px-5 py-3.5">Receipt</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {filteredBookings.map((b) => {
                  const dateStr = new Date(b.bookingDate).toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric'
                  });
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
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <div className="font-semibold text-slate-800 max-w-[220px] truncate">{b.tripTitle}</div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {b.numberOfParticipants} {b.numberOfParticipants === 1 ? 'participant' : 'participants'} · {dateStr}
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className="min-w-0">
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
                                  Verified
                                </span>
                              ) : (
                                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-600">
                                  Pending
                                </span>
                              )}
                            </div>
                          </div>
                          {b.paymentReceiptUrl && (
                            <div onClick={(e) => e.stopPropagation()} className="shrink-0">
                              <ReceiptThumbnail
                                receiptUrl={b.paymentReceiptUrl}
                                bookingReference={b.bookingReference}
                                customerName={b.customerName}
                                paymentReference={b.paymentReference}
                              />
                            </div>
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
                          <RowActionMenu items={buildRowActions(b)} />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Export Excel Column Picker Modal */}
      <ExportExcelModal
        isOpen={isExportModalOpen}
        onClose={() => setIsExportModalOpen(false)}
        scopeLabel={`${
          selectedTripObj ? selectedTripObj.title : 'All Trips'
        } · ${filteredBookings.length} registration${filteredBookings.length === 1 ? '' : 's'}${
          statusFilter !== 'All' ? ` (${statusFilter})` : ''
        }`}
        customColumns={customColumns.map((c) => ({
          id: `custom:${c.key}`,
          label: c.label
        }))}
        isExporting={isExportingExcel}
        onConfirmExport={handleExportExcel}
      />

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
        onEdit={(b) => {
          setIsDetailOpen(false);
          setEditCandidate(b);
        }}
        onDelete={(b) => {
          setIsDetailOpen(false);
          setDeleteCandidate(b);
        }}
      />

      {/* Edit Registration Modal */}
      <EditRegistrationModal
        booking={editCandidate}
        trip={editCandidate ? trips.find((t) => t.id === editCandidate.tripId) : null}
        isOpen={Boolean(editCandidate)}
        onClose={() => setEditCandidate(null)}
        onSaved={(updated) => {
          if (selectedBooking?.id === updated.id) {
            setSelectedBooking(updated);
          }
          void fetchBookings(false);
          showNotice(`Saved changes to ${updated.bookingReference}.`);
        }}
      />

      {/* Delete Registration Confirmation Modal */}
      {deleteCandidate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-100 space-y-4 font-poppins">
            <div className="flex items-center space-x-3 text-rose-600">
              <div className="p-3 bg-rose-50 rounded-xl">
                <Trash2 className="w-6 h-6" />
              </div>
              <h4 className="font-volkhov font-bold text-lg text-slate-900">
                Delete Registration?
              </h4>
            </div>
            <p className="text-sm text-slate-600 leading-relaxed">
              Are you sure you want to permanently delete{' '}
              <strong className="font-mono text-slate-900">{deleteCandidate.bookingReference}</strong> (
              <strong>{deleteCandidate.customerName}</strong>)? This also deletes any uploaded receipt or form files for this row.
            </p>
            <div className="flex items-center justify-end space-x-3 pt-2">
              <button
                onClick={() => setDeleteCandidate(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                disabled={updatingId === deleteCandidate.id}
                onClick={() => void handleConfirmDelete()}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs sm:text-sm font-semibold shadow-sm disabled:opacity-50"
              >
                {updatingId === deleteCandidate.id ? 'Deleting...' : 'Delete Row'}
              </button>
            </div>
          </div>
        </div>
      )}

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
