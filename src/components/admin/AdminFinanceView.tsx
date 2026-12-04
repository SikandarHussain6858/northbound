import React, { useState, useEffect, useCallback } from 'react';
import {
  Wallet,
  TrendingUp,
  Receipt,
  RotateCcw,
  Download,
  Plus,
  Search,
  CheckCircle2,
  Trash2,
  Edit2,
  ShieldCheck,
  Clock
} from 'lucide-react';
import { api, FINANCE_REFRESH_EVENT } from '../../services/api';
import type { Trip } from '../../types/trip';
import type { Booking } from '../../types/booking';
import type {
  Expense,
  FinanceOverviewStats,
  PaymentTransaction,
  Refund,
  TripProfitLoss
} from '../../types/finance';
import { RecordPaymentModal } from './RecordPaymentModal';
import { ExpenseModal } from './ExpenseModal';
import { RecordRefundModal } from './RecordRefundModal';
import { RowActionMenu, type RowActionItem } from './RowActionMenu';
import {
  exportTransactionsToCSV,
  exportExpensesToCSV,
  exportTripProfitLossToCSV,
  exportSingleTripFinancialStatementToCSV
} from '../../utils/csvExport';

type SimpleFinanceTab = 'payments' | 'expenses' | 'refunds';

const EMPTY_OVERVIEW: FinanceOverviewStats = {
  totalPaymentsCollected: 0,
  totalExpensesRecorded: 0,
  paidExpenses: 0,
  unpaidExpenses: 0,
  outstandingCustomerPayments: 0,
  totalRefunds: 0,
  netCashDifference: 0,
  estimatedTotalProfit: 0,
  monthlyBreakdown: []
};

export const AdminFinanceView: React.FC = () => {
  const [activeTab, setActiveTab] = useState<SimpleFinanceTab>('payments');
  const [trips, setTrips] = useState<Trip[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [overview, setOverview] = useState<FinanceOverviewStats>(EMPTY_OVERVIEW);
  const [transactions, setTransactions] = useState<PaymentTransaction[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [refunds, setRefunds] = useState<Refund[]>([]);
  const [tripPL, setTripPL] = useState<TripProfitLoss[]>([]);
  const [search, setSearch] = useState('');
  const [notice, setNotice] = useState<string | null>(null);

  const [selectedTripId, setSelectedTripId] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      const searchParams = new URLSearchParams(window.location.hash.split('?')[1] || '');
      return searchParams.get('tripId') || 'ALL';
    }
    return 'ALL';
  });

  // Modals
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [preselectedBookingId, setPreselectedBookingId] = useState<string | undefined>(undefined);
  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [isRefundModalOpen, setIsRefundModalOpen] = useState(false);

  const showNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 4000);
  };

  const loadFinanceData = useCallback(async () => {
    try {
      const [fin, tripsList, bookingsRes] = await Promise.all([
        api.getFinanceOverview(),
        api.getAdminTrips(),
        api.getAdminBookings()
      ]);
      setOverview(fin.overview);
      setTripPL(fin.tripProfitLoss);
      setTransactions(fin.transactions);
      setExpenses(fin.expenses);
      setRefunds(fin.refunds);
      setTrips(tripsList);
      setBookings(bookingsRes.bookings);
    } catch {
      // Handled by api.ts
    }
  }, []);

  useEffect(() => {
    void loadFinanceData();
    const handler = () => {
      void loadFinanceData();
    };
    window.addEventListener(FINANCE_REFRESH_EVENT, handler);
    return () => window.removeEventListener(FINANCE_REFRESH_EVENT, handler);
  }, [loadFinanceData]);

  useEffect(() => {
    const handleHashSync = () => {
      const searchParams = new URLSearchParams(window.location.hash.split('?')[1] || '');
      const tid = searchParams.get('tripId');
      if (tid) setSelectedTripId(tid);
    };
    window.addEventListener('hashchange', handleHashSync);
    return () => window.removeEventListener('hashchange', handleHashSync);
  }, []);

  const handleSelectTrip = (id: string) => {
    setSelectedTripId(id);
    if (id === 'ALL') {
      window.location.hash = '#/admin/finance';
    } else {
      window.location.hash = `#/admin/finance?tripId=${encodeURIComponent(id)}`;
    }
  };

  const isTripScoped = selectedTripId !== 'ALL';
  const selectedTrip = isTripScoped ? trips.find((t) => t.id === selectedTripId) || null : null;
  const selectedPL = isTripScoped ? tripPL.find((p) => p.tripId === selectedTripId) || null : null;

  // Summary card values (either for the selected trip or company total)
  const moneyCollected = isTripScoped
    ? selectedPL?.totalCollected ?? 0
    : overview.totalPaymentsCollected;
  const moneyStillDue = isTripScoped
    ? selectedPL?.outstandingBalance ?? 0
    : overview.outstandingCustomerPayments;
  const totalExpenses = isTripScoped
    ? selectedPL?.totalExpenses ?? 0
    : overview.totalExpensesRecorded;
  const unpaidExpenses = isTripScoped
    ? selectedPL?.unpaidExpenses ?? 0
    : overview.unpaidExpenses;
  const netProfit = isTripScoped
    ? selectedPL?.netCashProfit ?? 0
    : overview.netCashDifference;
  const totalRefunds = isTripScoped
    ? selectedPL?.totalRefunds ?? 0
    : overview.totalRefunds;

  // Filtered lists
  const q = search.trim().toLowerCase();

  const scopedBookings = bookings
    .filter((b) => b.bookingStatus !== 'Cancelled')
    .filter((b) => (!isTripScoped ? true : b.tripId === selectedTripId))
    .filter((b) =>
      !q
        ? true
        : b.customerName.toLowerCase().includes(q) ||
          b.bookingReference.toLowerCase().includes(q) ||
          b.tripTitle.toLowerCase().includes(q)
    );

  const scopedTransactions = transactions
    .filter((tx) => (!isTripScoped ? true : tx.tripId === selectedTripId))
    .filter((tx) =>
      !q
        ? true
        : tx.customerName.toLowerCase().includes(q) ||
          tx.bookingReference.toLowerCase().includes(q) ||
          tx.tripTitle.toLowerCase().includes(q) ||
          (tx.referenceNumber || '').toLowerCase().includes(q)
    );

  const scopedExpenses = expenses
    .filter((e) => (!isTripScoped ? true : e.tripId === selectedTripId))
    .filter((e) =>
      !q
        ? true
        : e.description.toLowerCase().includes(q) ||
          e.category.toLowerCase().includes(q) ||
          (e.vendorOrRecipient || '').toLowerCase().includes(q) ||
          (e.tripTitle || '').toLowerCase().includes(q)
    );

  const scopedRefunds = refunds
    .filter((r) => (!isTripScoped ? true : r.tripId === selectedTripId))
    .filter((r) =>
      !q
        ? true
        : r.customerName.toLowerCase().includes(q) ||
          r.bookingReference.toLowerCase().includes(q) ||
          r.reason.toLowerCase().includes(q)
    );

  const handleToggleReconcile = async () => {
    if (!selectedTrip) return;
    try {
      const res = await api.toggleTripReconciliation(selectedTrip.id);
      showNotice(
        res.isFinanciallyReconciled
          ? `Marked "${selectedTrip.title}" books as Closed.`
          : `Reopened "${selectedTrip.title}" books.`
      );
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Failed to update reconciliation status.');
    }
  };

  const handleExport = () => {
    if (isTripScoped && selectedTrip && selectedPL) {
      exportSingleTripFinancialStatementToCSV(
        selectedTrip,
        selectedPL,
        scopedBookings,
        scopedExpenses,
        scopedRefunds
      );
      showNotice(`Exported financial statement for "${selectedTrip.title}".`);
    } else if (activeTab === 'expenses') {
      exportExpensesToCSV(scopedExpenses);
      showNotice('Exported expenses CSV.');
    } else if (activeTab === 'payments') {
      exportTransactionsToCSV(scopedTransactions);
      showNotice('Exported payments CSV.');
    } else {
      exportTripProfitLossToCSV(tripPL);
      showNotice('Exported company P&L CSV.');
    }
  };

  const moreMenuItems: RowActionItem[] = [
    {
      label: 'Record Refund',
      icon: <RotateCcw className="w-3.5 h-3.5 text-amber-600" />,
      onClick: () => setIsRefundModalOpen(true)
    },
    {
      label: isTripScoped ? 'Export Trip Statement (CSV)' : 'Export Current View (CSV)',
      icon: <Download className="w-3.5 h-3.5 text-slate-600" />,
      onClick: handleExport
    }
  ];

  if (selectedTrip && selectedPL) {
    moreMenuItems.push({
      label: selectedPL.isReconciled ? 'Reopen Trip Books' : 'Mark Trip Books Closed',
      icon: selectedPL.isReconciled ? (
        <Clock className="w-3.5 h-3.5 text-amber-600" />
      ) : (
        <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
      ),
      onClick: () => void handleToggleReconcile()
    });
  }

  return (
    <div className="space-y-6 font-poppins pb-12 animate-fadeIn">
      {notice && (
        <div className="p-3.5 rounded-2xl bg-[#0F162A] text-white text-xs sm:text-sm flex items-center justify-between shadow-md">
          <div className="flex items-center space-x-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{notice}</span>
          </div>
          <button onClick={() => setNotice(null)} className="text-slate-400 hover:text-white px-2">
            ✕
          </button>
        </div>
      )}

      {/* Top Bar: Single Trip Selector + Primary Actions */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 flex-1">
          <label className="text-xs font-semibold text-slate-500 whitespace-nowrap">
            Showing finances for:
          </label>
          <select
            value={selectedTripId}
            onChange={(e) => handleSelectTrip(e.target.value)}
            className="px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/30 min-w-[240px]"
          >
            <option value="ALL">All Trips (Company Total)</option>
            {trips.map((t) => (
              <option key={t.id} value={t.id}>
                {t.title} ({t.dates})
              </option>
            ))}
          </select>

          {selectedPL && (
            <span
              className={`self-start sm:self-auto inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-semibold border ${
                selectedPL.isReconciled
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : 'bg-amber-50 text-amber-800 border-amber-200'
              }`}
            >
              {selectedPL.isReconciled ? 'Books Closed' : 'Books Open'}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => {
              setPreselectedBookingId(undefined);
              setIsPaymentModalOpen(true);
            }}
            className="inline-flex items-center space-x-1.5 px-3.5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold shadow-xs transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Record Payment</span>
          </button>

          <button
            onClick={() => {
              setEditingExpense(null);
              setIsExpenseModalOpen(true);
            }}
            className="inline-flex items-center space-x-1.5 px-3.5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold shadow-xs transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Expense</span>
          </button>

          <RowActionMenu items={moreMenuItems} label="More finance actions" />
        </div>
      </div>

      {/* 3 Simple Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-emerald-700 uppercase tracking-wider">
            <span>Money Collected</span>
            <Wallet className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="font-volkhov font-bold text-2xl sm:text-3xl text-slate-900 mt-2">
            PKR {moneyCollected.toLocaleString()}
          </div>
          <p className="text-xs text-slate-500 mt-1">
            {moneyStillDue > 0
              ? `PKR ${moneyStillDue.toLocaleString()} still due from travelers`
              : 'All traveler balances collected'}
          </p>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-rose-700 uppercase tracking-wider">
            <span>Total Expenses</span>
            <Receipt className="w-4 h-4 text-rose-600" />
          </div>
          <div className="font-volkhov font-bold text-2xl sm:text-3xl text-slate-900 mt-2">
            PKR {totalExpenses.toLocaleString()}
          </div>
          <p className="text-xs text-slate-500 mt-1">
            {unpaidExpenses > 0
              ? `PKR ${unpaidExpenses.toLocaleString()} in unpaid vendor bills`
              : 'All recorded bills are paid'}
          </p>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600 uppercase tracking-wider">
            <span>Net Profit (Cash)</span>
            <TrendingUp className="w-4 h-4 text-slate-700" />
          </div>
          <div
            className={`font-volkhov font-bold text-2xl sm:text-3xl mt-2 ${
              netProfit >= 0 ? 'text-emerald-700' : 'text-rose-700'
            }`}
          >
            PKR {netProfit.toLocaleString()}
          </div>
          <p className="text-xs text-slate-500 mt-1">
            {totalRefunds > 0
              ? `After PKR ${totalRefunds.toLocaleString()} in completed refunds`
              : 'Collected minus paid expenses'}
          </p>
        </div>
      </div>

      {/* 3 Simple Tabs + Search */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center space-x-1 bg-slate-100 p-1 rounded-xl self-start">
            {[
              { id: 'payments' as const, label: `Payments (${isTripScoped ? scopedBookings.length : scopedTransactions.length})` },
              { id: 'expenses' as const, label: `Expenses (${scopedExpenses.length})` },
              { id: 'refunds' as const, label: `Refunds (${scopedRefunds.length})` }
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  activeTab === tab.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search this list..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-slate-900/30"
            />
          </div>
        </div>

        {/* TAB 1: PAYMENTS */}
        {activeTab === 'payments' && (
          <div className="overflow-x-auto">
            {isTripScoped ? (
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold border-b border-slate-100">
                  <tr>
                    <th className="px-5 py-3.5">Traveler</th>
                    <th className="px-5 py-3.5">Total Price</th>
                    <th className="px-5 py-3.5">Paid</th>
                    <th className="px-5 py-3.5">Remaining</th>
                    <th className="px-5 py-3.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {scopedBookings.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="p-8 text-center text-slate-400">
                        No active travelers for this trip yet.
                      </td>
                    </tr>
                  ) : (
                    scopedBookings.map((b) => {
                      const paid = b.payment.amountReceived || 0;
                      const remaining = Math.max(0, b.totalBookingAmount - paid);
                      return (
                        <tr key={b.id} className="hover:bg-slate-50/70">
                          <td className="px-5 py-3.5">
                            <div className="font-semibold text-slate-900">{b.customerName}</div>
                            <div className="text-[11px] text-slate-500 font-mono">
                              {b.bookingReference} · {b.numberOfParticipants} seat(s)
                            </div>
                          </td>
                          <td className="px-5 py-3.5 font-semibold text-slate-800">
                            PKR {b.totalBookingAmount.toLocaleString()}
                          </td>
                          <td className="px-5 py-3.5 font-bold text-emerald-700">
                            PKR {paid.toLocaleString()}
                          </td>
                          <td className="px-5 py-3.5">
                            {remaining === 0 ? (
                              <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700">
                                Paid in Full
                              </span>
                            ) : (
                              <span className="font-semibold text-amber-700">
                                PKR {remaining.toLocaleString()} due
                              </span>
                            )}
                          </td>
                          <td className="px-5 py-3.5 text-right">
                            {remaining > 0 ? (
                              <button
                                onClick={() => {
                                  setPreselectedBookingId(b.id);
                                  setIsPaymentModalOpen(true);
                                }}
                                className="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-semibold text-xs transition-colors"
                              >
                                Record Payment
                              </button>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            ) : (
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold border-b border-slate-100">
                  <tr>
                    <th className="px-5 py-3.5">Date</th>
                    <th className="px-5 py-3.5">Traveler</th>
                    <th className="px-5 py-3.5">Trip</th>
                    <th className="px-5 py-3.5">Method</th>
                    <th className="px-5 py-3.5">Amount</th>
                    <th className="px-5 py-3.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {scopedTransactions.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="p-8 text-center text-slate-400">
                        No payment transactions recorded yet.
                      </td>
                    </tr>
                  ) : (
                    scopedTransactions.map((tx) => (
                      <tr key={tx.id} className="hover:bg-slate-50/70">
                        <td className="px-5 py-3.5 text-slate-500 whitespace-nowrap">
                          {tx.paymentDate}
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="font-semibold text-slate-900">{tx.customerName}</div>
                          <div className="text-[11px] text-slate-500 font-mono">
                            {tx.bookingReference}
                          </div>
                        </td>
                        <td className="px-5 py-3.5 text-slate-700 max-w-[200px] truncate">
                          {tx.tripTitle}
                        </td>
                        <td className="px-5 py-3.5">
                          <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold text-[11px]">
                            {tx.paymentMethod}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 font-volkhov font-bold text-emerald-700">
                          PKR {tx.amount.toLocaleString()}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <button
                            onClick={() => {
                              if (window.confirm('Delete this payment record?')) {
                                void api.deletePaymentTransaction(tx.id);
                              }
                            }}
                            title="Delete payment"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* TAB 2: EXPENSES */}
        {activeTab === 'expenses' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold border-b border-slate-100">
                <tr>
                  <th className="px-5 py-3.5">Expense</th>
                  <th className="px-5 py-3.5">Category</th>
                  <th className="px-5 py-3.5">Amount</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {scopedExpenses.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-8 text-center text-slate-400">
                      No expenses recorded yet. Click "Add Expense" above to log one.
                    </td>
                  </tr>
                ) : (
                  scopedExpenses.map((exp) => (
                    <tr key={exp.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3.5">
                        <div className="font-semibold text-slate-900">{exp.description}</div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {exp.date}
                          {exp.vendorOrRecipient ? ` · ${exp.vendorOrRecipient}` : ''}
                          {!isTripScoped && exp.tripTitle ? ` · ${exp.tripTitle}` : ''}
                        </div>
                      </td>
                      <td className="px-5 py-3.5">
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold text-[11px]">
                          {exp.category}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 font-volkhov font-bold text-rose-700 whitespace-nowrap">
                        PKR {exp.amount.toLocaleString()}
                      </td>
                      <td className="px-5 py-3.5">
                        <button
                          onClick={() => void api.updateExpense(exp.id, { isPaid: !exp.isPaid })}
                          title="Click to toggle Paid / Unpaid"
                          className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors ${
                            exp.isPaid
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                              : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                          }`}
                        >
                          {exp.isPaid ? 'Paid' : 'Unpaid'}
                        </button>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="flex items-center justify-end space-x-1.5">
                          <button
                            onClick={() => {
                              setEditingExpense(exp);
                              setIsExpenseModalOpen(true);
                            }}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors"
                            title="Edit expense"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => {
                              if (window.confirm('Delete this expense record?')) {
                                void api.deleteExpense(exp.id);
                              }
                            }}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                            title="Delete expense"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* TAB 3: REFUNDS */}
        {activeTab === 'refunds' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold border-b border-slate-100">
                <tr>
                  <th className="px-5 py-3.5">Date</th>
                  <th className="px-5 py-3.5">Traveler</th>
                  <th className="px-5 py-3.5">Reason</th>
                  <th className="px-5 py-3.5">Amount</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {scopedRefunds.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-slate-400">
                      No refunds recorded.
                    </td>
                  </tr>
                ) : (
                  scopedRefunds.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3.5 text-slate-500 whitespace-nowrap">{r.date}</td>
                      <td className="px-5 py-3.5">
                        <div className="font-semibold text-slate-900">{r.customerName}</div>
                        <div className="text-[11px] text-slate-500 font-mono">
                          {r.bookingReference}
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-slate-700 max-w-[260px]">{r.reason}</td>
                      <td className="px-5 py-3.5 font-volkhov font-bold text-amber-700 whitespace-nowrap">
                        PKR {r.amount.toLocaleString()}
                      </td>
                      <td className="px-5 py-3.5">
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700">
                          {r.status}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          onClick={() => {
                            if (window.confirm('Delete this refund record?')) {
                              void api.deleteRefund(r.id);
                            }
                          }}
                          title="Delete refund"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modals */}
      <RecordPaymentModal
        isOpen={isPaymentModalOpen}
        preselectedTripId={isTripScoped ? selectedTripId : undefined}
        preselectedBookingId={preselectedBookingId}
        bookings={bookings}
        onClose={() => {
          setIsPaymentModalOpen(false);
          setPreselectedBookingId(undefined);
        }}
      />

      <ExpenseModal
        isOpen={isExpenseModalOpen}
        defaultTripId={isTripScoped ? selectedTripId : undefined}
        lockTrip={isTripScoped}
        trips={trips}
        initialExpense={editingExpense}
        onClose={() => {
          setIsExpenseModalOpen(false);
          setEditingExpense(null);
        }}
      />

      <RecordRefundModal
        isOpen={isRefundModalOpen}
        preselectedTripId={isTripScoped ? selectedTripId : undefined}
        bookings={bookings}
        onClose={() => setIsRefundModalOpen(false)}
      />
    </div>
  );
};
