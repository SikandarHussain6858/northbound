import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { createApp } from '../server/index.js';
import { signUnsubscribeToken } from '../server/services/emailTemplates.js';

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

    // 6. Campaign preview renders deep link, WhatsApp share link & escapes HTML
    const previewRes = await fetch(`${baseUrl}/admin/campaigns/preview`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        templateType: 'last_call',
        tripId: trip.id,
        segment: 'newsletter',
        customMessage: '<script>alert("xss")</script> Grab the last seat!'
      })
    });
    assert.equal(previewRes.status, 200);
    const previewData = (await previewRes.json()) as {
      html: string;
      subject: string;
      recipientsCount: number;
    };
    assert.ok(previewData.html.includes(`/?trip=${trip.id}`));
    assert.ok(previewData.html.includes('wa.me/'));
    assert.ok(!previewData.html.includes('<script>alert'));
    assert.ok(previewData.html.includes('&lt;script&gt;'));
    assert.equal(previewData.recipientsCount, 1);
    console.log('✓ POST /api/admin/campaigns/preview renders deep link, WhatsApp CTA & escapes HTML');

    // 7. Test send succeeds without creating a campaign history row
    const historyBeforeRes = await fetch(`${baseUrl}/admin/campaigns`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    assert.equal(historyBeforeRes.status, 200);
    const historyBefore = ((await historyBeforeRes.json()) as { campaigns: unknown[] }).campaigns.length;

    const testRes = await fetch(`${baseUrl}/admin/campaigns/test`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        templateType: 'custom_announcement',
        subject: 'Winter Dispatch',
        headline: 'Winter Routes Ready',
        customMessage: 'Test message body',
        testEmail: 'qa@northbound.pk'
      })
    });
    assert.equal(testRes.status, 200);
    const testData = (await testRes.json()) as { ok: boolean; to: string };
    assert.equal(testData.ok, true);
    assert.equal(testData.to, 'qa@northbound.pk');

    const historyAfterTestRes = await fetch(`${baseUrl}/admin/campaigns`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    const historyAfterTest = ((await historyAfterTestRes.json()) as { campaigns: unknown[] }).campaigns.length;
    assert.equal(historyAfterTest, historyBefore);
    console.log('✓ POST /api/admin/campaigns/test delivers without logging broadcast history');

    // 8. Segmented send logs to campaign history
    const sendRes = await fetch(`${baseUrl}/admin/campaigns/send`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        templateType: 'trip_launch',
        tripId: trip.id,
        segment: 'newsletter',
        customMessage: 'Newsletter-only early access!'
      })
    });
    assert.equal(sendRes.status, 200);
    const sendData = (await sendRes.json()) as { ok: boolean; sentCount: number; recipientsCount: number };
    assert.equal(sendData.ok, true);
    assert.equal(sendData.recipientsCount, 1);
    assert.equal(sendData.sentCount, 1);

    const historyAfterSendRes = await fetch(`${baseUrl}/admin/campaigns`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    const historyAfterSend = ((await historyAfterSendRes.json()) as { campaigns: unknown[] }).campaigns.length;
    assert.equal(historyAfterSend, historyBefore + 1);
    console.log('✓ POST /api/admin/campaigns/send targets segment & records campaign history');

    // 9. One-click unsubscribe opts out contact & resubscribe restores opt-in
    const unsubToken = signUnsubscribeToken('newsletter.fan@example.com');
    const unsubRes = await fetch(`${baseUrl}/unsubscribe?token=${encodeURIComponent(unsubToken)}`);
    assert.equal(unsubRes.status, 200);

    const afterUnsubPreview = await fetch(`${baseUrl}/admin/campaigns/preview`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        templateType: 'trip_launch',
        tripId: trip.id,
        segment: 'newsletter'
      })
    });
    const afterUnsubData = (await afterUnsubPreview.json()) as { recipientsCount: number };
    assert.equal(afterUnsubData.recipientsCount, 0);

    const resubRes = await fetch(`${baseUrl}/unsubscribe/resubscribe?token=${encodeURIComponent(unsubToken)}`, {
      method: 'POST'
    });
    assert.equal(resubRes.status, 200);

    const afterResubPreview = await fetch(`${baseUrl}/admin/campaigns/preview`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        templateType: 'trip_launch',
        tripId: trip.id,
        segment: 'newsletter'
      })
    });
    const afterResubData = (await afterResubPreview.json()) as { recipientsCount: number };
    assert.equal(afterResubData.recipientsCount, 1);
    console.log('✓ GET /api/unsubscribe & POST /api/unsubscribe/resubscribe verified');

    // 10. Custom email mode validation, personalization, and dispatch
    const customInvalidRes = await fetch(`${baseUrl}/admin/campaigns/send`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        templateType: 'custom_email',
        segment: 'newsletter'
      })
    });
    assert.equal(customInvalidRes.status, 400);

    const customPreviewRes = await fetch(`${baseUrl}/admin/campaigns/preview`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        templateType: 'custom_email',
        segment: 'newsletter',
        subject: 'Hello {{name}}',
        customMessage: 'Hi {{name}}, custom note <script>x</script>'
      })
    });
    assert.equal(customPreviewRes.status, 200);
    const customPreviewData = (await customPreviewRes.json()) as {
      subject: string;
      html: string;
      text: string;
      recipientsCount: number;
    };
    assert.equal(customPreviewData.subject, 'Hello Explorer');
    assert.ok(customPreviewData.html.includes('Hi Explorer, custom note &lt;script&gt;x&lt;/script&gt;'));
    assert.ok(!customPreviewData.html.includes('Assalam-o-Alaikum <strong>'));
    assert.ok(!customPreviewData.text.includes('Assalam-o-Alaikum'));
    assert.ok(!customPreviewData.html.includes('<h1'));
    assert.ok(!customPreviewData.html.includes('Explore Northbound'));
    assert.equal(customPreviewData.recipientsCount, 1);

    const customSendRes = await fetch(`${baseUrl}/admin/campaigns/send`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        templateType: 'custom_email',
        segment: 'newsletter',
        subject: 'Custom Update for {{name}}',
        customMessage: 'Direct custom message to our newsletter subscribers.'
      })
    });
    assert.equal(customSendRes.status, 200);
    const customSendData = (await customSendRes.json()) as { ok: boolean; sentCount: number };
    assert.equal(customSendData.ok, true);
    assert.equal(customSendData.sentCount, 1);

    const historyAfterCustomRes = await fetch(`${baseUrl}/admin/campaigns`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    const historyAfterCustom = ((await historyAfterCustomRes.json()) as { campaigns: Array<{ templateType: string }> }).campaigns;
    assert.equal(historyAfterCustom.length, historyBefore + 2);
    assert.equal(historyAfterCustom[0].templateType, 'custom_email');
    console.log('✓ custom_email validation, {{name}} personalization, and dispatch verified');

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
