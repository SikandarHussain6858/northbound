import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import ExcelJS from 'exceljs';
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

    // 2. Finance Routes Disabled (404)
    const finOverviewRes = await fetch(`${baseUrl}/admin/finance/overview`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    assert.equal(finOverviewRes.status, 404);
    const finExpRes = await fetch(`${baseUrl}/admin/expenses`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    assert.equal(finExpRes.status, 404);
    const finRefRes = await fetch(`${baseUrl}/admin/refunds`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    assert.equal(finRefRes.status, 404);
    console.log('✓ Finance endpoints return 404 (disabled)');

    // 3. Registration Edit, Excel (.xlsx) & UTF-8 BOM CSV Export, and Delete
    const editRes = await fetch(`${baseUrl}/admin/bookings/bkg-102`, {
      method: 'PATCH',
      headers: authHeaders,
      body: JSON.stringify({
        customerName: 'Hamza Tariq Updated',
        numberOfParticipants: 2,
        paymentReference: 'IBFT-EDIT-99',
        customAnswers: [
          { fieldId: 'cf-test', label: 'Shirt Size', fieldType: 'short_text', value: 'Large' }
        ]
      })
    });
    assert.equal(editRes.status, 200);
    const editData = (await editRes.json()) as {
      booking: { customerName: string; numberOfParticipants: number; totalBookingAmount: number; paymentReference?: string };
    };
    assert.equal(editData.booking.customerName, 'Hamza Tariq Updated');
    assert.equal(editData.booking.numberOfParticipants, 2);
    assert.equal(editData.booking.totalBookingAmount, 196000);
    assert.equal(editData.booking.paymentReference, 'IBFT-EDIT-99');

    const xlsxAllRes = await fetch(`${baseUrl}/admin/bookings/export.xlsx?tripId=skardu-winter`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    assert.equal(xlsxAllRes.status, 200);
    assert.ok(
      xlsxAllRes.headers
        .get('content-type')
        ?.includes('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
    );
    const xlsxBuf = Buffer.from(await xlsxAllRes.arrayBuffer());
    assert.equal(xlsxBuf[0], 0x50); // 'P'
    assert.equal(xlsxBuf[1], 0x4b); // 'K' (ZIP header for .xlsx)

    const tripXlsxRes = await fetch(`${baseUrl}/admin/trips/skardu-winter/responses.xlsx`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    assert.equal(tripXlsxRes.status, 200);
    const tripXlsxBuf = Buffer.from(await tripXlsxRes.arrayBuffer());
    assert.equal(tripXlsxBuf[0], 0x50);
    assert.equal(tripXlsxBuf[1], 0x4b);

    // Selective column Excel exports
    const selBookingsRes = await fetch(
      `${baseUrl}/admin/bookings/export.xlsx?tripId=skardu-winter&col=customer_name&col=phone`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    assert.equal(selBookingsRes.status, 200);
    const selBookingsWb = new ExcelJS.Workbook();
    await selBookingsWb.xlsx.load(Buffer.from(await selBookingsRes.arrayBuffer()) as any);
    const selSheet = selBookingsWb.worksheets[0];
    assert.ok(selSheet);
    assert.deepEqual(
      [selSheet.getRow(1).getCell(1).value, selSheet.getRow(1).getCell(2).value],
      ['Customer Name', 'Phone / WhatsApp']
    );
    assert.equal(selSheet.getRow(1).cellCount, 2);
    assert.equal(selSheet.getRow(2).getCell(1).value, 'Hamza Tariq Updated');
    assert.equal(selSheet.getRow(2).getCell(2).numFmt, '@');

    const selRefAmountRes = await fetch(
      `${baseUrl}/admin/bookings/export.xlsx?col=booking_ref&col=total_amount`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    assert.equal(selRefAmountRes.status, 200);
    const selRefAmountWb = new ExcelJS.Workbook();
    await selRefAmountWb.xlsx.load(Buffer.from(await selRefAmountRes.arrayBuffer()) as any);
    const refAmountSheet = selRefAmountWb.worksheets[0];
    assert.deepEqual(
      [refAmountSheet.getRow(1).getCell(1).value, refAmountSheet.getRow(1).getCell(2).value],
      ['Booking Ref', 'Total Amount (PKR)']
    );
    assert.equal(refAmountSheet.getRow(1).cellCount, 2);

    const selTripRes = await fetch(
      `${baseUrl}/admin/trips/skardu-winter/responses.xlsx?col=customer_name&col=status`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    assert.equal(selTripRes.status, 200);
    const selTripWb = new ExcelJS.Workbook();
    await selTripWb.xlsx.load(Buffer.from(await selTripRes.arrayBuffer()) as any);
    const tripSelSheet = selTripWb.worksheets[0];
    assert.deepEqual(
      [tripSelSheet.getRow(1).getCell(1).value, tripSelSheet.getRow(1).getCell(2).value],
      ['Customer Name', 'Status']
    );
    assert.equal(tripSelSheet.getRow(1).cellCount, 2);

    const invalidColsRes = await fetch(
      `${baseUrl}/admin/bookings/export.xlsx?col=nonexistent_column_xyz`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    assert.equal(invalidColsRes.status, 400);

    const csvRes = await fetch(`${baseUrl}/admin/trips/skardu-winter/manifest.csv?status=All`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    assert.equal(csvRes.status, 200);
    const csvBuf = Buffer.from(await csvRes.arrayBuffer());
    assert.equal(csvBuf[0], 0xef);
    assert.equal(csvBuf[1], 0xbb);
    assert.equal(csvBuf[2], 0xbf);
    const csvText = csvBuf.toString('utf8');
    assert.ok(csvText.includes('Payment Ref'));
    assert.ok(csvText.includes('Receipt Uploaded'));

    // Delete a disposable booking
    const createDisposableRes = await fetch(`${baseUrl}/bookings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tripId: 'skardu-winter',
        customerName: 'Disposable Traveler',
        phoneNumber: '+923009998877',
        email: 'disposable@example.com',
        numberOfParticipants: 1
      })
    });
    assert.equal(createDisposableRes.status, 201);
    const { booking: disposableBooking } = (await createDisposableRes.json()) as {
      booking: { id: string };
    };
    const delBookingRes = await fetch(`${baseUrl}/admin/bookings/${disposableBooking.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` }
    });
    assert.equal(delBookingRes.status, 200);
    const afterDelRes = await fetch(`${baseUrl}/admin/bookings/${disposableBooking.id}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    assert.equal(afterDelRes.status, 404);
    console.log('✓ Registration edit, Excel (.xlsx) & BOM CSV export, and delete verified');

    // 4. Registration Open/Closed Toggle, Seat Cap Enforcement, and Force-Delete Trip
    const capTripRes = await fetch(`${baseUrl}/admin/trips`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        title: 'Capped Test Expedition',
        destination: 'Naltar',
        departureDate: '2027-08-01',
        returnDate: '2027-08-04',
        pricePerPerson: 50000,
        totalSeats: 2,
        registrationOpen: true,
        image: '/photos/hunza-autumn.jpg',
        description: 'Capped test trip.',
        status: 'Published'
      })
    });
    assert.equal(capTripRes.status, 201);
    const { trip: capTrip } = (await capTripRes.json()) as {
      trip: { id: string; unlimitedCapacity: boolean; spotsLeft: number | null; registrationOpen: boolean };
    };
    assert.equal(capTrip.unlimitedCapacity, false);
    assert.equal(capTrip.spotsLeft, 2);
    assert.equal(capTrip.registrationOpen, true);

    // Pause registration
    const closeRegRes = await fetch(`${baseUrl}/admin/trips/${capTrip.id}/registration`, {
      method: 'PATCH',
      headers: authHeaders,
      body: JSON.stringify({ registrationOpen: false })
    });
    assert.equal(closeRegRes.status, 200);
    const closedAttemptRes = await fetch(`${baseUrl}/bookings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tripId: capTrip.id,
        customerName: 'Blocked User',
        phoneNumber: '+923001112233',
        email: 'blocked@example.com',
        numberOfParticipants: 1
      })
    });
    assert.equal(closedAttemptRes.status, 400);

    // Reopen registration, book 2 seats, then verify 3rd seat returns 409
    await fetch(`${baseUrl}/admin/trips/${capTrip.id}/registration`, {
      method: 'PATCH',
      headers: authHeaders,
      body: JSON.stringify({ registrationOpen: true })
    });
    const bookTwoRes = await fetch(`${baseUrl}/bookings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tripId: capTrip.id,
        customerName: 'Seat Filler',
        phoneNumber: '+923004445566',
        email: 'filler@example.com',
        numberOfParticipants: 2
      })
    });
    assert.equal(bookTwoRes.status, 201);
    const bookTwoData = (await bookTwoRes.json()) as { tripSpotsLeft: number | null };
    assert.equal(bookTwoData.tripSpotsLeft, 0);

    const overCapRes = await fetch(`${baseUrl}/bookings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tripId: capTrip.id,
        customerName: 'Extra User',
        phoneNumber: '+923007778899',
        email: 'extra@example.com',
        numberOfParticipants: 1
      })
    });
    assert.equal(overCapRes.status, 409);

    // Normal delete blocked (409), force=true deletes trip & its registrations cleanly
    const normalDelTripRes = await fetch(`${baseUrl}/admin/trips/${capTrip.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` }
    });
    assert.equal(normalDelTripRes.status, 409);

    const forceDelTripRes = await fetch(`${baseUrl}/admin/trips/${capTrip.id}?force=true`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` }
    });
    assert.equal(forceDelTripRes.status, 200);
    console.log('✓ Registration open/closed toggle, seat cap (409), and force-delete trip verified');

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
