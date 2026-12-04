import React, { useState, useEffect } from 'react';
import { X, CheckCircle2, AlertCircle, CreditCard, User, Compass } from 'lucide-react';
import { api } from '../../services/api';
import type { Booking } from '../../types/booking';
import { ExtendedPaymentMethod } from '../../types/finance';

interface RecordPaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  preselectedBookingId?: string;
  preselectedTripId?: string;
  bookings?: Booking[];
  onSuccess?: () => void;
}

export const RecordPaymentModal: React.FC<RecordPaymentModalProps> = ({
  isOpen,
  onClose,
  preselectedBookingId,
  preselectedTripId,
  bookings: propBookings,
  onSuccess
}) => {
  const [fetchedBookings, setFetchedBookings] = useState<Booking[]>([]);
  const rawBookings = propBookings ?? fetchedBookings;
  const allBookings = rawBookings.filter((b) => b.bookingStatus !== 'Cancelled');
  const [saving, setSaving] = useState(false);
  
  // If preselectedTripId is provided, filter or prioritize that trip's bookings
  const bookings = preselectedTripId
    ? allBookings.filter((b) => b.tripId === preselectedTripId)
    : allBookings;

  const initialBooking =
    (preselectedBookingId ? allBookings.find((b) => b.id === preselectedBookingId) : null) ||
    (preselectedTripId ? bookings[0] : allBookings[0]);

  const [bookingId, setBookingId] = useState(initialBooking ? initialBooking.id : '');
  const [amount, setAmount] = useState<number>(0);
  const [paymentMethod, setPaymentMethod] = useState<ExtendedPaymentMethod>('Bank Transfer');
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().split('T')[0]);
  const [referenceNumber, setReferenceNumber] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  // Sync state whenever modal opens or props change
  useEffect(() => {
    if (isOpen) {
      if (!propBookings) {
        void api
          .getAdminBookings()
          .then((res) => setFetchedBookings(res.bookings))
          .catch(() => {});
      }
      const active =
        (preselectedBookingId ? allBookings.find((b) => b.id === preselectedBookingId) : null) ||
        (preselectedTripId ? bookings[0] : allBookings[0]);
      if (active) {
        setBookingId(active.id);
        const rem = Math.max(0, active.totalBookingAmount - (active.payment.amountReceived || 0));
        setAmount(rem);
      }
      setError('');
    }
  }, [isOpen, preselectedBookingId, preselectedTripId, propBookings, rawBookings.length]);

  if (!isOpen) return null;

  const selectedBooking = bookings.find((b) => b.id === bookingId);
  const currentPaid = selectedBooking?.payment.amountReceived || 0;
  const totalAmount = selectedBooking?.totalBookingAmount || 0;
  const remainingBalance = Math.max(0, totalAmount - currentPaid);
  const isFullyPaid = remainingBalance === 0;

  const handleBookingChange = (id: string) => {
    setBookingId(id);
    const b = bookings.find((item) => item.id === id);
    if (b) {
      const rem = Math.max(0, b.totalBookingAmount - (b.payment.amountReceived || 0));
      setAmount(rem);
    }
  };

  const setRemainingFull = () => {
    setAmount(remainingBalance);
  };

  const setFiftyPercent = () => {
    const half = Math.round(totalAmount / 2);
    const suggested = Math.min(half, remainingBalance);
    setAmount(suggested);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setError('');

    if (!selectedBooking) {
      setError('Please select a valid booking.');
      return;
    }

    if (amount <= 0) {
      setError('Payment amount must be greater than zero.');
      return;
    }

    if (amount > remainingBalance) {
      setError(
        `Payment amount (PKR ${amount.toLocaleString()}) cannot exceed the remaining balance of PKR ${remainingBalance.toLocaleString()}.`
      );
      return;
    }

    try {
      setSaving(true);
      await api.createPaymentTransaction({
        bookingId: selectedBooking.id,
        bookingReference: selectedBooking.bookingReference,
        customerName: selectedBooking.customerName,
        tripId: selectedBooking.tripId,
        tripTitle: selectedBooking.tripTitle,
        amount,
        paymentDate,
        paymentMethod,
        referenceNumber: referenceNumber.trim() || undefined,
        notes: notes.trim() || undefined,
        recordedBy: 'Admin'
      });

      if (onSuccess) onSuccess();
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to record payment.');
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
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
              <CreditCard className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-volkhov font-bold text-lg text-slate-900">
                Record Customer Payment
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Log full or partial payments into the company cash ledger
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
              Select Customer Booking *
            </label>
            <select
              value={bookingId}
              onChange={(e) => handleBookingChange(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-slate-900/30 bg-white"
            >
              {bookings.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.bookingReference} — {b.customerName} ({b.tripTitle})
                </option>
              ))}
            </select>
          </div>

          {/* Selected Booking Financial Snapshot */}
          {selectedBooking && (
            <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200/80 space-y-2.5 text-xs">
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

              <div className="pt-2 border-t border-slate-200/70 grid grid-cols-3 gap-2 text-center">
                <div>
                  <span className="text-[10px] text-slate-400 uppercase tracking-wider block">Total Due</span>
                  <span className="font-bold text-slate-900 text-xs sm:text-sm">
                    PKR {totalAmount.toLocaleString()}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 uppercase tracking-wider block">Already Paid</span>
                  <span className="font-bold text-emerald-700 text-xs sm:text-sm">
                    PKR {currentPaid.toLocaleString()}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 uppercase tracking-wider block">Balance</span>
                  <span className={`font-bold text-xs sm:text-sm ${remainingBalance > 0 ? 'text-amber-700' : 'text-slate-400'}`}>
                    PKR {remainingBalance.toLocaleString()}
                  </span>
                </div>
              </div>
            </div>
          )}

          {isFullyPaid ? (
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center space-x-2">
              <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
              <span>This booking is already fully paid (PKR {totalAmount.toLocaleString()}). No outstanding balance due.</span>
            </div>
          ) : (
            <>
              {/* Payment Amount */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-slate-700">
                    Payment Amount to Record (PKR) *
                  </label>
                  <div className="flex items-center space-x-2 text-[11px]">
                    <button
                      type="button"
                      onClick={setRemainingFull}
                      className="text-slate-900 underline font-medium hover:text-slate-700"
                    >
                      Pay Full (PKR {remainingBalance.toLocaleString()})
                    </button>
                    {currentPaid === 0 && (
                      <>
                        <span>·</span>
                        <button
                          type="button"
                          onClick={setFiftyPercent}
                          className="text-slate-900 underline font-medium hover:text-slate-700"
                        >
                          50% Deposit
                        </button>
                      </>
                    )}
                  </div>
                </div>

                <input
                  type="number"
                  required
                  min={1}
                  max={remainingBalance}
                  value={amount || ''}
                  onChange={(e) => setAmount(Number(e.target.value))}
                  placeholder="e.g. 50000"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-slate-900/30 bg-white"
                />
              </div>

              {/* Method and Date */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Payment Method *
                  </label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as ExtendedPaymentMethod)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-slate-900/30 bg-white"
                  >
                    <option value="Bank Transfer">Bank Transfer (IBFT)</option>
                    <option value="Cash">Cash at Office</option>
                    <option value="Online / Card">Online / Card</option>
                    <option value="Cheque">Bank Cheque</option>
                    <option value="Other">Other</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Payment Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={paymentDate}
                    onChange={(e) => setPaymentDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/30 bg-white"
                  />
                </div>
              </div>

              {/* Reference Number */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Transaction / IBFT Reference # (Optional)
                </label>
                <input
                  type="text"
                  value={referenceNumber}
                  onChange={(e) => setReferenceNumber(e.target.value)}
                  placeholder="e.g. TXN-99812-HBL or Receipt #042"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/30 bg-white"
                />
              </div>

              {/* Notes */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Payment Note (Optional)
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. Advance deposit verified via Meezan mobile app..."
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-slate-900/30 bg-white"
                />
              </div>

              {/* Footer Button */}
              <div className="pt-2">
                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center space-x-2 bg-slate-900 hover:bg-slate-800 text-white font-semibold py-3 rounded-xl shadow-md transition-all active:scale-98 text-xs sm:text-sm"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Confirm & Save Payment</span>
                </button>
              </div>
            </>
          )}
        </form>
      </div>
    </div>
  );
};
