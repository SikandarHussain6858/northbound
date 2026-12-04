import React, { useState, useEffect } from 'react';
import { X, CheckCircle2, AlertCircle, RotateCcw, User, Compass } from 'lucide-react';
import { api } from '../../services/api';
import type { Booking } from '../../types/booking';
import { ExtendedPaymentMethod, RefundStatus } from '../../types/finance';

interface RecordRefundModalProps {
  isOpen: boolean;
  onClose: () => void;
  preselectedBookingId?: string;
  preselectedTripId?: string;
  bookings?: Booking[];
  onSuccess?: () => void;
}

export const RecordRefundModal: React.FC<RecordRefundModalProps> = ({
  isOpen,
  onClose,
  preselectedBookingId,
  preselectedTripId,
  bookings: propBookings,
  onSuccess
}) => {
  const [fetchedBookings, setFetchedBookings] = useState<Booking[]>([]);
  const allBookings = propBookings ?? fetchedBookings;
  const [saving, setSaving] = useState(false);
  // Filter bookings that have actually received payments
  const eligibleBookings = allBookings
    .filter((b) => (b.payment.amountReceived || 0) > 0)
    .filter((b) => (preselectedTripId ? b.tripId === preselectedTripId : true));

  const initialBooking =
    (preselectedBookingId ? eligibleBookings.find((b) => b.id === preselectedBookingId) : null) ||
    (eligibleBookings.length > 0 ? eligibleBookings[0] : null);

  const [bookingId, setBookingId] = useState(initialBooking ? initialBooking.id : '');
  const [amount, setAmount] = useState<number>(0);
  const [reason, setReason] = useState('Customer cancellation before cutoff');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [paymentMethod, setPaymentMethod] = useState<ExtendedPaymentMethod>('Bank Transfer');
  const [status, setStatus] = useState<RefundStatus>('Completed');
  const [transactionReference, setTransactionReference] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      if (!propBookings) {
        void api
          .getAdminBookings()
          .then((res) => setFetchedBookings(res.bookings))
          .catch(() => {});
      }
      const active =
        (preselectedBookingId ? eligibleBookings.find((b) => b.id === preselectedBookingId) : null) ||
        (eligibleBookings.length > 0 ? eligibleBookings[0] : null);
      if (active) {
        setBookingId(active.id);
      }
      setError('');
    }
  }, [isOpen, preselectedBookingId, preselectedTripId, propBookings, allBookings.length]);

  if (!isOpen) return null;

  const selectedBooking = allBookings.find((b) => b.id === bookingId);
  const maxRefundable = selectedBooking?.payment.amountReceived || 0;

  const setFullRefund = () => {
    setAmount(maxRefundable);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setError('');

    if (!selectedBooking) {
      setError('Please select an eligible booking.');
      return;
    }

    if (amount <= 0) {
      setError('Refund amount must be greater than zero.');
      return;
    }

    if (amount > maxRefundable) {
      setError(
        `Refund amount (PKR ${amount.toLocaleString()}) cannot exceed total payments received of PKR ${maxRefundable.toLocaleString()}.`
      );
      return;
    }

    if (!reason.trim()) {
      setError('Refund reason is required.');
      return;
    }

    try {
      setSaving(true);
      await api.createRefund({
        bookingId: selectedBooking.id,
        bookingReference: selectedBooking.bookingReference,
        customerName: selectedBooking.customerName,
        tripId: selectedBooking.tripId,
        tripTitle: selectedBooking.tripTitle,
        amount,
        reason: reason.trim(),
        date,
        paymentMethod,
        status,
        transactionReference: transactionReference.trim() || undefined,
        notes: notes.trim() || undefined,
        recordedBy: 'Admin'
      });

      if (onSuccess) onSuccess();
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to process refund.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/70 backdrop-blur-sm animate-fadeIn overflow-y-auto font-poppins">
      <div className="relative w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-slate-100 my-8 overflow-hidden">
        {/* Header */}
        <div className="p-6 border-b border-slate-100 flex items-center justify-between sticky top-0 bg-white z-10 rounded-t-3xl">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center">
              <RotateCcw className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-volkhov font-bold text-lg text-slate-900">
                Process Customer Refund
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Issue verified refunds and adjust customer ledger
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

        {/* Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center space-x-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Booking Selector */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Select Booking to Refund *
            </label>
            {eligibleBookings.length === 0 ? (
              <p className="text-xs text-slate-500 bg-slate-50 p-3 rounded-xl border border-slate-200">
                No bookings with collected payments found.
              </p>
            ) : (
              <select
                value={bookingId}
                onChange={(e) => setBookingId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-slate-900/30 bg-white"
              >
                {eligibleBookings.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.bookingReference} — {b.customerName} (Paid: PKR {(b.payment.amountReceived || 0).toLocaleString()})
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Selected Booking Info */}
          {selectedBooking && (
            <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200/80 space-y-2 text-xs">
              <div className="flex items-center justify-between text-slate-700">
                <span className="flex items-center space-x-1 font-semibold">
                  <User className="w-3.5 h-3.5 text-slate-400" />
                  <span>{selectedBooking.customerName}</span>
                </span>
                <span className="text-slate-400">{selectedBooking.phoneNumber}</span>
              </div>

              <div className="flex items-center space-x-1.5 text-slate-600">
                <Compass className="w-3.5 h-3.5 text-slate-400" />
                <span className="font-medium truncate">{selectedBooking.tripTitle}</span>
              </div>

              <div className="pt-2 border-t border-slate-200/70 flex items-center justify-between">
                <span className="text-slate-500">Max Refundable Amount:</span>
                <span className="font-bold text-slate-900 text-sm">
                  PKR {maxRefundable.toLocaleString()}
                </span>
              </div>
            </div>
          )}

          {/* Refund Amount */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-semibold text-slate-700">
                Refund Amount (PKR) *
              </label>
              <button
                type="button"
                onClick={setFullRefund}
                className="text-xs text-slate-900 underline font-medium hover:text-slate-700"
              >
                Refund Full (PKR {maxRefundable.toLocaleString()})
              </button>
            </div>
            <input
              type="number"
              required
              min={1}
              max={maxRefundable}
              value={amount || ''}
              onChange={(e) => setAmount(Number(e.target.value))}
              placeholder="e.g. 20000"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-slate-900/30 bg-white"
            />
          </div>

          {/* Reason & Status */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Refund Reason *
              </label>
              <select
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-slate-900/30 bg-white"
              >
                <option value="Customer cancellation before cutoff">Customer cancellation before cutoff</option>
                <option value="Weather / landslide route closure">Weather / landslide route closure</option>
                <option value="Expedition schedule rescheduled">Expedition schedule rescheduled</option>
                <option value="Medical / altitude emergency">Medical / altitude emergency</option>
                <option value="Goodwill gesture / Price adjustment">Goodwill gesture / Price adjustment</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Refund Status *
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as RefundStatus)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-slate-900/30 bg-white"
              >
                <option value="Completed">Completed (Cash / IBFT Transferred)</option>
                <option value="Pending">Pending (Under Verification)</option>
              </select>
            </div>
          </div>

          {/* Method and Date */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Disbursement Method *
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as ExtendedPaymentMethod)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-slate-900/30 bg-white"
              >
                <option value="Bank Transfer">Bank Transfer (IBFT)</option>
                <option value="Cash">Cash Return</option>
                <option value="Online / Card">Card Reversal</option>
                <option value="Cheque">Crossed Cheque</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Refund Date *
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/30 bg-white"
              />
            </div>
          </div>

          {/* Reference & Notes */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Refund Reference / IBFT ID (Optional)
            </label>
            <input
              type="text"
              value={transactionReference}
              onChange={(e) => setTransactionReference(e.target.value)}
              placeholder="e.g. RFD-IBFT-77218"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/30 bg-white"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Internal Notes (Optional)
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Deducted 5,000 standard registration fee per terms..."
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-slate-900/30 bg-white"
            />
          </div>

          {/* Submit */}
          <div className="pt-2">
            <button
              type="submit"
              disabled={eligibleBookings.length === 0}
              className="w-full inline-flex items-center justify-center space-x-2 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white font-semibold py-3 rounded-xl shadow-md transition-all active:scale-98 text-xs sm:text-sm"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Confirm & Record Refund</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
