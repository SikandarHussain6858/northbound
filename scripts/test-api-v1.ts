import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { createApp } from '../server/index.js';

async function runTests() {
  const { app, db } = await createApp(':memory:');
  const server = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  const { port } = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${port}/api`;

  try {
    // 1. Health check
    const healthRes = await fetch(`${baseUrl}/health`);
    assert.equal(healthRes.status, 200);
    const health = (await healthRes.json()) as { status: string; trips: number; bookings: number };
    assert.equal(health.status, 'ok');
    assert.equal(health.trips, 4);
    assert.equal(health.bookings, 4);
    console.log('✓ GET /api/health');

    // 2. Public trips with live seat counts
    const tripsRes = await fetch(`${baseUrl}/trips`);
    assert.equal(tripsRes.status, 200);
    const { trips } = (await tripsRes.json()) as { trips: Array<{ id: string; spotsLeft: number; pricePerPerson: number }> };
    assert.equal(trips.length, 4);
    const hunza = trips.find((t) => t.id === 'hunza-autumn');
    assert.ok(hunza, 'hunza-autumn trip should exist');
    assert.equal(hunza.spotsLeft, 10);
    console.log('✓ GET /api/trips (4 seeded trips, accurate spotsLeft)');

    // 3. Reject missing required custom questionnaire field -> 400
    const invalidBookingRes = await fetch(`${baseUrl}/bookings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tripId: 'hunza-autumn',
        customerName: 'Test Explorer',
        phoneNumber: '+92 300 1112233',
        email: 'test@example.com',
        numberOfParticipants: 2,
        customAnswers: []
      })
    });
    assert.equal(invalidBookingRes.status, 400);
    console.log('✓ POST /api/bookings rejects missing required custom fields (400)');

    // 4. Reject overbooking -> 409
    const overbookRes = await fetch(`${baseUrl}/bookings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tripId: 'hunza-autumn',
        customerName: 'Big Group',
        phoneNumber: '+92 300 1112233',
        email: 'group@example.com',
        numberOfParticipants: 11,
        customAnswers: [
          { fieldId: 'cf-cnic', label: 'CNIC / Passport Number', value: '35201-1234567-1' },
          { fieldId: 'cf-emergency', label: 'Emergency Contact Person & Phone', value: 'Ali 03001234567' },
          { fieldId: 'cf-pickup', label: 'Preferred Islamabad Pickup Point', value: 'Centaurus Mall F-8' },
          { fieldId: 'cf-terms', label: 'I accept mountain expedition safety guidelines & rules', value: true }
        ]
      })
    });
    assert.equal(overbookRes.status, 409);
    console.log('✓ POST /api/bookings blocks overbooking (409)');

    // 5. Valid booking creation -> 201 and spotsLeft decrements
    const validRes = await fetch(`${baseUrl}/bookings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tripId: 'hunza-autumn',
        customerName: 'Sana Khan',
        phoneNumber: '+92 301 9988776',
        email: 'sana.khan@example.com',
        numberOfParticipants: 3,
        specialRequests: 'Vegetarian meal',
        customAnswers: [
          { fieldId: 'cf-cnic', label: 'CNIC / Passport Number', value: '61101-9988776-2' },
          { fieldId: 'cf-emergency', label: 'Emergency Contact Person & Phone', value: 'Mother 03005551122' },
          { fieldId: 'cf-pickup', label: 'Preferred Islamabad Pickup Point', value: 'Islamabad Airport (ISB)' },
          { fieldId: 'cf-terms', label: 'I accept mountain expedition safety guidelines & rules', value: true }
        ]
      })
    });
    assert.equal(validRes.status, 201);
    const createdPayload = (await validRes.json()) as {
      booking: { id: string; bookingReference: string; totalBookingAmount: number; bookingStatus: string };
      tripSpotsLeft: number;
    };
    assert.match(createdPayload.booking.bookingReference, /^NB-\d{4}-\d{4,}$/);
    assert.equal(createdPayload.booking.totalBookingAmount, 89000 * 3);
    assert.equal(createdPayload.booking.bookingStatus, 'Pending');
    assert.equal(createdPayload.tripSpotsLeft, 7);
    console.log(`✓ POST /api/bookings created ${createdPayload.booking.bookingReference} & updated spotsLeft to 7`);

    // 6. Admin guard -> 401 without token
    const unauthRes = await fetch(`${baseUrl}/admin/bookings`);
    assert.equal(unauthRes.status, 401);
    console.log('✓ GET /api/admin/bookings rejects unauthenticated requests (401)');

    // 7. Admin login -> invalid password 401, valid credentials 200
    const badLoginRes = await fetch(`${baseUrl}/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@northbound.pk', password: 'wrong' })
    });
    assert.equal(badLoginRes.status, 401);

    const loginRes = await fetch(`${baseUrl}/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@northbound.pk', password: 'admin' })
    });
    assert.equal(loginRes.status, 200);
    const { token } = (await loginRes.json()) as { token: string };
    assert.ok(token);
    console.log('✓ POST /api/admin/login authenticates valid admin & rejects invalid credentials');

    // 8. Admin bookings list includes newly created booking
    const adminBookingsRes = await fetch(`${baseUrl}/admin/bookings`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    assert.equal(adminBookingsRes.status, 200);
    const adminList = (await adminBookingsRes.json()) as {
      bookings: Array<{ id: string }>;
      counts: { total: number; pending: number; confirmed: number; cancelled: number };
    };
    assert.equal(adminList.counts.total, 5);
    assert.equal(adminList.counts.pending, 2);
    assert.ok(adminList.bookings.some((b) => b.id === createdPayload.booking.id));
    console.log('✓ GET /api/admin/bookings returns new booking & accurate counts');

    // 9. Admin confirms then cancels booking, releasing seats back to 10
    const confirmRes = await fetch(`${baseUrl}/admin/bookings/${createdPayload.booking.id}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ status: 'Confirmed', note: 'Verified via QA test' })
    });
    assert.equal(confirmRes.status, 200);
    const confirmed = (await confirmRes.json()) as { booking: { bookingStatus: string; auditTrail: unknown[] } };
    assert.equal(confirmed.booking.bookingStatus, 'Confirmed');
    assert.equal(confirmed.booking.auditTrail.length, 2);

    const cancelRes = await fetch(`${baseUrl}/admin/bookings/${createdPayload.booking.id}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ status: 'Cancelled', note: 'Testing seat release' })
    });
    assert.equal(cancelRes.status, 200);

    const tripAfterCancelRes = await fetch(`${baseUrl}/trips/hunza-autumn`);
    const tripAfterCancel = (await tripAfterCancelRes.json()) as { trip: { spotsLeft: number } };
    assert.equal(tripAfterCancel.trip.spotsLeft, 10);
    console.log('✓ PATCH /api/admin/bookings/:id/status updates auditTrail & releases cancelled seats');

    console.log('\nAll Version 1 API integration tests passed!');
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    db.close();
  }
}

runTests().catch((err) => {
  console.error('API test failed:', err);
  process.exit(1);
});
