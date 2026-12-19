import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { createApp } from '../server/index.js';

async function run(): Promise<void> {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'northbound-test-v3-'));
  const dbPath = path.join(tempDir, 'test.sqlite');
  const { app, db } = await createApp(dbPath);

  const server = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  const port = (server.address() as AddressInfo).port;
  const baseUrl = `http://127.0.0.1:${port}/api`;

  let uploadedFilename = '';

  try {
    // 1. Login as admin
    const loginRes = await fetch(`${baseUrl}/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'admin@northbound.pk',
        password: 'admin'
      })
    });
    assert.equal(loginRes.status, 200);
    const loginData = (await loginRes.json()) as { token: string };
    const authHeaders = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${loginData.token}`
    };

    // 2. Get a published trip
    const tripsRes = await fetch(`${baseUrl}/trips`);
    assert.equal(tripsRes.status, 200);
    const tripsData = (await tripsRes.json()) as {
      trips: Array<{ id: string; customFields?: Array<{ id: string; label: string; required: boolean; type: string; options?: string[] }> }>;
    };
    const trip = tripsData.trips[0];
    const tripId = trip.id;

    // 3. Create a booking
    const customAnswers = (trip.customFields || [])
      .filter((f) => f.required)
      .map((f) => ({
        fieldId: f.id,
        label: f.label,
        value: f.type === 'select' && f.options?.length ? f.options[0] : f.type === 'checkbox' ? true : 'Test Value'
      }));

    const bookingRes = await fetch(`${baseUrl}/bookings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tripId,
        customerName: 'Bilal Ahmed',
        phoneNumber: '03001234567',
        email: 'bilal@example.com',
        numberOfParticipants: 1,
        customAnswers
      })
    });
    assert.equal(bookingRes.status, 201);
    const bookingData = (await bookingRes.json()) as { booking: { id: string; bookingReference: string } };
    const { id: bookingId, bookingReference } = bookingData.booking;

    // 4. Reject invalid MIME type (400)
    const badMimeRes = await fetch(`${baseUrl}/bookings/${bookingReference}/payment-proof`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fileName: 'malware.exe',
        mimeType: 'application/x-msdownload',
        fileBase64: Buffer.from('test').toString('base64')
      })
    });
    assert.equal(badMimeRes.status, 400);

    const pdfReceiptRes = await fetch(`${baseUrl}/bookings/${bookingReference}/payment-proof`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fileName: 'receipt.pdf',
        mimeType: 'application/pdf',
        fileBase64: Buffer.from('%PDF-1.4').toString('base64')
      })
    });
    assert.equal(pdfReceiptRes.status, 400);
    console.log('✓ Rejected invalid & PDF receipt MIME types (400)');

    // 5. Reject oversized receipt (> 5MB) (400)
    const bigBuffer = Buffer.alloc(5 * 1024 * 1024 + 100, 1);
    const oversizedRes = await fetch(`${baseUrl}/bookings/${bookingReference}/payment-proof`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fileName: 'big.png',
        mimeType: 'image/png',
        fileBase64: bigBuffer.toString('base64')
      })
    });
    assert.equal(oversizedRes.status, 400);
    console.log('✓ Rejected oversized receipt > 5MB (400)');

    // 6. Accept valid receipt (200)
    const validRes = await fetch(`${baseUrl}/bookings/${bookingReference}/payment-proof`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        paymentReference: 'IBFT-998877',
        fileName: 'receipt.png',
        mimeType: 'image/png',
        fileBase64: Buffer.from('fake-png-data').toString('base64')
      })
    });
    assert.equal(validRes.status, 200);
    const validData = (await validRes.json()) as {
      booking: { paymentReceiptUrl?: string; paymentReference?: string };
    };
    assert.ok(validData.booking.paymentReceiptUrl);
    assert.equal(validData.booking.paymentReference, 'IBFT-998877');
    uploadedFilename = path.basename(validData.booking.paymentReceiptUrl);
    console.log('✓ Accepted valid payment proof receipt (200)');

    // 7. 1-click Verify Payment & Confirm updates status + payment + writes email_logs
    const verifyRes = await fetch(`${baseUrl}/admin/bookings/${bookingId}/verify-payment`, {
      method: 'POST',
      headers: authHeaders
    });
    assert.equal(verifyRes.status, 200);
    const verifyData = (await verifyRes.json()) as {
      booking: { bookingStatus: string; payment: { status: string }; paymentVerifiedBy?: string };
    };
    assert.equal(verifyData.booking.bookingStatus, 'Confirmed');
    assert.equal(verifyData.booking.payment.status, 'Paid');
    assert.equal(verifyData.booking.paymentVerifiedBy, 'admin@northbound.pk');

    // Allow non-blocking email log insert to complete
    await new Promise((r) => setTimeout(r, 50));
    const emailLogs = await db.all<{ template: string; status: string }>(
      'SELECT template, status FROM email_logs WHERE booking_id = ?',
      bookingId
    );
    assert.ok(emailLogs.some((l) => l.template === 'booking_confirmed'));
    console.log('✓ 1-click Verify Payment & Confirm updated status, payment & email_logs');

    // 8. GET /api/admin/trips/:id/confirmed-phones returns formatted Pakistani numbers
    const phonesRes = await fetch(`${baseUrl}/admin/trips/${tripId}/confirmed-phones`, {
      headers: { Authorization: `Bearer ${loginData.token}` }
    });
    assert.equal(phonesRes.status, 200);
    const phonesData = (await phonesRes.json()) as { count: number; phones: string[] };
    assert.ok(phonesData.phones.includes('+923001234567'));
    console.log('✓ GET /api/admin/trips/:id/confirmed-phones returned formatted Pakistani numbers');

    // 9. POST /api/admin/media -> GET /api/media/:id serves uploaded image from DB
    const mediaUploadRes = await fetch(`${baseUrl}/admin/media`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        dataUrl: `data:image/png;base64,${Buffer.from('fake-png-data').toString('base64')}`,
        filename: 'trip-cover.png'
      })
    });
    assert.equal(mediaUploadRes.status, 201);
    const mediaData = (await mediaUploadRes.json()) as { id: string; url: string };
    assert.ok(mediaData.url.startsWith('/api/media/'));
    const mediaGetRes = await fetch(`http://127.0.0.1:${port}${mediaData.url}`);
    assert.equal(mediaGetRes.status, 200);
    assert.equal(mediaGetRes.headers.get('content-type'), 'image/png');
    console.log('✓ POST /api/admin/media & GET /api/media/:id served image from DB');

    // 10. Past Trips CRUD (/api/admin/past-trips -> /api/past-trips)
    const createPastRes = await fetch(`${baseUrl}/admin/past-trips`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        title: 'Skardu Winter Expedition',
        location: 'Skardu, Baltistan',
        dateLabel: 'Jan 2026',
        summary: 'Frozen lakes and snow-covered valleys.',
        coverImage: mediaData.url,
        galleryImages: [mediaData.url],
        reelUrl: 'https://www.instagram.com/reel/C123456789/',
        participantsCount: 12
      })
    });
    assert.equal(createPastRes.status, 201);
    const createdPast = (await createPastRes.json()) as { pastTrip: { id: string; title: string } };
    const publicPastRes = await fetch(`${baseUrl}/past-trips`);
    assert.equal(publicPastRes.status, 200);
    const publicPastData = (await publicPastRes.json()) as { pastTrips: Array<{ id: string }> };
    assert.ok(publicPastData.pastTrips.some((p) => p.id === createdPast.pastTrip.id));
    const delPastRes = await fetch(`${baseUrl}/admin/past-trips/${createdPast.pastTrip.id}`, {
      method: 'DELETE',
      headers: authHeaders
    });
    assert.equal(delPastRes.status, 200);
    console.log('✓ Past Trips CRUD (/api/admin/past-trips -> /api/past-trips)');

    console.log('\nAll Version 3 API integration tests passed!');
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    db.close();
    try {
      fs.rmSync(tempDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
    } catch {
      // Ignore transient Windows file lock on temp dir cleanup
    }
    if (uploadedFilename) {
      const uploadedPath = path.resolve(process.cwd(), 'server', 'uploads', 'receipts', uploadedFilename);
      if (fs.existsSync(uploadedPath)) {
        fs.unlinkSync(uploadedPath);
      }
    }
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
