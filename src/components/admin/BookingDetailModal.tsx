import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  User,
  Phone,
  Mail,
  Calendar,
  Compass,
  Users,
  History,
  CheckCircle2,
  XCircle,
  AlertCircle,
  FileText,
  Download,
  ShieldCheck,
  MessageSquarePlus,
  Send,
  Ticket,
  Receipt,
  Edit2,
  Trash2,
  ZoomIn
} from 'lucide-react';
import { Booking } from '../../types/booking';
import { Trip } from '../../types/trip';
import { api, notifyTripsRefresh } from '../../services/api';
import { ADMIN_BOOKINGS_UPDATED_EVENT } from './AdminLayout';
import { ReceiptLightboxModal } from './ReceiptThumbnail';

interface BookingDetailModalProps {
  booking: Booking | null;
  trip?: Trip | null;
  isOpen: boolean;
  onClose: () => void;
  onStatusChanged?: (updated: Booking) => void;
  onEdit?: (booking: Booking) => void;
  onDelete?: (booking: Booking) => void;
}

export const BookingDetailModal: React.FC<BookingDetailModalProps> = ({
  booking,
  trip,
  isOpen,
  onClose,
  onStatusChanged,
  onEdit,
  onDelete
}) => {
  const [statusNote, setStatusNote] = useState('');
  const [showRejectBox, setShowRejectBox] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [internalNoteInput, setInternalNoteInput] = useState('');
  const [actionError, setActionError] = useState('');
  const [actionNotice, setActionNotice] = useState('');
  const [isUpdating, setIsUpdating] = useState(false);

  const [receiptPreview, setReceiptPreview] = useState<{ blobUrl: string; mimeType: string } | null>(null);
  const [receiptLoading, setReceiptLoading] = useState(false);
  const [receiptLightboxOpen, setReceiptLightboxOpen] = useState(false);

  useEffect(() => {
    let active = true;
    let createdUrl: string | null = null;

    if (isOpen && booking?.paymentReceiptUrl) {
      setReceiptLoading(true);
      void api
        .fetchProtectedFileBlobUrl(booking.paymentReceiptUrl)
        .then((res) => {
          createdUrl = res.blobUrl;
          if (active) setReceiptPreview(res);
        })
        .catch(() => {
          if (active) setReceiptPreview(null);
        })
        .finally(() => {
          if (active) setReceiptLoading(false);
        });
    } else {
      setReceiptPreview(null);
    }

    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [isOpen, booking?.id, booking?.paymentReceiptUrl]);

  useEffect(() => {
    if (!isOpen) {
      setShowRejectBox(false);
      setRejectReason('');
      setStatusNote('');
      setInternalNoteInput('');
      setActionError('');
      setActionNotice('');
    }
  }, [isOpen, booking?.id]);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen || !booking) return null;

  const handleApprove = async () => {
    if (isUpdating) return;
    setActionError('');
    setActionNotice('');
    setIsUpdating(true);
    try {
      const res = await api.approveBooking(booking.id, statusNote.trim() || undefined);
      window.dispatchEvent(new Event(ADMIN_BOOKINGS_UPDATED_EVENT));
      notifyTripsRefresh();
      onStatusChanged?.(res.booking);
      setStatusNote('');
      setActionNotice(
        res.alreadyConfirmed
          ? 'Booking is already Confirmed.'
          : 'Booking approved! Boarding pass PDF generated and confirmation email sent.'
      );
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : 'Failed to approve booking.');
    } finally {
      setIsUpdating(false);
    }
  };

  const handleReject = async () => {
    if (isUpdating) return;
    const trimmed = rejectReason.trim();
    if (!trimmed) {
      setActionError('Please enter a rejection reason.');
      return;
    }
    setActionError('');
    setActionNotice('');
    setIsUpdating(true);
    try {
      const updated = await api.rejectBooking(booking.id, trimmed);
      window.dispatchEvent(new Event(ADMIN_BOOKINGS_UPDATED_EVENT));
      notifyTripsRefresh();
      onStatusChanged?.(updated);
      setShowRejectBox(false);
      setRejectReason('');
      setActionNotice('Booking rejected and rejection email sent to traveler.');
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : 'Failed to reject booking.');
    } finally {
      setIsUpdating(false);
    }
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    const content = internalNoteInput.trim();
    if (!content || isUpdating) return;
    setActionError('');
    setIsUpdating(true);
    try {
      const res = await api.addBookingNote(booking.id, content);
      onStatusChanged?.(res.booking);
      setInternalNoteInput('');
      setActionNotice('Internal note added.');
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : 'Failed to add internal note.');
    } finally {
      setIsUpdating(false);
    }
  };

  const handleDownloadProtectedFile = async (url: string, filename: string) => {
    try {
      const res = await api.fetchProtectedFileBlobUrl(
        url.includes('?') ? `${url}&download=1` : `${url}?download=1`
      );
      const link = document.createElement('a');
      link.href = res.blobUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(res.blobUrl);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to download file.');
    }
  };

  const handleResendEmail = async () => {
    if (isUpdating) return;
    setActionError('');
    setIsUpdating(true);
    try {
      const res = await api.resendBookingEmail(booking.id);
      const refreshed = await api.getAdminBookings({ search: booking.bookingReference });
      const updated = refreshed.bookings.find((b) => b.id === booking.id);
      if (updated) onStatusChanged?.(updated);
      setActionNotice(`Email (${res.template}) ${res.status} via ${res.provider}.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to resend email.');
    } finally {
      setIsUpdating(false);
    }
  };

  const formattedBookingDate = new Date(booking.bookingDate).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 md:p-6 bg-black/70 backdrop-blur-sm overflow-hidden font-poppins">
      <div className="relative w-full max-w-4xl max-h-[calc(100dvh-1rem)] sm:max-h-[calc(100dvh-2rem)] md:max-h-[92dvh] bg-white rounded-2xl sm:rounded-3xl shadow-2xl border border-slate-200/80 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-4 py-4 sm:px-6 sm:py-5 border-b border-slate-100 flex items-center justify-between flex-shrink-0 bg-white">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="font-mono font-bold text-lg sm:text-xl text-slate-900">
                {booking.bookingReference}
              </span>
              <span
                className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                  booking.bookingStatus === 'Confirmed'
                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                    : booking.bookingStatus === 'Pending'
                    ? 'bg-amber-50 text-amber-800 border border-amber-200'
                    : 'bg-rose-50 text-rose-800 border border-rose-200'
                }`}
              >
                {booking.bookingStatus}
              </span>
              {booking.formVersionNumber && (
                <span className="px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-xs font-semibold">
                  Form v{booking.formVersionNumber}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Submitted on {formattedBookingDate}
            </p>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-6 space-y-6">
          {actionNotice && (
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs sm:text-sm flex items-center space-x-2">
              <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
              <span>{actionNotice}</span>
            </div>
          )}

          {actionError && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs sm:text-sm flex items-center space-x-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{actionError}</span>
            </div>
          )}

          {booking.bookingStatus === 'Rejected' && booking.rejectionReason && (
            <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-xs space-y-1">
              <div className="font-bold uppercase tracking-wider text-rose-700">Rejection Reason</div>
              <p className="text-sm">{booking.rejectionReason}</p>
            </div>
          )}

          {/* Customer & Trip Overview Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-slate-50/70 p-5 rounded-xl border border-slate-200/70 space-y-3">
              <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center space-x-2">
                <User className="w-4 h-4 text-slate-700" />
                <span>Participant Information</span>
              </h4>
              <div className="space-y-2.5 text-sm">
                <div>
                  <span className="text-slate-400 block text-xs">Full Name</span>
                  <span className="font-semibold text-slate-900">{booking.customerName}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-xs">Phone / WhatsApp</span>
                  <a href={`tel:${booking.phoneNumber}`} className="font-medium text-slate-900 hover:underline inline-flex items-center space-x-1.5">
                    <Phone className="w-3.5 h-3.5 text-slate-400" />
                    <span>{booking.phoneNumber}</span>
                  </a>
                </div>
                <div>
                  <span className="text-slate-400 block text-xs">Email Address</span>
                  <a href={`mailto:${booking.email}`} className="font-medium text-slate-900 hover:underline inline-flex items-center space-x-1.5 break-all">
                    <Mail className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                    <span>{booking.email}</span>
                  </a>
                </div>
              </div>
            </div>

            <div className="bg-slate-50/70 p-5 rounded-xl border border-slate-200/70 space-y-3">
              <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center space-x-2">
                <Compass className="w-4 h-4 text-slate-700" />
                <span>Expedition &amp; Amount</span>
              </h4>
              <div className="space-y-2.5 text-sm">
                <div>
                  <span className="text-slate-400 block text-xs">Trip</span>
                  <span className="font-bold text-slate-900">{booking.tripTitle}</span>
                </div>
                {trip && (
                  <div className="flex items-center space-x-2 text-xs text-slate-600">
                    <Calendar className="w-3.5 h-3.5 text-slate-400" />
                    <span>{trip.dates}</span>
                    <span>·</span>
                    <span>{trip.duration}</span>
                  </div>
                )}
                <div className="pt-2 border-t border-slate-200/70 flex items-center justify-between">
                  <div>
                    <span className="text-slate-400 block text-xs">Participants</span>
                    <span className="font-bold text-slate-900 inline-flex items-center space-x-1">
                      <Users className="w-3.5 h-3.5 text-slate-500" />
                      <span>{booking.numberOfParticipants}</span>
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-slate-400 block text-xs">Total Amount</span>
                    <span className="font-volkhov font-bold text-lg text-slate-900">
                      {booking.formattedAmount || `PKR ${booking.totalBookingAmount.toLocaleString()}`}
                    </span>
                  </div>
                </div>
                {booking.pricingBreakdown && booking.pricingBreakdown.totalDiscount > 0 && (
                  <div className="pt-2 border-t border-slate-200/70 space-y-1 text-xs">
                    <div className="flex items-center justify-between text-slate-500">
                      <span>
                        Subtotal ({booking.pricingBreakdown.participants} × PKR{' '}
                        {booking.pricingBreakdown.basePricePerPerson.toLocaleString()})
                      </span>
                      <span>PKR {booking.pricingBreakdown.subtotal.toLocaleString()}</span>
                    </div>
                    {booking.pricingBreakdown.appliedDiscounts.map((d, i) => (
                      <div
                        key={`${d.kind}-${i}`}
                        className="flex items-center justify-between text-emerald-700 font-semibold"
                      >
                        <span>{d.label}</span>
                        <span>-PKR {d.totalSavings.toLocaleString()}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Manual Payment Verification Panel */}
          <div className="bg-slate-50/80 p-5 rounded-2xl border border-slate-200/80 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center space-x-1.5">
                <Receipt className="w-4 h-4 text-slate-700" />
                <span>Manual Payment Verification</span>
              </h4>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                  booking.payment.status === 'Paid'
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : 'bg-amber-50 text-amber-800 border border-amber-200'
                }`}
              >
                {booking.payment.status === 'Paid' ? 'Payment Verified' : 'Pending Verification'}
              </span>
            </div>

            {booking.paymentReference && (
              <div className="text-xs text-slate-700">
                <strong>Transaction Reference:</strong>{' '}
                <span className="font-mono">{booking.paymentReference}</span>
              </div>
            )}

            {booking.paymentReceiptUrl ? (
              <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-800">Uploaded Payment Receipt</span>
                  <button
                    type="button"
                    onClick={() =>
                      void handleDownloadProtectedFile(
                        booking.paymentReceiptUrl!,
                        `receipt-${booking.bookingReference}`
                      )
                    }
                    className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download Receipt</span>
                  </button>
                </div>

                {receiptLoading ? (
                  <p className="text-xs text-slate-400">Loading receipt preview...</p>
                ) : receiptPreview && receiptPreview.mimeType.startsWith('image/') ? (
                  <div className="space-y-1.5">
                    <button
                      type="button"
                      onClick={() => setReceiptLightboxOpen(true)}
                      className="relative group/detail-receipt inline-block rounded-xl overflow-hidden border border-slate-200 bg-slate-50 cursor-zoom-in hover:ring-2 hover:ring-indigo-500/40 transition-all"
                      title="Click to enlarge receipt"
                    >
                      <img
                        src={receiptPreview.blobUrl}
                        alt="Payment Receipt"
                        className="max-h-72 object-contain"
                      />
                      <span className="absolute bottom-2 right-2 inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg bg-black/70 text-white text-[11px] font-semibold opacity-90 group-hover/detail-receipt:opacity-100">
                        <ZoomIn className="w-3 h-3" />
                        <span>Click to enlarge</span>
                      </span>
                    </button>
                    <ReceiptLightboxModal
                      isOpen={receiptLightboxOpen}
                      onClose={() => setReceiptLightboxOpen(false)}
                      blobUrl={receiptPreview.blobUrl}
                      bookingReference={booking.bookingReference}
                      customerName={booking.customerName}
                      paymentReference={booking.paymentReference}
                    />
                  </div>
                ) : receiptPreview ? (
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700 flex items-center space-x-2">
                    <FileText className="w-4 h-4 text-slate-600" />
                    <span>PDF Receipt attached ({receiptPreview.mimeType}). Click Download Receipt to view.</span>
                  </div>
                ) : null}
              </div>
            ) : (
              <p className="text-xs text-slate-500 italic">
                No payment receipt uploaded yet.
              </p>
            )}
          </div>

          {/* Group Travelers Breakdown (when 2+ travelers) */}
          {booking.participants && booking.participants.length > 1 && (
            <div className="bg-slate-50/80 p-5 rounded-2xl border border-slate-200/80 space-y-3">
              <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center space-x-1.5">
                <Users className="w-4 h-4 text-slate-700" />
                <span>Group Travelers ({booking.participants.length})</span>
              </h4>
              <div className="space-y-3">
                {booking.participants.map((p, pIdx) => {
                  const pAnswers =
                    pIdx === 0 && (!p.customAnswers || p.customAnswers.length === 0)
                      ? booking.customAnswers || []
                      : p.customAnswers || [];
                  const pPhone = pIdx === 0 ? p.phoneNumber || booking.phoneNumber : p.phoneNumber;
                  const pEmail = pIdx === 0 ? p.email || booking.email : p.email;
                  return (
                    <div
                      key={`participant-detail-${pIdx}`}
                      className="bg-white p-4 rounded-xl border border-slate-200/80 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
                        <div className="flex items-center space-x-2">
                          <span className="px-2 py-0.5 rounded-full bg-slate-900 text-white text-[10px] font-bold uppercase tracking-wider">
                            {pIdx === 0 ? 'Traveler 1 · Lead' : `Traveler ${pIdx + 1}`}
                          </span>
                          <span className="font-bold text-sm text-slate-900">{p.name}</span>
                        </div>
                        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                          {pPhone && <span className="font-mono">{pPhone}</span>}
                          {pEmail && <span>{pEmail}</span>}
                        </div>
                      </div>

                      {pAnswers.length > 0 && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                          {pAnswers.map((ans, aIdx) => (
                            <div key={aIdx} className="bg-slate-50/70 p-2.5 rounded-lg border border-slate-100">
                              <span className="text-[11px] font-semibold text-slate-500 block">
                                {ans.label}
                              </span>
                              {ans.fileUrl ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleDownloadProtectedFile(
                                      ans.fileUrl!,
                                      ans.fileName || `traveler-${pIdx + 1}-upload-${aIdx + 1}`
                                    )
                                  }
                                  className="inline-flex items-center space-x-1 text-xs font-semibold text-indigo-700 hover:underline mt-0.5"
                                >
                                  <Download className="w-3 h-3" />
                                  <span>{ans.fileName || 'Download File'}</span>
                                </button>
                              ) : Array.isArray(ans.value) ? (
                                <span className="font-medium text-slate-900">
                                  {ans.value.length > 0 ? ans.value.join(', ') : 'None selected'}
                                </span>
                              ) : typeof ans.value === 'boolean' ? (
                                <span className={ans.value ? 'text-emerald-700 font-semibold' : 'text-slate-400'}>
                                  {ans.value ? '✓ Yes' : 'No'}
                                </span>
                              ) : (
                                <span className="font-medium text-slate-900">
                                  {ans.value || <span className="text-slate-400 italic">Not provided</span>}
                                </span>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Historical Form Responses */}
          {booking.customAnswers && booking.customAnswers.length > 0 && (
            <div className="bg-slate-50/80 p-5 rounded-2xl border border-slate-100 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center space-x-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-slate-900" />
                  <span>Registration Form Responses ({booking.customAnswers.length})</span>
                </h4>
                {booking.formVersionNumber && (
                  <span className="text-[11px] text-slate-500 font-mono">
                    Preserved Form v{booking.formVersionNumber}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                {booking.customAnswers.map((ans, idx) => (
                  <div key={idx} className="bg-white p-3.5 rounded-xl border border-slate-200/80 space-y-1">
                    <span className="text-[11px] font-semibold text-slate-500 block">
                      {ans.label}
                    </span>
                    {ans.fileUrl ? (
                      <button
                        type="button"
                        onClick={() =>
                          void handleDownloadProtectedFile(
                            ans.fileUrl!,
                            ans.fileName || `upload-${idx + 1}`
                          )
                        }
                        className="inline-flex items-center space-x-1.5 text-xs font-semibold text-indigo-700 hover:underline mt-1"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>{ans.fileName || 'Download Uploaded File'}</span>
                      </button>
                    ) : Array.isArray(ans.value) ? (
                      <span className="font-medium text-slate-900 text-xs sm:text-sm block">
                        {ans.value.length > 0 ? ans.value.join(', ') : 'None selected'}
                      </span>
                    ) : typeof ans.value === 'boolean' ? (
                      <span className={ans.value ? 'text-emerald-700 font-semibold' : 'text-slate-400'}>
                        {ans.value ? '✓ Yes / Agreed' : 'No'}
                      </span>
                    ) : (
                      <span className="font-medium text-slate-900 text-xs sm:text-sm block">
                        {ans.value || <span className="text-slate-400 italic">Not provided</span>}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Policy Acknowledgements */}
          {booking.policyAcknowledgements && booking.policyAcknowledgements.length > 0 && (
            <div className="bg-slate-50/80 p-5 rounded-2xl border border-slate-100 space-y-2.5">
              <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center space-x-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-slate-700" />
                <span>Policy Acknowledgements</span>
              </h4>
              <div className="space-y-1.5 text-xs">
                {booking.policyAcknowledgements.map((ack, idx) => (
                  <div key={idx} className="flex items-center justify-between bg-white px-3.5 py-2 rounded-xl border border-slate-200/70">
                    <span className="font-medium text-slate-800">{ack.title}</span>
                    <span className={ack.accepted ? 'text-emerald-700 font-semibold' : 'text-rose-600 font-semibold'}>
                      {ack.accepted ? '✓ Accepted' : 'Not Accepted'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Special Requests */}
          {booking.specialRequests && (
            <div className="bg-slate-50/80 p-4 rounded-2xl border border-slate-100 space-y-1">
              <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider">Special Requests</h4>
              <p className="text-xs sm:text-sm text-slate-700">{booking.specialRequests}</p>
            </div>
          )}

          {/* Internal Admin Notes */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs space-y-3">
            <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center space-x-1.5">
              <MessageSquarePlus className="w-3.5 h-3.5 text-slate-700" />
              <span>Internal Admin Notes ({booking.internalNotes?.length ?? 0})</span>
            </h4>

            <form onSubmit={handleAddNote} className="flex items-center space-x-2">
              <input
                type="text"
                value={internalNoteInput}
                onChange={(e) => setInternalNoteInput(e.target.value)}
                placeholder="Add internal note (not visible to traveler)..."
                className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-slate-900/30"
              />
              <button
                type="submit"
                disabled={isUpdating || !internalNoteInput.trim()}
                className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold disabled:opacity-50"
              >
                Add Note
              </button>
            </form>

            {booking.internalNotes && booking.internalNotes.length > 0 && (
              <div className="space-y-2 pt-1">
                {booking.internalNotes.map((n) => (
                  <div key={n.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200/60 text-xs">
                    <div className="flex items-center justify-between text-[11px] text-slate-500 mb-1">
                      <span className="font-semibold text-slate-800">{n.author}</span>
                      <span>{new Date(n.createdAt).toLocaleString()}</span>
                    </div>
                    <p className="text-slate-700">{n.content}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Email Delivery History */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center space-x-1.5">
                <Send className="w-3.5 h-3.5 text-slate-700" />
                <span>Automated Email History</span>
              </h4>
              <button
                type="button"
                disabled={isUpdating}
                onClick={() => void handleResendEmail()}
                className="text-xs font-semibold text-indigo-700 hover:underline disabled:opacity-50"
              >
                Resend / Retry Email
              </button>
            </div>

            {!booking.emailLogs || booking.emailLogs.length === 0 ? (
              <p className="text-xs text-slate-400 italic">No email logs recorded yet.</p>
            ) : (
              <div className="space-y-2 text-xs">
                {booking.emailLogs.map((log) => (
                  <div key={log.id} className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200/60">
                    <div>
                      <span className="font-semibold text-slate-900">{log.subject}</span>
                      <div className="text-[11px] text-slate-500">
                        {log.template} · via {log.provider} ({log.attempts} attempt{log.attempts > 1 ? 's' : ''})
                        {log.attachmentName ? ` · Attachment: ${log.attachmentName}` : ''}
                      </div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                        log.status === 'failed'
                          ? 'bg-rose-50 text-rose-700 border border-rose-200'
                          : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      }`}
                    >
                      {log.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Status Audit Trail */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs space-y-3">
            <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center space-x-1.5">
              <History className="w-3.5 h-3.5 text-slate-700" />
              <span>Booking Status History</span>
            </h4>
            <div className="space-y-2.5">
              {booking.auditTrail.map((log, index) => (
                <div key={index} className="flex items-start space-x-3 text-xs">
                  <div className="w-2 h-2 rounded-full bg-slate-900 mt-1.5 flex-shrink-0" />
                  <div className="flex-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900">{log.action}</span>
                      <span className="text-[11px] text-slate-400">
                        {new Date(log.timestamp).toLocaleString()}
                      </span>
                    </div>
                    <p className="text-slate-600 mt-0.5">
                      by <strong className="text-slate-800">{log.actor}</strong>
                      {log.note ? ` — "${log.note}"` : ''}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Reject Reason Box */}
          {showRejectBox && (
            <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 space-y-3">
              <label className="block text-xs font-bold text-rose-900">
                Rejection Reason (Required — sent to traveler via email):
              </label>
              <textarea
                rows={2}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="e.g. Payment receipt could not be verified / invalid transaction ID..."
                className="w-full px-3 py-2 rounded-lg border border-rose-200 bg-white text-xs focus:outline-none"
              />
              <div className="flex items-center justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setShowRejectBox(false)}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isUpdating}
                  onClick={() => void handleReject()}
                  className="px-4 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold disabled:opacity-50"
                >
                  {isUpdating ? 'Rejecting...' : 'Confirm Rejection'}
                </button>
              </div>
            </div>
          )}

          {/* Optional Approval Note */}
          {booking.bookingStatus === 'Pending' && !showRejectBox && (
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200/60 space-y-2">
              <label className="block text-xs font-semibold text-slate-700">
                Optional Approval Note (recorded to status history):
              </label>
              <input
                type="text"
                value={statusNote}
                onChange={(e) => setStatusNote(e.target.value)}
                placeholder="e.g. IBFT verified in bank statement..."
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs focus:outline-none bg-white"
              />
            </div>
          )}
        </div>

        {/* Footer Controls */}
        <div className="flex-shrink-0 p-4 sm:p-5 border-t border-slate-100 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center space-x-2">
            <button
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
            >
              Close
            </button>
            {onEdit && (
              <button
                type="button"
                onClick={() => onEdit(booking)}
                className="inline-flex items-center space-x-1.5 px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-100"
              >
                <Edit2 className="w-3.5 h-3.5" />
                <span>Edit</span>
              </button>
            )}
            {onDelete && (
              <button
                type="button"
                onClick={() => onDelete(booking)}
                className="inline-flex items-center space-x-1.5 px-3.5 py-2.5 rounded-xl border border-rose-200 bg-rose-50 text-xs font-semibold text-rose-700 hover:bg-rose-100"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete</span>
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {booking.bookingStatus === 'Confirmed' && (
              <button
                type="button"
                onClick={() => void api.downloadBoardingPassPdf(booking.id, booking.bookingReference)}
                className="inline-flex items-center space-x-1.5 bg-[#0F162A] hover:bg-[#1E293B] text-white text-xs font-semibold px-4 py-2.5 rounded-xl shadow-xs"
              >
                <Ticket className="w-4 h-4" />
                <span>Download Boarding Pass PDF</span>
              </button>
            )}

            {booking.bookingStatus === 'Pending' && (
              <>
                <button
                  type="button"
                  disabled={isUpdating}
                  onClick={() => void handleApprove()}
                  className="inline-flex items-center space-x-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold px-4 py-2.5 rounded-xl shadow-xs disabled:opacity-60"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{isUpdating ? 'Approving...' : 'Approve & Send Boarding Pass'}</span>
                </button>

                <button
                  type="button"
                  disabled={isUpdating}
                  onClick={() => setShowRejectBox(true)}
                  className="inline-flex items-center space-x-1.5 bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 text-xs font-semibold px-4 py-2.5 rounded-xl disabled:opacity-60"
                >
                  <XCircle className="w-4 h-4" />
                  <span>Reject Booking</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
