import React, { useState, useEffect } from 'react';
import { X, CheckCircle2, AlertCircle, Receipt, Upload } from 'lucide-react';
import { api } from '../../services/api';
import type { Trip } from '../../types/trip';
import { Expense, ExpenseCategory, ExtendedPaymentMethod } from '../../types/finance';
import { fileToOptimizedDataUrl } from '../../utils/imageUtils';

interface ExpenseModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialExpense?: Expense | null;
  defaultTripId?: string;
  lockTrip?: boolean;
  trips?: Trip[];
  onSuccess?: () => void;
}

const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Transport',
  'Accommodation',
  'Food',
  'Tour Guide',
  'Tickets',
  'Marketing',
  'Staff',
  'Miscellaneous'
];

export const ExpenseModal: React.FC<ExpenseModalProps> = ({
  isOpen,
  onClose,
  initialExpense,
  defaultTripId,
  lockTrip = false,
  trips: propTrips,
  onSuccess
}) => {
  const [fetchedTrips, setFetchedTrips] = useState<Trip[]>([]);
  const trips = propTrips ?? fetchedTrips;
  const isEditing = !!initialExpense;
  const [saving, setSaving] = useState(false);

  const [tripId, setTripId] = useState(initialExpense?.tripId || defaultTripId || '');
  const [category, setCategory] = useState<ExpenseCategory>(
    initialExpense?.category || 'Transport'
  );
  const [amount, setAmount] = useState<number>(initialExpense?.amount || 0);
  const [date, setDate] = useState(
    initialExpense?.date || new Date().toISOString().split('T')[0]
  );
  const [paymentMethod, setPaymentMethod] = useState<ExtendedPaymentMethod>(
    initialExpense?.paymentMethod || 'Cash'
  );
  const [isPaid, setIsPaid] = useState<boolean>(
    initialExpense ? initialExpense.isPaid : true
  );
  const [description, setDescription] = useState(initialExpense?.description || '');
  const [vendorOrRecipient, setVendorOrRecipient] = useState(
    initialExpense?.vendorOrRecipient || ''
  );
  const [receiptAttachment, setReceiptAttachment] = useState(
    initialExpense?.receiptAttachment || ''
  );
  const [uploadingReceipt, setUploadingReceipt] = useState(false);
  const [error, setError] = useState('');

  // Sync state when modal opens or initialExpense/defaultTripId changes
  useEffect(() => {
    if (isOpen) {
      setTripId(initialExpense?.tripId || defaultTripId || '');
      setCategory(initialExpense?.category || 'Transport');
      setAmount(initialExpense?.amount || 0);
      setDate(initialExpense?.date || new Date().toISOString().split('T')[0]);
      setPaymentMethod(initialExpense?.paymentMethod || 'Cash');
      setIsPaid(initialExpense ? initialExpense.isPaid : true);
      setDescription(initialExpense?.description || '');
      setVendorOrRecipient(initialExpense?.vendorOrRecipient || '');
      setReceiptAttachment(initialExpense?.receiptAttachment || '');
      setError('');
      if (!propTrips) {
        void api.getAdminTrips().then(setFetchedTrips).catch(() => {});
      }
    }
  }, [isOpen, initialExpense, defaultTripId, propTrips]);

  if (!isOpen) return null;

  const handleReceiptUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingReceipt(true);
    try {
      const dataUrl = await fileToOptimizedDataUrl(file, 1000, 0.8);
      setReceiptAttachment(dataUrl);
    } catch {
      setError('Failed to process receipt image. Please try another image.');
    } finally {
      setUploadingReceipt(false);
      e.target.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setError('');

    if (amount <= 0) {
      setError('Expense amount must be greater than zero.');
      return;
    }

    if (!description.trim()) {
      setError('Description is required.');
      return;
    }

    const linkedTrip = trips.find((t) => t.id === tripId);

    const payload: Partial<Expense> = {
      tripId: tripId || undefined,
      tripTitle: linkedTrip ? linkedTrip.title : undefined,
      category,
      amount,
      date,
      paymentMethod,
      isPaid,
      description: description.trim(),
      vendorOrRecipient: vendorOrRecipient.trim() || undefined,
      receiptAttachment: receiptAttachment || undefined
    };

    try {
      setSaving(true);
      if (isEditing && initialExpense) {
        await api.updateExpense(initialExpense.id, payload);
      } else {
        await api.createExpense(payload);
      }
      if (onSuccess) onSuccess();
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save expense.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/70 backdrop-blur-sm animate-fadeIn font-poppins">
      <div className="relative w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-slate-200/80 max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-5 sm:px-8 border-b border-slate-100 flex items-center justify-between flex-shrink-0 bg-white z-10">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-700 flex items-center justify-center">
              <Receipt className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-volkhov font-bold text-lg text-slate-900">
                {isEditing ? 'Edit Expense Record' : 'Record New Expense'}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Track expedition costs, vendor payouts, and operating overhead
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
        <form id="expense-form" onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto flex-1">
          {error && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center space-x-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Category & Linked Trip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Expense Category *
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-slate-900/30 bg-white"
              >
                {EXPENSE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center justify-between">
                <span>Link to Expedition</span>
                {lockTrip && (
                  <span className="text-[10px] text-emerald-700 font-semibold bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                    Locked to Trip
                  </span>
                )}
              </label>
              <select
                value={tripId}
                onChange={(e) => setTripId(e.target.value)}
                disabled={lockTrip}
                className={`w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-slate-900/30 ${
                  lockTrip ? 'bg-slate-100 text-slate-700 cursor-not-allowed font-semibold' : 'bg-white'
                }`}
              >
                <option value="">General Overhead (Company Wide)</option>
                {trips.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Amount & Date */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Amount (PKR) *
              </label>
              <input
                type="number"
                required
                min={1}
                value={amount || ''}
                onChange={(e) => setAmount(Number(e.target.value))}
                placeholder="e.g. 45000"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-slate-900/30 bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Expense Date *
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

          {/* Payment Method & Paid/Unpaid Status */}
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
                <option value="Cash">Cash</option>
                <option value="Bank Transfer">Bank Transfer (IBFT)</option>
                <option value="Online / Card">Online / Card</option>
                <option value="Cheque">Bank Cheque</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Payment Status *
              </label>
              <select
                value={isPaid ? 'paid' : 'unpaid'}
                onChange={(e) => setIsPaid(e.target.value === 'paid')}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-slate-900/30 bg-white"
              >
                <option value="paid">Paid (Cash Disbursed)</option>
                <option value="unpaid">Unpaid (Pending Payable)</option>
              </select>
            </div>
          </div>

          {/* Vendor / Recipient */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Vendor, Supplier or Recipient (Optional)
            </label>
            <input
              type="text"
              value={vendorOrRecipient}
              onChange={(e) => setVendorOrRecipient(e.target.value)}
              placeholder="e.g. Serena Inn Karimabad, Raikhot Jeep Drivers Union"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/30 bg-white"
            />
          </div>

          {/* Description */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Expense Description *
            </label>
            <textarea
              rows={2}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. Coaster fuel, toll taxes, and driver stay allowance for Hunza leg..."
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/30 bg-white"
            />
          </div>

          {/* Receipt Attachment (Device Upload) */}
          <div className="pt-2 border-t border-slate-100">
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold text-slate-700">
                Receipt / Voucher Photo (Optional)
              </label>
              {receiptAttachment && (
                <button
                  type="button"
                  onClick={() => setReceiptAttachment('')}
                  className="text-[11px] text-rose-600 hover:underline"
                >
                  Remove Receipt
                </button>
              )}
            </div>

            <div className="flex items-center space-x-3">
              <label className="cursor-pointer inline-flex items-center space-x-1.5 px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl border border-slate-200 transition-colors">
                <Upload className="w-3.5 h-3.5" />
                <span>{uploadingReceipt ? 'Processing...' : 'Upload Receipt from Device'}</span>
                <input
                  type="file"
                  accept="image/*"
                  disabled={uploadingReceipt}
                  onChange={handleReceiptUpload}
                  className="hidden"
                />
              </label>

              {receiptAttachment && (
                <div className="flex items-center space-x-2 text-xs text-emerald-700 font-medium">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  <span>Receipt image attached</span>
                </div>
              )}
            </div>
          </div>
        </form>

        {/* Footer */}
        <div className="p-5 border-t border-slate-100 bg-slate-50 rounded-b-3xl flex items-center justify-between">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
          >
            Cancel
          </button>

          <button
            type="submit"
            form="expense-form"
            className="inline-flex items-center space-x-2 bg-slate-900 hover:bg-slate-800 text-white font-semibold px-6 py-2.5 rounded-xl shadow-md transition-all active:scale-95 text-xs sm:text-sm"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>{isEditing ? 'Save Expense' : 'Record Expense'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
