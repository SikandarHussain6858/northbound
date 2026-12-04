import React, { useState } from 'react';
import {
  X,
  CreditCard,
  Banknote,
  Building,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import { Booking, PaymentStatus, PaymentMethod } from '../../types/booking';
import { store } from '../../data/store';

interface PaymentRecordModalProps {
  booking: Booking | null;
  isOpen: boolean;
  onClose: () => void;
  onPaymentSaved?: () => void;
}

export const PaymentRecordModal: React.FC<PaymentRecordModalProps> = ({
  booking,
  isOpen,
  onClose,
  onPaymentSaved
}) => {
  if (!isOpen || !booking) return null;

  const currentPayment = booking.payment;
  const [status, setStatus] = useState<PaymentStatus>(currentPayment.status || 'Paid');
  const [method, setMethod] = useState<PaymentMethod>(currentPayment.method || 'Bank Transfer');
  const [amountReceived, setAmountReceived] = useState<number>(
    currentPayment.amountReceived !== undefined && currentPayment.amountReceived > 0
      ? currentPayment.amountReceived
      : booking.totalBookingAmount
  );
  const [paymentDate, setPaymentDate] = useState<string>(
    currentPayment.paymentDate
      ? currentPayment.paymentDate.split('T')[0]
      : new Date().toISOString().split('T')[0]
  );
  const [notes, setNotes] = useState<string>(currentPayment.notes || '');
  const [error, setError] = useState<string>('');

  const handleFillFull = () => {
    setAmountReceived(booking.totalBookingAmount);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (status === 'Paid' && amountReceived <= 0) {
      setError('Amount received must be greater than zero for paid bookings.');
      return;
    }

    const updatedPayment = {
      status,
      method: status === 'Paid' ? method : undefined,
      amountReceived: status === 'Paid' ? amountReceived : 0,
      paymentDate: status === 'Paid' ? new Date(paymentDate).toISOString() : undefined,
      notes: notes.trim() || (status === 'Paid' ? `Marked as paid via ${method}` : 'Marked as unpaid')
    };

    store.updatePaymentDetails(
      booking.id,
      updatedPayment,
      'Admin',
      `Payment status set to ${status} (${status === 'Paid' ? `PKR ${amountReceived.toLocaleString()} via ${method}` : 'Unpaid'})`
    );

    if (onPaymentSaved) {
      onPaymentSaved();
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fadeIn font-poppins">
      <div className="relative w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-slate-100 overflow-hidden">
        {/* Header */}
        <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50">
          <div className="flex items-center space-x-3">
            <div className="p-2.5 bg-slate-900 text-white rounded-xl shadow-xs">
              <CreditCard className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-volkhov font-bold text-lg sm:text-xl text-slate-900">
                Record Payment
              </h3>
              <p className="text-xs text-slate-500 font-mono">
                {booking.bookingReference} · {booking.customerName}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {error && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center space-x-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Booking Financial Snapshot */}
          <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100 flex items-center justify-between text-xs">
            <div>
              <span className="text-slate-500 block">Expedition</span>
              <span className="font-semibold text-slate-900">{booking.tripTitle}</span>
            </div>
            <div className="text-right">
              <span className="text-slate-500 block">Total Due</span>
              <span className="font-volkhov font-bold text-base text-slate-900">
                {booking.formattedAmount || `PKR ${booking.totalBookingAmount.toLocaleString()}`}
              </span>
            </div>
          </div>

          {/* Payment Status Selector */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-2">
              Payment Status *
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setStatus('Paid')}
                className={`py-2.5 px-4 rounded-xl text-xs sm:text-sm font-semibold border transition-all flex items-center justify-center space-x-2 ${
                  status === 'Paid'
                    ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Paid</span>
              </button>

              <button
                type="button"
                onClick={() => setStatus('Unpaid')}
                className={`py-2.5 px-4 rounded-xl text-xs sm:text-sm font-semibold border transition-all flex items-center justify-center space-x-2 ${
                  status === 'Unpaid'
                    ? 'bg-amber-600 text-white border-amber-600 shadow-sm'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                <span>Unpaid</span>
              </button>
            </div>
          </div>

          {status === 'Paid' && (
            <>
              {/* Payment Method Selector */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-2">
                  Payment Method *
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setMethod('Bank Transfer')}
                    className={`py-2.5 px-4 rounded-xl text-xs sm:text-sm font-semibold border transition-all flex items-center justify-center space-x-2 ${
                      method === 'Bank Transfer'
                        ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <Building className="w-4 h-4" />
                    <span>Bank Transfer</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setMethod('Cash')}
                    className={`py-2.5 px-4 rounded-xl text-xs sm:text-sm font-semibold border transition-all flex items-center justify-center space-x-2 ${
                      method === 'Cash'
                        ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <Banknote className="w-4 h-4" />
                    <span>Cash Payment</span>
                  </button>
                </div>
              </div>

              {/* Amount Received & Quick Fill */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider">
                    Amount Received (PKR) *
                  </label>
                  <button
                    type="button"
                    onClick={handleFillFull}
                    className="text-xs text-slate-600 hover:text-slate-900 font-semibold underline"
                  >
                    Set Full Amount
                  </button>
                </div>
                <input
                  type="number"
                  min={1}
                  required
                  value={amountReceived}
                  onChange={(e) => setAmountReceived(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/30"
                />
              </div>

              {/* Payment Date */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                  Date Received
                </label>
                <div className="relative">
                  <input
                    type="date"
                    required
                    value={paymentDate}
                    onChange={(e) => setPaymentDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/30"
                  />
                </div>
              </div>
            </>
          )}

          {/* Payment Notes */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
              Payment Reference & Notes
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Meezan Bank IBFT ref #TXN-9812, or Cash received at Islamabad office by Reception..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/30"
            />
          </div>

          {/* Actions */}
          <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
            >
              Cancel
            </button>

            <button
              type="submit"
              className="inline-flex items-center space-x-2 bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-semibold px-6 py-2.5 rounded-xl shadow-md transition-all active:scale-95"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Save Payment Record</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
