import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import ExcelJS from 'exceljs';
import { createApp } from '../server/index.js';

const TINY_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

async function runTests() {
  const { app, db } = await createApp(':memory:');
  const server = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  const { port } = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${port}/api`;

  try {
    // 1. Admin Login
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

    // 2. Create Draft trip with all 7 field types, policies, payment instructions & activities
    const createTripRes = await fetch(`${baseUrl}/admin/trips`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        title: 'Concordia & K2 Base Camp Trek',
        destination: 'Baltoro Glacier',
        departureDate: '2027-07-01',
        returnDate: '2027-07-14',
        pricePerPerson: 165000,
        image: '/photos/hunza-autumn.jpg',
        description: 'High-altitude guided expedition to K2 Base Camp.',
        activities: ['Glacier Trekking', 'Base Camp Camping'],
        itinerary: [{ day: 1, title: 'Islamabad to Skardu', description: 'Flight or KKH drive.' }],
        receiptUploadEnabled: true,
        receiptUploadRequired: false,
        paymentInstructions: 'Transfer to Meezan Bank IBAN PK00MEZN000123456789',
        policies: [
          {
            id: 'pol-safety',
            title: 'High Altitude Safety Policy',
            content: 'Participants must follow expedition lead safety decisions.',
            required: true
          },
          {
            id: 'pol-photo',
            title: 'Media Consent',
            content: 'Optional permission for expedition photos.',
            required: false
          }
        ],
        customFields: [
          { id: 'f-short', label: 'Passport Number', type: 'short_text', required: true },
          { id: 'f-long', label: 'Trekking Background', type: 'long_text', required: false },
          {
            id: 'f-mc',
            label: 'Tent Preference',
            type: 'multiple_choice',
            required: true,
            options: ['Shared Tent', 'Single Tent']
          },
          {
            id: 'f-cb',
            label: 'Gear Needed',
            type: 'checkboxes',
            required: true,
            options: ['Crampons', 'Sleeping Bag', 'Trekking Poles']
          },
          {
            id: 'f-dd',
            label: 'Meal Preference',
            type: 'dropdown',
            required: true,
            options: ['Standard', 'Vegetarian']
          },
          { id: 'f-date', label: 'Date of Birth', type: 'date', required: true },
          { id: 'f-file', label: 'Passport Scan', type: 'file_upload', required: true }
        ],
        status: 'Draft'
      })
    });
    assert.equal(createTripRes.status, 201);
    const { trip: draftTrip } = (await createTripRes.json()) as {
      trip: { id: string; status: string; activeFormVersionNumber: number };
    };
    assert.equal(draftTrip.status, 'Draft');
    assert.equal(draftTrip.activeFormVersionNumber, 1);

    // Draft is hidden from public API
    const hiddenCheck = await fetch(`${baseUrl}/trips/${draftTrip.id}`);
    assert.equal(hiddenCheck.status, 404);
    console.log('✓ Draft trip created with 7 field types & hidden from public API');

    // 3. Publish trip
    const pubRes = await fetch(`${baseUrl}/admin/trips/${draftTrip.id}/status`, {
      method: 'PATCH',
      headers: authHeaders,
      body: JSON.stringify({ status: 'Published' })
    });
    assert.equal(pubRes.status, 200);

    const publicDetailRes = await fetch(`${baseUrl}/trips/${draftTrip.id}`);
    assert.equal(publicDetailRes.status, 200);
    const { trip: publicTrip } = (await publicDetailRes.json()) as {
      trip: { activeFormVersionNumber: number; unlimitedCapacity: boolean };
    };
    assert.equal(publicTrip.activeFormVersionNumber, 1);
    assert.equal(publicTrip.unlimitedCapacity, true);
    console.log('✓ Published trip visible with Form v1 and unlimited capacity');

    // 4. Registration validation: missing compulsory policy -> 400
    const missingPolicyRes = await fetch(`${baseUrl}/bookings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tripId: draftTrip.id,
        customerName: 'Amina Tariq',
        phoneNumber: '+92 300 4455667',
        email: 'amina@example.com',
        numberOfParticipants: 1,
        customAnswers: [
          { fieldId: 'f-short', label: 'Passport Number', value: 'AB123456' },
          { fieldId: 'f-mc', label: 'Tent Preference', value: 'Shared Tent' },
          { fieldId: 'f-cb', label: 'Gear Needed', value: ['Crampons'] },
          { fieldId: 'f-dd', label: 'Meal Preference', value: 'Standard' },
          { fieldId: 'f-date', label: 'Date of Birth', value: '1995-04-12' },
          {
            fieldId: 'f-file',
            label: 'Passport Scan',
            value: 'passport.png',
            file: { fileName: 'passport.png', mimeType: 'image/png', fileBase64: TINY_PNG_BASE64 }
          }
        ],
        policyAcknowledgements: [{ policyId: 'pol-safety', accepted: false }]
      })
    });
    assert.equal(missingPolicyRes.status, 400);
    console.log('✓ Compulsory policy acknowledgement enforced (400)');

    // 5. Valid registration (User 1) on Form v1 with receipt & idempotency key
    const idemKey = 'idem-e2e-user-1';
    const user1Payload = {
      tripId: draftTrip.id,
      customerName: 'Amina Tariq',
      phoneNumber: '+92 300 4455667',
      email: 'amina@example.com',
      numberOfParticipants: 2,
      idempotencyKey: idemKey,
      paymentReference: 'IBFT-998811',
      paymentReceipt: {
        fileName: 'receipt.png',
        mimeType: 'image/png',
        fileBase64: TINY_PNG_BASE64
      },
      customAnswers: [
        { fieldId: 'f-short', label: 'Passport Number', value: 'AB123456' },
        { fieldId: 'f-long', label: 'Trekking Background', value: 'Completed Fairy Meadows' },
        { fieldId: 'f-mc', label: 'Tent Preference', value: 'Shared Tent' },
        { fieldId: 'f-cb', label: 'Gear Needed', value: ['Crampons', 'Trekking Poles'] },
        { fieldId: 'f-dd', label: 'Meal Preference', value: 'Vegetarian' },
        { fieldId: 'f-date', label: 'Date of Birth', value: '1995-04-12' },
        {
          fieldId: 'f-file',
          label: 'Passport Scan',
          value: 'passport.png',
          file: { fileName: 'passport.png', mimeType: 'image/png', fileBase64: TINY_PNG_BASE64 }
        }
      ],
      policyAcknowledgements: [
        { policyId: 'pol-safety', accepted: true },
        { policyId: 'pol-photo', accepted: false }
      ]
    };

    const reg1Res = await fetch(`${baseUrl}/bookings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(user1Payload)
    });
    assert.equal(reg1Res.status, 201);
    const { booking: booking1 } = (await reg1Res.json()) as {
      booking: {
        id: string;
        bookingReference: string;
        bookingStatus: string;
        formVersionNumber: number;
        payment: { status: string };
        paymentReceiptUrl: string;
        uploadedFiles: Array<{ url: string }>;
      };
    };
    assert.equal(booking1.bookingStatus, 'Pending');
    assert.equal(booking1.payment.status, 'Unpaid');
    assert.equal(booking1.formVersionNumber, 1);
    assert.ok(booking1.paymentReceiptUrl);
    assert.equal(booking1.uploadedFiles.length, 1);

    // Duplicate submission with same idempotencyKey returns existing booking
    const dupRes = await fetch(`${baseUrl}/bookings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(user1Payload)
    });
    assert.equal(dupRes.status, 200);
    const dupData = (await dupRes.json()) as { deduplicated: boolean; booking: { id: string } };
    assert.equal(dupData.deduplicated, true);
    assert.equal(dupData.booking.id, booking1.id);
    console.log('✓ User 1 registered on Form v1 (Pending despite receipt) & idempotency prevented duplicate');

    // 6. Security check: unauthenticated file access blocked; Pending booking blocked from boarding pass
    const unauthFileRes = await fetch(`http://127.0.0.1:${port}${booking1.uploadedFiles[0].url}`);
    assert.equal(unauthFileRes.status, 401);

    const authFileRes = await fetch(`http://127.0.0.1:${port}${booking1.uploadedFiles[0].url}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    assert.equal(authFileRes.status, 200);

    const pendingBpAdminRes = await fetch(`${baseUrl}/admin/bookings/${booking1.id}/boarding-pass.pdf`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    assert.equal(pendingBpAdminRes.status, 400);

    const pendingBpTrackRes = await fetch(`${baseUrl}/bookings/track/boarding-pass`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bookingReference: booking1.bookingReference, contact: 'amina@example.com' })
    });
    assert.equal(pendingBpTrackRes.status, 403);
    console.log('✓ Protected uploads require admin auth (401) & Pending bookings cannot get boarding pass');

    // 7. Edit published trip form -> creates Form v2 and disables receipt upload
    const editTripRes = await fetch(`${baseUrl}/admin/trips/${draftTrip.id}`, {
      method: 'PUT',
      headers: authHeaders,
      body: JSON.stringify({
        receiptUploadEnabled: false,
        customFields: [
          { id: 'f-short', label: 'CNIC or Passport Number', type: 'short_text', required: true },
          { id: 'f-v2-new', label: 'Emergency Contact', type: 'short_text', required: true }
        ],
        policies: [
          {
            id: 'pol-safety',
            title: 'High Altitude Safety Policy',
            content: 'Updated safety rules.',
            required: true
          }
        ]
      })
    });
    assert.equal(editTripRes.status, 200);
    const { trip: updatedTrip } = (await editTripRes.json()) as {
      trip: { activeFormVersionNumber: number; receiptUploadEnabled: boolean };
    };
    assert.equal(updatedTrip.activeFormVersionNumber, 2);
    assert.equal(updatedTrip.receiptUploadEnabled, false);

    const versionsRes = await fetch(`${baseUrl}/admin/trips/${draftTrip.id}/form-versions`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    assert.equal(versionsRes.status, 200);
    const { versions } = (await versionsRes.json()) as {
      versions: Array<{ versionNumber: number; submissionCount: number }>;
    };
    assert.equal(versions.length, 2);
    console.log('✓ Editing published form created Form v2 while preserving Form v1');

    // 8. User 2 tries uploading receipt when disabled -> 400; then registers on Form v2
    const disabledReceiptRes = await fetch(`${baseUrl}/bookings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tripId: draftTrip.id,
        customerName: 'Bilal Raza',
        phoneNumber: '+92 321 1234567',
        email: 'bilal.v2@example.com',
        numberOfParticipants: 1,
        paymentReceipt: { fileName: 'r.png', mimeType: 'image/png', fileBase64: TINY_PNG_BASE64 },
        customAnswers: [
          { fieldId: 'f-short', label: 'CNIC or Passport Number', value: '35201-000' },
          { fieldId: 'f-v2-new', label: 'Emergency Contact', value: '03001112233' }
        ],
        policyAcknowledgements: [{ policyId: 'pol-safety', accepted: true }]
      })
    });
    assert.equal(disabledReceiptRes.status, 400);

    const reg2Res = await fetch(`${baseUrl}/bookings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tripId: draftTrip.id,
        customerName: 'Bilal Raza',
        phoneNumber: '+92 321 1234567',
        email: 'bilal.v2@example.com',
        numberOfParticipants: 1,
        customAnswers: [
          { fieldId: 'f-short', label: 'CNIC or Passport Number', value: '35201-000' },
          { fieldId: 'f-v2-new', label: 'Emergency Contact', value: '03001112233' }
        ],
        policyAcknowledgements: [{ policyId: 'pol-safety', accepted: true }]
      })
    });
    assert.equal(reg2Res.status, 201);
    const { booking: booking2 } = (await reg2Res.json()) as {
      booking: { id: string; bookingReference: string; formVersionNumber: number };
    };
    assert.equal(booking2.formVersionNumber, 2);

    // Verify User 1 still has Form v1 snapshot & 7 answers
    const fetchB1Res = await fetch(`${baseUrl}/admin/bookings/${booking1.id}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    const { booking: b1Fresh } = (await fetchB1Res.json()) as {
      booking: { formVersionNumber: number; formSnapshot: { fields: unknown[] }; customAnswers: unknown[] };
    };
    assert.equal(b1Fresh.formVersionNumber, 1);
    assert.equal(b1Fresh.formSnapshot.fields.length, 7);
    assert.equal(b1Fresh.customAnswers.length, 7);
    console.log('✓ User 2 bound to Form v2; User 1 historical Form v1 responses & snapshot intact');

    // 9. Internal note + Approve User 1 -> Confirmed + Boarding Pass PDF + Idempotent no duplicate email
    const noteRes = await fetch(`${baseUrl}/admin/bookings/${booking1.id}/notes`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ content: 'IBFT verified against Meezan statement.' })
    });
    assert.equal(noteRes.status, 201);

    const approveRes = await fetch(`${baseUrl}/admin/bookings/${booking1.id}/approve`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ note: 'Approved by test' })
    });
    assert.equal(approveRes.status, 200);
    const { booking: approvedB1 } = (await approveRes.json()) as {
      booking: {
        bookingStatus: string;
        boardingPassAvailable: boolean;
        confirmationEmailSentAt: string;
        internalNotes: unknown[];
        emailLogs: Array<{ template: string; attachmentName?: string }>;
      };
    };
    assert.equal(approvedB1.bookingStatus, 'Confirmed');
    assert.equal(approvedB1.boardingPassAvailable, true);
    assert.ok(approvedB1.confirmationEmailSentAt);
    assert.equal(approvedB1.internalNotes.length, 1);
    const confirmEmails = approvedB1.emailLogs.filter((l) => l.template === 'booking_confirmed');
    assert.equal(confirmEmails.length, 1);
    assert.ok(confirmEmails[0].attachmentName?.endsWith('.pdf'));

    // Second approve call must NOT send duplicate confirmation email
    const approveAgainRes = await fetch(`${baseUrl}/admin/bookings/${booking1.id}/approve`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({})
    });
    assert.equal(approveAgainRes.status, 200);
    const approveAgainData = (await approveAgainRes.json()) as {
      alreadyConfirmed: boolean;
      booking: { emailLogs: Array<{ template: string }> };
    };
    assert.equal(approveAgainData.alreadyConfirmed, true);
    assert.equal(
      approveAgainData.booking.emailLogs.filter((l) => l.template === 'booking_confirmed').length,
      1
    );

    // Download PDF from both admin & public track endpoint
    const adminPdfRes = await fetch(`${baseUrl}/admin/bookings/${booking1.id}/boarding-pass.pdf`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    assert.equal(adminPdfRes.status, 200);
    const pdfBytes = Buffer.from(await adminPdfRes.arrayBuffer());
    assert.equal(pdfBytes.subarray(0, 5).toString('ascii'), '%PDF-');
    assert.ok(pdfBytes.length > 1000);

    const trackPdfRes = await fetch(`${baseUrl}/bookings/track/boarding-pass`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bookingReference: booking1.bookingReference, contact: 'amina@example.com' })
    });
    assert.equal(trackPdfRes.status, 200);
    console.log('✓ Approval generated valid PDF boarding pass, sent 1 email with attachment, prevented duplicate email');

    // 10. Reject User 2 (requires reason)
    const rejectNoReasonRes = await fetch(`${baseUrl}/admin/bookings/${booking2.id}/reject`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ reason: '' })
    });
    assert.equal(rejectNoReasonRes.status, 400);

    const rejectRes = await fetch(`${baseUrl}/admin/bookings/${booking2.id}/reject`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ reason: 'Payment not received within deadline.' })
    });
    assert.equal(rejectRes.status, 200);
    const { booking: rejectedB2 } = (await rejectRes.json()) as {
      booking: {
        bookingStatus: string;
        rejectionReason: string;
        emailLogs: Array<{ template: string }>;
      };
    };
    assert.equal(rejectedB2.bookingStatus, 'Rejected');
    assert.equal(rejectedB2.rejectionReason, 'Payment not received within deadline.');
    assert.ok(rejectedB2.emailLogs.some((l) => l.template === 'booking_rejected'));

    // 11. Policy PDF upload, serving, validation, and compulsory acknowledgement
    const invalidPdfRes = await fetch(`${baseUrl}/admin/media`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        dataUrl: `data:application/pdf;base64,${Buffer.from('not-a-pdf').toString('base64')}`,
        filename: 'fake.pdf'
      })
    });
    assert.equal(invalidPdfRes.status, 400);

    const samplePdfBase64 = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n').toString('base64');
    const validPdfRes = await fetch(`${baseUrl}/admin/media`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        dataUrl: `data:application/pdf;base64,${samplePdfBase64}`,
        filename: 'trip-policies.pdf'
      })
    });
    assert.equal(validPdfRes.status, 201);
    const uploadedPdf = (await validPdfRes.json()) as {
      id: string;
      url: string;
      filename: string;
      mimeType: string;
    };
    assert.equal(uploadedPdf.mimeType, 'application/pdf');
    assert.equal(uploadedPdf.filename, 'trip-policies.pdf');
    assert.ok(uploadedPdf.url.startsWith('/api/media/'));

    const inlinePdfRes = await fetch(`http://127.0.0.1:${port}${uploadedPdf.url}`);
    assert.equal(inlinePdfRes.status, 200);
    assert.equal(inlinePdfRes.headers.get('content-type'), 'application/pdf');
    assert.ok(inlinePdfRes.headers.get('content-disposition')?.startsWith('inline;'));

    const downloadPdfRes = await fetch(`http://127.0.0.1:${port}${uploadedPdf.url}?download=1`);
    assert.equal(downloadPdfRes.status, 200);
    assert.ok(downloadPdfRes.headers.get('content-disposition')?.startsWith('attachment;'));

    const pdfTripRes = await fetch(`${baseUrl}/admin/trips`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        title: 'Nanga Parbat Base Camp PDF Policy Trip',
        destination: 'Fairy Meadows',
        departureDate: '2027-08-01',
        returnDate: '2027-08-06',
        pricePerPerson: 65000,
        image: '/photos/fairy-meadows.jpg',
        additionalImages: [
          '/photos/nanga-parbat.jpg',
          '/photos/fairy-meadows.jpg',
          '',
          '/photos/attabad-lake.jpg'
        ],
        description: 'Guided trek with PDF policy acknowledgement.',
        receiptUploadEnabled: false,
        policies: [
          {
            id: 'trip-policy-pdf',
            title: 'Trip Policies & Details',
            content: '',
            pdfUrl: uploadedPdf.url,
            pdfName: 'trip-policies.pdf',
            checkboxLabel: 'I have read the policy PDF and accept all terms.',
            required: true
          }
        ],
        status: 'Published'
      })
    });
    assert.equal(pdfTripRes.status, 201);
    const { trip: pdfTrip } = (await pdfTripRes.json()) as {
      trip: {
        id: string;
        image: string;
        additionalImages: string[];
        policies: Array<{ pdfUrl?: string; pdfName?: string; checkboxLabel?: string }>;
      };
    };
    assert.deepEqual(pdfTrip.additionalImages, ['/photos/nanga-parbat.jpg', '/photos/attabad-lake.jpg']);
    assert.equal(pdfTrip.policies[0]?.pdfUrl, uploadedPdf.url);
    assert.equal(pdfTrip.policies[0]?.pdfName, 'trip-policies.pdf');
    assert.equal(pdfTrip.policies[0]?.checkboxLabel, 'I have read the policy PDF and accept all terms.');

    const publicPdfTripRes = await fetch(`${baseUrl}/trips/${pdfTrip.id}`);
    assert.equal(publicPdfTripRes.status, 200);
    const { trip: publicPdfTrip } = (await publicPdfTripRes.json()) as {
      trip: {
        additionalImages: string[];
        policies: Array<{ pdfUrl?: string; pdfName?: string; checkboxLabel?: string }>;
      };
    };
    assert.deepEqual(publicPdfTrip.additionalImages, [
      '/photos/nanga-parbat.jpg',
      '/photos/attabad-lake.jpg'
    ]);
    assert.equal(publicPdfTrip.policies[0]?.pdfUrl, uploadedPdf.url);
    assert.equal(publicPdfTrip.policies[0]?.checkboxLabel, 'I have read the policy PDF and accept all terms.');

    const updatedCoverRes = await fetch(`${baseUrl}/admin/trips/${pdfTrip.id}`, {
      method: 'PUT',
      headers: authHeaders,
      body: JSON.stringify({
        image: '/photos/nanga-parbat.jpg',
        additionalImages: ['/photos/fairy-meadows.jpg', '/photos/skardu-kachura.jpg']
      })
    });
    assert.equal(updatedCoverRes.status, 200);
    const { trip: updatedCoverTrip } = (await updatedCoverRes.json()) as {
      trip: { image: string; additionalImages: string[] };
    };
    assert.equal(updatedCoverTrip.image, '/photos/nanga-parbat.jpg');
    assert.deepEqual(updatedCoverTrip.additionalImages, [
      '/photos/fairy-meadows.jpg',
      '/photos/skardu-kachura.jpg'
    ]);

    const unackedPdfBookingRes = await fetch(`${baseUrl}/bookings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tripId: pdfTrip.id,
        customerName: 'Zainab Khan',
        phoneNumber: '+92 301 9988776',
        email: 'zainab@example.com',
        numberOfParticipants: 1,
        policyAcknowledgements: [{ policyId: 'trip-policy-pdf', accepted: false }]
      })
    });
    assert.equal(unackedPdfBookingRes.status, 400);

    const ackedPdfBookingRes = await fetch(`${baseUrl}/bookings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tripId: pdfTrip.id,
        customerName: 'Zainab Khan',
        phoneNumber: '+92 301 9988776',
        email: 'zainab@example.com',
        numberOfParticipants: 1,
        policyAcknowledgements: [{ policyId: 'trip-policy-pdf', accepted: true }]
      })
    });
    assert.equal(ackedPdfBookingRes.status, 201);
    console.log('✓ Policy PDF upload, inline/download serving, and acknowledgement gate verified');

    // 12. Partial Draft auto-save & publish completeness check
    const partialDraftRes = await fetch(`${baseUrl}/admin/trips`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        title: 'WIP Auto-Saved Draft',
        status: 'Draft'
      })
    });
    assert.equal(partialDraftRes.status, 201);
    const { trip: partialDraft } = (await partialDraftRes.json()) as {
      trip: { id: string; status: string; title: string };
    };
    assert.equal(partialDraft.status, 'Draft');
    assert.equal(partialDraft.title, 'WIP Auto-Saved Draft');

    const incompletePubRes = await fetch(`${baseUrl}/admin/trips/${partialDraft.id}/status`, {
      method: 'PATCH',
      headers: authHeaders,
      body: JSON.stringify({ status: 'Published' })
    });
    assert.equal(incompletePubRes.status, 400);

    const completeDraftRes = await fetch(`${baseUrl}/admin/trips/${partialDraft.id}`, {
      method: 'PUT',
      headers: authHeaders,
      body: JSON.stringify({
        destination: 'Swat',
        departureDate: '2027-09-01',
        returnDate: '2027-09-04',
        pricePerPerson: 35000,
        image: '/photos/kumrat-valley.jpg',
        description: 'Completed draft expedition.',
        status: 'Published'
      })
    });
    assert.equal(completeDraftRes.status, 200);
    const { trip: publishedFromDraft } = (await completeDraftRes.json()) as {
      trip: { status: string };
    };
    assert.equal(publishedFromDraft.status, 'Published');
    console.log('✓ Partial Draft save, incomplete publish block (400), and completion verified');

    // 13. Early Bird & Group Discounts validation, server-side calculation & Excel export
    const invalidDiscountRes = await fetch(`${baseUrl}/admin/trips`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        title: 'Invalid Discount Trip',
        destination: 'Hunza',
        departureDate: '2027-10-01',
        returnDate: '2027-10-05',
        pricePerPerson: 50000,
        image: '/photos/hunza-autumn.jpg',
        description: 'Testing invalid discounts',
        status: 'Published',
        discounts: {
          group: { enabled: true, minParticipants: 1, type: 'percentage', value: 10 }
        }
      })
    });
    assert.equal(invalidDiscountRes.status, 400);

    const invalidPctRes = await fetch(`${baseUrl}/admin/trips`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        title: 'Invalid Percentage Trip',
        destination: 'Hunza',
        departureDate: '2027-10-01',
        returnDate: '2027-10-05',
        pricePerPerson: 50000,
        image: '/photos/hunza-autumn.jpg',
        description: 'Testing percentage > 100',
        status: 'Published',
        discounts: {
          earlyBird: { enabled: true, type: 'percentage', value: 150, validUntil: '2099-12-31' }
        }
      })
    });
    assert.equal(invalidPctRes.status, 400);

    const discountTripRes = await fetch(`${baseUrl}/admin/trips`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        title: 'Discounted Expedition Test',
        destination: 'Skardu',
        departureDate: '2027-10-10',
        returnDate: '2027-10-15',
        pricePerPerson: 50000,
        image: '/photos/skardu-kachura.jpg',
        description: 'Testing Early Bird and Group discounts.',
        status: 'Published',
        receiptUploadEnabled: false,
        discounts: {
          earlyBird: {
            enabled: true,
            type: 'fixed',
            value: 5000,
            validUntil: '2099-12-31',
            label: 'Early Bird Special'
          },
          group: {
            enabled: true,
            minParticipants: 3,
            type: 'percentage',
            value: 20,
            label: 'Squad 3+ Discount'
          },
          stackingMode: 'best'
        }
      })
    });
    assert.equal(discountTripRes.status, 201);
    const { trip: discountTrip } = (await discountTripRes.json()) as {
      trip: { id: string };
    };

    // Single traveler gets Early Bird (5000 off -> 45000)
    const ebSingleRes = await fetch(`${baseUrl}/bookings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tripId: discountTrip.id,
        customerName: 'Early Bird Solo',
        phoneNumber: '+92 300 1112233',
        email: 'eb.solo@example.com',
        numberOfParticipants: 1
      })
    });
    assert.equal(ebSingleRes.status, 201);
    const { booking: ebSingleBooking } = (await ebSingleRes.json()) as {
      booking: {
        bookingReference: string;
        totalBookingAmount: number;
        pricingBreakdown: {
          subtotal: number;
          totalDiscount: number;
          finalTotal: number;
          appliedDiscounts: Array<{ kind: string; label: string }>;
        };
      };
    };
    assert.equal(ebSingleBooking.totalBookingAmount, 45000);
    assert.equal(ebSingleBooking.pricingBreakdown.totalDiscount, 5000);
    assert.equal(ebSingleBooking.pricingBreakdown.appliedDiscounts[0]?.kind, 'early_bird');

    // 3 travelers under 'best' mode: Group 20% (10k/person = 30k) beats Early Bird (5k/person = 15k)
    const bestGroupRes = await fetch(`${baseUrl}/bookings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tripId: discountTrip.id,
        customerName: 'Best Mode Group',
        phoneNumber: '+92 300 2223344',
        email: 'best.group@example.com',
        numberOfParticipants: 3
      })
    });
    assert.equal(bestGroupRes.status, 201);
    const { booking: bestGroupBooking } = (await bestGroupRes.json()) as {
      booking: {
        totalBookingAmount: number;
        pricingBreakdown: {
          subtotal: number;
          totalDiscount: number;
          appliedDiscounts: Array<{ kind: string }>;
        };
      };
    };
    assert.equal(bestGroupBooking.pricingBreakdown.subtotal, 150000);
    assert.equal(bestGroupBooking.pricingBreakdown.totalDiscount, 30000);
    assert.equal(bestGroupBooking.totalBookingAmount, 120000);
    assert.equal(bestGroupBooking.pricingBreakdown.appliedDiscounts.length, 1);
    assert.equal(bestGroupBooking.pricingBreakdown.appliedDiscounts[0]?.kind, 'group');

    // Switch trip to 'stack' mode -> 3 travelers get both (15k + 30k = 45k off -> 105k)
    const stackUpdateRes = await fetch(`${baseUrl}/admin/trips/${discountTrip.id}`, {
      method: 'PUT',
      headers: authHeaders,
      body: JSON.stringify({
        discounts: {
          earlyBird: {
            enabled: true,
            type: 'fixed',
            value: 5000,
            validUntil: '2099-12-31',
            label: 'Early Bird Special'
          },
          group: {
            enabled: true,
            minParticipants: 3,
            type: 'percentage',
            value: 20,
            label: 'Squad 3+ Discount'
          },
          stackingMode: 'stack'
        }
      })
    });
    assert.equal(stackUpdateRes.status, 200);

    const stackGroupRes = await fetch(`${baseUrl}/bookings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tripId: discountTrip.id,
        customerName: 'Stacked Group',
        phoneNumber: '+92 300 3334455',
        email: 'stack.group@example.com',
        numberOfParticipants: 3
      })
    });
    assert.equal(stackGroupRes.status, 201);
    const { booking: stackGroupBooking } = (await stackGroupRes.json()) as {
      booking: {
        totalBookingAmount: number;
        pricingBreakdown: { totalDiscount: number; appliedDiscounts: Array<{ kind: string }> };
      };
    };
    assert.equal(stackGroupBooking.pricingBreakdown.totalDiscount, 45000);
    assert.equal(stackGroupBooking.totalBookingAmount, 105000);
    assert.equal(stackGroupBooking.pricingBreakdown.appliedDiscounts.length, 2);

    // Expired Early Bird cutoff does not apply to new single-seat booking
    const expiredUpdateRes = await fetch(`${baseUrl}/admin/trips/${discountTrip.id}`, {
      method: 'PUT',
      headers: authHeaders,
      body: JSON.stringify({
        discounts: {
          earlyBird: {
            enabled: true,
            type: 'fixed',
            value: 5000,
            validUntil: '2020-01-01',
            label: 'Early Bird Special'
          },
          group: {
            enabled: true,
            minParticipants: 3,
            type: 'percentage',
            value: 20,
            label: 'Squad 3+ Discount'
          },
          stackingMode: 'best'
        }
      })
    });
    assert.equal(expiredUpdateRes.status, 200);

    const expiredBookingRes = await fetch(`${baseUrl}/bookings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tripId: discountTrip.id,
        customerName: 'Full Price Solo',
        phoneNumber: '+92 300 4445566',
        email: 'full.solo@example.com',
        numberOfParticipants: 1
      })
    });
    assert.equal(expiredBookingRes.status, 201);
    const { booking: fullPriceBooking } = (await expiredBookingRes.json()) as {
      booking: { totalBookingAmount: number; pricingBreakdown: { totalDiscount: number } };
    };
    assert.equal(fullPriceBooking.totalBookingAmount, 50000);
    assert.equal(fullPriceBooking.pricingBreakdown.totalDiscount, 0);

    // Excel export includes Discount Applied column
    const discountXlsxRes = await fetch(
      `${baseUrl}/admin/bookings/export.xlsx?tripId=${encodeURIComponent(discountTrip.id)}&col=customer_name&col=discount_applied`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    assert.equal(discountXlsxRes.status, 200);
    const discountWb = new ExcelJS.Workbook();
    await discountWb.xlsx.load(Buffer.from(await discountXlsxRes.arrayBuffer()) as any);
    const discountSheet = discountWb.worksheets[0];
    assert.deepEqual(
      [discountSheet.getRow(1).getCell(1).value, discountSheet.getRow(1).getCell(2).value],
      ['Customer Name', 'Discount Applied']
    );
    const discountCellValues = [2, 3, 4, 5].map((r) => String(discountSheet.getRow(r).getCell(2).value || ''));
    assert.ok(discountCellValues.some((v) => v.includes('Early Bird Special')));
    assert.ok(discountCellValues.some((v) => v.includes('Squad 3+ Discount')));
    console.log('✓ Early Bird & Group discounts, stacking modes, expiry, and Excel export verified');

    // 14. Per-traveler details & custom form fields for multi-person group registration
    const perTravelerTripRes = await fetch(`${baseUrl}/admin/trips`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        title: 'Group Manifest Expedition',
        destination: 'Fairy Meadows',
        departureDate: '2027-11-01',
        returnDate: '2027-11-05',
        pricePerPerson: 40000,
        image: '/photos/fairy-meadows.jpg',
        description: 'Testing per-traveler group form fields.',
        status: 'Published',
        receiptUploadEnabled: false,
        customFields: [
          { id: 'cnic', label: 'CNIC Number', type: 'short_text', required: true },
          {
            id: 'gender',
            label: 'Gender',
            type: 'multiple_choice',
            required: true,
            options: ['Male', 'Female']
          }
        ],
        discounts: {
          group: { enabled: true, minParticipants: 3, type: 'fixed', value: 5000 }
        }
      })
    });
    assert.equal(perTravelerTripRes.status, 201);
    const { trip: perTravelerTrip } = (await perTravelerTripRes.json()) as {
      trip: { id: string };
    };

    // Mismatched participants array count returns 400
    const mismatchCountRes = await fetch(`${baseUrl}/bookings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tripId: perTravelerTrip.id,
        customerName: 'Lead One',
        phoneNumber: '+92 300 1110001',
        email: 'lead.one@example.com',
        numberOfParticipants: 3,
        participants: [
          {
            name: 'Lead One',
            phoneNumber: '+92 300 1110001',
            customAnswers: [
              { fieldId: 'cnic', label: 'CNIC Number', value: '35201-0000001-1' },
              { fieldId: 'gender', label: 'Gender', value: 'Male' }
            ]
          }
        ]
      })
    });
    assert.equal(mismatchCountRes.status, 400);

    // Missing required custom field for Traveler 2 returns 400
    const missingGuestFieldRes = await fetch(`${baseUrl}/bookings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tripId: perTravelerTrip.id,
        customerName: 'Lead One',
        phoneNumber: '+92 300 1110001',
        email: 'lead.one@example.com',
        numberOfParticipants: 3,
        participants: [
          {
            name: 'Lead One',
            phoneNumber: '+92 300 1110001',
            customAnswers: [
              { fieldId: 'cnic', label: 'CNIC Number', value: '35201-0000001-1' },
              { fieldId: 'gender', label: 'Gender', value: 'Male' }
            ]
          },
          {
            name: 'Guest Two',
            phoneNumber: '+92 300 1110002',
            customAnswers: [{ fieldId: 'gender', label: 'Gender', value: 'Female' }]
          },
          {
            name: 'Guest Three',
            phoneNumber: '+92 300 1110003',
            email: 'guest.three@example.com',
            customAnswers: [
              { fieldId: 'cnic', label: 'CNIC Number', value: '35201-0000003-3' },
              { fieldId: 'gender', label: 'Gender', value: 'Male' }
            ]
          }
        ]
      })
    });
    assert.equal(missingGuestFieldRes.status, 400);

    // Missing email for Traveler 2 returns 400
    const missingGuestEmailRes = await fetch(`${baseUrl}/bookings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tripId: perTravelerTrip.id,
        customerName: 'Lead One',
        phoneNumber: '+92 300 1110001',
        email: 'lead.one@example.com',
        numberOfParticipants: 2,
        participants: [
          {
            name: 'Lead One',
            phoneNumber: '+92 300 1110001',
            email: 'lead.one@example.com',
            customAnswers: [
              { fieldId: 'cnic', label: 'CNIC Number', value: '35201-0000001-1' },
              { fieldId: 'gender', label: 'Gender', value: 'Male' }
            ]
          },
          {
            name: 'Guest Two',
            phoneNumber: '+92 300 1110002',
            customAnswers: [
              { fieldId: 'cnic', label: 'CNIC Number', value: '35201-0000002-2' },
              { fieldId: 'gender', label: 'Gender', value: 'Female' }
            ]
          }
        ]
      })
    });
    assert.equal(missingGuestEmailRes.status, 400);

    // Valid 3-traveler registration stores all 3 travelers' individual details & answers
    const validGroupRes = await fetch(`${baseUrl}/bookings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tripId: perTravelerTrip.id,
        customerName: 'Lead One',
        phoneNumber: '+92 300 1110001',
        email: 'lead.one@example.com',
        numberOfParticipants: 3,
        participants: [
          {
            name: 'Lead One',
            phoneNumber: '+92 300 1110001',
            email: 'lead.one@example.com',
            customAnswers: [
              { fieldId: 'cnic', label: 'CNIC Number', value: '35201-0000001-1' },
              { fieldId: 'gender', label: 'Gender', value: 'Male' }
            ]
          },
          {
            name: 'Guest Two',
            phoneNumber: '+92 300 1110002',
            email: 'guest.two@example.com',
            customAnswers: [
              { fieldId: 'cnic', label: 'CNIC Number', value: '35201-0000002-2' },
              { fieldId: 'gender', label: 'Gender', value: 'Female' }
            ]
          },
          {
            name: 'Guest Three',
            phoneNumber: '+92 300 1110003',
            email: 'guest.three@example.com',
            customAnswers: [
              { fieldId: 'cnic', label: 'CNIC Number', value: '35201-0000003-3' },
              { fieldId: 'gender', label: 'Gender', value: 'Male' }
            ]
          }
        ]
      })
    });
    assert.equal(validGroupRes.status, 201);
    const { booking: validGroupBooking } = (await validGroupRes.json()) as {
      booking: {
        id: string;
        bookingReference: string;
        totalBookingAmount: number;
        participants: Array<{
          name: string;
          phoneNumber?: string;
          email?: string;
          customAnswers?: Array<{ fieldId: string; value: string }>;
        }>;
      };
    };
    assert.equal(validGroupBooking.totalBookingAmount, 105000); // 3 * (40000 - 5000)
    assert.equal(validGroupBooking.participants.length, 3);
    assert.equal(validGroupBooking.participants[1]?.name, 'Guest Two');
    assert.equal(validGroupBooking.participants[1]?.phoneNumber, '+92 300 1110002');
    assert.equal(
      validGroupBooking.participants[1]?.customAnswers?.find((a) => a.fieldId === 'cnic')?.value,
      '35201-0000002-2'
    );

    // Excel export emits 3 manifest rows (one per traveler) without double-counting totals
    const groupXlsxRes = await fetch(
      `${baseUrl}/admin/bookings/export.xlsx?tripId=${encodeURIComponent(perTravelerTrip.id)}&col=customer_name&col=phone&col=total_amount&col=custom:id:cnic`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    assert.equal(groupXlsxRes.status, 200);
    const groupWb = new ExcelJS.Workbook();
    await groupWb.xlsx.load(Buffer.from(await groupXlsxRes.arrayBuffer()) as any);
    const groupSheet = groupWb.worksheets[0];
    assert.equal(groupSheet.rowCount, 4); // 1 header + 3 travelers
    assert.equal(groupSheet.getRow(2).getCell(1).value, 'Lead One');
    assert.equal(groupSheet.getRow(2).getCell(3).value, 105000);
    assert.equal(groupSheet.getRow(2).getCell(4).value, '35201-0000001-1');
    assert.equal(groupSheet.getRow(3).getCell(1).value, 'Guest Two');
    assert.equal(groupSheet.getRow(3).getCell(2).value, '+92 300 1110002');
    assert.equal(groupSheet.getRow(3).getCell(3).value, '');
    assert.equal(groupSheet.getRow(3).getCell(4).value, '35201-0000002-2');
    assert.equal(groupSheet.getRow(4).getCell(1).value, 'Guest Three');
    assert.equal(groupSheet.getRow(4).getCell(4).value, '35201-0000003-3');

    // Approving 3-traveler group booking sends 3 individual confirmation emails with individual boarding passes
    const approveGroupRes = await fetch(
      `${baseUrl}/admin/bookings/${validGroupBooking.id}/approve`,
      {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ note: 'Group payment verified' })
      }
    );
    assert.equal(approveGroupRes.status, 200);
    const { booking: approvedGroupBooking } = (await approveGroupRes.json()) as {
      booking: {
        bookingStatus: string;
        emailLogs: Array<{
          template: string;
          recipientEmail: string;
          attachmentName?: string;
        }>;
      };
    };
    assert.equal(approvedGroupBooking.bookingStatus, 'Confirmed');
    const confirmedGroupLogs = approvedGroupBooking.emailLogs.filter(
      (l) => l.template === 'booking_confirmed'
    );
    assert.equal(confirmedGroupLogs.length, 3);
    assert.deepEqual(
      confirmedGroupLogs.map((l) => l.recipientEmail).sort(),
      ['guest.three@example.com', 'guest.two@example.com', 'lead.one@example.com']
    );
    const groupAttachments = confirmedGroupLogs.map((l) => l.attachmentName).sort();
    assert.deepEqual(
      groupAttachments,
      [
        `boarding-pass-${validGroupBooking.bookingReference}-traveler-2.pdf`,
        `boarding-pass-${validGroupBooking.bookingReference}-traveler-3.pdf`,
        `boarding-pass-${validGroupBooking.bookingReference}.pdf`
      ].sort()
    );

    // Re-approving does not send duplicate confirmation emails
    const reApproveGroupRes = await fetch(
      `${baseUrl}/admin/bookings/${validGroupBooking.id}/approve`,
      {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ note: 'Duplicate approval check' })
      }
    );
    assert.equal(reApproveGroupRes.status, 200);
    const { booking: reApprovedGroupBooking } = (await reApproveGroupRes.json()) as {
      booking: { emailLogs: Array<{ template: string }> };
    };
    assert.equal(
      reApprovedGroupBooking.emailLogs.filter((l) => l.template === 'booking_confirmed').length,
      3
    );

    // Traveler 2 can track their booking and get personalized matchedParticipant + boarding pass
    const guest2TrackRes = await fetch(`${baseUrl}/bookings/track`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        bookingReference: validGroupBooking.bookingReference,
        contact: 'guest.two@example.com'
      })
    });
    assert.equal(guest2TrackRes.status, 200);
    const guest2TrackData = (await guest2TrackRes.json()) as {
      matchedParticipant?: { index: number; total: number; name: string; email?: string };
    };
    assert.equal(guest2TrackData.matchedParticipant?.index, 1);
    assert.equal(guest2TrackData.matchedParticipant?.total, 3);
    assert.equal(guest2TrackData.matchedParticipant?.name, 'Guest Two');

    const guest2TrackPdfRes = await fetch(`${baseUrl}/bookings/track/boarding-pass`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        bookingReference: validGroupBooking.bookingReference,
        contact: 'guest.two@example.com'
      })
    });
    assert.equal(guest2TrackPdfRes.status, 200);
    const guest2PdfBytes = Buffer.from(await guest2TrackPdfRes.arrayBuffer());
    assert.equal(guest2PdfBytes.subarray(0, 5).toString('ascii'), '%PDF-');
    console.log('✓ Per-traveler group details validation, storage, individual confirmation emails/boarding passes & multi-row Excel export verified');

    // Archive trip
    const archiveRes = await fetch(`${baseUrl}/admin/trips/${draftTrip.id}/status`, {
      method: 'PATCH',
      headers: authHeaders,
      body: JSON.stringify({ status: 'Archived' })
    });
    assert.equal(archiveRes.status, 200);
    const archivedPublicRes = await fetch(`${baseUrl}/trips/${draftTrip.id}`);
    assert.equal(archivedPublicRes.status, 404);
    console.log('✓ Rejection workflow, rejection email, and trip archiving verified');

    console.log('\nAll E2E Dynamic Registration & Boarding Pass tests passed!');
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    db.close();
  }
}

runTests().catch((err) => {
  console.error('E2E Registration test failed:', err);
  process.exit(1);
});
