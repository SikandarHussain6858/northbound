import { PaymentTransaction, Expense, Refund, TripProfitLoss, MonthlyFinancialSummary } from '../types/finance';
import { Booking } from '../types/booking';
import { Trip } from '../types/trip';

function downloadCSV(csvContent: string, fileName: string) {
  const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', fileName);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

function escapeCSV(value: any): string {
  if (value === null || value === undefined) return '';
  const str = String(value).replace(/"/g, '""');
  return `"${str}"`;
}

export function exportTransactionsToCSV(transactions: PaymentTransaction[]) {
  const headers = [
    'Transaction ID',
    'Date',
    'Booking Reference',
    'Customer Name',
    'Trip Title',
    'Amount (PKR)',
    'Payment Method',
    'Reference / IBFT',
    'Recorded By',
    'Notes'
  ];

  const rows = transactions.map((t) => [
    escapeCSV(t.id),
    escapeCSV(t.paymentDate),
    escapeCSV(t.bookingReference),
    escapeCSV(t.customerName),
    escapeCSV(t.tripTitle),
    escapeCSV(t.amount),
    escapeCSV(t.paymentMethod),
    escapeCSV(t.referenceNumber || 'N/A'),
    escapeCSV(t.recordedBy),
    escapeCSV(t.notes || '')
  ]);

  const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  downloadCSV(csvContent, `Northbound_Income_Ledger_${new Date().toISOString().split('T')[0]}.csv`);
}

export function exportExpensesToCSV(expenses: Expense[]) {
  const headers = [
    'Expense ID',
    'Date',
    'Category',
    'Linked Trip',
    'Amount (PKR)',
    'Payment Status',
    'Payment Method',
    'Vendor / Recipient',
    'Description',
    'Recorded By'
  ];

  const rows = expenses.map((e) => [
    escapeCSV(e.id),
    escapeCSV(e.date),
    escapeCSV(e.category),
    escapeCSV(e.tripTitle || 'General Overhead'),
    escapeCSV(e.amount),
    escapeCSV(e.isPaid ? 'Paid' : 'Unpaid (Payable)'),
    escapeCSV(e.paymentMethod),
    escapeCSV(e.vendorOrRecipient || 'N/A'),
    escapeCSV(e.description),
    escapeCSV(e.recordedBy)
  ]);

  const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  downloadCSV(csvContent, `Northbound_Expenses_${new Date().toISOString().split('T')[0]}.csv`);
}

export function exportOutstandingToCSV(bookings: Booking[]) {
  const headers = [
    'Booking Ref',
    'Booking Date',
    'Customer Name',
    'Phone',
    'Trip',
    'Total Amount (PKR)',
    'Amount Paid (PKR)',
    'Outstanding Balance (PKR)',
    'Status'
  ];

  const activeBookings = bookings.filter((b) => b.bookingStatus !== 'Cancelled');
  const rows = activeBookings.map((b) => {
    const paid = b.payment.amountReceived || 0;
    const balance = Math.max(0, b.totalBookingAmount - paid);
    return [
      escapeCSV(b.bookingReference),
      escapeCSV(b.bookingDate.split('T')[0]),
      escapeCSV(b.customerName),
      escapeCSV(b.phoneNumber),
      escapeCSV(b.tripTitle),
      escapeCSV(b.totalBookingAmount),
      escapeCSV(paid),
      escapeCSV(balance),
      escapeCSV(b.bookingStatus)
    ];
  });

  const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  downloadCSV(csvContent, `Northbound_Outstanding_Balances_${new Date().toISOString().split('T')[0]}.csv`);
}

export function exportTripProfitLossToCSV(plList: TripProfitLoss[]) {
  const headers = [
    'Trip Title',
    'Status',
    'Departure Date',
    'Seats Booked',
    'Total Booking Value (PKR)',
    'Collected Cash (PKR)',
    'Customer Outstanding (PKR)',
    'Total Expenses (PKR)',
    'Paid Expenses (PKR)',
    'Unpaid Expenses (PKR)',
    'Refunds Issued (PKR)',
    'Estimated Profit (PKR)',
    'Net Cash Profit (PKR)',
    'Reconciliation Status'
  ];

  const rows = plList.map((pl) => [
    escapeCSV(pl.tripTitle),
    escapeCSV(pl.status),
    escapeCSV(pl.departureDate),
    escapeCSV(`${pl.bookedSeats}/${pl.totalSeats}`),
    escapeCSV(pl.totalBookingValue),
    escapeCSV(pl.totalCollected),
    escapeCSV(pl.outstandingBalance),
    escapeCSV(pl.totalExpenses),
    escapeCSV(pl.paidExpenses),
    escapeCSV(pl.unpaidExpenses),
    escapeCSV(pl.totalRefunds),
    escapeCSV(pl.estimatedProfit),
    escapeCSV(pl.netCashProfit),
    escapeCSV(pl.isReconciled ? 'Reconciled' : 'Open / In Progress')
  ]);

  const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  downloadCSV(csvContent, `Northbound_Trip_Profit_Loss_${new Date().toISOString().split('T')[0]}.csv`);
}

export function exportMonthlySummaryToCSV(summaries: MonthlyFinancialSummary[]) {
  const headers = ['Month', 'Income / Collected (PKR)', 'Expenses (PKR)', 'Refunds (PKR)', 'Net Cash Flow (PKR)'];

  const rows = summaries.map((s) => [
    escapeCSV(s.month),
    escapeCSV(s.income),
    escapeCSV(s.expenses),
    escapeCSV(s.refunds),
    escapeCSV(s.netCash)
  ]);

  const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  downloadCSV(csvContent, `Northbound_Monthly_Financials_${new Date().toISOString().split('T')[0]}.csv`);
}

export function exportSingleTripFinancialStatementToCSV(
  trip: Trip,
  pl: TripProfitLoss,
  bookings: Booking[],
  expenses: Expense[],
  refunds: Refund[]
) {
  const marginPct = pl.totalBookingValue > 0 ? Math.round((pl.estimatedProfit / pl.totalBookingValue) * 100) : 0;
  const breakEvenSeats = trip.pricePerPerson > 0 ? Math.ceil(pl.totalExpenses / trip.pricePerPerson) : 0;

  const lines: string[] = [];

  // 1. Trip Header
  lines.push(`"NORTHBOUND BY HBR - TRIP FINANCIAL STATEMENT"`);
  lines.push(`"Generated: ${new Date().toLocaleString()}"`);
  lines.push(`"Trip ID:","${trip.id}","Title:","${trip.title}"`);
  lines.push(`"Destination:","${trip.destination}","Dates:","${trip.dates}"`);
  lines.push(`"Status:","${trip.status}","Reconciliation:","${pl.isReconciled ? 'Reconciled' : 'Open'}"`);
  lines.push('');

  // 2. Executive KPI Summary
  lines.push(`"=== FINANCIAL PERFORMANCE SUMMARY ==="`);
  lines.push(`"Metric","Amount (PKR)","Notes"`);
  lines.push(`"Price Per Passenger","${trip.pricePerPerson}","Standard published tariff"`);
  lines.push(`"Capacity & Bookings","${trip.bookedSeats} / ${trip.totalSeats} seats","${Math.round((trip.bookedSeats / trip.totalSeats) * 100)}% occupancy"`);
  lines.push(`"Gross Booking Value","${pl.totalBookingValue}","Contracted passenger fares"`);
  lines.push(`"Cash Collected","${pl.totalCollected}","Verified bank & cash receipts"`);
  lines.push(`"Customer Due (Receivables)","${pl.outstandingBalance}","Pending collection"`);
  lines.push(`"Total Operating Expenses","${pl.totalExpenses}","Paid: ${pl.paidExpenses} | Unpaid: ${pl.unpaidExpenses}"`);
  lines.push(`"Customer Refunds Issued","${pl.totalRefunds}","Cancellations / reversals"`);
  lines.push(`"Estimated Total Profit","${pl.estimatedProfit}","Gross Value minus Total Expenses"`);
  lines.push(`"Net Cash Profit Realized","${pl.netCashProfit}","Cash Collected minus Paid Costs & Refunds"`);
  lines.push(`"Profit Margin","${marginPct}%","Based on estimated profit"`);
  lines.push(`"Breakeven Requirement","${breakEvenSeats} seats","Seats required to cover total costs"`);
  lines.push('');

  // 3. Passenger Roster & Bookings
  lines.push(`"=== PASSENGER BOOKING & PAYMENT LEDGER ==="`);
  lines.push(`"Booking Ref","Customer Name","Phone","Email","Seats","Total Fare (PKR)","Paid (PKR)","Due (PKR)","Payment Status"`);
  const activeBookings = bookings.filter((b) => b.tripId === trip.id);
  activeBookings.forEach((b) => {
    const paid = b.payment.amountReceived || 0;
    const due = Math.max(0, b.totalBookingAmount - paid);
    lines.push([
      escapeCSV(b.bookingReference),
      escapeCSV(b.customerName),
      escapeCSV(b.phoneNumber || 'N/A'),
      escapeCSV(b.email),
      escapeCSV(b.numberOfParticipants),
      escapeCSV(b.totalBookingAmount),
      escapeCSV(paid),
      escapeCSV(due),
      escapeCSV(b.payment.status)
    ].join(','));
  });
  lines.push('');

  // 4. Trip Operating Expenses
  lines.push(`"=== ITEMIZED EXPENSES & VENDOR PAYOUTS ==="`);
  lines.push(`"Date","Category","Vendor / Recipient","Description","Payment Method","Status","Amount (PKR)"`);
  const tripExpenses = expenses.filter((e) => e.tripId === trip.id);
  tripExpenses.forEach((e) => {
    lines.push([
      escapeCSV(e.date),
      escapeCSV(e.category),
      escapeCSV(e.vendorOrRecipient || 'N/A'),
      escapeCSV(e.description),
      escapeCSV(e.paymentMethod),
      escapeCSV(e.isPaid ? 'Paid' : 'Unpaid'),
      escapeCSV(e.amount)
    ].join(','));
  });
  lines.push('');

  // 5. Refunds
  lines.push(`"=== REFUNDS & SETTLEMENTS ==="`);
  lines.push(`"Date","Booking Ref","Customer Name","Reason","Method","Amount (PKR)"`);
  const tripRefunds = refunds.filter((r) => r.tripId === trip.id);
  if (tripRefunds.length === 0) {
    lines.push(`"None","N/A","N/A","No refunds issued for this expedition","N/A","0"`);
  } else {
    tripRefunds.forEach((r) => {
      lines.push([
        escapeCSV(r.createdAt.split('T')[0]),
        escapeCSV(r.bookingReference),
        escapeCSV(r.customerName),
        escapeCSV(r.reason),
        escapeCSV(r.paymentMethod),
        escapeCSV(r.amount)
      ].join(','));
    });
  }

  const csvContent = lines.join('\n');
  const safeTitle = trip.title.replace(/[^a-zA-Z0-9_-]/g, '_');
  downloadCSV(csvContent, `Northbound_TripStatement_${safeTitle}_${new Date().toISOString().split('T')[0]}.csv`);
}
