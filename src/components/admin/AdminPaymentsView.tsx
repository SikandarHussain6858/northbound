import React, { useState } from 'react';
import {
  CreditCard,
  Banknote,
  Building,
  CheckCircle2,
  Clock,
  Search,
  Edit2
} from 'lucide-react';
import { useBookings, store } from '../../data/store';
import { Booking, PaymentStatus, PaymentMethod } from '../../types/booking';
import { PaymentRecordModal } from './PaymentRecordModal';

export const AdminPaymentsView: React.FC = () => {
  const bookings = useBookings();
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | PaymentStatus>('All');
  const [methodFilter, setMethodFilter] = useState<'All' | PaymentMethod>('All');

  // Modal State
  const [activeBooking, setActiveBooking] = useState<Booking | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [noticeMessage, setNoticeMessage] = useState<string | null>(null);

  const filteredBookings = bookings.filter((b) => {
    const term = searchTerm.toLowerCase();
    const matchesSearch =
      b.customerName.toLowerCase().includes(term) ||
      b.bookingReference.toLowerCase().includes(term) ||
      b.phoneNumber.includes(term) ||
      (b.payment.notes && b.payment.notes.toLowerCase().includes(term));

    const matchesStatus = statusFilter === 'All' || b.payment.status === statusFilter;
    const matchesMethod =
      methodFilter === 'All' ||
      (methodFilter === 'Bank Transfer' && b.payment.method === 'Bank Transfer') ||
      (methodFilter === 'Cash' && b.payment.method === 'Cash');

    return matchesSearch && matchesStatus && matchesMethod;
  });

  const handleOpenPaymentModal = (booking: Booking) => {
    setActiveBooking(booking);
    setIsModalOpen(true);
  };

  const handleQuickToggle = (b: Booking) => {
    const newStatus: PaymentStatus = b.payment.status === 'Paid' ? 'Unpaid' : 'Paid';
    const amount = newStatus === 'Paid' ? b.totalBookingAmount : 0;
    const method: PaymentMethod = 'Bank Transfer';

    store.updatePaymentDetails(
      b.id,
      {
        status: newStatus,
        method: newStatus === 'Paid' ? method : undefined,
        amountReceived: amount,
        paymentDate: newStatus === 'Paid' ? new Date().toISOString() : undefined,
        notes: newStatus === 'Paid' ? `Full payment recorded via ${method}` : 'Reset to unpaid by admin'
      },
      'Admin',
      `Payment quickly toggled to ${newStatus}`
    );

    showNotice(`Booking ${b.bookingReference} marked as ${newStatus}.`);
  };

  const showNotice = (msg: string) => {
    setNoticeMessage(msg);
    setTimeout(() => setNoticeMessage(null), 4000);
  };

  // Financial Metrics Computation
  const paidBookings = bookings.filter((b) => b.payment.status === 'Paid');
  const unpaidBookings = bookings.filter((b) => b.payment.status === 'Unpaid');

  const totalCollected = paidBookings.reduce(
    (acc, curr) => acc + (curr.payment.amountReceived || curr.totalBookingAmount),
    0
  );

  const totalPending = unpaidBookings.reduce(
    (acc, curr) => acc + curr.totalBookingAmount,
    0
  );

  const bankTransferTotal = paidBookings
    .filter((b) => b.payment.method === 'Bank Transfer')
    .reduce((acc, curr) => acc + (curr.payment.amountReceived || curr.totalBookingAmount), 0);

  const cashTotal = paidBookings
    .filter((b) => b.payment.method === 'Cash')
    .reduce((acc, curr) => acc + (curr.payment.amountReceived || curr.totalBookingAmount), 0);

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

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="font-volkhov font-bold text-2xl text-slate-900">
            Payment & Financial Tracking
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Record customer payments received via Cash or Bank Transfer without gateway lock-in
          </p>
        </div>
        <a
          href="#/admin/finance"
          className="inline-flex items-center space-x-1.5 px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-semibold shadow-xs transition-all active:scale-95"
        >
          <span>Full Finance & Profit/Loss Module →</span>
        </a>
      </div>

      {/* Financial KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Collected */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Total Collected
            </span>
            <div className="p-2 bg-emerald-50 text-emerald-700 rounded-xl">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="font-volkhov font-bold text-2xl text-slate-900">
            PKR {totalCollected.toLocaleString()}
          </div>
          <p className="text-xs text-emerald-600 font-medium mt-1">
            {paidBookings.length} confirmed paid bookings
          </p>
        </div>

        {/* Pending Receivables */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Pending Payments
            </span>
            <div className="p-2 bg-amber-50 text-amber-700 rounded-xl">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="font-volkhov font-bold text-2xl text-slate-900">
            PKR {totalPending.toLocaleString()}
          </div>
          <p className="text-xs text-amber-700 font-medium mt-1">
            {unpaidBookings.length} bookings awaiting payment
          </p>
        </div>

        {/* Bank Transfers */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Bank Transfers
            </span>
            <div className="p-2 bg-slate-100 text-slate-800 rounded-xl">
              <Building className="w-4 h-4" />
            </div>
          </div>
          <div className="font-volkhov font-bold text-2xl text-slate-900">
            PKR {bankTransferTotal.toLocaleString()}
          </div>
          <p className="text-xs text-slate-500 font-medium mt-1">
            IBFT deposits & online wire
          </p>
        </div>

        {/* Cash Payments */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Cash Receipts
            </span>
            <div className="p-2 bg-blue-50 text-blue-700 rounded-xl">
              <Banknote className="w-4 h-4" />
            </div>
          </div>
          <div className="font-volkhov font-bold text-2xl text-slate-900">
            PKR {cashTotal.toLocaleString()}
          </div>
          <p className="text-xs text-slate-500 font-medium mt-1">
            Physical office collections
          </p>
        </div>
      </div>

      {/* Search and Filters Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
        {/* Search */}
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by customer, booking reference, or payment note (e.g. Meezan, HBL)..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/30"
          />
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as any)}
            className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-900/30 bg-white"
          >
            <option value="All">All Payment States</option>
            <option value="Paid">Paid</option>
            <option value="Unpaid">Unpaid</option>
          </select>

          {/* Method Filter */}
          <select
            value={methodFilter}
            onChange={(e) => setMethodFilter(e.target.value as any)}
            className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-900/30 bg-white"
          >
            <option value="All">All Payment Methods</option>
            <option value="Bank Transfer">Bank Transfer</option>
            <option value="Cash">Cash</option>
          </select>
        </div>
      </div>

      {/* Payments Data Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold border-b border-slate-100">
              <tr>
                <th className="px-5 py-4">Reference</th>
                <th className="px-5 py-4">Customer</th>
                <th className="px-5 py-4">Expedition</th>
                <th className="px-5 py-4">Total Due</th>
                <th className="px-5 py-4">Amount Received</th>
                <th className="px-5 py-4">Method</th>
                <th className="px-5 py-4">Status</th>
                <th className="px-5 py-4">Notes / IBFT Reference</th>
                <th className="px-5 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {filteredBookings.length === 0 ? (
                <tr>
                  <td colSpan={9} className="p-10 text-center text-slate-400">
                    <CreditCard className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                    <p className="text-sm font-semibold text-slate-600">No payment records found</p>
                    <p className="text-xs text-slate-400 mt-1">Try resetting search criteria.</p>
                  </td>
                </tr>
              ) : (
                filteredBookings.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50/80 transition-colors">
                    {/* Reference */}
                    <td className="px-5 py-4 font-mono font-bold text-slate-900">
                      {b.bookingReference}
                    </td>

                    {/* Customer */}
                    <td className="px-5 py-4">
                      <div className="font-semibold text-slate-900">{b.customerName}</div>
                      <div className="text-[11px] text-slate-400">{b.phoneNumber}</div>
                    </td>

                    {/* Expedition */}
                    <td className="px-5 py-4 text-slate-700 max-w-[150px] truncate">
                      {b.tripTitle}
                    </td>

                    {/* Total Due */}
                    <td className="px-5 py-4 font-bold text-slate-900">
                      {b.formattedAmount || `PKR ${b.totalBookingAmount.toLocaleString()}`}
                    </td>

                    {/* Amount Received */}
                    <td className="px-5 py-4 font-semibold text-slate-800">
                      {b.payment.amountReceived
                        ? `PKR ${b.payment.amountReceived.toLocaleString()}`
                        : 'PKR 0'}
                    </td>

                    {/* Method */}
                    <td className="px-5 py-4">
                      {b.payment.method ? (
                        <span className="inline-flex items-center space-x-1 text-slate-700">
                          {b.payment.method === 'Bank Transfer' ? (
                            <Building className="w-3.5 h-3.5 text-slate-400" />
                          ) : (
                            <Banknote className="w-3.5 h-3.5 text-slate-400" />
                          )}
                          <span>{b.payment.method}</span>
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>

                    {/* Status Pill */}
                    <td className="px-5 py-4">
                      <span
                        className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold ${
                          b.payment.status === 'Paid'
                            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                            : 'bg-amber-50 text-amber-800 border border-amber-200'
                        }`}
                      >
                        {b.payment.status}
                      </span>
                    </td>

                    {/* Payment Notes */}
                    <td className="px-5 py-4 text-slate-600 max-w-[180px] truncate">
                      {b.payment.notes ? b.payment.notes : <span className="text-slate-400 italic">None</span>}
                    </td>

                    {/* Actions */}
                    <td className="px-5 py-4 text-right">
                      <div className="flex items-center justify-end space-x-1.5">
                        <button
                          onClick={() => handleOpenPaymentModal(b)}
                          title="Record / Edit Payment Details"
                          className="inline-flex items-center space-x-1 text-xs font-semibold px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-800 transition-colors"
                        >
                          <Edit2 className="w-3 h-3 text-slate-500" />
                          <span>Record</span>
                        </button>

                        <button
                          onClick={() => handleQuickToggle(b)}
                          title={b.payment.status === 'Paid' ? 'Mark as Unpaid' : 'Mark as Paid'}
                          className={`text-xs font-semibold px-2.5 py-1.5 rounded-lg border transition-all ${
                            b.payment.status === 'Paid'
                              ? 'border-slate-200 text-slate-600 hover:bg-slate-100'
                              : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs'
                          }`}
                        >
                          {b.payment.status === 'Paid' ? 'Unpaid' : 'Quick Paid'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Payment Record Modal */}
      <PaymentRecordModal
        booking={activeBooking}
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setActiveBooking(null);
        }}
        onPaymentSaved={() => {
          showNotice(`Payment record successfully updated.`);
        }}
      />
    </div>
  );
};
