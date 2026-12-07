import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { createApp } from '../server/index.js';

async function run(): Promise<void> {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'northbound-test-v2-'));
  const dbPath = path.join(tempDir, 'test.sqlite');
  const { app, db } = await createApp(dbPath);

  const server = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  const port = (server.address() as AddressInfo).port;
  const baseUrl = `http://127.0.0.1:${port}/api`;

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

    // 2. Create Draft trip (hidden publicly)
    const createRes = await fetch(`${baseUrl}/admin/trips`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        title: 'Naltar Valley Winter Escape',
        destination: 'Naltar',
        location: 'Gilgit-Baltistan',
        season: 'autumn-winter',
        dates: 'Dec 10 - Dec 15, 2026',
        departureDate: '2026-12-10',
        returnDate: '2026-12-15',
        duration: '5 Days / 4 Nights',
        pricePerPerson: 65000,
        totalSeats: 10,
        image: 'https://images.unsplash.com/photo-1519681393784-d120267933ba',
        description: 'Winter expedition to Naltar lakes and ski slopes.',
        status: 'Draft'
      })
    });
    assert.equal(createRes.status, 201);
    const createdData = (await createRes.json()) as { trip: { id: string; status: string } };
    const tripId = createdData.trip.id;
    assert.equal(createdData.trip.status, 'Draft');

    const publicHiddenRes = await fetch(`${baseUrl}/trips/${tripId}`);
    assert.equal(publicHiddenRes.status, 404);
    console.log('✓ Draft trip created and hidden from public API');

    // 3. Publish trip (visible publicly)
    const publishRes = await fetch(`${baseUrl}/admin/trips/${tripId}/status`, {
      method: 'PATCH',
      headers: authHeaders,
      body: JSON.stringify({ status: 'Published' })
    });
    assert.equal(publishRes.status, 200);
    const publicVisibleRes = await fetch(`${baseUrl}/trips/${tripId}`);
    assert.equal(publicVisibleRes.status, 200);
    console.log('✓ Published trip is visible on public API');

    // 4. Update customFields
    const updateRes = await fetch(`${baseUrl}/admin/trips/${tripId}`, {
      method: 'PUT',
      headers: authHeaders,
      body: JSON.stringify({
        customFields: [
          {
            id: 'cnic',
            label: 'CNIC Number',
            type: 'text',
            required: true
          }
        ]
      })
    });
    assert.equal(updateRes.status, 200);
    const updatedData = (await updateRes.json()) as { trip: { customFields: Array<{ id: string }> } };
    assert.equal(updatedData.trip.customFields.length, 1);
    console.log('✓ Updated trip customFields');

    // 5. Create booking with custom field
    const bookingRes = await fetch(`${baseUrl}/bookings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tripId,
        customerName: 'Ayesha Khan',
        phoneNumber: '+923001234567',
        email: 'ayesha@example.com',
        numberOfParticipants: 2,
        customAnswers: [{ fieldId: 'cnic', label: 'CNIC Number', value: '35202-1234567-1' }]
      })
    });
    assert.equal(bookingRes.status, 201);

    // 6. Download manifest CSV
    const csvRes = await fetch(`${baseUrl}/admin/trips/${tripId}/manifest.csv`, {
      headers: { Authorization: `Bearer ${loginData.token}` }
    });
    assert.equal(csvRes.status, 200);
    const csvText = await csvRes.text();
    assert.ok(csvText.includes('Booking Ref,Status,Customer Name'));
    assert.ok(csvText.includes('CNIC Number'));
    assert.ok(csvText.includes('Ayesha Khan'));
    assert.ok(csvText.includes('35202-1234567-1'));
    console.log('✓ Downloaded manifest CSV with dynamic customFields column');

    // 7. Block delete when active bookings exist
    const deleteRes = await fetch(`${baseUrl}/admin/trips/${tripId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${loginData.token}` }
    });
    assert.equal(deleteRes.status, 409);
    console.log('✓ Blocked deleting trip with active bookings (409)');

    console.log('\nAll Version 2 API integration tests passed!');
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
