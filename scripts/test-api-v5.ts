import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { createApp } from '../server/index.js';

async function run(): Promise<void> {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'northbound-test-v5-'));
  const dbPath = path.join(tempDir, 'test.sqlite');
  const { app, db } = await createApp(dbPath);

  const server = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  const port = (server.address() as AddressInfo).port;
  const baseUrl = `http://127.0.0.1:${port}/api`;

  try {
    // 1. Public & Admin Settings
    const pubSettingsRes = await fetch(`${baseUrl}/settings`);
    assert.equal(pubSettingsRes.status, 200);
    const pubSettingsData = (await pubSettingsRes.json()) as {
      settings: { companyName: string; bankDetails?: unknown };
    };
    assert.equal(pubSettingsData.settings.companyName, 'Northbound by HBR');
    assert.equal(pubSettingsData.settings.bankDetails, undefined);

    const unauthSettingsRes = await fetch(`${baseUrl}/admin/settings`);
    assert.equal(unauthSettingsRes.status, 401);

    const loginRes = await fetch(`${baseUrl}/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@northbound.pk', password: 'admin' })
    });
    assert.equal(loginRes.status, 200);
    const { token } = (await loginRes.json()) as { token: string };
    const authHeaders = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`
    };

    const updateSettingsRes = await fetch(`${baseUrl}/admin/settings`, {
      method: 'PUT',
      headers: authHeaders,
      body: JSON.stringify({
        companyName: 'Northbound Expeditions',
        contactEmail: 'hello@northbound.pk',
        supportPhone: '+92 51 1112223',
        whatsappNumber: '+92 300 1112223',
        bankDetails: {
          bankName: 'HBL',
          accountTitle: 'Northbound Expeditions',
          accountNumber: '0044-99887766',
          iban: 'PK11HABB0000004499887766',
          instructions: 'Send IBFT receipt with NB ref.'
        }
      })
    });
    assert.equal(updateSettingsRes.status, 200);
    const updatedSettingsData = (await updateSettingsRes.json()) as {
      settings: { companyName: string; bankDetails: { bankName: string } };
    };
    assert.equal(updatedSettingsData.settings.companyName, 'Northbound Expeditions');
    assert.equal(updatedSettingsData.settings.bankDetails.bankName, 'HBL');

    const verifyPubSettingsRes = await fetch(`${baseUrl}/settings`);
    const verifyPubSettingsData = (await verifyPubSettingsRes.json()) as {
      settings: { companyName: string; contactEmail: string };
    };
    assert.equal(verifyPubSettingsData.settings.companyName, 'Northbound Expeditions');
    assert.equal(verifyPubSettingsData.settings.contactEmail, 'hello@northbound.pk');
    console.log('✓ GET /api/settings & GET/PUT /api/admin/settings persist company & bank details');

    // 2. Expenses CRUD
    const createExpRes = await fetch(`${baseUrl}/admin/expenses`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        tripId: 'hunza-autumn',
        category: 'Transport',
        amount: 12000,
        date: '2026-11-20',
        paymentMethod: 'Cash',
        isPaid: false,
        description: 'Extra jeep shuttle for Attabad',
        vendorOrRecipient: 'Hunza Jeeps'
      })
    });
    assert.equal(createExpRes.status, 201);
    const createdExp = (await createExpRes.json()) as { expense: { id: string; isPaid: boolean } };
    assert.equal(createdExp.expense.isPaid, false);

    const listExpRes = await fetch(`${baseUrl}/admin/expenses?tripId=hunza-autumn`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    assert.equal(listExpRes.status, 200);
    const listExpData = (await listExpRes.json()) as { expenses: Array<{ id: string }> };
    assert.ok(listExpData.expenses.some((e) => e.id === createdExp.expense.id));

    const updateExpRes = await fetch(`${baseUrl}/admin/expenses/${createdExp.expense.id}`, {
      method: 'PUT',
      headers: authHeaders,
      body: JSON.stringify({ isPaid: true })
    });
    assert.equal(updateExpRes.status, 200);
    const updatedExp = (await updateExpRes.json()) as { expense: { isPaid: boolean } };
    assert.equal(updatedExp.expense.isPaid, true);

    const deleteExpRes = await fetch(`${baseUrl}/admin/expenses/${createdExp.expense.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` }
    });
    assert.equal(deleteExpRes.status, 200);
    console.log('✓ Expenses CRUD (POST, GET, PUT isPaid toggle, DELETE)');

    // 3. Payment Transactions & Overpayment guard
    // bkg-102 (skardu-winter) has totalBookingAmount=98000, amountReceived=40000 -> remaining=58000
    const overpayRes = await fetch(`${baseUrl}/admin/finance/transactions`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        bookingId: 'bkg-102',
        amount: 70000,
        paymentMethod: 'Bank Transfer'
      })
    });
    assert.equal(overpayRes.status, 400);

    const payRes = await fetch(`${baseUrl}/admin/finance/transactions`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        bookingId: 'bkg-102',
        amount: 30000,
        paymentDate: '2026-11-21',
        paymentMethod: 'Bank Transfer',
        referenceNumber: 'IBFT-555'
      })
    });
    assert.equal(payRes.status, 201);
    const payData = (await payRes.json()) as {
      transaction: { id: string; amount: number };
      booking: { payment: { amountReceived: number } };
    };
    assert.equal(payData.booking.payment.amountReceived, 70000);

    const tripDetailRes = await fetch(`${baseUrl}/admin/finance/trips/skardu-winter`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    assert.equal(tripDetailRes.status, 200);
    const tripDetail = (await tripDetailRes.json()) as {
      profitLoss: { totalCollected: number; outstandingBalance: number };
    };
    assert.equal(tripDetail.profitLoss.totalCollected, 70000);
    assert.equal(tripDetail.profitLoss.outstandingBalance, 28000);
    console.log('✓ Payment transactions reject overpayment (400), record partial payment, and update P&L');

    // 4. Refunds & Exceeding Paid guard
    const overRefundRes = await fetch(`${baseUrl}/admin/refunds`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        bookingId: 'bkg-102',
        amount: 90000,
        reason: 'Too high'
      })
    });
    assert.equal(overRefundRes.status, 400);

    const refundRes = await fetch(`${baseUrl}/admin/refunds`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        bookingId: 'bkg-102',
        amount: 10000,
        reason: 'Partial discount refund',
        date: '2026-11-22',
        paymentMethod: 'Bank Transfer',
        status: 'Completed'
      })
    });
    assert.equal(refundRes.status, 201);
    const refundData = (await refundRes.json()) as {
      refund: { id: string };
      booking: { payment: { amountReceived: number } };
    };
    assert.equal(refundData.booking.payment.amountReceived, 60000);

    const delRefundRes = await fetch(`${baseUrl}/admin/refunds/${refundData.refund.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` }
    });
    assert.equal(delRefundRes.status, 200);

    const delTxRes = await fetch(`${baseUrl}/admin/finance/transactions/${payData.transaction.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` }
    });
    assert.equal(delTxRes.status, 200);
    console.log('✓ Refunds guard against exceeding paid amount (400), update balance, and delete cleanly');

    // 5. Finance Overview & Trip Reconciliation
    const overviewRes = await fetch(`${baseUrl}/admin/finance/overview`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    assert.equal(overviewRes.status, 200);
    const overviewData = (await overviewRes.json()) as {
      overview: { totalPaymentsCollected: number; monthlyBreakdown: unknown[] };
      tripProfitLoss: Array<{ tripId: string }>;
    };
    assert.ok(overviewData.overview.totalPaymentsCollected > 0);
    assert.ok(overviewData.overview.monthlyBreakdown.length > 0);
    assert.ok(overviewData.tripProfitLoss.length >= 4);

    const reconcileRes = await fetch(`${baseUrl}/admin/finance/trips/hunza-autumn/reconcile`, {
      method: 'PATCH',
      headers: authHeaders
    });
    assert.equal(reconcileRes.status, 200);
    const reconcileData = (await reconcileRes.json()) as { isFinanciallyReconciled: boolean };
    assert.equal(reconcileData.isFinanciallyReconciled, true);
    console.log('✓ Finance overview, monthly breakdown, and trip reconciliation verified');

    // 6. Track My Booking (PII protection & WhatsApp link unlock)
    await fetch(`${baseUrl}/admin/trips/hunza-autumn`, {
      method: 'PUT',
      headers: authHeaders,
      body: JSON.stringify({ whatsappGroupLink: 'https://chat.whatsapp.com/TestHunzaGroup' })
    });

    const badTrackRes = await fetch(`${baseUrl}/bookings/track`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bookingReference: 'NB-2026-8812', contact: 'wrong@example.com' })
    });
    assert.equal(badTrackRes.status, 404);

    // bkg-102 is Pending -> whatsappGroupLink must stay hidden
    const pendingTrackRes = await fetch(`${baseUrl}/bookings/track`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bookingReference: 'NB-2026-8815', contact: '03219876543' })
    });
    assert.equal(pendingTrackRes.status, 200);
    const pendingTrackData = (await pendingTrackRes.json()) as {
      booking: { bookingStatus: string };
      trip: { whatsappGroupLink?: string } | null;
    };
    assert.equal(pendingTrackData.booking.bookingStatus, 'Pending');
    assert.equal(pendingTrackData.trip?.whatsappGroupLink, undefined);

    // bkg-101 (hunza-autumn) is Confirmed -> whatsappGroupLink unlocked
    const confirmedTrackRes = await fetch(`${baseUrl}/bookings/track`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bookingReference: 'NB-2026-8812', contact: 'zainab.ahmed@example.com' })
    });
    assert.equal(confirmedTrackRes.status, 200);
    const confirmedTrackData = (await confirmedTrackRes.json()) as {
      booking: { bookingStatus: string; customerName: string };
      trip: { whatsappGroupLink?: string } | null;
    };
    assert.equal(confirmedTrackData.booking.bookingStatus, 'Confirmed');
    assert.equal(confirmedTrackData.trip?.whatsappGroupLink, 'https://chat.whatsapp.com/TestHunzaGroup');
    console.log('✓ POST /api/bookings/track verifies contact & unlocks WhatsApp link when Confirmed');

    console.log('\nAll Version 5 API integration tests passed!');
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    db.close();
    try {
      fs.rmSync(tempDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
    } catch {
      // Ignore transient Windows file lock on temp dir cleanup
    }
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
