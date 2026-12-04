import { Router } from 'express';
import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { createRequireAdminAuth, type AuthenticatedRequest } from '../middleware/auth.js';
import {
  getLiveTripById,
  mapBookingRow,
  mapTripRow,
  type BookingRow,
  type TripRow
} from '../mappers.js';
import type {
  Expense,
  ExpenseCategory,
  ExtendedPaymentMethod,
  FinanceOverviewStats,
  MonthlyFinancialSummary,
  PaymentTransaction,
  Refund,
  RefundStatus,
  TripProfitLoss
} from '../../src/types/finance.js';

interface TransactionRow {
  id: string;
  booking_id: string;
  booking_reference: string;
  customer_name: string;
  trip_id: string;
  trip_title: string;
  amount: number;
  payment_date: string;
  payment_method: string;
  reference_number: string | null;
  notes: string | null;
  recorded_by: string;
  created_at: string;
}

interface ExpenseRow {
  id: string;
  trip_id: string | null;
  trip_title: string | null;
  category: string;
  amount: number;
  date: string;
  payment_method: string;
  is_paid: number;
  description: string;
  vendor_or_recipient: string | null;
  receipt_attachment: string | null;
  recorded_by: string;
  created_at: string;
  updated_at: string;
}

interface RefundRow {
  id: string;
  booking_id: string;
  booking_reference: string;
  customer_name: string;
  trip_id: string;
  trip_title: string;
  amount: number;
  reason: string;
  date: string;
  payment_method: string;
  status: string;
  transaction_reference: string | null;
  notes: string | null;
  recorded_by: string;
  created_at: string;
}

const VALID_CATEGORIES: ExpenseCategory[] = [
  'Transport',
  'Accommodation',
  'Food',
  'Tour Guide',
  'Tickets',
  'Marketing',
  'Staff',
  'Miscellaneous'
];

const VALID_REFUND_STATUSES: RefundStatus[] = ['Completed', 'Pending', 'Rejected'];

export function mapTransactionRow(row: TransactionRow): PaymentTransaction {
  return {
    id: row.id,
    bookingId: row.booking_id,
    bookingReference: row.booking_reference,
    customerName: row.customer_name,
    tripId: row.trip_id,
    tripTitle: row.trip_title,
    amount: row.amount,
    paymentDate: row.payment_date,
    paymentMethod: row.payment_method as ExtendedPaymentMethod,
    referenceNumber: row.reference_number ?? undefined,
    notes: row.notes ?? undefined,
    recordedBy: row.recorded_by,
    createdAt: row.created_at
  };
}

export function mapExpenseRow(row: ExpenseRow): Expense {
  return {
    id: row.id,
    tripId: row.trip_id ?? undefined,
    tripTitle: row.trip_title ?? undefined,
    category: row.category as ExpenseCategory,
    amount: row.amount,
    date: row.date,
    paymentMethod: row.payment_method as ExtendedPaymentMethod,
    isPaid: row.is_paid === 1,
    description: row.description,
    vendorOrRecipient: row.vendor_or_recipient ?? undefined,
    receiptAttachment: row.receipt_attachment ?? undefined,
    recordedBy: row.recorded_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

export function mapRefundRow(row: RefundRow): Refund {
  return {
    id: row.id,
    bookingId: row.booking_id,
    bookingReference: row.booking_reference,
    customerName: row.customer_name,
    tripId: row.trip_id,
    tripTitle: row.trip_title,
    amount: row.amount,
    reason: row.reason,
    date: row.date,
    paymentMethod: row.payment_method as ExtendedPaymentMethod,
    status: row.status as RefundStatus,
    transactionReference: row.transaction_reference ?? undefined,
    notes: row.notes ?? undefined,
    recordedBy: row.recorded_by,
    createdAt: row.created_at
  };
}

function getAllTransactions(db: DatabaseSync): PaymentTransaction[] {
  const rows = db
    .prepare('SELECT * FROM payment_transactions ORDER BY payment_date DESC, created_at DESC')
    .all() as unknown as TransactionRow[];
  return rows.map(mapTransactionRow);
}

function getAllExpenses(db: DatabaseSync): Expense[] {
  const rows = db
    .prepare('SELECT * FROM expenses ORDER BY date DESC, created_at DESC')
    .all() as unknown as ExpenseRow[];
  return rows.map(mapExpenseRow);
}

function getAllRefunds(db: DatabaseSync): Refund[] {
  const rows = db
    .prepare('SELECT * FROM refunds ORDER BY date DESC, created_at DESC')
    .all() as unknown as RefundRow[];
  return rows.map(mapRefundRow);
}

export function computeTripProfitLoss(db: DatabaseSync, tripId?: string): TripProfitLoss[] {
  const tripRows = (
    tripId
      ? db
          .prepare(
            `
            SELECT
              t.*,
              COALESCE(SUM(CASE WHEN b.booking_status != 'Cancelled' THEN b.number_of_participants ELSE 0 END), 0) AS booked_seats
            FROM trips t
            LEFT JOIN bookings b ON b.trip_id = t.id
            WHERE t.id = ?
            GROUP BY t.id
          `
          )
          .all(tripId)
      : db
          .prepare(
            `
            SELECT
              t.*,
              COALESCE(SUM(CASE WHEN b.booking_status != 'Cancelled' THEN b.number_of_participants ELSE 0 END), 0) AS booked_seats
            FROM trips t
            LEFT JOIN bookings b ON b.trip_id = t.id
            GROUP BY t.id
            ORDER BY t.departure_date ASC
          `
          )
          .all()
  ) as unknown as TripRow[];

  const trips = tripRows.map(mapTripRow);
  const bookingRows = db
    .prepare("SELECT * FROM bookings WHERE booking_status != 'Cancelled'")
    .all() as unknown as BookingRow[];
  const transactions = getAllTransactions(db);
  const expenses = getAllExpenses(db);
  const completedRefunds = getAllRefunds(db).filter((r) => r.status === 'Completed');

  return trips.map((trip) => {
    const tripBookings = bookingRows.filter((b) => b.trip_id === trip.id);
    const totalBookingValue = tripBookings.reduce(
      (acc, curr) => acc + (curr.total_booking_amount || 0),
      0
    );

    const tripBookingIds = new Set(tripBookings.map((b) => b.id));
    const totalCollected = transactions
      .filter((tx) => tripBookingIds.has(tx.bookingId))
      .reduce((acc, curr) => acc + curr.amount, 0);

    const outstandingBalance = Math.max(0, totalBookingValue - totalCollected);

    const tripExpenses = expenses.filter((e) => e.tripId === trip.id);
    const totalExpenses = tripExpenses.reduce((acc, curr) => acc + curr.amount, 0);
    const paidExpenses = tripExpenses
      .filter((e) => e.isPaid)
      .reduce((acc, curr) => acc + curr.amount, 0);
    const unpaidExpenses = tripExpenses
      .filter((e) => !e.isPaid)
      .reduce((acc, curr) => acc + curr.amount, 0);

    const totalRefunds = completedRefunds
      .filter((r) => tripBookingIds.has(r.bookingId))
      .reduce((acc, curr) => acc + curr.amount, 0);

    const estimatedProfit = totalBookingValue - totalExpenses;
    const netCashProfit = totalCollected - paidExpenses - totalRefunds;
    const isReconciled =
      trip.isFinanciallyReconciled ??
      (trip.status === 'Completed' && unpaidExpenses === 0 && outstandingBalance === 0);

    return {
      tripId: trip.id,
      tripTitle: trip.title,
      departureDate: trip.departureDate,
      status: trip.status,
      totalSeats: trip.totalSeats,
      bookedSeats: trip.bookedSeats,
      totalBookingValue,
      totalCollected,
      outstandingBalance,
      totalExpenses,
      paidExpenses,
      unpaidExpenses,
      totalRefunds,
      estimatedProfit,
      netCashProfit,
      isReconciled
    };
  });
}

export function computeFinanceOverview(db: DatabaseSync): FinanceOverviewStats {
  const transactions = getAllTransactions(db);
  const expenses = getAllExpenses(db);
  const refunds = getAllRefunds(db).filter((r) => r.status === 'Completed');
  const activeBookings = db
    .prepare("SELECT total_booking_amount FROM bookings WHERE booking_status != 'Cancelled'")
    .all() as Array<{ total_booking_amount: number }>;

  const totalPaymentsCollected = transactions.reduce((acc, tx) => acc + tx.amount, 0);
  const totalExpensesRecorded = expenses.reduce((acc, exp) => acc + exp.amount, 0);
  const paidExpenses = expenses.filter((e) => e.isPaid).reduce((acc, exp) => acc + exp.amount, 0);
  const unpaidExpenses = expenses.filter((e) => !e.isPaid).reduce((acc, exp) => acc + exp.amount, 0);
  const totalRefunds = refunds.reduce((acc, rfd) => acc + rfd.amount, 0);

  const totalBookingValue = activeBookings.reduce(
    (acc, b) => acc + (b.total_booking_amount || 0),
    0
  );
  const outstandingCustomerPayments = Math.max(0, totalBookingValue - totalPaymentsCollected);

  const netCashDifference = totalPaymentsCollected - paidExpenses - totalRefunds;
  const estimatedTotalProfit = totalBookingValue - totalExpensesRecorded;

  const monthlyMap = new Map<string, { income: number; expenses: number; refunds: number }>();

  for (const tx of transactions) {
    const ym = tx.paymentDate ? tx.paymentDate.substring(0, 7) : '2026-11';
    const existing = monthlyMap.get(ym) || { income: 0, expenses: 0, refunds: 0 };
    existing.income += tx.amount;
    monthlyMap.set(ym, existing);
  }

  for (const exp of expenses) {
    const ym = exp.date ? exp.date.substring(0, 7) : '2026-11';
    const existing = monthlyMap.get(ym) || { income: 0, expenses: 0, refunds: 0 };
    existing.expenses += exp.amount;
    monthlyMap.set(ym, existing);
  }

  for (const rfd of refunds) {
    const ym = rfd.date ? rfd.date.substring(0, 7) : '2026-11';
    const existing = monthlyMap.get(ym) || { income: 0, expenses: 0, refunds: 0 };
    existing.refunds += rfd.amount;
    monthlyMap.set(ym, existing);
  }

  const monthlyBreakdown: MonthlyFinancialSummary[] = Array.from(monthlyMap.entries())
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([ym, data]) => {
      const [year, monthNum] = ym.split('-');
      const dateObj = new Date(Number(year), Number(monthNum) - 1, 1);
      const monthLabel = Number.isNaN(dateObj.getTime())
        ? ym
        : dateObj.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
      return {
        month: monthLabel,
        yearMonth: ym,
        income: data.income,
        expenses: data.expenses,
        refunds: data.refunds,
        netCash: data.income - data.expenses - data.refunds
      };
    });

  return {
    totalPaymentsCollected,
    totalExpensesRecorded,
    paidExpenses,
    unpaidExpenses,
    outstandingCustomerPayments,
    totalRefunds,
    netCashDifference,
    estimatedTotalProfit,
    monthlyBreakdown
  };
}

function recalculateBookingPayment(db: DatabaseSync, bookingId: string): void {
  const txSumRow = db
    .prepare('SELECT COALESCE(SUM(amount), 0) AS total FROM payment_transactions WHERE booking_id = ?')
    .get(bookingId) as { total: number };
  const refundSumRow = db
    .prepare("SELECT COALESCE(SUM(amount), 0) AS total FROM refunds WHERE booking_id = ? AND status = 'Completed'")
    .get(bookingId) as { total: number };
  const bookingRow = db
    .prepare('SELECT payment_json, total_booking_amount FROM bookings WHERE id = ?')
    .get(bookingId) as { payment_json: string; total_booking_amount: number } | undefined;

  if (!bookingRow) return;

  const netPaid = Math.max(0, Number(txSumRow.total) - Number(refundSumRow.total));
  let paymentObj: Record<string, unknown> = {};
  try {
    paymentObj = JSON.parse(bookingRow.payment_json || '{}') as Record<string, unknown>;
  } catch {
    paymentObj = {};
  }
  paymentObj.amountReceived = netPaid;
  paymentObj.status = netPaid > 0 ? 'Paid' : 'Unpaid';
  db.prepare('UPDATE bookings SET payment_json = ? WHERE id = ?').run(
    JSON.stringify(paymentObj),
    bookingId
  );
}

export function createAdminFinanceRouter(db: DatabaseSync): Router {
  const router = Router();
  router.use(createRequireAdminAuth(db));

  router.get('/overview', (_req, res) => {
    res.json({
      overview: computeFinanceOverview(db),
      tripProfitLoss: computeTripProfitLoss(db),
      transactions: getAllTransactions(db),
      expenses: getAllExpenses(db),
      refunds: getAllRefunds(db)
    });
  });

  router.get('/trips/:id', (req, res) => {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const trip = getLiveTripById(db, id);
    if (!trip) {
      res.status(404).json({ error: 'Expedition not found.' });
      return;
    }

    const bookingRows = db
      .prepare('SELECT * FROM bookings WHERE trip_id = ? ORDER BY booking_date DESC')
      .all(id) as unknown as BookingRow[];
    const bookings = bookingRows.map((r) => mapBookingRow(db, r));
    const bookingIds = new Set(bookings.map((b) => b.id));

    const transactions = getAllTransactions(db).filter((tx) => bookingIds.has(tx.bookingId));
    const expenses = getAllExpenses(db).filter((e) => e.tripId === id);
    const refunds = getAllRefunds(db).filter((r) => r.tripId === id);
    const profitLoss = computeTripProfitLoss(db, id)[0];

    res.json({
      trip,
      profitLoss,
      bookings,
      transactions,
      expenses,
      refunds
    });
  });

  router.patch('/trips/:id/reconcile', (req, res) => {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const trip = getLiveTripById(db, id);
    if (!trip) {
      res.status(404).json({ error: 'Expedition not found.' });
      return;
    }

    const next = !(trip.isFinanciallyReconciled ?? false);
    const reconciledAt = next ? new Date().toISOString() : null;
    db.prepare('UPDATE trips SET is_financially_reconciled = ?, reconciled_at = ?, updated_at = ? WHERE id = ?').run(
      next ? 1 : 0,
      reconciledAt,
      new Date().toISOString(),
      id
    );

    res.json({
      trip: getLiveTripById(db, id),
      isFinanciallyReconciled: next
    });
  });

  router.get('/transactions', (req, res) => {
    const tripId = typeof req.query.tripId === 'string' ? req.query.tripId : '';
    const bookingId = typeof req.query.bookingId === 'string' ? req.query.bookingId : '';
    const transactions = getAllTransactions(db).filter((tx) => {
      if (tripId && tx.tripId !== tripId) return false;
      if (bookingId && tx.bookingId !== bookingId) return false;
      return true;
    });
    res.json({ transactions });
  });

  router.post('/transactions', (req: AuthenticatedRequest, res, next) => {
    const body = req.body ?? {};
    const bookingId = typeof body.bookingId === 'string' ? body.bookingId.trim() : '';
    const amount = Number(body.amount);
    const paymentDate =
      typeof body.paymentDate === 'string' && body.paymentDate.trim()
        ? body.paymentDate.trim()
        : new Date().toISOString().split('T')[0];
    const paymentMethod =
      typeof body.paymentMethod === 'string' && body.paymentMethod.trim()
        ? body.paymentMethod.trim()
        : 'Bank Transfer';
    const referenceNumber =
      typeof body.referenceNumber === 'string' ? body.referenceNumber.trim() : '';
    const notes = typeof body.notes === 'string' ? body.notes.trim() : '';

    if (!bookingId) {
      res.status(400).json({ error: 'bookingId is required.' });
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      res.status(400).json({ error: 'Payment amount must be greater than zero.' });
      return;
    }

    try {
      db.exec('BEGIN IMMEDIATE');
      try {
        const bookingRow = db
          .prepare('SELECT * FROM bookings WHERE id = ?')
          .get(bookingId) as BookingRow | undefined;

        if (!bookingRow) {
          db.exec('ROLLBACK');
          res.status(404).json({ error: 'Associated booking not found.' });
          return;
        }

        let currentPayment: Record<string, unknown> = {};
        try {
          currentPayment = JSON.parse(bookingRow.payment_json || '{}') as Record<string, unknown>;
        } catch {
          currentPayment = {};
        }

        const currentReceived = Number(currentPayment.amountReceived ?? 0);
        const remainingBalance = Math.max(0, bookingRow.total_booking_amount - currentReceived);

        if (amount > remainingBalance) {
          db.exec('ROLLBACK');
          res.status(400).json({
            error: `Payment amount of PKR ${amount.toLocaleString()} exceeds remaining balance of PKR ${remainingBalance.toLocaleString()}.`
          });
          return;
        }

        const now = new Date().toISOString();
        const actor = req.adminUser?.name || req.adminUser?.email || 'Admin';
        const txId = `tx-${Date.now()}-${crypto.randomUUID().slice(0, 6)}`;

        db.prepare(
          `
          INSERT INTO payment_transactions (
            id, booking_id, booking_reference, customer_name, trip_id, trip_title,
            amount, payment_date, payment_method, reference_number, notes, recorded_by, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `
        ).run(
          txId,
          bookingRow.id,
          bookingRow.booking_reference,
          bookingRow.customer_name,
          bookingRow.trip_id,
          bookingRow.trip_title,
          Math.round(amount),
          paymentDate,
          paymentMethod,
          referenceNumber || null,
          notes || null,
          actor,
          now
        );

        const newReceived = currentReceived + Math.round(amount);
        const isFullyPaid = newReceived >= bookingRow.total_booking_amount;
        const updatedPayment = {
          ...currentPayment,
          status: 'Paid',
          method:
            paymentMethod === 'Cash' || paymentMethod === 'Bank Transfer'
              ? paymentMethod
              : currentPayment.method || 'Bank Transfer',
          amountReceived: newReceived,
          paymentDate,
          notes: isFullyPaid
            ? `Full payment verified (${paymentMethod})`
            : `Partial payment received (Remaining: PKR ${Math.max(0, bookingRow.total_booking_amount - newReceived).toLocaleString()})`
        };

        db.prepare('UPDATE bookings SET payment_json = ?, updated_at = ? WHERE id = ?').run(
          JSON.stringify(updatedPayment),
          now,
          bookingRow.id
        );

        db.prepare(
          `
          INSERT INTO booking_audit_logs (booking_id, timestamp, action, actor, note)
          VALUES (?, ?, ?, ?, ?)
        `
        ).run(
          bookingRow.id,
          now,
          `Payment Recorded: PKR ${Math.round(amount).toLocaleString()}`,
          actor,
          `Method: ${paymentMethod}${referenceNumber ? ` · Ref: ${referenceNumber}` : ''} · Remaining: PKR ${Math.max(0, bookingRow.total_booking_amount - newReceived).toLocaleString()}`
        );

        db.exec('COMMIT');

        const txRow = db
          .prepare('SELECT * FROM payment_transactions WHERE id = ?')
          .get(txId) as unknown as TransactionRow;
        const updatedBookingRow = db
          .prepare('SELECT * FROM bookings WHERE id = ?')
          .get(bookingRow.id) as unknown as BookingRow;

        res.status(201).json({
          transaction: mapTransactionRow(txRow),
          booking: mapBookingRow(db, updatedBookingRow)
        });
      } catch (innerErr) {
        db.exec('ROLLBACK');
        throw innerErr;
      }
    } catch (err) {
      next(err);
    }
  });

  router.delete('/transactions/:id', (req, res, next) => {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const existing = db
      .prepare('SELECT * FROM payment_transactions WHERE id = ?')
      .get(id) as TransactionRow | undefined;

    if (!existing) {
      res.status(404).json({ error: 'Transaction not found.' });
      return;
    }

    try {
      db.exec('BEGIN IMMEDIATE');
      try {
        db.prepare('DELETE FROM payment_transactions WHERE id = ?').run(id);
        recalculateBookingPayment(db, existing.booking_id);
        db.exec('COMMIT');
        res.json({ deleted: true, id });
      } catch (innerErr) {
        db.exec('ROLLBACK');
        throw innerErr;
      }
    } catch (err) {
      next(err);
    }
  });

  return router;
}

export function createAdminExpensesRouter(db: DatabaseSync): Router {
  const router = Router();
  router.use(createRequireAdminAuth(db));

  router.get('/', (req, res) => {
    const tripId = typeof req.query.tripId === 'string' ? req.query.tripId : '';
    const category = typeof req.query.category === 'string' ? req.query.category : '';
    const isPaidParam = typeof req.query.isPaid === 'string' ? req.query.isPaid : '';

    const expenses = getAllExpenses(db).filter((exp) => {
      if (tripId && exp.tripId !== tripId) return false;
      if (category && exp.category !== category) return false;
      if (isPaidParam === 'true' && !exp.isPaid) return false;
      if (isPaidParam === 'false' && exp.isPaid) return false;
      return true;
    });
    res.json({ expenses });
  });

  router.post('/', (req: AuthenticatedRequest, res) => {
    const body = req.body ?? {};
    const category = VALID_CATEGORIES.includes(body.category)
      ? (body.category as ExpenseCategory)
      : 'Miscellaneous';
    const amount = Number(body.amount);
    const date =
      typeof body.date === 'string' && body.date.trim()
        ? body.date.trim()
        : new Date().toISOString().split('T')[0];
    const description = typeof body.description === 'string' ? body.description.trim() : '';
    const paymentMethod =
      typeof body.paymentMethod === 'string' && body.paymentMethod.trim()
        ? body.paymentMethod.trim()
        : 'Cash';
    const isPaid = body.isPaid === undefined ? true : Boolean(body.isPaid);
    const tripId = typeof body.tripId === 'string' && body.tripId.trim() ? body.tripId.trim() : null;
    const vendorOrRecipient =
      typeof body.vendorOrRecipient === 'string' ? body.vendorOrRecipient.trim() : '';
    const receiptAttachment =
      typeof body.receiptAttachment === 'string' ? body.receiptAttachment.trim() : '';

    if (!Number.isFinite(amount) || amount <= 0) {
      res.status(400).json({ error: 'Expense amount must be greater than zero.' });
      return;
    }
    if (!description) {
      res.status(400).json({ error: 'Expense description is required.' });
      return;
    }

    let tripTitle: string | null = null;
    if (tripId) {
      const trip = getLiveTripById(db, tripId);
      tripTitle = trip ? trip.title : typeof body.tripTitle === 'string' ? body.tripTitle : null;
    }

    const now = new Date().toISOString();
    const id = `exp-${Date.now()}-${crypto.randomUUID().slice(0, 6)}`;
    const actor = req.adminUser?.name || req.adminUser?.email || 'Admin';

    db.prepare(
      `
      INSERT INTO expenses (
        id, trip_id, trip_title, category, amount, date, payment_method, is_paid,
        description, vendor_or_recipient, receipt_attachment, recorded_by, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `
    ).run(
      id,
      tripId,
      tripTitle,
      category,
      Math.round(amount),
      date,
      paymentMethod,
      isPaid ? 1 : 0,
      description,
      vendorOrRecipient || null,
      receiptAttachment || null,
      actor,
      now,
      now
    );

    const row = db.prepare('SELECT * FROM expenses WHERE id = ?').get(id) as unknown as ExpenseRow;
    res.status(201).json({ expense: mapExpenseRow(row) });
  });

  router.put('/:id', (req, res) => {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const existing = db.prepare('SELECT * FROM expenses WHERE id = ?').get(id) as ExpenseRow | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Expense record not found.' });
      return;
    }

    const body = req.body ?? {};
    const category = VALID_CATEGORIES.includes(body.category)
      ? (body.category as ExpenseCategory)
      : (existing.category as ExpenseCategory);
    const amount = body.amount !== undefined ? Number(body.amount) : existing.amount;
    const date = typeof body.date === 'string' && body.date.trim() ? body.date.trim() : existing.date;
    const description =
      typeof body.description === 'string' ? body.description.trim() : existing.description;
    const paymentMethod =
      typeof body.paymentMethod === 'string' && body.paymentMethod.trim()
        ? body.paymentMethod.trim()
        : existing.payment_method;
    const isPaid = body.isPaid !== undefined ? Boolean(body.isPaid) : existing.is_paid === 1;
    const tripId =
      body.tripId !== undefined
        ? typeof body.tripId === 'string' && body.tripId.trim()
          ? body.tripId.trim()
          : null
        : existing.trip_id;
    const vendorOrRecipient =
      body.vendorOrRecipient !== undefined
        ? typeof body.vendorOrRecipient === 'string' && body.vendorOrRecipient.trim()
          ? body.vendorOrRecipient.trim()
          : null
        : existing.vendor_or_recipient;
    const receiptAttachment =
      body.receiptAttachment !== undefined
        ? typeof body.receiptAttachment === 'string' && body.receiptAttachment.trim()
          ? body.receiptAttachment.trim()
          : null
        : existing.receipt_attachment;

    if (!Number.isFinite(amount) || amount <= 0 || !description) {
      res.status(400).json({ error: 'Valid expense amount and description are required.' });
      return;
    }

    let tripTitle: string | null = null;
    if (tripId) {
      const trip = getLiveTripById(db, tripId);
      tripTitle = trip ? trip.title : existing.trip_title;
    }

    const now = new Date().toISOString();
    db.prepare(
      `
      UPDATE expenses SET
        trip_id = ?, trip_title = ?, category = ?, amount = ?, date = ?,
        payment_method = ?, is_paid = ?, description = ?, vendor_or_recipient = ?,
        receipt_attachment = ?, updated_at = ?
      WHERE id = ?
    `
    ).run(
      tripId,
      tripTitle,
      category,
      Math.round(amount),
      date,
      paymentMethod,
      isPaid ? 1 : 0,
      description,
      vendorOrRecipient,
      receiptAttachment,
      now,
      id
    );

    const updated = db.prepare('SELECT * FROM expenses WHERE id = ?').get(id) as unknown as ExpenseRow;
    res.json({ expense: mapExpenseRow(updated) });
  });

  router.delete('/:id', (req, res) => {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const existing = db.prepare('SELECT id FROM expenses WHERE id = ?').get(id);
    if (!existing) {
      res.status(404).json({ error: 'Expense record not found.' });
      return;
    }
    db.prepare('DELETE FROM expenses WHERE id = ?').run(id);
    res.json({ deleted: true, id });
  });

  return router;
}

export function createAdminRefundsRouter(db: DatabaseSync): Router {
  const router = Router();
  router.use(createRequireAdminAuth(db));

  router.get('/', (req, res) => {
    const tripId = typeof req.query.tripId === 'string' ? req.query.tripId : '';
    const bookingId = typeof req.query.bookingId === 'string' ? req.query.bookingId : '';
    const refunds = getAllRefunds(db).filter((r) => {
      if (tripId && r.tripId !== tripId) return false;
      if (bookingId && r.bookingId !== bookingId) return false;
      return true;
    });
    res.json({ refunds });
  });

  router.post('/', (req: AuthenticatedRequest, res, next) => {
    const body = req.body ?? {};
    const bookingId = typeof body.bookingId === 'string' ? body.bookingId.trim() : '';
    const amount = Number(body.amount);
    const reason = typeof body.reason === 'string' ? body.reason.trim() : '';
    const date =
      typeof body.date === 'string' && body.date.trim()
        ? body.date.trim()
        : new Date().toISOString().split('T')[0];
    const paymentMethod =
      typeof body.paymentMethod === 'string' && body.paymentMethod.trim()
        ? body.paymentMethod.trim()
        : 'Bank Transfer';
    const status: RefundStatus = VALID_REFUND_STATUSES.includes(body.status)
      ? (body.status as RefundStatus)
      : 'Completed';
    const transactionReference =
      typeof body.transactionReference === 'string' ? body.transactionReference.trim() : '';
    const notes = typeof body.notes === 'string' ? body.notes.trim() : '';

    if (!bookingId) {
      res.status(400).json({ error: 'bookingId is required.' });
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      res.status(400).json({ error: 'Refund amount must be greater than zero.' });
      return;
    }
    if (!reason) {
      res.status(400).json({ error: 'Refund reason is required.' });
      return;
    }

    try {
      db.exec('BEGIN IMMEDIATE');
      try {
        const bookingRow = db
          .prepare('SELECT * FROM bookings WHERE id = ?')
          .get(bookingId) as BookingRow | undefined;

        if (!bookingRow) {
          db.exec('ROLLBACK');
          res.status(404).json({ error: 'Associated booking not found.' });
          return;
        }

        let currentPayment: Record<string, unknown> = {};
        try {
          currentPayment = JSON.parse(bookingRow.payment_json || '{}') as Record<string, unknown>;
        } catch {
          currentPayment = {};
        }
        const currentReceived = Number(currentPayment.amountReceived ?? 0);

        if (amount > currentReceived) {
          db.exec('ROLLBACK');
          res.status(400).json({
            error: `Refund amount of PKR ${amount.toLocaleString()} cannot exceed total payments received of PKR ${currentReceived.toLocaleString()}.`
          });
          return;
        }

        const now = new Date().toISOString();
        const actor = req.adminUser?.name || req.adminUser?.email || 'Admin';
        const refundId = `rfd-${Date.now()}-${crypto.randomUUID().slice(0, 6)}`;

        db.prepare(
          `
          INSERT INTO refunds (
            id, booking_id, booking_reference, customer_name, trip_id, trip_title,
            amount, reason, date, payment_method, status, transaction_reference,
            notes, recorded_by, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `
        ).run(
          refundId,
          bookingRow.id,
          bookingRow.booking_reference,
          bookingRow.customer_name,
          bookingRow.trip_id,
          bookingRow.trip_title,
          Math.round(amount),
          reason,
          date,
          paymentMethod,
          status,
          transactionReference || null,
          notes || null,
          actor,
          now
        );

        if (status === 'Completed') {
          const updatedReceived = Math.max(0, currentReceived - Math.round(amount));
          const updatedPayment = {
            ...currentPayment,
            amountReceived: updatedReceived,
            status: updatedReceived === 0 ? 'Unpaid' : currentPayment.status || 'Paid',
            notes: `Refund of PKR ${Math.round(amount).toLocaleString()} processed (${reason})`
          };

          db.prepare('UPDATE bookings SET payment_json = ?, updated_at = ? WHERE id = ?').run(
            JSON.stringify(updatedPayment),
            now,
            bookingRow.id
          );

          db.prepare(
            `
            INSERT INTO booking_audit_logs (booking_id, timestamp, action, actor, note)
            VALUES (?, ?, ?, ?, ?)
          `
          ).run(
            bookingRow.id,
            now,
            `Refund Issued: PKR ${Math.round(amount).toLocaleString()}`,
            actor,
            `Reason: ${reason} · Method: ${paymentMethod}`
          );
        }

        db.exec('COMMIT');

        const refundRow = db
          .prepare('SELECT * FROM refunds WHERE id = ?')
          .get(refundId) as unknown as RefundRow;
        const updatedBookingRow = db
          .prepare('SELECT * FROM bookings WHERE id = ?')
          .get(bookingRow.id) as unknown as BookingRow;

        res.status(201).json({
          refund: mapRefundRow(refundRow),
          booking: mapBookingRow(db, updatedBookingRow)
        });
      } catch (innerErr) {
        db.exec('ROLLBACK');
        throw innerErr;
      }
    } catch (err) {
      next(err);
    }
  });

  router.delete('/:id', (req, res, next) => {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const existing = db.prepare('SELECT * FROM refunds WHERE id = ?').get(id) as RefundRow | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Refund record not found.' });
      return;
    }

    try {
      db.exec('BEGIN IMMEDIATE');
      try {
        db.prepare('DELETE FROM refunds WHERE id = ?').run(id);
        recalculateBookingPayment(db, existing.booking_id);
        db.exec('COMMIT');
        res.json({ deleted: true, id });
      } catch (innerErr) {
        db.exec('ROLLBACK');
        throw innerErr;
      }
    } catch (err) {
      next(err);
    }
  });

  return router;
}
