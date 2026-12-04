import React, { useState, useEffect, useCallback } from 'react';
import {
  Wallet,
  Receipt,
  RotateCcw,
  TrendingUp,
  Download,
  Plus,
  CheckCircle2,
  AlertCircle,
  FileSpreadsheet,
  Printer,
  Calendar,
  Users,
  MapPin,
  Clock,
  ArrowLeft,
  Check,
  CreditCard,
  Phone,
  Mail,
  ShieldCheck,
  Image as ImageIcon,
  Edit2,
  Trash2
} from 'lucide-react';
import { api, FINANCE_REFRESH_EVENT } from '../../services/api';
import type { Trip } from '../../types/trip';
import type { Booking } from '../../types/booking';
import type {
  Expense,
  PaymentTransaction,
  Refund,
  TripProfitLoss
} from '../../types/finance';
import { RecordPaymentModal } from './RecordPaymentModal';
import { ExpenseModal } from './ExpenseModal';
import { RecordRefundModal } from './RecordRefundModal';
import { exportSingleTripFinancialStatementToCSV } from '../../utils/csvExport';

interface TripFinanceDetailViewProps {
  tripId: string;
  onBackToOverview?: () => void;
}

type TripFinanceTab = 'passengers' | 'expenses' | 'refunds' | 'statement';

export const TripFinanceDetailView: React.FC<TripFinanceDetailViewProps> = ({
  tripId,
  onBackToOverview
}) => {
  const [activeTab, setActiveTab] = useState<TripFinanceTab>('passengers');
  const [trip, setTrip] = useState<Trip | null>(null);
  const [trips, setTrips] = useState<Trip[]>([]);
  const [tripBookings, setTripBookings] = useState<Booking[]>([]);
  const [tripExpenses, setTripExpenses] = useState<Expense[]>([]);
  const [tripRefunds, setTripRefunds] = useState<Refund[]>([]);
  const [tripTransactions, setTripTransactions] = useState<PaymentTransaction[]>([]);
  const [pl, setPl] = useState<TripProfitLoss | undefined>(undefined);
  const [loading, setLoading] = useState(true);

  // Modals
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [selectedBookingForPayment, setSelectedBookingForPayment] = useState<string | undefined>(undefined);
  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [isRefundModalOpen, setIsRefundModalOpen] = useState(false);
  const [viewingReceiptUrl, setViewingReceiptUrl] = useState<string | null>(null);

  // Filters
  const [passengerFilter, setPassengerFilter] = useState<'ALL' | 'Paid' | 'Partial' | 'Unpaid'>('ALL');
  const [expenseCategoryFilter, setExpenseCategoryFilter] = useState('ALL');

  const loadDetail = useCallback(async () => {
    try {
      setLoading(true);
      const [detail, allTrips] = await Promise.all([
        api.getTripFinanceDetail(tripId),
        api.getAdminTrips().catch(() => [])
      ]);
      setTrip(detail.trip);
      setPl(detail.profitLoss);
      setTripBookings(detail.bookings);
      setTripTransactions(detail.transactions);
      setTripExpenses(detail.expenses);
      setTripRefunds(detail.refunds);
      setTrips(allTrips.length > 0 ? allTrips : [detail.trip]);
    } catch {
      setTrip(null);
    } finally {
      setLoading(false);
    }
  }, [tripId]);

  useEffect(() => {
    void loadDetail();
    const handler = () => {
      void loadDetail();
    };
    window.addEventListener(FINANCE_REFRESH_EVENT, handler);
    return () => window.removeEventListener(FINANCE_REFRESH_EVENT, handler);
  }, [loadDetail]);

  if (loading && !trip) {
    return (
      <div className="p-8 text-center text-slate-500 bg-white rounded-2xl border border-slate-200 text-xs font-medium">
        Loading expedition finance ledger...
      </div>
    );
  }

  if (!trip) {
    return (
      <div className="p-8 text-center text-slate-500 bg-white rounded-2xl border border-slate-200">
        <p className="font-semibold text-base">Trip not found</p>
        <button
          onClick={onBackToOverview}
          className="mt-3 px-4 py-2 bg-slate-900 text-white rounded-xl text-xs font-semibold"
        >
          Return to Overview
        </button>
      </div>
    );
  }

  // Passenger filtered list
  const filteredBookings = tripBookings.filter((b) => {
    if (passengerFilter === 'ALL') return true;
    const paid = b.payment.amountReceived || 0;
    const isFull = paid >= b.totalBookingAmount;
    const isNone = paid === 0;
    if (passengerFilter === 'Paid') return isFull;
    if (passengerFilter === 'Unpaid') return isNone;
    if (passengerFilter === 'Partial') return !isFull && !isNone;
    return true;
  });

  // Expense filtered list
  const filteredExpenses = tripExpenses.filter((e) => {
    if (expenseCategoryFilter === 'ALL') return true;
    return e.category === expenseCategoryFilter;
  });

  // Calculate category totals for expenses
  const expenseCategoryBreakdown = tripExpenses.reduce<Record<string, number>>((acc, exp) => {
    acc[exp.category] = (acc[exp.category] || 0) + exp.amount;
    return acc;
  }, {});

  // Metrics calculations
  const totalBookingValue = pl?.totalBookingValue || 0;
  const totalCollected = pl?.totalCollected || 0;
  const outstandingBalance = pl?.outstandingBalance || 0;
  const totalExpenses = pl?.totalExpenses || 0;
  const paidExpenses = pl?.paidExpenses || 0;
  const unpaidExpenses = pl?.unpaidExpenses || 0;
  const totalRefunds = pl?.totalRefunds || 0;
  const estimatedProfit = pl?.estimatedProfit || 0;
  const netCashProfit = pl?.netCashProfit || 0;
  const isReconciled = pl?.isReconciled ?? false;

  const collectionPercent =
    totalBookingValue > 0 ? Math.min(100, Math.round((totalCollected / totalBookingValue) * 100)) : 0;
  const profitMarginPercent =
    totalBookingValue > 0 ? Math.round((estimatedProfit / totalBookingValue) * 100) : 0;
  const breakEvenSeats =
    trip.pricePerPerson > 0 ? Math.ceil(totalExpenses / trip.pricePerPerson) : 0;
  const seatsOverBreakEven = trip.bookedSeats - breakEvenSeats;

  const handleToggleReconciliation = async () => {
    const res = await api.toggleTripReconciliation(trip.id);
    alert(
      res.isFinanciallyReconciled
        ? `Trip "${trip.title}" has been marked as Financially Reconciled and closed.`
        : `Trip "${trip.title}" financial books have been reopened.`
    );
  };

  const handleToggleExpensePaid = async (expense: Expense) => {
    await api.updateExpense(expense.id, {
      isPaid: !expense.isPaid
    });
  };

  const handleDeleteExpense = async (id: string) => {
    if (window.confirm('Delete this expense record from this trip?')) {
      await api.deleteExpense(id);
    }
  };

  const handleOpenPaymentForBooking = (bId: string) => {
    setSelectedBookingForPayment(bId);
    setIsPaymentModalOpen(true);
  };

  return (
    <div className="space-y-6 font-poppins animate-fadeIn pb-12">
      {/* 1. Header & Navigation */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200/90 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start space-x-4">
            {onBackToOverview && (
              <button
                onClick={onBackToOverview}
                className="mt-1 p-2 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors border border-slate-200"
                title="Back to All Trips"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}

            <img
              src={trip.image}
              alt=""
              onError={(e) => {
                if (trip.fallbackImage) {
                  (e.target as HTMLImageElement).src = trip.fallbackImage;
                }
              }}
              className="w-16 h-16 rounded-2xl object-cover border border-slate-200 shadow-xs flex-shrink-0"
            />

            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 bg-slate-100 px-2.5 py-0.5 rounded-full">
                  Trip Finance Hub
                </span>
                <span
                  className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${
                    trip.status === 'Published'
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      : trip.status === 'Completed'
                      ? 'bg-blue-50 text-blue-800 border-blue-200'
                      : 'bg-slate-100 text-slate-700 border-slate-200'
                  }`}
                >
                  {trip.status}
                </span>

                <button
                  onClick={handleToggleReconciliation}
                  className={`inline-flex items-center space-x-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full border transition-all ${
                    isReconciled
                      ? 'bg-emerald-700 text-white border-emerald-800 shadow-xs'
                      : 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100'
                  }`}
                  title="Click to toggle reconciliation status"
                >
                  {isReconciled ? (
                    <>
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>Books Reconciled</span>
                    </>
                  ) : (
                    <>
                      <Clock className="w-3.5 h-3.5 text-amber-600" />
                      <span>Books Open (Pending Audit)</span>
                    </>
                  )}
                </button>
              </div>

              <h2 className="font-volkhov font-bold text-xl sm:text-2xl text-slate-900 mt-1">
                {trip.title}
              </h2>

              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 mt-1">
                <span className="flex items-center space-x-1">
                  <MapPin className="w-3.5 h-3.5 text-slate-400" />
                  <span>{trip.destination}</span>
                </span>
                <span>·</span>
                <span className="flex items-center space-x-1">
                  <Calendar className="w-3.5 h-3.5 text-slate-400" />
                  <span>{trip.dates}</span>
                </span>
                <span>·</span>
                <span className="flex items-center space-x-1">
                  <Users className="w-3.5 h-3.5 text-slate-400" />
                  <span className="font-semibold text-slate-800">
                    {trip.bookedSeats} / {trip.totalSeats} Pax Booked
                  </span>
                </span>
                <span>·</span>
                <span className="font-bold text-slate-900">
                  {trip.formattedPrice || `PKR ${trip.pricePerPerson.toLocaleString()}`} / seat
                </span>
              </div>
            </div>
          </div>

          {/* Quick Actions */}
          <div className="flex flex-wrap items-center gap-2 self-start lg:self-center">
            <button
              onClick={() => {
                setSelectedBookingForPayment(undefined);
                setIsPaymentModalOpen(true);
              }}
              className="inline-flex items-center space-x-1.5 px-3 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-semibold shadow-xs transition-all active:scale-95"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Record Payment</span>
            </button>

            <button
              onClick={() => {
                setEditingExpense(null);
                setIsExpenseModalOpen(true);
              }}
              className="inline-flex items-center space-x-1.5 px-3 py-2 bg-rose-700 hover:bg-rose-800 text-white rounded-xl text-xs font-semibold shadow-xs transition-all active:scale-95"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Expense</span>
            </button>

            <button
              onClick={() => {
                if (!pl) return;
                exportSingleTripFinancialStatementToCSV(
                  trip,
                  pl,
                  tripBookings,
                  tripExpenses,
                  tripRefunds
                );
              }}
              className="inline-flex items-center space-x-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold transition-colors"
              title="Download full trip statement"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Statement</span>
            </button>
          </div>
        </div>
      </div>

      {/* 2. Executive Per-Trip Financial KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* KPI 1: Gross Booking Value & Cash Collected */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-slate-500 mb-1">
              <span className="text-xs font-semibold uppercase tracking-wider">
                Booking Revenue
              </span>
              <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center">
                <Wallet className="w-4 h-4" />
              </div>
            </div>
            <div className="font-volkhov font-bold text-2xl text-slate-900">
              PKR {totalBookingValue.toLocaleString()}
            </div>
            <div className="flex items-center justify-between text-xs text-slate-500 mt-2">
              <span>Collected Cash:</span>
              <span className="font-bold text-emerald-700">
                PKR {totalCollected.toLocaleString()}
              </span>
            </div>
          </div>

          <div className="mt-3">
            <div className="flex items-center justify-between text-[11px] mb-1">
              <span className="text-slate-400">Cash Flow Realized</span>
              <span className="font-bold text-emerald-700">{collectionPercent}%</span>
            </div>
            <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-emerald-600 rounded-full transition-all duration-500"
                style={{ width: `${collectionPercent}%` }}
              />
            </div>
          </div>
        </div>

        {/* KPI 2: Customer Due (Receivables) */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-slate-500 mb-1">
              <span className="text-xs font-semibold uppercase tracking-wider">
                Customer Balance Due
              </span>
              <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center">
                <AlertCircle className="w-4 h-4" />
              </div>
            </div>
            <div className="font-volkhov font-bold text-2xl text-amber-700">
              PKR {outstandingBalance.toLocaleString()}
            </div>
            <p className="text-xs text-slate-500 mt-2 leading-relaxed">
              Uncollected passenger fares across{' '}
              <span className="font-bold text-slate-800">
                {tripBookings.filter((b) => (b.payment.amountReceived || 0) < b.totalBookingAmount).length}
              </span>{' '}
              booking(s).
            </p>
          </div>

          <div className="mt-3 pt-3 border-t border-slate-100 text-[11px] text-slate-500 flex items-center justify-between">
            <span>Payment compliance:</span>
            <span className="font-semibold text-slate-800">
              {tripBookings.filter((b) => b.payment.status === 'Paid').length} / {tripBookings.length} fully paid
            </span>
          </div>
        </div>

        {/* KPI 3: Expedition Operating Costs */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-slate-500 mb-1">
              <span className="text-xs font-semibold uppercase tracking-wider">
                Direct Trip Costs
              </span>
              <div className="w-8 h-8 rounded-lg bg-rose-50 text-rose-700 flex items-center justify-center">
                <Receipt className="w-4 h-4" />
              </div>
            </div>
            <div className="font-volkhov font-bold text-2xl text-rose-700">
              PKR {totalExpenses.toLocaleString()}
            </div>
            <div className="flex items-center justify-between text-xs text-slate-500 mt-2">
              <span>Paid Out:</span>
              <span className="font-bold text-slate-800">
                PKR {paidExpenses.toLocaleString()}
              </span>
            </div>
          </div>

          <div className="mt-3 pt-3 border-t border-slate-100 text-[11px] flex items-center justify-between">
            <span className="text-slate-400">Vendor Payables Due:</span>
            <span className={`font-bold ${unpaidExpenses > 0 ? 'text-amber-700' : 'text-emerald-700'}`}>
              PKR {unpaidExpenses.toLocaleString()}
            </span>
          </div>
        </div>

        {/* KPI 4: Net Cash Profit & Margin */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-slate-500 mb-1">
              <span className="text-xs font-semibold uppercase tracking-wider">
                Net Cash Profit
              </span>
              <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-900 flex items-center justify-center">
                <TrendingUp className="w-4 h-4" />
              </div>
            </div>
            <div
              className={`font-volkhov font-bold text-2xl ${
                netCashProfit >= 0 ? 'text-emerald-700' : 'text-rose-700'
              }`}
            >
              PKR {netCashProfit.toLocaleString()}
            </div>
            <div className="flex items-center justify-between text-xs text-slate-500 mt-2">
              <span>Profit Margin:</span>
              <span className="font-bold text-slate-900">{profitMarginPercent}%</span>
            </div>
          </div>

          <div className="mt-3 pt-3 border-t border-slate-100 text-[11px] flex items-center justify-between">
            <span className="text-slate-400">Breakeven:</span>
            <span className="font-semibold text-slate-800">
              {breakEvenSeats} seats ({seatsOverBreakEven >= 0 ? `+${seatsOverBreakEven} profit` : `${seatsOverBreakEven} deficit`})
            </span>
          </div>
        </div>
      </div>

      {/* 3. Sub-Tab Bar for This Trip */}
      <div className="flex items-center space-x-1 sm:space-x-2 border-b border-slate-200 overflow-x-auto text-xs sm:text-sm font-medium">
        <button
          onClick={() => setActiveTab('passengers')}
          className={`px-4 py-2.5 rounded-t-xl transition-all whitespace-nowrap flex items-center space-x-2 ${
            activeTab === 'passengers'
              ? 'bg-white text-slate-900 font-bold border-t-2 border-x border-slate-200 border-t-slate-900 shadow-xs -mb-[1px]'
              : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100/70'
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          <span>Passenger Ledger ({tripBookings.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('expenses')}
          className={`px-4 py-2.5 rounded-t-xl transition-all whitespace-nowrap flex items-center space-x-2 ${
            activeTab === 'expenses'
              ? 'bg-white text-slate-900 font-bold border-t-2 border-x border-slate-200 border-t-slate-900 shadow-xs -mb-[1px]'
              : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100/70'
          }`}
        >
          <Receipt className="w-3.5 h-3.5" />
          <span>Trip Expenses ({tripExpenses.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('refunds')}
          className={`px-4 py-2.5 rounded-t-xl transition-all whitespace-nowrap flex items-center space-x-2 ${
            activeTab === 'refunds'
              ? 'bg-white text-slate-900 font-bold border-t-2 border-x border-slate-200 border-t-slate-900 shadow-xs -mb-[1px]'
              : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100/70'
          }`}
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Refunds & Adjustments ({tripRefunds.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('statement')}
          className={`px-4 py-2.5 rounded-t-xl transition-all whitespace-nowrap flex items-center space-x-2 ${
            activeTab === 'statement'
              ? 'bg-white text-slate-900 font-bold border-t-2 border-x border-slate-200 border-t-slate-900 shadow-xs -mb-[1px]'
              : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100/70'
          }`}
        >
          <FileSpreadsheet className="w-3.5 h-3.5" />
          <span>P&L Statement & Audit</span>
        </button>
      </div>

      {/* 4. TAB CONTENT */}

      {/* SUBTAB 1: PASSENGERS & INCOME */}
      {activeTab === 'passengers' && (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3">
            <div>
              <h3 className="font-volkhov font-bold text-base text-slate-900">
                Passenger Booking & Payment Ledger
              </h3>
              <p className="text-xs text-slate-500">
                Track payments, outstanding dues, and contact details for all travelers on this expedition
              </p>
            </div>

            <div className="flex items-center space-x-2">
              <select
                value={passengerFilter}
                onChange={(e) => setPassengerFilter(e.target.value as any)}
                className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-medium bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/30"
              >
                <option value="ALL">All Payment Statuses</option>
                <option value="Paid">Fully Paid</option>
                <option value="Partial">Partial Dues</option>
                <option value="Unpaid">Unpaid</option>
              </select>

              <button
                onClick={() => {
                  setSelectedBookingForPayment(undefined);
                  setIsPaymentModalOpen(true);
                }}
                className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-semibold shadow-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Record Payment</span>
              </button>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/90 overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold border-b border-slate-100">
                  <tr>
                    <th className="px-4 py-3">Booking Ref</th>
                    <th className="px-4 py-3">Passenger Info</th>
                    <th className="px-4 py-3">Seats</th>
                    <th className="px-4 py-3">Total Fare</th>
                    <th className="px-4 py-3">Collected</th>
                    <th className="px-4 py-3">Remaining Due</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {filteredBookings.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-8 text-center text-slate-400">
                        No passenger bookings found matching this filter.
                      </td>
                    </tr>
                  ) : (
                    filteredBookings.map((b) => {
                      const paid = b.payment.amountReceived || 0;
                      const due = Math.max(0, b.totalBookingAmount - paid);

                      return (
                        <tr key={b.id} className="hover:bg-slate-50/60 transition-colors">
                          <td className="px-4 py-3 text-slate-500 font-mono">
                            <span className="font-bold text-slate-900">{b.bookingReference}</span>
                            <div className="text-[10px] text-slate-400">{b.bookingDate}</div>
                          </td>

                          <td className="px-4 py-3">
                            <div className="font-semibold text-slate-900">{b.customerName}</div>
                            <div className="flex items-center space-x-2 text-[11px] text-slate-400 mt-0.5">
                              <span className="flex items-center space-x-1">
                                <Phone className="w-3 h-3" />
                                <span>{b.phoneNumber || 'N/A'}</span>
                              </span>
                              <span>·</span>
                              <span className="flex items-center space-x-1">
                                <Mail className="w-3 h-3" />
                                <span>{b.email}</span>
                              </span>
                            </div>
                          </td>

                          <td className="px-4 py-3 text-slate-700 font-semibold">
                            {b.numberOfParticipants} {b.numberOfParticipants === 1 ? 'seat' : 'seats'}
                          </td>

                          <td className="px-4 py-3 font-semibold text-slate-900">
                            PKR {b.totalBookingAmount.toLocaleString()}
                          </td>

                          <td className="px-4 py-3 font-bold text-emerald-700">
                            PKR {paid.toLocaleString()}
                          </td>

                          <td className="px-4 py-3">
                            {due > 0 ? (
                              <span className="font-bold text-amber-700">
                                PKR {due.toLocaleString()}
                              </span>
                            ) : (
                              <span className="text-slate-400 font-normal">Cleared</span>
                            )}
                          </td>

                          <td className="px-4 py-3">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold ${
                                paid >= b.totalBookingAmount
                                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                  : paid > 0
                                  ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                  : 'bg-rose-50 text-rose-800 border border-rose-200'
                              }`}
                            >
                              {paid >= b.totalBookingAmount ? 'Paid' : paid > 0 ? 'Partial' : 'Unpaid'}
                            </span>
                          </td>

                          <td className="px-4 py-3 text-right">
                            <div className="flex items-center justify-end space-x-1.5">
                              {due > 0 && (
                                <button
                                  onClick={() => handleOpenPaymentForBooking(b.id)}
                                  className="inline-flex items-center space-x-1 px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 rounded-lg text-xs font-semibold border border-emerald-200 transition-colors"
                                  title="Record payment for this passenger"
                                >
                                  <CreditCard className="w-3 h-3" />
                                  <span>Collect</span>
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Income Sub-Footer */}
            <div className="p-4 bg-slate-50 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between text-xs gap-2">
              <span className="text-slate-500">
                {filteredBookings.length} passenger booking(s) · {tripTransactions.length} payment transaction(s) recorded
              </span>
              <div className="flex items-center space-x-4 font-bold">
                <span>
                  Gross: <span className="font-volkhov text-slate-900 ml-1">PKR {totalBookingValue.toLocaleString()}</span>
                </span>
                <span>
                  Collected: <span className="font-volkhov text-emerald-700 ml-1">PKR {totalCollected.toLocaleString()}</span>
                </span>
                <span>
                  Due: <span className="font-volkhov text-amber-700 ml-1">PKR {outstandingBalance.toLocaleString()}</span>
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SUBTAB 2: TRIP EXPENSES */}
      {activeTab === 'expenses' && (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3">
            <div>
              <h3 className="font-volkhov font-bold text-base text-slate-900">
                Trip Operating Costs & Vendor Log
              </h3>
              <p className="text-xs text-slate-500">
                All transport coasters, jeep rentals, hotel fort stays, meals, guide stipends and permits strictly tagged to this trip
              </p>
            </div>

            <div className="flex items-center space-x-2">
              <select
                value={expenseCategoryFilter}
                onChange={(e) => setExpenseCategoryFilter(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-medium bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/30"
              >
                <option value="ALL">All Categories</option>
                <option value="Transport">Transport</option>
                <option value="Accommodation">Accommodation</option>
                <option value="Food">Food</option>
                <option value="Tour Guide">Tour Guide</option>
                <option value="Tickets">Tickets & Permits</option>
                <option value="Marketing">Marketing</option>
                <option value="Miscellaneous">Miscellaneous</option>
              </select>

              <button
                onClick={() => {
                  setEditingExpense(null);
                  setIsExpenseModalOpen(true);
                }}
                className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-rose-700 hover:bg-rose-800 text-white rounded-xl text-xs font-semibold shadow-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Expense</span>
              </button>
            </div>
          </div>

          {/* Category Breakdown Badges */}
          {Object.keys(expenseCategoryBreakdown).length > 0 && (
            <div className="flex flex-wrap gap-2">
              {Object.entries(expenseCategoryBreakdown).map(([cat, amt]) => (
                <div
                  key={cat}
                  className="bg-white px-3 py-1.5 rounded-xl border border-slate-200/90 shadow-2xs text-xs flex items-center space-x-2"
                >
                  <span className="font-semibold text-slate-600">{cat}:</span>
                  <span className="font-bold font-volkhov text-slate-900">
                    PKR {amt.toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          )}

          <div className="bg-white rounded-2xl border border-slate-200/90 overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold border-b border-slate-100">
                  <tr>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Description & Vendor</th>
                    <th className="px-4 py-3">Method</th>
                    <th className="px-4 py-3">Payment Status</th>
                    <th className="px-4 py-3">Amount</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {filteredExpenses.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                        No expenses logged for this expedition yet. Click "+ Add Expense" to record costs.
                      </td>
                    </tr>
                  ) : (
                    filteredExpenses.map((exp) => (
                      <tr key={exp.id} className="hover:bg-slate-50/60 transition-colors">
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

                        <td className="px-4 py-3 text-slate-600">{exp.paymentMethod}</td>

                        <td className="px-4 py-3">
                          <button
                            onClick={() => handleToggleExpensePaid(exp)}
                            className={`inline-flex items-center space-x-1 px-2 py-0.5 rounded text-[11px] font-semibold transition-colors ${
                              exp.isPaid
                                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100'
                                : 'bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100'
                            }`}
                            title="Click to toggle Paid / Unpaid"
                          >
                            {exp.isPaid ? <Check className="w-3 h-3" /> : null}
                            <span>{exp.isPaid ? 'Paid' : 'Unpaid (Payable)'}</span>
                          </button>
                        </td>

                        <td className="px-4 py-3 font-volkhov font-bold text-sm text-rose-700">
                          PKR {exp.amount.toLocaleString()}
                        </td>

                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end space-x-1">
                            {exp.receiptAttachment && (
                              <button
                                onClick={() => setViewingReceiptUrl(exp.receiptAttachment || null)}
                                className="text-slate-400 hover:text-slate-900 p-1"
                                title="View Receipt Attachment"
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

            {/* Expenses Sub-Footer */}
            <div className="p-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-xs">
              <span className="text-slate-500">
                {filteredExpenses.length} expense item(s) logged
              </span>
              <div className="font-bold text-slate-900">
                Total Expenses for this Trip:{' '}
                <span className="font-volkhov text-sm text-rose-700 ml-1">
                  PKR {totalExpenses.toLocaleString()}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SUBTAB 3: TRIP REFUNDS */}
      {activeTab === 'refunds' && (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-xs flex items-center justify-between">
            <div>
              <h3 className="font-volkhov font-bold text-base text-slate-900">
                Trip Refund & Cancellation Registry
              </h3>
              <p className="text-xs text-slate-500">
                Settlements and returned funds specifically deducted from this expedition's revenue
              </p>
            </div>

            <button
              onClick={() => setIsRefundModalOpen(true)}
              className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-amber-700 hover:bg-amber-800 text-white rounded-xl text-xs font-semibold shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Issue Trip Refund</span>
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
                    <th className="px-4 py-3">Reason</th>
                    <th className="px-4 py-3">Method</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Refund Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {tripRefunds.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                        No refunds recorded for this trip. Zero revenue deductions.
                      </td>
                    </tr>
                  ) : (
                    tripRefunds.map((rfd) => (
                      <tr key={rfd.id} className="hover:bg-slate-50/60">
                        <td className="px-4 py-3 text-slate-500 font-mono whitespace-nowrap">
                          {rfd.createdAt.split('T')[0]}
                        </td>
                        <td className="px-4 py-3 font-mono font-bold text-slate-900">
                          {rfd.bookingReference}
                        </td>
                        <td className="px-4 py-3 text-slate-900">{rfd.customerName}</td>
                        <td className="px-4 py-3 text-slate-600 max-w-xs truncate">
                          {rfd.reason}
                        </td>
                        <td className="px-4 py-3 text-slate-600">{rfd.paymentMethod}</td>
                        <td className="px-4 py-3">
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                            {rfd.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right font-volkhov font-bold text-amber-700">
                          PKR {rfd.amount.toLocaleString()}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="p-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-xs">
              <span className="text-slate-500">
                {tripRefunds.length} refund settlement(s)
              </span>
              <div className="font-bold text-slate-900">
                Total Refunded:{' '}
                <span className="font-volkhov text-sm text-amber-700 ml-1">
                  PKR {totalRefunds.toLocaleString()}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SUBTAB 4: P&L AUDIT STATEMENT */}
      {activeTab === 'statement' && (
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-3xl border border-slate-200/90 shadow-xs">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between pb-6 border-b border-slate-100 gap-4">
              <div>
                <span className="text-xs uppercase font-bold tracking-widest text-slate-400">
                  Official Expedition Financial Statement
                </span>
                <h3 className="font-volkhov font-bold text-2xl text-slate-900 mt-1">
                  {trip.title}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Departure: {trip.dates} · Destination: {trip.destination} · Tariff: PKR {trip.pricePerPerson.toLocaleString()}
                </p>
              </div>

              <div className="flex items-center space-x-2">
                <button
                  onClick={() => window.print()}
                  className="inline-flex items-center space-x-1.5 px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-semibold transition-colors"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Statement</span>
                </button>

                <button
                  onClick={() => {
                    if (!pl) return;
                    exportSingleTripFinancialStatementToCSV(
                      trip,
                      pl,
                      tripBookings,
                      tripExpenses,
                      tripRefunds
                    );
                  }}
                  className="inline-flex items-center space-x-1.5 px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-semibold transition-all shadow-xs"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>Download Statement CSV</span>
                </button>
              </div>
            </div>

            {/* Structured Financial Statement Rows */}
            <div className="divide-y divide-slate-100 text-xs sm:text-sm pt-4">
              {/* SECTION A: REVENUES */}
              <div className="py-4 space-y-2">
                <h4 className="font-bold text-xs uppercase tracking-wider text-slate-400">
                  1. Passenger Revenue & Collections
                </h4>
                <div className="flex justify-between py-1">
                  <span className="text-slate-600">
                    Gross Passenger Fares ({trip.bookedSeats} booked @ PKR {trip.pricePerPerson.toLocaleString()})
                  </span>
                  <span className="font-bold text-slate-900">
                    PKR {totalBookingValue.toLocaleString()}
                  </span>
                </div>
                <div className="flex justify-between py-1 text-slate-500">
                  <span>Less: Outstanding Customer Receivables</span>
                  <span className="text-amber-700">
                    - PKR {outstandingBalance.toLocaleString()}
                  </span>
                </div>
                <div className="flex justify-between py-1.5 bg-emerald-50/60 px-3 rounded-xl font-bold">
                  <span className="text-emerald-900">Total Cash Collections Realized</span>
                  <span className="text-emerald-800 font-volkhov text-sm">
                    PKR {totalCollected.toLocaleString()}
                  </span>
                </div>
              </div>

              {/* SECTION B: OPERATING EXPENSES */}
              <div className="py-4 space-y-2">
                <h4 className="font-bold text-xs uppercase tracking-wider text-slate-400">
                  2. Direct Expedition Operating Costs
                </h4>
                {Object.keys(expenseCategoryBreakdown).length === 0 ? (
                  <p className="text-slate-400 italic text-xs">No direct expenses recorded yet.</p>
                ) : (
                  Object.entries(expenseCategoryBreakdown).map(([cat, amt]) => (
                    <div key={cat} className="flex justify-between py-1 text-slate-600">
                      <span>{cat} Payouts</span>
                      <span className="font-semibold text-slate-900">
                        PKR {amt.toLocaleString()}
                      </span>
                    </div>
                  ))
                )}
                <div className="flex justify-between py-1.5 bg-rose-50/60 px-3 rounded-xl font-bold">
                  <span className="text-rose-900">Total Expedition Costs</span>
                  <span className="text-rose-800 font-volkhov text-sm">
                    PKR {totalExpenses.toLocaleString()}
                  </span>
                </div>
              </div>

              {/* SECTION C: SETTLEMENTS & REFUNDS */}
              <div className="py-4 space-y-2">
                <h4 className="font-bold text-xs uppercase tracking-wider text-slate-400">
                  3. Deductions & Customer Refunds
                </h4>
                <div className="flex justify-between py-1 text-slate-600">
                  <span>Cancellations / Reversed Bookings ({tripRefunds.length} refunds)</span>
                  <span className="font-semibold text-amber-700">
                    - PKR {totalRefunds.toLocaleString()}
                  </span>
                </div>
              </div>

              {/* SECTION D: NET FINANCIAL OUTCOME */}
              <div className="py-4 space-y-3">
                <h4 className="font-bold text-xs uppercase tracking-wider text-slate-400">
                  4. Expedition Net Financial Outcome
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                    <span className="text-slate-500 text-xs block mb-1">Estimated Total Profit</span>
                    <span className="font-volkhov font-bold text-lg text-slate-900">
                      PKR {estimatedProfit.toLocaleString()}
                    </span>
                  </div>

                  <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200">
                    <span className="text-emerald-700 text-xs font-semibold block mb-1">Net Cash Profit In Bank</span>
                    <span className="font-volkhov font-bold text-xl text-emerald-800">
                      PKR {netCashProfit.toLocaleString()}
                    </span>
                  </div>

                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                    <span className="text-slate-500 text-xs block mb-1">Profit Margin Realized</span>
                    <span className="font-volkhov font-bold text-lg text-slate-900">
                      {profitMarginPercent}%
                    </span>
                  </div>
                </div>
              </div>

              {/* AUDIT SIGN OFF */}
              <div className="pt-6 mt-4 border-t border-slate-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="flex items-center space-x-3">
                  <div
                    className={`w-10 h-10 rounded-2xl flex items-center justify-center ${
                      isReconciled ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    <CheckCircle2 className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="font-bold text-slate-900 text-xs sm:text-sm">
                      {isReconciled ? 'Reconciliation Certified' : 'Reconciliation Pending'}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {isReconciled
                        ? 'All vendor invoices and passenger receipts verified and closed.'
                        : 'Unpaid vendor bills or pending passenger dues remain open.'}
                    </div>
                  </div>
                </div>

                <button
                  onClick={handleToggleReconciliation}
                  className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
                    isReconciled
                      ? 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                      : 'bg-emerald-700 hover:bg-emerald-800 text-white shadow-xs'
                  }`}
                >
                  {isReconciled ? 'Reopen Audit' : 'Certify & Close Books'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODALS LINKED TO THIS SPECIFIC TRIP */}
      <RecordPaymentModal
        isOpen={isPaymentModalOpen}
        preselectedTripId={trip.id}
        preselectedBookingId={selectedBookingForPayment}
        bookings={tripBookings}
        onClose={() => {
          setIsPaymentModalOpen(false);
          setSelectedBookingForPayment(undefined);
        }}
      />

      <ExpenseModal
        isOpen={isExpenseModalOpen}
        defaultTripId={trip.id}
        lockTrip={true}
        trips={trips}
        initialExpense={editingExpense}
        onClose={() => {
          setIsExpenseModalOpen(false);
          setEditingExpense(null);
        }}
      />

      <RecordRefundModal
        isOpen={isRefundModalOpen}
        preselectedTripId={trip.id}
        bookings={tripBookings}
        onClose={() => setIsRefundModalOpen(false)}
      />

      {/* Receipt Image Lightbox Modal */}
      {viewingReceiptUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fadeIn"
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

export default TripFinanceDetailView;
