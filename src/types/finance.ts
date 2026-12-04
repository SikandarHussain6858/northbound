import { PaymentMethod } from './booking';

export type ExtendedPaymentMethod = PaymentMethod | 'Online / Card' | 'Cheque' | 'Other';

export interface PaymentTransaction {
  id: string;
  bookingId: string;
  bookingReference: string;
  customerName: string;
  tripId: string;
  tripTitle: string;
  amount: number;
  paymentDate: string;
  paymentMethod: ExtendedPaymentMethod;
  referenceNumber?: string;
  notes?: string;
  recordedBy: string;
  createdAt: string;
}

export type ExpenseCategory =
  | 'Transport'
  | 'Accommodation'
  | 'Food'
  | 'Tour Guide'
  | 'Tickets'
  | 'Marketing'
  | 'Staff'
  | 'Miscellaneous';

export interface Expense {
  id: string;
  tripId?: string;               // Optional link to a specific trip, or undefined for company overhead
  tripTitle?: string;
  category: ExpenseCategory;
  amount: number;
  date: string;
  paymentMethod: ExtendedPaymentMethod;
  isPaid: boolean;               // True = Paid, False = Unpaid / Pending Payable
  description: string;
  vendorOrRecipient?: string;
  receiptAttachment?: string;    // Base64 Data URL or image link
  recordedBy: string;
  createdAt: string;
  updatedAt: string;
}

export type RefundStatus = 'Completed' | 'Pending' | 'Rejected';

export interface Refund {
  id: string;
  bookingId: string;
  bookingReference: string;
  customerName: string;
  tripId: string;
  tripTitle: string;
  amount: number;
  reason: string;
  date: string;
  paymentMethod: ExtendedPaymentMethod;
  status: RefundStatus;
  transactionReference?: string;
  notes?: string;
  recordedBy: string;
  createdAt: string;
}

export interface TripProfitLoss {
  tripId: string;
  tripTitle: string;
  departureDate: string;
  status: string;
  totalSeats: number;
  bookedSeats: number;
  totalBookingValue: number;      // Total potential revenue from confirmed/pending bookings
  totalCollected: number;         // Actual payments collected in bank / cash
  outstandingBalance: number;     // totalBookingValue - totalCollected
  totalExpenses: number;          // All recorded expenses for this trip
  paidExpenses: number;           // Cash/bank out for expenses
  unpaidExpenses: number;         // Pending vendor payments
  totalRefunds: number;           // Refunds issued
  estimatedProfit: number;        // totalBookingValue - totalExpenses
  netCashProfit: number;          // totalCollected - paidExpenses - totalRefunds
  isReconciled: boolean;
}

export interface MonthlyFinancialSummary {
  month: string;                  // e.g. "Nov 2026"
  yearMonth: string;              // e.g. "2026-11"
  income: number;
  expenses: number;
  refunds: number;
  netCash: number;
}

export interface FinanceOverviewStats {
  totalPaymentsCollected: number;
  totalExpensesRecorded: number;
  paidExpenses: number;
  unpaidExpenses: number;
  outstandingCustomerPayments: number;
  totalRefunds: number;
  netCashDifference: number;      // totalPaymentsCollected - paidExpenses - totalRefunds
  estimatedTotalProfit: number;   // totalBookingValue - totalExpensesRecorded
  monthlyBreakdown: MonthlyFinancialSummary[];
}
