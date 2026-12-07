import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { createApp } from '../server/index.js';

async function run(): Promise<void> {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'northbound-test-v4-'));
  const dbPath = path.join(tempDir, 'test.sqlite');
  const { app, db } = await createApp(dbPath);

  const server = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  const port = (server.address() as AddressInfo).port;
  const baseUrl = `http://127.0.0.1:${port}/api`;

  try {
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

    const tripsRes = await fetch(`${baseUrl}/trips`);
    const { trips } = (await tripsRes.json()) as {
      trips: Array<{ id: string; customFields?: Array<{ id: string; label: string; required: boolean; type: string; options?: string[] }> }>;
    };
    const trip = trips[0];
    const customAnswers = (trip.customFields || [])
      .filter((f) => f.required)
      .map((f) => ({
        fieldId: f.id,
        label: f.label,
        value: f.type === 'select' && f.options?.length ? f.options[0] : f.type === 'checkbox' ? true : 'Test'
      }));

    // 1. Booking upserts customer & increments trips_count on repeat booking
    for (let i = 0; i < 2; i++) {
      const bRes = await fetch(`${baseUrl}/bookings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tripId: trip.id,
          customerName: 'Zainab Tariq V4',
          phoneNumber: '+923001112233',
          email: 'zainab.tariq.v4@example.com',
          numberOfParticipants: 1,
          customAnswers
        })
      });
      assert.equal(bRes.status, 201);
    }

    const custRes = await fetch(`${baseUrl}/admin/customers?segment=travelers&search=zainab.tariq.v4`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    assert.equal(custRes.status, 200);
    const custData = (await custRes.json()) as { customers: Array<{ email: string; tripsCount: number }> };
    assert.equal(custData.customers.length, 1);
    assert.equal(custData.customers[0].tripsCount, 2);
    console.log('✓ Booking upserts customer & increments trips_count on repeat booking');

    // 2. POST /api/subscribers saves & deduplicates email
    const sub1 = await fetch(`${baseUrl}/subscribers`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'newsletter.fan@example.com' })
    });
    assert.equal(sub1.status, 201);

    const sub2 = await fetch(`${baseUrl}/subscribers`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'newsletter.fan@example.com' })
    });
    assert.equal(sub2.status, 200);
    const sub2Data = (await sub2.json()) as { deduplicated: boolean };
    assert.equal(sub2Data.deduplicated, true);
    console.log('✓ POST /api/subscribers saves & deduplicates email');

    // 3. GET /api/admin/customers filters accurately
    const nlRes = await fetch(`${baseUrl}/admin/customers?segment=newsletter`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    assert.equal(nlRes.status, 200);
    const nlData = (await nlRes.json()) as { customers: Array<{ email: string }> };
    assert.ok(nlData.customers.some((c) => c.email === 'newsletter.fan@example.com'));
    assert.ok(!nlData.customers.some((c) => c.email === 'zainab@example.com'));
    console.log('✓ GET /api/admin/customers filters accurately');

    // 4. Export CSV returns valid broadcast rows
    const csvRes = await fetch(`${baseUrl}/admin/customers/broadcast.csv?segment=travelers`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    assert.equal(csvRes.status, 200);
    const csvText = await csvRes.text();
    assert.ok(csvText.includes('Full Name,Phone Number,Email'));
    assert.ok(csvText.includes('Zainab Tariq'));
    assert.ok(csvText.includes('+923001112233'));
    console.log('✓ Export CSV returns valid WhatsApp broadcast rows');

    // 5. Campaign endpoint sends to opted-in audience
    const campRes = await fetch(`${baseUrl}/admin/campaigns/trip-launch`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ tripId: trip.id })
    });
    assert.equal(campRes.status, 200);
    const campData = (await campRes.json()) as { ok: boolean; sentCount: number };
    assert.equal(campData.ok, true);
    assert.ok(campData.sentCount >= 2);
    console.log('✓ POST /api/admin/campaigns/trip-launch sent to opted-in audience');

    console.log('\nAll Version 4 API integration tests passed!');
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
