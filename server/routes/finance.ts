import { Router } from 'express';
import crypto from 'node:crypto';
import type { AppDatabase, DbExecutor } from '../db.js';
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

async function getAllTransactions(db: DbExecutor): Promise<PaymentTransaction[]> {
  const rows = await db.all<TransactionRow>(
    'SELECT * FROM payment_transactions ORDER BY payment_date DESC, created_at DESC'
  );
  return rows.map(mapTransactionRow);
}

async function getAllExpenses(db: DbExecutor): Promise<Expense[]> {
  const rows = await db.all<ExpenseRow>('SELECT * FROM expenses ORDER BY date DESC, created_at DESC');
  return rows.map(mapExpenseRow);
}

async function getAllRefunds(db: DbExecutor): Promise<Refund[]> {
  const rows = await db.all<RefundRow>('SELECT * FROM refunds ORDER BY date DESC, created_at DESC');
  return rows.map(mapRefundRow);
}

export async function computeTripProfitLoss(db: DbExecutor, tripId?: string): Promise<TripProfitLoss[]> {
  const tripRows = tripId
    ? await db.all<TripRow>(
        `
        SELECT
          t.*,
          COALESCE(SUM(CASE WHEN b.booking_status NOT IN ('Cancelled', 'Rejected') THEN b.number_of_participants ELSE 0 END), 0) AS booked_seats
        FROM trips t
        LEFT JOIN bookings b ON b.trip_id = t.id
        WHERE t.id = ?
        GROUP BY t.id
      `,
        tripId
      )
    : await db.all<TripRow>(
        `
        SELECT
          t.*,
          COALESCE(SUM(CASE WHEN b.booking_status NOT IN ('Cancelled', 'Rejected') THEN b.number_of_participants ELSE 0 END), 0) AS booked_seats
        FROM trips t
        LEFT JOIN bookings b ON b.trip_id = t.id
        GROUP BY t.id
        ORDER BY t.departure_date ASC
      `
      );

  const trips = tripRows.map(mapTripRow);
  const bookingRows = await db.all<BookingRow>("SELECT * FROM bookings WHERE booking_status NOT IN ('Cancelled', 'Rejected')");
  const transactions = await getAllTransactions(db);
  const expenses = await getAllExpenses(db);
  const completedRefunds = (await getAllRefunds(db)).filter((r) => r.status === 'Completed');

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

export async function computeFinanceOverview(db: DbExecutor): Promise<FinanceOverviewStats> {
  const transactions = await getAllTransactions(db);
  const expenses = await getAllExpenses(db);
  const refunds = (await getAllRefunds(db)).filter((r) => r.status === 'Completed');
  const activeBookings = await db.all<{ total_booking_amount: number }>(
    "SELECT total_booking_amount FROM bookings WHERE booking_status NOT IN ('Cancelled', 'Rejected')"
  );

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

async function recalculateBookingPayment(db: DbExecutor, bookingId: string): Promise<void> {
  const txSumRow = await db.get<{ total: number }>(
    'SELECT COALESCE(SUM(amount), 0) AS total FROM payment_transactions WHERE booking_id = ?',
    bookingId
  );
  const refundSumRow = await db.get<{ total: number }>(
    "SELECT COALESCE(SUM(amount), 0) AS total FROM refunds WHERE booking_id = ? AND status = 'Completed'",
    bookingId
  );
  const bookingRow = await db.get<{ payment_json: string; total_booking_amount: number }>(
    'SELECT payment_json, total_booking_amount FROM bookings WHERE id = ?',
    bookingId
  );

  if (!bookingRow) return;

  const netPaid = Math.max(0, Number(txSumRow?.total ?? 0) - Number(refundSumRow?.total ?? 0));
  let paymentObj: Record<string, unknown> = {};
  try {
    paymentObj = JSON.parse(bookingRow.payment_json || '{}') as Record<string, unknown>;
  } catch {
    paymentObj = {};
  }
  paymentObj.amountReceived = netPaid;
  paymentObj.status = netPaid > 0 ? 'Paid' : 'Unpaid';
  await db.run('UPDATE bookings SET payment_json = ? WHERE id = ?', JSON.stringify(paymentObj), bookingId);
}

export function createAdminFinanceRouter(db: AppDatabase): Router {
  const router = Router();
  router.use(createRequireAdminAuth(db));

  router.get('/overview', async (_req, res, next) => {
    try {
      res.json({
        overview: await computeFinanceOverview(db),
        tripProfitLoss: await computeTripProfitLoss(db),
        transactions: await getAllTransactions(db),
        expenses: await getAllExpenses(db),
        refunds: await getAllRefunds(db)
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/trips/:id', async (req, res, next) => {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const trip = await getLiveTripById(db, id);
      if (!trip) {
        res.status(404).json({ error: 'Expedition not found.' });
        return;
      }

      const bookingRows = await db.all<BookingRow>(
        'SELECT * FROM bookings WHERE trip_id = ? ORDER BY booking_date DESC',
        id
      );
      const bookings = await Promise.all(bookingRows.map((r) => mapBookingRow(db, r)));
      const bookingIds = new Set(bookings.map((b) => b.id));

      const transactions = (await getAllTransactions(db)).filter((tx) => bookingIds.has(tx.bookingId));
      const expenses = (await getAllExpenses(db)).filter((e) => e.tripId === id);
      const refunds = (await getAllRefunds(db)).filter((r) => r.tripId === id);
      const profitLoss = (await computeTripProfitLoss(db, id))[0];

      res.json({
        trip,
        profitLoss,
        bookings,
        transactions,
        expenses,
        refunds
      });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/trips/:id/reconcile', async (req, res, next) => {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const trip = await getLiveTripById(db, id);
      if (!trip) {
        res.status(404).json({ error: 'Expedition not found.' });
        return;
      }

      const nextVal = !(trip.isFinanciallyReconciled ?? false);
      const reconciledAt = nextVal ? new Date().toISOString() : null;
      await db.run(
        'UPDATE trips SET is_financially_reconciled = ?, reconciled_at = ?, updated_at = ? WHERE id = ?',
        nextVal ? 1 : 0,
        reconciledAt,
        new Date().toISOString(),
        id
      );

      res.json({
        trip: await getLiveTripById(db, id),
        isFinanciallyReconciled: nextVal
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/transactions', async (req, res, next) => {
    try {
      const tripId = typeof req.query.tripId === 'string' ? req.query.tripId : '';
      const bookingId = typeof req.query.bookingId === 'string' ? req.query.bookingId : '';
      const transactions = (await getAllTransactions(db)).filter((tx) => {
        if (tripId && tx.tripId !== tripId) return false;
        if (bookingId && tx.bookingId !== bookingId) return false;
        return true;
      });
      res.json({ transactions });
    } catch (err) {
      next(err);
    }
  });

  router.post('/transactions', async (req: AuthenticatedRequest, res, next) => {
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
      const outcome = await db.transaction(async (tx) => {
        const bookingRow = await tx.get<BookingRow>('SELECT * FROM bookings WHERE id = ?', bookingId);

        if (!bookingRow) {
          return { status: 404 as const, error: 'Associated booking not found.' };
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
          return {
            status: 400 as const,
            error: `Payment amount of PKR ${amount.toLocaleString()} exceeds remaining balance of PKR ${remainingBalance.toLocaleString()}.`
          };
        }

        const now = new Date().toISOString();
        const actor = req.adminUser?.name || req.adminUser?.email || 'Admin';
        const txId = `tx-${Date.now()}-${crypto.randomUUID().slice(0, 6)}`;

        await tx.run(
          `
          INSERT INTO payment_transactions (
            id, booking_id, booking_reference, customer_name, trip_id, trip_title,
            amount, payment_date, payment_method, reference_number, notes, recorded_by, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `,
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

        await tx.run(
          'UPDATE bookings SET payment_json = ?, updated_at = ? WHERE id = ?',
          JSON.stringify(updatedPayment),
          now,
          bookingRow.id
        );

        await tx.run(
          `
          INSERT INTO booking_audit_logs (booking_id, timestamp, action, actor, note)
          VALUES (?, ?, ?, ?, ?)
        `,
          bookingRow.id,
          now,
          `Payment Recorded: PKR ${Math.round(amount).toLocaleString()}`,
          actor,
          `Method: ${paymentMethod}${referenceNumber ? ` · Ref: ${referenceNumber}` : ''} · Remaining: PKR ${Math.max(0, bookingRow.total_booking_amount - newReceived).toLocaleString()}`
        );

        return { status: 201 as const, txId, bookingId: bookingRow.id };
      });

      if (outcome.status !== 201) {
        res.status(outcome.status).json({ error: outcome.error });
        return;
      }

      const txRow = await db.get<TransactionRow>(
        'SELECT * FROM payment_transactions WHERE id = ?',
        outcome.txId
      );
      const updatedBookingRow = await db.get<BookingRow>(
        'SELECT * FROM bookings WHERE id = ?',
        outcome.bookingId
      );

      res.status(201).json({
        transaction: mapTransactionRow(txRow!),
        booking: await mapBookingRow(db, updatedBookingRow!)
      });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/transactions/:id', async (req, res, next) => {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const existing = await db.get<TransactionRow>('SELECT * FROM payment_transactions WHERE id = ?', id);

      if (!existing) {
        res.status(404).json({ error: 'Transaction not found.' });
        return;
      }

      await db.transaction(async (tx) => {
        await tx.run('DELETE FROM payment_transactions WHERE id = ?', id);
        await recalculateBookingPayment(tx, existing.booking_id);
      });
      res.json({ deleted: true, id });
    } catch (err) {
      next(err);
    }
  });

  return router;
}

export function createAdminExpensesRouter(db: AppDatabase): Router {
  const router = Router();
  router.use(createRequireAdminAuth(db));

  router.get('/', async (req, res, next) => {
    try {
      const tripId = typeof req.query.tripId === 'string' ? req.query.tripId : '';
      const category = typeof req.query.category === 'string' ? req.query.category : '';
      const isPaidParam = typeof req.query.isPaid === 'string' ? req.query.isPaid : '';

      const expenses = (await getAllExpenses(db)).filter((exp) => {
        if (tripId && exp.tripId !== tripId) return false;
        if (category && exp.category !== category) return false;
        if (isPaidParam === 'true' && !exp.isPaid) return false;
        if (isPaidParam === 'false' && exp.isPaid) return false;
        return true;
      });
      res.json({ expenses });
    } catch (err) {
      next(err);
    }
  });

  router.post('/', async (req: AuthenticatedRequest, res, next) => {
    try {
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
        const trip = await getLiveTripById(db, tripId);
        tripTitle = trip ? trip.title : typeof body.tripTitle === 'string' ? body.tripTitle : null;
      }

      const now = new Date().toISOString();
      const id = `exp-${Date.now()}-${crypto.randomUUID().slice(0, 6)}`;
      const actor = req.adminUser?.name || req.adminUser?.email || 'Admin';

      await db.run(
        `
        INSERT INTO expenses (
          id, trip_id, trip_title, category, amount, date, payment_method, is_paid,
          description, vendor_or_recipient, receipt_attachment, recorded_by, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `,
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

      const row = await db.get<ExpenseRow>('SELECT * FROM expenses WHERE id = ?', id);
      res.status(201).json({ expense: mapExpenseRow(row!) });
    } catch (err) {
      next(err);
    }
  });

  router.put('/:id', async (req, res, next) => {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const existing = await db.get<ExpenseRow>('SELECT * FROM expenses WHERE id = ?', id);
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
        const trip = await getLiveTripById(db, tripId);
        tripTitle = trip ? trip.title : existing.trip_title;
      }

      const now = new Date().toISOString();
      await db.run(
        `
        UPDATE expenses SET
          trip_id = ?, trip_title = ?, category = ?, amount = ?, date = ?,
          payment_method = ?, is_paid = ?, description = ?, vendor_or_recipient = ?,
          receipt_attachment = ?, updated_at = ?
        WHERE id = ?
      `,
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

      const updated = await db.get<ExpenseRow>('SELECT * FROM expenses WHERE id = ?', id);
      res.json({ expense: mapExpenseRow(updated!) });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/:id', async (req, res, next) => {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const existing = await db.get('SELECT id FROM expenses WHERE id = ?', id);
      if (!existing) {
        res.status(404).json({ error: 'Expense record not found.' });
        return;
      }
      await db.run('DELETE FROM expenses WHERE id = ?', id);
      res.json({ deleted: true, id });
    } catch (err) {
      next(err);
    }
  });

  return router;
}

export function createAdminRefundsRouter(db: AppDatabase): Router {
  const router = Router();
  router.use(createRequireAdminAuth(db));

  router.get('/', async (req, res, next) => {
    try {
      const tripId = typeof req.query.tripId === 'string' ? req.query.tripId : '';
      const bookingId = typeof req.query.bookingId === 'string' ? req.query.bookingId : '';
      const refunds = (await getAllRefunds(db)).filter((r) => {
        if (tripId && r.tripId !== tripId) return false;
        if (bookingId && r.bookingId !== bookingId) return false;
        return true;
      });
      res.json({ refunds });
    } catch (err) {
      next(err);
    }
  });

  router.post('/', async (req: AuthenticatedRequest, res, next) => {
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
      const outcome = await db.transaction(async (tx) => {
        const bookingRow = await tx.get<BookingRow>('SELECT * FROM bookings WHERE id = ?', bookingId);

        if (!bookingRow) {
          return { status: 404 as const, error: 'Associated booking not found.' };
        }

        let currentPayment: Record<string, unknown> = {};
        try {
          currentPayment = JSON.parse(bookingRow.payment_json || '{}') as Record<string, unknown>;
        } catch {
          currentPayment = {};
        }
        const currentReceived = Number(currentPayment.amountReceived ?? 0);

        if (amount > currentReceived) {
          return {
            status: 400 as const,
            error: `Refund amount of PKR ${amount.toLocaleString()} cannot exceed total payments received of PKR ${currentReceived.toLocaleString()}.`
          };
        }

        const now = new Date().toISOString();
        const actor = req.adminUser?.name || req.adminUser?.email || 'Admin';
        const refundId = `rfd-${Date.now()}-${crypto.randomUUID().slice(0, 6)}`;

        await tx.run(
          `
          INSERT INTO refunds (
            id, booking_id, booking_reference, customer_name, trip_id, trip_title,
            amount, reason, date, payment_method, status, transaction_reference,
            notes, recorded_by, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `,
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

          await tx.run(
            'UPDATE bookings SET payment_json = ?, updated_at = ? WHERE id = ?',
            JSON.stringify(updatedPayment),
            now,
            bookingRow.id
          );

          await tx.run(
            `
            INSERT INTO booking_audit_logs (booking_id, timestamp, action, actor, note)
            VALUES (?, ?, ?, ?, ?)
          `,
            bookingRow.id,
            now,
            `Refund Issued: PKR ${Math.round(amount).toLocaleString()}`,
            actor,
            `Reason: ${reason} · Method: ${paymentMethod}`
          );
        }

        return { status: 201 as const, refundId, bookingId: bookingRow.id };
      });

      if (outcome.status !== 201) {
        res.status(outcome.status).json({ error: outcome.error });
        return;
      }

      const refundRow = await db.get<RefundRow>('SELECT * FROM refunds WHERE id = ?', outcome.refundId);
      const updatedBookingRow = await db.get<BookingRow>(
        'SELECT * FROM bookings WHERE id = ?',
        outcome.bookingId
      );

      res.status(201).json({
        refund: mapRefundRow(refundRow!),
        booking: await mapBookingRow(db, updatedBookingRow!)
      });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/:id', async (req, res, next) => {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const existing = await db.get<RefundRow>('SELECT * FROM refunds WHERE id = ?', id);
      if (!existing) {
        res.status(404).json({ error: 'Refund record not found.' });
        return;
      }

      await db.transaction(async (tx) => {
        await tx.run('DELETE FROM refunds WHERE id = ?', id);
        await recalculateBookingPayment(tx, existing.booking_id);
      });
      res.json({ deleted: true, id });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
