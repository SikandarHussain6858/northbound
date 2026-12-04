import React, { useState, useEffect, useCallback } from 'react';
import {
  Wallet,
  TrendingUp,
  Receipt,
  RotateCcw,
  AlertCircle,
  FileSpreadsheet,
  Download,
  Plus,
  Search,
  Filter,
  CheckCircle2,
  Printer,
  Trash2,
  Edit2,
  Image as ImageIcon,
  Compass,
  Layers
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
import { TripFinanceDetailView } from './TripFinanceDetailView';
import {
  exportTransactionsToCSV,
  exportExpensesToCSV,
  exportOutstandingToCSV,
  exportTripProfitLossToCSV,
  exportMonthlySummaryToCSV
} from '../../utils/csvExport';

type FinanceTab = 'overview' | 'income' | 'expenses' | 'refunds' | 'trippl' | 'reports';
type FinanceMode = 'trip' | 'consolidated';

interface AdminFinanceViewProps {
  initialTab?: FinanceTab;
}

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

export const AdminFinanceView: React.FC<AdminFinanceViewProps> = ({ initialTab = 'overview' }) => {
  const [activeTab, setActiveTab] = useState<FinanceTab>(initialTab);
  const [financeMode, setFinanceMode] = useState<FinanceMode>('trip');

  const [trips, setTrips] = useState<Trip[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [overview, setOverview] = useState<FinanceOverviewStats>(EMPTY_OVERVIEW);
  const [transactions, setTransactions] = useState<PaymentTransaction[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [refunds, setRefunds] = useState<Refund[]>([]);
  const [tripPL, setTripPL] = useState<TripProfitLoss[]>([]);

  // Selected Trip for Trip-Centric Finance
  const [selectedTripId, setSelectedTripId] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      const searchParams = new URLSearchParams(window.location.hash.split('?')[1] || '');
      const tid = searchParams.get('tripId');
      if (tid) return tid;
    }
    return 'hunza-autumn';
  });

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
      setSelectedTripId((prev) => {
        if (prev && tripsList.some((t) => t.id === prev)) return prev;
        return tripsList[0]?.id || prev;
      });
    } catch {
      // Handled via auth/error events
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

  // Sync selected trip and mode with URL hash
  useEffect(() => {
    const handleHashSync = () => {
      if (typeof window !== 'undefined') {
        const searchParams = new URLSearchParams(window.location.hash.split('?')[1] || '');
        const tid = searchParams.get('tripId');
        if (tid) {
          setSelectedTripId(tid);
          setFinanceMode('trip');
        }
      }
    };
    handleHashSync();
    window.addEventListener('hashchange', handleHashSync);
    return () => window.removeEventListener('hashchange', handleHashSync);
  }, []);

  const handleSelectTrip = (id: string) => {
    setSelectedTripId(id);
    setFinanceMode('trip');
    if (typeof window !== 'undefined') {
      window.location.hash = `#/admin/finance?tripId=${id}`;
    }
  };

  // Modal States
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [isRefundModalOpen, setIsRefundModalOpen] = useState(false);
  const [viewingReceiptUrl, setViewingReceiptUrl] = useState<string | null>(null);

  // Filters
  const [incomeSearch, setIncomeSearch] = useState('');
  const [incomeMethodFilter, setIncomeMethodFilter] = useState('ALL');

  const [expenseCategoryFilter, setExpenseCategoryFilter] = useState('ALL');
  const [expenseStatusFilter, setExpenseStatusFilter] = useState('ALL');
  const [expenseSearch, setExpenseSearch] = useState('');

  const [plStatusFilter, setPlStatusFilter] = useState('ALL');

  // Filtered Income
  const filteredTransactions = transactions.filter((tx) => {
    const matchesSearch =
      tx.customerName.toLowerCase().includes(incomeSearch.toLowerCase()) ||
      tx.bookingReference.toLowerCase().includes(incomeSearch.toLowerCase()) ||
      tx.tripTitle.toLowerCase().includes(incomeSearch.toLowerCase()) ||
      (tx.referenceNumber && tx.referenceNumber.toLowerCase().includes(incomeSearch.toLowerCase()));

    const matchesMethod = incomeMethodFilter === 'ALL' || tx.paymentMethod === incomeMethodFilter;
    return matchesSearch && matchesMethod;
  });

  // Filtered Expenses
  const filteredExpenses = expenses.filter((exp) => {
    const matchesCategory =
      expenseCategoryFilter === 'ALL' || exp.category === expenseCategoryFilter;
    const matchesStatus =
      expenseStatusFilter === 'ALL' ||
      (expenseStatusFilter === 'PAID' && exp.isPaid) ||
      (expenseStatusFilter === 'UNPAID' && !exp.isPaid);
    const matchesSearch =
      exp.description.toLowerCase().includes(expenseSearch.toLowerCase()) ||
      (exp.vendorOrRecipient &&
        exp.vendorOrRecipient.toLowerCase().includes(expenseSearch.toLowerCase())) ||
      (exp.tripTitle && exp.tripTitle.toLowerCase().includes(expenseSearch.toLowerCase()));

    return matchesCategory && matchesStatus && matchesSearch;
  });

  // Filtered Trip P&L
  const filteredTripPL = tripPL.filter((pl) => {
    if (plStatusFilter === 'ALL') return true;
    return pl.status === plStatusFilter;
  });

  const handleDeleteExpense = async (id: string) => {
    if (window.confirm('Are you sure you want to delete this expense record?')) {
      await api.deleteExpense(id);
    }
  };

  const handleDeleteRefund = async (id: string) => {
    if (window.confirm('Are you sure you want to delete this refund entry?')) {
      await api.deleteRefund(id);
    }
  };

  return (
    <div className="space-y-6 font-poppins pb-12 animate-fadeIn">
      {/* 1. View Header & High-Level Mode Switcher */}
      <div className="bg-white rounded-3xl p-5 border border-slate-200/90 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2.5">
            <h2 className="font-volkhov font-bold text-2xl text-slate-900">
              Expedition Finance Management
            </h2>
            <span className="text-[11px] font-semibold bg-emerald-100 text-emerald-800 px-2.5 py-0.5 rounded-full border border-emerald-200">
              Currency: PKR
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            {financeMode === 'trip'
              ? 'Dedicated per-trip finance workspace: ledger, operating expenses, settlements & reconciliation'
              : 'Consolidated agency accounting: company-wide collections, expenses, refunds, and reports'}
          </p>
        </div>

        {/* View Mode Toggle Buttons */}
        <div className="flex items-center bg-slate-100 p-1 rounded-2xl border border-slate-200/80 self-start md:self-center">
          <button
            onClick={() => setFinanceMode('trip')}
            className={`flex items-center space-x-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all ${
              financeMode === 'trip'
                ? 'bg-white text-slate-900 shadow-xs font-bold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Compass className="w-3.5 h-3.5 text-emerald-700" />
            <span>Trip-Specific Finance</span>
          </button>

          <button
            onClick={() => setFinanceMode('consolidated')}
            className={`flex items-center space-x-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all ${
              financeMode === 'consolidated'
                ? 'bg-white text-slate-900 shadow-xs font-bold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Layers className="w-3.5 h-3.5 text-blue-700" />
            <span>Consolidated Overview</span>
          </button>
        </div>
      </div>

      {/* 2. MODE A: TRIP-SPECIFIC FINANCE (DEFAULT) */}
      {financeMode === 'trip' && (
        <div className="space-y-6">
          {/* Expedition Switcher Cards */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-500 px-1 font-medium">
              <span>Select Expedition to Manage:</span>
              <span className="text-[11px] text-slate-400">
                {trips.length} active departure(s)
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {trips.map((t) => {
                const plItem = tripPL.find((p) => p.tripId === t.id);
                const isSelected = selectedTripId === t.id;
                const netProfit = plItem?.netCashProfit || 0;

                return (
                  <button
                    key={t.id}
                    onClick={() => handleSelectTrip(t.id)}
                    className={`p-3.5 rounded-2xl text-left transition-all border flex flex-col justify-between space-y-2.5 ${
                      isSelected
                        ? 'bg-[#0F162A] text-white border-[#0F162A] shadow-md ring-2 ring-slate-900/20'
                        : 'bg-white hover:bg-slate-50 text-slate-900 border-slate-200/90 shadow-2xs'
                    }`}
                  >
                    <div className="flex items-start justify-between space-x-2">
                      <div className="font-volkhov font-bold text-xs sm:text-sm line-clamp-1">
                        {t.title}
                      </div>
                      {isSelected && (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                      )}
                    </div>

                    <div className="flex items-center justify-between text-[11px]">
                      <span className={isSelected ? 'text-slate-300' : 'text-slate-500'}>
                        {t.destination} · {t.bookedSeats}/{t.totalSeats} Pax
                      </span>
                      <span
                        className={`font-bold px-1.5 py-0.5 rounded text-[10px] ${
                          isSelected
                            ? netProfit >= 0
                              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
                              : 'bg-rose-500/20 text-rose-300 border border-rose-400/30'
                            : netProfit >= 0
                            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                            : 'bg-rose-50 text-rose-800 border border-rose-200'
                        }`}
                      >
                        {netProfit >= 0 ? '+' : ''}PKR {Math.round(netProfit / 1000)}k Net
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Dedicated Per-Trip Finance Workspace */}
          <TripFinanceDetailView
            tripId={selectedTripId}
            onBackToOverview={() => setFinanceMode('consolidated')}
          />
        </div>
      )}

      {/* 3. MODE B: CONSOLIDATED AGENCY OVERVIEW */}
      {financeMode === 'consolidated' && (
        <div className="space-y-6">
          {/* Consolidated Actions Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2 border-b border-slate-200">
            <div>
              <h3 className="font-volkhov font-bold text-xl text-slate-900">
                Agency Consolidated Accounts
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Macro ledger aggregating all departures, collective expenses & company P&L
              </p>
            </div>

            {/* Global Action Buttons */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => setIsPaymentModalOpen(true)}
                className="inline-flex items-center space-x-1.5 px-3.5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-semibold shadow-xs transition-all active:scale-95"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Record Income</span>
              </button>

              <button
                onClick={() => {
                  setEditingExpense(null);
                  setIsExpenseModalOpen(true);
                }}
                className="inline-flex items-center space-x-1.5 px-3.5 py-2 bg-rose-700 hover:bg-rose-800 text-white rounded-xl text-xs font-semibold shadow-xs transition-all active:scale-95"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Expense</span>
              </button>

              <button
                onClick={() => setIsRefundModalOpen(true)}
                className="inline-flex items-center space-x-1.5 px-3.5 py-2 bg-amber-700 hover:bg-amber-800 text-white rounded-xl text-xs font-semibold shadow-xs transition-all active:scale-95"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Issue Refund</span>
              </button>
            </div>
          </div>

          {/* Sub-Tab Navigation */}
          <div className="flex items-center space-x-1 sm:space-x-2 overflow-x-auto pb-1 border-b border-slate-200 text-xs sm:text-sm font-medium">
            <button
              onClick={() => setActiveTab('overview')}
              className={`px-4 py-2 rounded-xl transition-all whitespace-nowrap ${
                activeTab === 'overview'
                  ? 'bg-slate-900 text-white font-semibold shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              Overview & Dashboard
            </button>

        <button
          onClick={() => setActiveTab('income')}
          className={`px-4 py-2 rounded-xl transition-all whitespace-nowrap ${
            activeTab === 'income'
              ? 'bg-slate-900 text-white font-semibold shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          Income ({transactions.length})
        </button>

        <button
          onClick={() => setActiveTab('expenses')}
          className={`px-4 py-2 rounded-xl transition-all whitespace-nowrap ${
            activeTab === 'expenses'
              ? 'bg-slate-900 text-white font-semibold shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          Expenses ({expenses.length})
        </button>

        <button
          onClick={() => setActiveTab('refunds')}
          className={`px-4 py-2 rounded-xl transition-all whitespace-nowrap ${
            activeTab === 'refunds'
              ? 'bg-slate-900 text-white font-semibold shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          Refunds ({refunds.length})
        </button>

        <button
          onClick={() => setActiveTab('trippl')}
          className={`px-4 py-2 rounded-xl transition-all whitespace-nowrap ${
            activeTab === 'trippl'
              ? 'bg-slate-900 text-white font-semibold shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          Trip Profit & Loss
        </button>

        <button
          onClick={() => setActiveTab('reports')}
          className={`px-4 py-2 rounded-xl transition-all whitespace-nowrap ${
            activeTab === 'reports'
              ? 'bg-slate-900 text-white font-semibold shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          Reports & CSV Export
        </button>
      </div>

      {/* TAB 1: OVERVIEW & DASHBOARD */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* Executive Stat Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {/* Card 1: Total Payments Collected */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs">
              <div className="flex items-center justify-between text-slate-500 mb-2">
                <span className="text-xs font-semibold uppercase tracking-wider">
                  Payments Collected
                </span>
                <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center">
                  <Wallet className="w-4 h-4" />
                </div>
              </div>
              <div className="font-volkhov font-bold text-2xl text-slate-900">
                PKR {overview.totalPaymentsCollected.toLocaleString()}
              </div>
              <p className="text-[11px] text-slate-500 mt-1">
                Total cash & bank deposits in hand
              </p>
            </div>

            {/* Card 2: Total Expenses */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs">
              <div className="flex items-center justify-between text-slate-500 mb-2">
                <span className="text-xs font-semibold uppercase tracking-wider">
                  Total Expenses
                </span>
                <div className="w-8 h-8 rounded-lg bg-rose-50 text-rose-700 flex items-center justify-center">
                  <Receipt className="w-4 h-4" />
                </div>
              </div>
              <div className="font-volkhov font-bold text-2xl text-slate-900">
                PKR {overview.totalExpensesRecorded.toLocaleString()}
              </div>
              <div className="flex items-center space-x-2 text-[11px] text-slate-500 mt-1">
                <span className="text-emerald-700 font-semibold">
                  Paid: PKR {overview.paidExpenses.toLocaleString()}
                </span>
                <span>·</span>
                <span className="text-amber-700 font-semibold">
                  Unpaid: PKR {overview.unpaidExpenses.toLocaleString()}
                </span>
              </div>
            </div>

            {/* Card 3: Outstanding Customer Payments */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs">
              <div className="flex items-center justify-between text-slate-500 mb-2">
                <span className="text-xs font-semibold uppercase tracking-wider">
                  Outstanding Receivables
                </span>
                <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center">
                  <AlertCircle className="w-4 h-4" />
                </div>
              </div>
              <div className="font-volkhov font-bold text-2xl text-amber-700">
                PKR {overview.outstandingCustomerPayments.toLocaleString()}
              </div>
              <p className="text-[11px] text-slate-500 mt-1">
                Pending balance from active customer bookings
              </p>
            </div>

            {/* Card 4: Total Refunds */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs">
              <div className="flex items-center justify-between text-slate-500 mb-2">
                <span className="text-xs font-semibold uppercase tracking-wider">
                  Total Refunds Issued
                </span>
                <div className="w-8 h-8 rounded-lg bg-purple-50 text-purple-700 flex items-center justify-center">
                  <RotateCcw className="w-4 h-4" />
                </div>
              </div>
              <div className="font-volkhov font-bold text-2xl text-slate-900">
                PKR {overview.totalRefunds.toLocaleString()}
              </div>
              <p className="text-[11px] text-slate-500 mt-1">
                Completed cancellations & customer refunds
              </p>
            </div>

            {/* Card 5: Net Cash Difference */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs">
              <div className="flex items-center justify-between text-slate-500 mb-2">
                <span className="text-xs font-semibold uppercase tracking-wider">
                  Net Cash Difference
                </span>
                <div
                  className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                    overview.netCashDifference >= 0
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-rose-50 text-rose-700'
                  }`}
                >
                  <TrendingUp className="w-4 h-4" />
                </div>
              </div>
              <div
                className={`font-volkhov font-bold text-2xl ${
                  overview.netCashDifference >= 0 ? 'text-emerald-700' : 'text-rose-700'
                }`}
              >
                PKR {overview.netCashDifference.toLocaleString()}
              </div>
              <p className="text-[11px] text-slate-500 mt-1">
                Cash In Hand (Collected - Paid Expenses - Refunds)
              </p>
            </div>

            {/* Card 6: Estimated Total Profit */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs">
              <div className="flex items-center justify-between text-slate-500 mb-2">
                <span className="text-xs font-semibold uppercase tracking-wider">
                  Estimated Booking Profit
                </span>
                <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center">
                  <CheckCircle2 className="w-4 h-4" />
                </div>
              </div>
              <div className="font-volkhov font-bold text-2xl text-slate-900">
                PKR {overview.estimatedTotalProfit.toLocaleString()}
              </div>
              <p className="text-[11px] text-slate-500 mt-1">
                Total Confirmed Booking Value - Total Expenses
              </p>
            </div>
          </div>

          {/* Monthly Financial Breakdown */}
          <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-volkhov font-bold text-base text-slate-900">
                  Monthly Financial Summary
                </h3>
                <p className="text-xs text-slate-500">
                  Comparative breakdown of collections, expenses, and net cash flow
                </p>
              </div>

              <button
                onClick={() => exportMonthlySummaryToCSV(overview.monthlyBreakdown)}
                className="inline-flex items-center space-x-1.5 text-xs text-slate-700 bg-slate-100 hover:bg-slate-200 px-3 py-1.5 rounded-lg font-medium transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export Monthly CSV</span>
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold border-b border-slate-100">
                  <tr>
                    <th className="px-4 py-3">Month</th>
                    <th className="px-4 py-3">Income / Collected</th>
                    <th className="px-4 py-3">Expenses</th>
                    <th className="px-4 py-3">Refunds</th>
                    <th className="px-4 py-3 text-right">Net Cash Margin</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {overview.monthlyBreakdown.map((m) => (
                    <tr key={m.yearMonth} className="hover:bg-slate-50/60">
                      <td className="px-4 py-3 font-bold text-slate-900">{m.month}</td>
                      <td className="px-4 py-3 text-emerald-700 font-semibold">
                        PKR {m.income.toLocaleString()}
                      </td>
                      <td className="px-4 py-3 text-rose-700">
                        PKR {m.expenses.toLocaleString()}
                      </td>
                      <td className="px-4 py-3 text-purple-700">
                        PKR {m.refunds.toLocaleString()}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span
                          className={`inline-flex items-center font-bold px-2 py-0.5 rounded text-xs ${
                            m.netCash >= 0
                              ? 'bg-emerald-50 text-emerald-800'
                              : 'bg-rose-50 text-rose-800'
                          }`}
                        >
                          PKR {m.netCash.toLocaleString()}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: INCOME MANAGEMENT (PAYMENT LEDGER) */}
      {activeTab === 'income' && (
        <div className="space-y-4">
          {/* Filter Bar */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={incomeSearch}
                onChange={(e) => setIncomeSearch(e.target.value)}
                placeholder="Search customer, ref, or trip..."
                className="w-full pl-9 pr-3.5 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/30"
              />
            </div>

            <div className="flex items-center space-x-2 w-full sm:w-auto">
              <Filter className="w-4 h-4 text-slate-400" />
              <select
                value={incomeMethodFilter}
                onChange={(e) => setIncomeMethodFilter(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-slate-900/30 bg-white"
              >
                <option value="ALL">All Payment Methods</option>
                <option value="Bank Transfer">Bank Transfer (IBFT)</option>
                <option value="Cash">Cash</option>
                <option value="Online / Card">Online / Card</option>
                <option value="Cheque">Cheque</option>
              </select>

              <button
                onClick={() => exportTransactionsToCSV(filteredTransactions)}
                className="inline-flex items-center space-x-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl transition-colors"
                title="Download CSV"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export</span>
              </button>
            </div>
          </div>

          {/* Transactions Table */}
          <div className="bg-white rounded-2xl border border-slate-200/90 overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold border-b border-slate-100">
                  <tr>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Booking Ref</th>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Expedition</th>
                    <th className="px-4 py-3">Method</th>
                    <th className="px-4 py-3">Reference / IBFT</th>
                    <th className="px-4 py-3">Amount</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {filteredTransactions.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-8 text-center text-slate-400">
                        No income records found matching your filters.
                      </td>
                    </tr>
                  ) : (
                    filteredTransactions.map((tx) => (
                      <tr key={tx.id} className="hover:bg-slate-50/60">
                        <td className="px-4 py-3 text-slate-500 font-mono whitespace-nowrap">
                          {tx.paymentDate}
                        </td>
                        <td className="px-4 py-3 font-mono font-bold text-slate-900">
                          {tx.bookingReference}
                        </td>
                        <td className="px-4 py-3 font-bold text-slate-900">
                          {tx.customerName}
                        </td>
                        <td className="px-4 py-3 text-slate-700 max-w-xs truncate">
                          {tx.tripTitle}
                        </td>
                        <td className="px-4 py-3">
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-slate-100 text-slate-800">
                            {tx.paymentMethod}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-mono text-slate-500">
                          {tx.referenceNumber || '—'}
                        </td>
                        <td className="px-4 py-3 font-volkhov font-bold text-sm text-emerald-700">
                          PKR {tx.amount.toLocaleString()}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            onClick={() => {
                              if (window.confirm('Delete this transaction from ledger?')) {
                                void api.deletePaymentTransaction(tx.id);
                              }
                            }}
                            className="text-slate-400 hover:text-rose-600 p-1"
                            title="Delete transaction"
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

            {/* Income Total Footer */}
            <div className="p-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-xs">
              <span className="text-slate-500">
                Showing {filteredTransactions.length} of {transactions.length} transactions
              </span>
              <div className="font-bold text-slate-900">
                Total Collected: <span className="text-emerald-700 font-volkhov text-sm ml-1">PKR {filteredTransactions.reduce((acc, t) => acc + t.amount, 0).toLocaleString()}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: EXPENSES MANAGEMENT */}
      {activeTab === 'expenses' && (
        <div className="space-y-4">
          {/* Filter Bar */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={expenseSearch}
                onChange={(e) => setExpenseSearch(e.target.value)}
                placeholder="Search vendor or description..."
                className="w-full pl-9 pr-3.5 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/30"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              <select
                value={expenseCategoryFilter}
                onChange={(e) => setExpenseCategoryFilter(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-slate-900/30 bg-white"
              >
                <option value="ALL">All Categories</option>
                <option value="Transport">Transport</option>
                <option value="Accommodation">Accommodation</option>
                <option value="Food">Food</option>
                <option value="Tour Guide">Tour Guide</option>
                <option value="Tickets">Tickets</option>
                <option value="Marketing">Marketing</option>
                <option value="Staff">Staff</option>
                <option value="Miscellaneous">Miscellaneous</option>
              </select>

              <select
                value={expenseStatusFilter}
                onChange={(e) => setExpenseStatusFilter(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-slate-900/30 bg-white"
              >
                <option value="ALL">All Statuses</option>
                <option value="PAID">Paid Only</option>
                <option value="UNPAID">Unpaid (Payable)</option>
              </select>

              <button
                onClick={() => exportExpensesToCSV(filteredExpenses)}
                className="inline-flex items-center space-x-1 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl transition-colors"
                title="Download CSV"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export</span>
              </button>
            </div>
          </div>

          {/* Expenses Table */}
          <div className="bg-white rounded-2xl border border-slate-200/90 overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold border-b border-slate-100">
                  <tr>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Description & Vendor</th>
                    <th className="px-4 py-3">Linked Expedition</th>
                    <th className="px-4 py-3">Method</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Amount</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {filteredExpenses.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-8 text-center text-slate-400">
                        No expenses found matching the selected filters.
                      </td>
                    </tr>
                  ) : (
                    filteredExpenses.map((exp) => (
                      <tr key={exp.id} className="hover:bg-slate-50/60">
                        <td className="px-4 py-3 text-slate-500 font-mono whitespace-nowrap">
                          {exp.date}
                        </td>
                        <td className="px-4 py-3">
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-slate-100 text-slate-800">
                            {exp.category}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-slate-900 max-w-xs truncate">
                            {exp.description}
                          </div>
                          {exp.vendorOrRecipient && (
                            <div className="text-[11px] text-slate-400">
                              Vendor: {exp.vendorOrRecipient}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-slate-600 max-w-xs truncate">
                          {exp.tripTitle || (
                            <span className="text-slate-400 italic">General Overhead</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-slate-600">{exp.paymentMethod}</td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold ${
                              exp.isPaid
                                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                : 'bg-amber-50 text-amber-800 border border-amber-200'
                            }`}
                          >
                            {exp.isPaid ? 'Paid' : 'Unpaid'}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-volkhov font-bold text-sm text-slate-900">
                          PKR {exp.amount.toLocaleString()}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end space-x-1">
                            {exp.receiptAttachment && (
                              <button
                                onClick={() => setViewingReceiptUrl(exp.receiptAttachment || null)}
                                className="text-slate-400 hover:text-slate-900 p-1"
                                title="View Receipt"
                              >
                                <ImageIcon className="w-3.5 h-3.5" />
                              </button>
                            )}

                            <button
                              onClick={() => {
                                setEditingExpense(exp);
                                setIsExpenseModalOpen(true);
                              }}
                              className="text-slate-400 hover:text-slate-900 p-1"
                              title="Edit Expense"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>

                            <button
                              onClick={() => handleDeleteExpense(exp.id)}
                              className="text-slate-400 hover:text-rose-600 p-1"
                              title="Delete Expense"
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

            {/* Expense Total Footer */}
            <div className="p-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-xs">
              <span className="text-slate-500">
                Showing {filteredExpenses.length} of {expenses.length} expense items
              </span>
              <div className="font-bold text-slate-900">
                Total Expenses: <span className="text-rose-700 font-volkhov text-sm ml-1">PKR {filteredExpenses.reduce((acc, e) => acc + e.amount, 0).toLocaleString()}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: REFUNDS MANAGEMENT */}
      {activeTab === 'refunds' && (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-xs flex items-center justify-between">
            <div>
              <h3 className="font-volkhov font-bold text-base text-slate-900">
                Customer Refund Registry
              </h3>
              <p className="text-xs text-slate-500">
                Track cancellation settlements and reversed booking funds
              </p>
            </div>

            <button
              onClick={() => setIsRefundModalOpen(true)}
              className="inline-flex items-center space-x-1.5 px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-semibold transition-all active:scale-95"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Issue New Refund</span>
            </button>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/90 overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold border-b border-slate-100">
                  <tr>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Booking Ref</th>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Expedition</th>
                    <th className="px-4 py-3">Reason</th>
                    <th className="px-4 py-3">Method</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Amount</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {refunds.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="px-4 py-8 text-center text-slate-400">
                        No customer refunds recorded.
                      </td>
                    </tr>
                  ) : (
                    refunds.map((rfd) => (
                      <tr key={rfd.id} className="hover:bg-slate-50/60">
                        <td className="px-4 py-3 text-slate-500 font-mono whitespace-nowrap">
                          {rfd.date}
                        </td>
                        <td className="px-4 py-3 font-mono font-bold text-slate-900">
                          {rfd.bookingReference}
                        </td>
                        <td className="px-4 py-3 font-bold text-slate-900">{rfd.customerName}</td>
                        <td className="px-4 py-3 text-slate-700 max-w-xs truncate">
                          {rfd.tripTitle}
                        </td>
                        <td className="px-4 py-3 text-slate-600 max-w-xs truncate">{rfd.reason}</td>
                        <td className="px-4 py-3 text-slate-600">{rfd.paymentMethod}</td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold ${
                              rfd.status === 'Completed'
                                ? 'bg-purple-50 text-purple-800 border border-purple-200'
                                : 'bg-amber-50 text-amber-800 border border-amber-200'
                            }`}
                          >
                            {rfd.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-volkhov font-bold text-sm text-purple-700">
                          PKR {rfd.amount.toLocaleString()}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            onClick={() => handleDeleteRefund(rfd.id)}
                            className="text-slate-400 hover:text-rose-600 p-1"
                            title="Delete Refund"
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
          </div>
        </div>
      )}

      {/* TAB 5: TRIP PROFIT AND LOSS (P&L) */}
      {activeTab === 'trippl' && (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3">
            <div>
              <h3 className="font-volkhov font-bold text-base text-slate-900">
                Trip-wise Profit & Loss Statements
              </h3>
              <p className="text-xs text-slate-500">
                Accurate financial reconciliation comparing collected cash against operating costs
              </p>
            </div>

            <div className="flex items-center space-x-2">
              <select
                value={plStatusFilter}
                onChange={(e) => setPlStatusFilter(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-slate-900/30 bg-white"
              >
                <option value="ALL">All Trip Statuses</option>
                <option value="Published">Published (Active)</option>
                <option value="Completed">Completed (Archived)</option>
                <option value="Draft">Draft</option>
              </select>

              <button
                onClick={() => exportTripProfitLossToCSV(filteredTripPL)}
                className="inline-flex items-center space-x-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export P&L CSV</span>
              </button>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/90 overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold border-b border-slate-100">
                  <tr>
                    <th className="px-4 py-3">Expedition Title</th>
                    <th className="px-4 py-3">Seats</th>
                    <th className="px-4 py-3">Booking Value</th>
                    <th className="px-4 py-3">Collected Cash</th>
                    <th className="px-4 py-3">Customer Due</th>
                    <th className="px-4 py-3">Total Costs</th>
                    <th className="px-4 py-3">Estimated Profit</th>
                    <th className="px-4 py-3">Net Cash Profit</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {filteredTripPL.map((pl) => (
                    <tr key={pl.tripId} className="hover:bg-slate-50/60">
                      <td className="px-4 py-3.5">
                        <div className="font-bold text-slate-900 text-xs sm:text-sm">
                          {pl.tripTitle}
                        </div>
                        <div className="flex items-center space-x-2 text-[11px] text-slate-400 mt-0.5">
                          <span>Dep: {pl.departureDate}</span>
                          <span>·</span>
                          <span className={pl.isReconciled ? 'text-emerald-700 font-semibold' : 'text-slate-500'}>
                            {pl.isReconciled ? 'Reconciled' : 'Open'}
                          </span>
                        </div>
                      </td>

                      <td className="px-4 py-3 text-slate-700">
                        {pl.bookedSeats} / {pl.totalSeats}
                      </td>

                      <td className="px-4 py-3 font-semibold text-slate-900">
                        PKR {pl.totalBookingValue.toLocaleString()}
                      </td>

                      <td className="px-4 py-3 font-bold text-emerald-700">
                        PKR {pl.totalCollected.toLocaleString()}
                      </td>

                      <td className="px-4 py-3 text-amber-700 font-semibold">
                        PKR {pl.outstandingBalance.toLocaleString()}
                      </td>

                      <td className="px-4 py-3 text-rose-700">
                        PKR {pl.totalExpenses.toLocaleString()}
                        {pl.unpaidExpenses > 0 && (
                          <div className="text-[10px] text-amber-700 font-normal">
                            Unpaid: PKR {pl.unpaidExpenses.toLocaleString()}
                          </div>
                        )}
                      </td>

                      <td className="px-4 py-3 font-semibold text-slate-900">
                        PKR {pl.estimatedProfit.toLocaleString()}
                      </td>

                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center font-bold px-2 py-0.5 rounded text-xs ${
                            pl.netCashProfit >= 0
                              ? 'bg-emerald-50 text-emerald-800'
                              : 'bg-rose-50 text-rose-800'
                          }`}
                        >
                          PKR {pl.netCashProfit.toLocaleString()}
                        </span>
                      </td>

                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={() => handleSelectTrip(pl.tripId)}
                          className="inline-flex items-center space-x-1 px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 rounded-lg text-xs font-semibold border border-emerald-200 transition-colors"
                          title="Open dedicated finance workspace for this trip"
                        >
                          <Wallet className="w-3 h-3 text-emerald-700" />
                          <span>Manage</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: REPORTS & EXPORTS */}
      {activeTab === 'reports' && (
        <div className="space-y-6">
          <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs flex items-center justify-between">
            <div>
              <h3 className="font-volkhov font-bold text-lg text-slate-900">
                Financial Reports & Export Center
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Generate clean, compliant CSV downloads or printable financial statements
              </p>
            </div>

            <button
              onClick={() => window.print()}
              className="inline-flex items-center space-x-1.5 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-semibold transition-all active:scale-95"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print Financial Summary</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Report 1: Income Ledger */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="font-bold text-sm text-slate-900 flex items-center space-x-2">
                  <Wallet className="w-4 h-4 text-emerald-700" />
                  <span>Income & Payment Ledger</span>
                </h4>
                <span className="text-xs text-slate-400 font-mono">
                  {transactions.length} rows
                </span>
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">
                Complete transactional audit trail of customer payments, IBFT reference numbers, bank accounts, and payment dates.
              </p>
              <div className="pt-2 flex items-center justify-between">
                <span className="font-volkhov font-bold text-sm text-emerald-700">
                  Total: PKR {overview.totalPaymentsCollected.toLocaleString()}
                </span>
                <button
                  onClick={() => exportTransactionsToCSV(transactions)}
                  className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-lg transition-colors"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
                  <span>Download CSV</span>
                </button>
              </div>
            </div>

            {/* Report 2: Expenses Log */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="font-bold text-sm text-slate-900 flex items-center space-x-2">
                  <Receipt className="w-4 h-4 text-rose-700" />
                  <span>Expense & Cost Log</span>
                </h4>
                <span className="text-xs text-slate-400 font-mono">
                  {expenses.length} rows
                </span>
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">
                Itemized logistics, transport, hotel bookings, guide allowances, and marketing operational expenditures.
              </p>
              <div className="pt-2 flex items-center justify-between">
                <span className="font-volkhov font-bold text-sm text-rose-700">
                  Total: PKR {overview.totalExpensesRecorded.toLocaleString()}
                </span>
                <button
                  onClick={() => exportExpensesToCSV(expenses)}
                  className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-lg transition-colors"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-rose-700" />
                  <span>Download CSV</span>
                </button>
              </div>
            </div>

            {/* Report 3: Outstanding Receivables */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="font-bold text-sm text-slate-900 flex items-center space-x-2">
                  <AlertCircle className="w-4 h-4 text-amber-700" />
                  <span>Outstanding Receivables</span>
                </h4>
                <span className="text-xs text-slate-400 font-mono">
                  {bookings.filter((b) => b.bookingStatus !== 'Cancelled').length} bookings
                </span>
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">
                Actionable roster of travelers with pending deposit or final dues with contact phone and expedition details.
              </p>
              <div className="pt-2 flex items-center justify-between">
                <span className="font-volkhov font-bold text-sm text-amber-700">
                  Pending: PKR {overview.outstandingCustomerPayments.toLocaleString()}
                </span>
                <button
                  onClick={() => exportOutstandingToCSV(bookings)}
                  className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-lg transition-colors"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-amber-700" />
                  <span>Download CSV</span>
                </button>
              </div>
            </div>

            {/* Report 4: Trip Profit & Loss */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="font-bold text-sm text-slate-900 flex items-center space-x-2">
                  <TrendingUp className="w-4 h-4 text-slate-900" />
                  <span>Trip Profit & Loss Statement</span>
                </h4>
                <span className="text-xs text-slate-400 font-mono">
                  {tripPL.length} trips
                </span>
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">
                Consolidated reconciliation analyzing booking revenue against trip-linked expenses and final profit margins.
              </p>
              <div className="pt-2 flex items-center justify-between">
                <span className="font-volkhov font-bold text-sm text-slate-900">
                  Est. Profit: PKR {overview.estimatedTotalProfit.toLocaleString()}
                </span>
                <button
                  onClick={() => exportTripProfitLossToCSV(tripPL)}
                  className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-lg transition-colors"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-slate-900" />
                  <span>Download CSV</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
        </div>
      )}

      {/* MODALS */}
      <RecordPaymentModal
        isOpen={isPaymentModalOpen}
        bookings={bookings}
        onClose={() => setIsPaymentModalOpen(false)}
      />

      <ExpenseModal
        isOpen={isExpenseModalOpen}
        trips={trips}
        initialExpense={editingExpense}
        onClose={() => {
          setIsExpenseModalOpen(false);
          setEditingExpense(null);
        }}
      />

      <RecordRefundModal
        isOpen={isRefundModalOpen}
        bookings={bookings}
        onClose={() => setIsRefundModalOpen(false)}
      />

      {/* Receipt Image Lightbox Modal */}
      {viewingReceiptUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
          onClick={() => setViewingReceiptUrl(null)}
        >
          <div
            className="relative max-w-2xl bg-white p-3 rounded-2xl overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100 text-xs font-bold text-slate-800">
              <span>Receipt Attachment Preview</span>
              <button
                onClick={() => setViewingReceiptUrl(null)}
                className="text-slate-400 hover:text-slate-700 p-1"
              >
                ✕
              </button>
            </div>
            <img
              src={viewingReceiptUrl}
              alt="Receipt"
              className="max-h-[75vh] w-auto mx-auto object-contain rounded-xl"
            />
          </div>
        </div>
      )}
    </div>
  );
};
