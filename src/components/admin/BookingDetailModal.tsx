import React, { useState } from 'react';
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
  FileText
} from 'lucide-react';
import { Booking, BookingStatus } from '../../types/booking';
import { Trip } from '../../types/trip';
import { api, notifyTripsRefresh } from '../../services/api';
import { ADMIN_BOOKINGS_UPDATED_EVENT } from './AdminLayout';

interface BookingDetailModalProps {
  booking: Booking | null;
  trip?: Trip | null;
  isOpen: boolean;
  onClose: () => void;
  onStatusChanged?: (updated: Booking) => void;
}

export const BookingDetailModal: React.FC<BookingDetailModalProps> = ({
  booking,
  trip,
  isOpen,
  onClose,
  onStatusChanged
}) => {
  const [statusNote, setStatusNote] = useState('');
  const [actionError, setActionError] = useState('');
  const [isUpdating, setIsUpdating] = useState(false);

  if (!isOpen || !booking) return null;

  const handleUpdateStatus = async (newStatus: BookingStatus) => {
    if (isUpdating) return;
    setActionError('');
    setIsUpdating(true);
    try {
      const updated = await api.updateBookingStatus(
        booking.id,
        newStatus,
        statusNote.trim() || undefined
      );
      window.dispatchEvent(new Event(ADMIN_BOOKINGS_UPDATED_EVENT));
      notifyTripsRefresh();
      if (onStatusChanged) {
        onStatusChanged(updated);
      }
      setStatusNote('');
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : 'Failed to update booking status.');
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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/70 backdrop-blur-sm animate-fadeIn font-poppins">
      <div className="relative w-full max-w-4xl bg-white rounded-2xl shadow-2xl border border-slate-200/80 max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-5 sm:px-8 border-b border-slate-100 flex items-center justify-between flex-shrink-0 bg-white z-10">
          <div className="flex items-center space-x-3">
            <div>
              <div className="flex items-center space-x-2.5">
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
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Submitted on {formattedBookingDate}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 sm:p-8 overflow-y-auto space-y-7 flex-1">
          {actionError && (
            <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs sm:text-sm flex items-center space-x-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{actionError}</span>
            </div>
          )}

          {/* Customer & Trip Overview Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Customer Details Box */}
            <div className="bg-slate-50/70 p-6 rounded-xl border border-slate-200/70 space-y-4">
              <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center space-x-2">
                <User className="w-4 h-4 text-slate-700" />
                <span>Primary Customer Details</span>
              </h4>

              <div className="space-y-3.5 text-sm">
                <div>
                  <span className="text-slate-400 block text-xs mb-0.5">Full Name</span>
                  <span className="font-semibold text-slate-900">{booking.customerName}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-xs mb-0.5">Contact Phone</span>
                  <a
                    href={`tel:${booking.phoneNumber}`}
                    className="font-medium text-slate-900 hover:underline inline-flex items-center space-x-1.5"
                  >
                    <Phone className="w-3.5 h-3.5 text-slate-400" />
                    <span>{booking.phoneNumber}</span>
                  </a>
                </div>
                <div>
                  <span className="text-slate-400 block text-xs mb-0.5">Email Address</span>
                  <a
                    href={`mailto:${booking.email}`}
                    className="font-medium text-slate-900 hover:underline inline-flex items-center space-x-1.5 break-all"
                  >
                    <Mail className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                    <span>{booking.email}</span>
                  </a>
                </div>
              </div>
            </div>

            {/* Expedition & Commercials Box */}
            <div className="bg-slate-50/70 p-6 rounded-xl border border-slate-200/70 space-y-4">
              <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center space-x-2">
                <Compass className="w-4 h-4 text-slate-700" />
                <span>Selected Expedition Details</span>
              </h4>

              <div className="space-y-3.5 text-sm">
                <div>
                  <span className="text-slate-400 block text-xs mb-0.5">Trip Title</span>
                  <span className="font-bold text-slate-900">{booking.tripTitle}</span>
                </div>
                {trip && (
                  <div className="flex items-center space-x-3 text-xs text-slate-600">
                    <div className="flex items-center space-x-1.5">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                      <span>{trip.dates}</span>
                    </div>
                    <span>·</span>
                    <span>{trip.duration}</span>
                  </div>
                )}
                <div className="pt-3 border-t border-slate-200/70 flex items-center justify-between">
                  <div>
                    <span className="text-slate-400 block text-xs mb-0.5">Number of Guests</span>
                    <span className="font-bold text-slate-900">
                      {booking.numberOfParticipants} {booking.numberOfParticipants === 1 ? 'Explorer' : 'Explorers'}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-slate-400 block text-xs mb-0.5">Total Amount</span>
                    <span className="font-volkhov font-bold text-lg text-slate-900">
                      {booking.formattedAmount || `PKR ${booking.totalBookingAmount.toLocaleString()}`}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Participant Information Directory */}
          <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-xs">
            <div className="p-4 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
              <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center space-x-1.5">
                <Users className="w-3.5 h-3.5 text-slate-700" />
                <span>Registered Participants ({booking.participants.length})</span>
              </h4>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-slate-400 text-xs uppercase tracking-wider font-semibold border-b border-slate-100">
                  <tr>
                    <th className="px-5 py-3">#</th>
                    <th className="px-5 py-3">Participant Name</th>
                    <th className="px-5 py-3">Age</th>
                    <th className="px-5 py-3">Gender</th>
                    <th className="px-5 py-3">CNIC / Passport</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {booking.participants.map((p, idx) => (
                    <tr key={idx} className="hover:bg-slate-50/60">
                      <td className="px-5 py-3.5 text-slate-400 font-mono text-xs">{idx + 1}</td>
                      <td className="px-5 py-3.5 font-bold text-slate-900">{p.name}</td>
                      <td className="px-5 py-3.5 text-slate-600">{p.age ? `${p.age} yrs` : '—'}</td>
                      <td className="px-5 py-3.5 text-slate-600">{p.gender || '—'}</td>
                      <td className="px-5 py-3.5 font-mono text-xs text-slate-700">
                        {p.cnicOrPassport || 'Not provided'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Custom Questionnaire Answers (Google Form Fields) */}
          {booking.customAnswers && booking.customAnswers.length > 0 && (
            <div className="bg-slate-50/80 p-5 rounded-2xl border border-slate-100 space-y-3">
              <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center space-x-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-slate-900" />
                <span>Custom Questionnaire Responses ({booking.customAnswers.length})</span>
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                {booking.customAnswers.map((ans, idx) => (
                  <div key={idx} className="bg-white p-3.5 rounded-xl border border-slate-200/80 space-y-1">
                    <span className="text-[11px] font-semibold text-slate-500 block">
                      {ans.label}
                    </span>
                    <span className="font-medium text-slate-900 text-xs sm:text-sm block">
                      {typeof ans.value === 'boolean' ? (
                        ans.value ? (
                          <span className="inline-flex items-center text-emerald-700 font-semibold space-x-1">
                            <span>✓ Yes / Agreed</span>
                          </span>
                        ) : (
                          <span className="text-slate-400">No</span>
                        )
                      ) : ans.value ? (
                        String(ans.value)
                      ) : (
                        <span className="text-slate-400 italic">Not provided</span>
                      )}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Special Requests */}
          <div className="bg-slate-50/80 p-5 rounded-2xl border border-slate-100 space-y-2">
            <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center space-x-1.5">
              <FileText className="w-3.5 h-3.5 text-slate-700" />
              <span>Special Dietary / Gear Requests</span>
            </h4>

            <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
              {booking.specialRequests ? booking.specialRequests : 'No special requests submitted by customer.'}
            </p>
          </div>

          {/* Audit Trail History */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs space-y-3">
            <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center space-x-1.5">
              <History className="w-3.5 h-3.5 text-slate-700" />
              <span>Booking Status Audit Trail</span>
            </h4>

            <div className="space-y-3">
              {booking.auditTrail.map((log, index) => {
                const logDate = new Date(log.timestamp).toLocaleDateString('en-US', {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit'
                });

                return (
                  <div key={index} className="flex items-start space-x-3 text-xs">
                    <div className="w-2 h-2 rounded-full bg-slate-900 mt-1.5 flex-shrink-0" />
                    <div className="flex-1">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-900">{log.action}</span>
                        <span className="text-[11px] text-slate-400">{logDate}</span>
                      </div>
                      <p className="text-slate-600 mt-0.5">
                        by <strong className="text-slate-800">{log.actor}</strong>
                        {log.note ? ` — "${log.note}"` : ''}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Action Note Input */}
          <div className="bg-slate-50 p-4 rounded-xl border border-slate-200/60 space-y-2">
            <label className="block text-xs font-semibold text-slate-700">
              Optional Action Note (recorded to audit trail):
            </label>
            <input
              type="text"
              value={statusNote}
              onChange={(e) => setStatusNote(e.target.value)}
              placeholder="e.g. Deposit verified via bank statement; seats assigned..."
              className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-slate-900/30 bg-white"
            />
          </div>
        </div>

        {/* Modal Footer Controls */}
        <div className="p-5 border-t border-slate-100 bg-slate-50 rounded-b-3xl flex flex-wrap items-center justify-between gap-3">
          <button
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
          >
            Close Details
          </button>

          <div className="flex items-center space-x-2">
            {booking.bookingStatus === 'Pending' && (
              <>
                <button
                  disabled={isUpdating}
                  onClick={() => handleUpdateStatus('Confirmed')}
                  className="inline-flex items-center space-x-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold px-4 py-2.5 rounded-xl shadow-xs transition-all active:scale-95 disabled:opacity-60"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{isUpdating ? 'Updating...' : 'Confirm Reservation'}</span>
                </button>

                <button
                  disabled={isUpdating}
                  onClick={() => handleUpdateStatus('Cancelled')}
                  className="inline-flex items-center space-x-1.5 bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 text-xs font-semibold px-4 py-2.5 rounded-xl transition-colors disabled:opacity-60"
                >
                  <XCircle className="w-4 h-4" />
                  <span>Cancel Reservation</span>
                </button>
              </>
            )}

            {booking.bookingStatus === 'Confirmed' && (
              <button
                disabled={isUpdating}
                onClick={() => handleUpdateStatus('Cancelled')}
                className="inline-flex items-center space-x-1.5 bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 text-xs font-semibold px-4 py-2.5 rounded-xl transition-colors disabled:opacity-60"
              >
                <XCircle className="w-4 h-4" />
                <span>{isUpdating ? 'Updating...' : 'Cancel Reservation'}</span>
              </button>
            )}

            {booking.bookingStatus === 'Cancelled' && (
              <button
                disabled={isUpdating}
                onClick={() => handleUpdateStatus('Pending')}
                className="inline-flex items-center space-x-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold px-4 py-2.5 rounded-xl transition-all disabled:opacity-60"
              >
                <span>{isUpdating ? 'Updating...' : 'Re-open as Pending'}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
