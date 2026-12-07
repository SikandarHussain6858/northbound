import { Router } from 'express';
import crypto from 'node:crypto';
import type { AppDatabase, DbExecutor } from '../db.js';
import { syncBookingToSheets } from '../services/sheetsSync.js';
import { sendBookingEmail } from '../services/emailService.js';
import type { BookingStatus, CustomAnswer } from '../../src/types/booking.js';
import {
  getLiveTripById,
  mapBookingRow,
  type BookingRow
} from '../mappers.js';
import {
  createRequireAdminAuth,
  type AuthenticatedRequest
} from '../middleware/auth.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const VALID_STATUSES: BookingStatus[] = ['Pending', 'Confirmed', 'Cancelled'];

class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function generateBookingReference(db: DbExecutor): Promise<string> {
  const year = new Date().getFullYear();
  for (let attempt = 0; attempt < 10; attempt++) {
    const suffix = Math.floor(1000 + Math.random() * 9000);
    const ref = `NB-${year}-${suffix}`;
    const existing = await db.get('SELECT 1 FROM bookings WHERE booking_reference = ?', ref);
    if (!existing) return ref;
  }
  return `NB-${year}-${Date.now().toString().slice(-5)}`;
}

export function createPublicBookingsRouter(db: AppDatabase): Router {
  const router = Router();

  router.post('/', async (req, res, next) => {
    try {
      const tripId = typeof req.body?.tripId === 'string' ? req.body.tripId.trim() : '';
      const customerName =
        typeof req.body?.customerName === 'string' ? req.body.customerName.trim() : '';
      const phoneNumber =
        typeof req.body?.phoneNumber === 'string' ? req.body.phoneNumber.trim() : '';
      const email = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
      const numberOfParticipants = Number(req.body?.numberOfParticipants);
      const specialRequests =
        typeof req.body?.specialRequests === 'string' ? req.body.specialRequests.trim() : '';
      const rawCustomAnswers = Array.isArray(req.body?.customAnswers)
        ? (req.body.customAnswers as CustomAnswer[])
        : [];

      if (!tripId) {
        throw new HttpError(400, 'Please select an expedition before submitting.');
      }
      if (customerName.length < 2) {
        throw new HttpError(400, 'Full name must be at least 2 characters.');
      }
      if (phoneNumber.length < 7) {
        throw new HttpError(400, 'Please enter a valid phone or WhatsApp number.');
      }
      if (!EMAIL_RE.test(email)) {
        throw new HttpError(400, 'Please enter a valid email address.');
      }
      if (!Number.isInteger(numberOfParticipants) || numberOfParticipants < 1 || numberOfParticipants > 12) {
        throw new HttpError(400, 'Number of guests must be an integer between 1 and 12.');
      }

      const answerMap = new Map<string, string | number | boolean>();
      for (const ans of rawCustomAnswers) {
        if (ans && typeof ans.fieldId === 'string') {
          answerMap.set(ans.fieldId, ans.value);
        }
      }

      const { bookingId, trip } = await db.transaction(async (tx) => {
        const trip = await getLiveTripById(tx, tripId);
        if (!trip || trip.status !== 'Published') {
          throw new HttpError(404, 'Selected expedition was not found or is no longer open.');
        }

        const formattedAnswers: CustomAnswer[] = [];
        for (const field of trip.customFields || []) {
          const val = answerMap.get(field.id);
          if (field.required) {
            if (field.type === 'checkbox') {
              if (!val) {
                throw new HttpError(400, `Please check and agree to: "${field.label}"`);
              }
            } else if (val === undefined || val === null || String(val).trim() === '') {
              throw new HttpError(400, `Please answer the required question: "${field.label}"`);
            }
          }
          formattedAnswers.push({
            fieldId: field.id,
            label: field.label,
            value: val !== undefined ? val : field.type === 'checkbox' ? false : 'Not answered'
          });
        }

        if (trip.spotsLeft <= 0) {
          throw new HttpError(409, 'This expedition is sold out.');
        }
        if (numberOfParticipants > trip.spotsLeft) {
          throw new HttpError(
            409,
            `Only ${trip.spotsLeft} seat(s) left for ${trip.title}. Please adjust your guest count.`
          );
        }

        const now = new Date().toISOString();
        const bookingId = `bkg-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
        const bookingReference = await generateBookingReference(tx);
        const totalBookingAmount = trip.pricePerPerson * numberOfParticipants;
        const formattedAmount = `PKR ${totalBookingAmount.toLocaleString('en-US')}`;

        const participants = [
          { name: customerName },
          ...Array.from({ length: Math.max(0, numberOfParticipants - 1) }).map((_, idx) => ({
            name: `Guest ${idx + 2} (${customerName} Group)`
          }))
        ];

        const payment = {
          status: 'Unpaid',
          amountReceived: 0,
          notes: 'Awaiting customer deposit verification'
        };

        await tx.run(
          `
          INSERT INTO bookings (
            id, booking_reference, trip_id, trip_title, customer_name, phone_number, email,
            number_of_participants, participants_json, total_booking_amount, formatted_amount,
            booking_date, booking_status, payment_json, special_requests, custom_answers_json,
            created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending', ?, ?, ?, ?, ?)
        `,
          bookingId,
          bookingReference,
          trip.id,
          trip.title,
          customerName,
          phoneNumber,
          email,
          numberOfParticipants,
          JSON.stringify(participants),
          totalBookingAmount,
          formattedAmount,
          now,
          JSON.stringify(payment),
          specialRequests || null,
          JSON.stringify(formattedAnswers),
          now,
          now
        );

        await tx.run(
          `
          INSERT INTO booking_audit_logs (booking_id, timestamp, action, actor, note)
          VALUES (?, ?, ?, ?, ?)
        `,
          bookingId,
          now,
          'Reservation Placed Online',
          'Customer',
          `Public website booking created for ${numberOfParticipants} seat(s)`
        );

        // Auto-upsert permanent customer record
        const normalizedEmail = email.trim().toLowerCase();
        const existingCustomer = await tx.get<{ id: string }>(
          'SELECT id FROM customers WHERE email = ?',
          normalizedEmail
        );

        if (existingCustomer) {
          await tx.run(
            `
            UPDATE customers
            SET full_name = ?, phone_number = ?, trips_count = trips_count + 1,
                last_trip_id = ?, last_trip_title = ?, updated_at = ?
            WHERE id = ?
          `,
            customerName,
            phoneNumber,
            trip.id,
            trip.title,
            now,
            existingCustomer.id
          );
        } else {
          await tx.run(
            `
            INSERT INTO customers (
              id, full_name, email, phone_number, source, marketing_opt_in,
              trips_count, last_trip_id, last_trip_title, tags_json, created_at, updated_at
            ) VALUES (?, ?, ?, ?, 'booking', 1, 1, ?, ?, '[]', ?, ?)
          `,
            `cust_${crypto.randomUUID().slice(0, 12)}`,
            customerName,
            normalizedEmail,
            phoneNumber,
            trip.id,
            trip.title,
            now,
            now
          );
        }

        return { bookingId, trip };
      });

      const createdRow = await db.get<BookingRow>('SELECT * FROM bookings WHERE id = ?', bookingId);
      const updatedTrip = await getLiveTripById(db, trip.id);

      const booking = await mapBookingRow(db, createdRow!);
      syncBookingToSheets('booking_created', booking);
      try {
        await sendBookingEmail(db, 'booking_pending', booking, trip);
      } catch {
        // Non-fatal: booking already committed
      }

      res.status(201).json({
        booking,
        tripSpotsLeft: updatedTrip?.spotsLeft ?? Math.max(0, trip.spotsLeft - numberOfParticipants)
      });
    } catch (err) {
      if (err instanceof HttpError) {
        res.status(err.status).json({ error: err.message });
        return;
      }
      next(err);
    }
  });

  router.post('/:bookingReference/payment-proof', async (req, res, next) => {
    try {
      const rawRef = Array.isArray(req.params.bookingReference)
        ? req.params.bookingReference[0]
        : req.params.bookingReference;
      const bookingReference = (rawRef || '').trim();
      const row = await db.get<BookingRow>(
        'SELECT * FROM bookings WHERE booking_reference = ?',
        bookingReference
      );

      if (!row) {
        res.status(404).json({ error: 'Booking reference not found.' });
        return;
      }

      const body = req.body ?? {};
      const paymentReference = typeof body.paymentReference === 'string' ? body.paymentReference.trim() : '';
      const mimeType = typeof body.mimeType === 'string' ? body.mimeType.trim().toLowerCase() : '';
      const fileBase64 = typeof body.fileBase64 === 'string' ? body.fileBase64.trim() : '';

      const allowedMimes: Record<string, string> = {
        'image/jpeg': 'jpg',
        'image/jpg': 'jpg',
        'image/png': 'png',
        'image/webp': 'webp',
        'application/pdf': 'pdf'
      };

      const ext = allowedMimes[mimeType];
      if (!ext) {
        res.status(400).json({ error: 'Invalid receipt file type. Allowed: JPG, PNG, WEBP, or PDF.' });
        return;
      }

      if (!fileBase64) {
        res.status(400).json({ error: 'Receipt file content is required.' });
        return;
      }

      const cleanBase64 = fileBase64.includes(',') ? fileBase64.split(',')[1] : fileBase64;
      const buffer = Buffer.from(cleanBase64, 'base64');
      if (buffer.length === 0 || buffer.length > 3 * 1024 * 1024) {
        res.status(400).json({ error: 'Receipt file must be between 1 byte and 3 MB.' });
        return;
      }

      const safeRef = bookingReference.replace(/[^A-Za-z0-9_-]/g, '');
      const filename = `${safeRef}-${Date.now()}.${ext}`;
      const now = new Date().toISOString();

      await db.run(
        `
        INSERT INTO media_files (id, bucket, filename, mime_type, data, size_bytes, created_at)
        VALUES (?, 'receipts', ?, ?, ?, ?, ?)
      `,
        filename,
        filename,
        mimeType === 'image/jpg' ? 'image/jpeg' : mimeType,
        buffer,
        buffer.length,
        now
      );

      const receiptUrl = `/api/admin/uploads/receipts/${filename}`;

      await db.run(
        'UPDATE bookings SET payment_receipt_url = ?, payment_reference = ? WHERE id = ?',
        receiptUrl,
        paymentReference || row.payment_reference || null,
        row.id
      );

      await db.run(
        `
        INSERT INTO booking_audit_logs (booking_id, timestamp, action, actor, note)
        VALUES (?, ?, ?, ?, ?)
      `,
        row.id,
        now,
        'Payment Proof Uploaded',
        row.customer_name,
        paymentReference ? `Transaction ID: ${paymentReference}` : 'Receipt uploaded by traveler'
      );

      const updated = await db.get<BookingRow>('SELECT * FROM bookings WHERE id = ?', row.id);
      res.json({ booking: await mapBookingRow(db, updated!) });
    } catch (err) {
      next(err);
    }
  });

  router.post('/track', async (req, res, next) => {
    try {
      const body = req.body ?? {};
      const bookingReference =
        typeof body.bookingReference === 'string' ? body.bookingReference.trim().toUpperCase() : '';
      const contact = typeof body.contact === 'string' ? body.contact.trim() : '';

      if (!bookingReference || !contact) {
        res.status(400).json({ error: 'Booking reference and email or phone number are required.' });
        return;
      }

      const row = await db.get<BookingRow>(
        'SELECT * FROM bookings WHERE UPPER(booking_reference) = ?',
        bookingReference
      );

      if (!row) {
        res.status(404).json({ error: 'No booking found matching that reference and email/phone.' });
        return;
      }

      const emailMatch = row.email.trim().toLowerCase() === contact.toLowerCase();
      const normalizePhoneDigits = (raw: string): string => {
        const digits = raw.replace(/\D/g, '');
        if (digits.startsWith('0') && digits.length >= 10) return `92${digits.slice(1)}`;
        return digits;
      };
      const rowDigits = normalizePhoneDigits(row.phone_number);
      const contactDigits = normalizePhoneDigits(contact);
      const phoneMatch =
        contactDigits.length >= 7 &&
        (rowDigits === contactDigits ||
          rowDigits.endsWith(contactDigits) ||
          contactDigits.endsWith(rowDigits));

      if (!emailMatch && !phoneMatch) {
        res.status(404).json({ error: 'No booking found matching that reference and email/phone.' });
        return;
      }

      const booking = await mapBookingRow(db, row);
      const trip = await getLiveTripById(db, booking.tripId);

      res.json({
        booking: {
          bookingReference: booking.bookingReference,
          tripId: booking.tripId,
          tripTitle: booking.tripTitle,
          customerName: booking.customerName,
          email: booking.email,
          phoneNumber: booking.phoneNumber,
          numberOfParticipants: booking.numberOfParticipants,
          totalBookingAmount: booking.totalBookingAmount,
          formattedAmount: booking.formattedAmount,
          bookingDate: booking.bookingDate,
          bookingStatus: booking.bookingStatus,
          payment: booking.payment,
          specialRequests: booking.specialRequests,
          customAnswers: booking.customAnswers
        },
        trip: trip
          ? {
              id: trip.id,
              title: trip.title,
              destination: trip.destination,
              location: trip.location,
              dates: trip.dates,
              departureDate: trip.departureDate,
              returnDate: trip.returnDate,
              duration: trip.duration,
              itinerary: trip.itinerary,
              instructions: trip.instructions,
              whatsappGroupLink:
                booking.bookingStatus === 'Confirmed' ? trip.whatsappGroupLink : undefined
            }
          : null
      });
    } catch (err) {
      next(err);
    }
  });

  return router;
}

export function createAdminBookingsRouter(db: AppDatabase): Router {
  const router = Router();
  const requireAdminAuth = createRequireAdminAuth(db);

  router.use(requireAdminAuth);

  router.get('/', async (req, res, next) => {
    try {
      const statusFilter = typeof req.query.status === 'string' ? req.query.status : 'All';
      const tripFilter = typeof req.query.tripId === 'string' ? req.query.tripId : 'All';
      const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';

      const conditions: string[] = [];
      const params: string[] = [];

      if (statusFilter && statusFilter !== 'All') {
        conditions.push('booking_status = ?');
        params.push(statusFilter);
      }
      if (tripFilter && tripFilter !== 'All') {
        conditions.push('trip_id = ?');
        params.push(tripFilter);
      }
      if (search) {
        conditions.push(
          '(LOWER(customer_name) LIKE ? OR LOWER(phone_number) LIKE ? OR LOWER(booking_reference) LIKE ? OR LOWER(email) LIKE ?)'
        );
        const pattern = `%${search}%`;
        params.push(pattern, pattern, pattern, pattern);
      }

      const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
      const rows = await db.all<BookingRow>(
        `SELECT * FROM bookings ${whereClause} ORDER BY booking_date DESC, created_at DESC`,
        ...params
      );

      const countsRow = await db.get<{
        total: number;
        pending: number;
        confirmed: number;
        cancelled: number;
      }>(
        `
        SELECT
          COUNT(*) AS total,
          COALESCE(SUM(CASE WHEN booking_status = 'Pending' THEN 1 ELSE 0 END), 0) AS pending,
          COALESCE(SUM(CASE WHEN booking_status = 'Confirmed' THEN 1 ELSE 0 END), 0) AS confirmed,
          COALESCE(SUM(CASE WHEN booking_status = 'Cancelled' THEN 1 ELSE 0 END), 0) AS cancelled
        FROM bookings
      `
      );

      const bookings = await Promise.all(rows.map((row) => mapBookingRow(db, row)));
      res.json({
        bookings,
        counts: {
          total: Number(countsRow?.total ?? 0),
          pending: Number(countsRow?.pending ?? 0),
          confirmed: Number(countsRow?.confirmed ?? 0),
          cancelled: Number(countsRow?.cancelled ?? 0)
        }
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/:id', async (req, res, next) => {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const row = await db.get<BookingRow>('SELECT * FROM bookings WHERE id = ?', id);

      if (!row) {
        res.status(404).json({ error: 'Booking not found.' });
        return;
      }

      res.json({ booking: await mapBookingRow(db, row) });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/:id/status', async (req: AuthenticatedRequest, res, next) => {
    try {
      const nextStatus = req.body?.status as BookingStatus;
      const note = typeof req.body?.note === 'string' ? req.body.note.trim() : '';

      if (!VALID_STATUSES.includes(nextStatus)) {
        throw new HttpError(400, 'Status must be Pending, Confirmed, or Cancelled.');
      }

      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const txResult = await db.transaction(async (tx) => {
        const existing = await tx.get<BookingRow>('SELECT * FROM bookings WHERE id = ?', id);

        if (!existing) {
          throw new HttpError(404, 'Booking not found.');
        }

        const previousStatus = existing.booking_status as BookingStatus;
        if (previousStatus === nextStatus) {
          return { unchanged: true as const, existing };
        }

        if (previousStatus === 'Cancelled' && nextStatus !== 'Cancelled') {
          const trip = await getLiveTripById(tx, existing.trip_id);
          if (!trip) {
            throw new HttpError(404, 'Associated trip not found.');
          }
          if (existing.number_of_participants > trip.spotsLeft) {
            throw new HttpError(
              409,
              `Cannot re-open booking: only ${trip.spotsLeft} seat(s) remain on ${trip.title}.`
            );
          }
        }

        const now = new Date().toISOString();
        await tx.run('UPDATE bookings SET booking_status = ?, updated_at = ? WHERE id = ?', nextStatus, now, existing.id);

        const actor = req.adminUser?.name || 'Admin';
        await tx.run(
          `
          INSERT INTO booking_audit_logs (booking_id, timestamp, action, actor, note)
          VALUES (?, ?, ?, ?, ?)
        `,
          existing.id,
          now,
          `Status changed to ${nextStatus}`,
          actor,
          note || `Updated from ${previousStatus} to ${nextStatus}`
        );

        return { unchanged: false as const, existingId: existing.id };
      });

      if (txResult.unchanged) {
        res.json({ booking: await mapBookingRow(db, txResult.existing) });
        return;
      }

      const updated = await db.get<BookingRow>('SELECT * FROM bookings WHERE id = ?', txResult.existingId);
      const updatedBooking = await mapBookingRow(db, updated!);
      syncBookingToSheets('booking_status_updated', updatedBooking);
      if (nextStatus === 'Confirmed') {
        const trip = await getLiveTripById(db, updatedBooking.tripId);
        try {
          await sendBookingEmail(db, 'booking_confirmed', updatedBooking, trip);
        } catch {
          // Non-fatal: status already committed
        }
      }

      res.json({ booking: updatedBooking });
    } catch (err) {
      if (err instanceof HttpError) {
        res.status(err.status).json({ error: err.message });
        return;
      }
      next(err);
    }
  });

  router.post('/:id/verify-payment', async (req: AuthenticatedRequest, res, next) => {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const existing = await db.get<BookingRow>('SELECT * FROM bookings WHERE id = ?', id);
      if (!existing) {
        res.status(404).json({ error: 'Booking not found.' });
        return;
      }

      const now = new Date().toISOString();
      const actor = req.adminUser?.email || 'admin';
      const payment = {
        status: 'Paid',
        method: 'Bank Transfer',
        amountReceived: existing.total_booking_amount,
        paymentDate: now,
        notes: existing.payment_reference ? `Verified ref: ${existing.payment_reference}` : 'Verified by admin'
      };

      await db.run(
        `
        UPDATE bookings
        SET booking_status = 'Confirmed',
            payment_json = ?,
            payment_verified_at = ?,
            payment_verified_by = ?
        WHERE id = ?
      `,
        JSON.stringify(payment),
        now,
        actor,
        existing.id
      );

      const recordedRow = await db.get<{ total: number }>(
        'SELECT COALESCE(SUM(amount), 0) AS total FROM payment_transactions WHERE booking_id = ?',
        existing.id
      );
      const remainingToRecord = existing.total_booking_amount - Number(recordedRow?.total ?? 0);
      if (remainingToRecord > 0) {
        await db.run(
          `
          INSERT INTO payment_transactions (
            id, booking_id, booking_reference, customer_name, trip_id, trip_title,
            amount, payment_date, payment_method, reference_number, notes, recorded_by, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `,
          `tx-${Date.now()}-${crypto.randomUUID().slice(0, 6)}`,
          existing.id,
          existing.booking_reference,
          existing.customer_name,
          existing.trip_id,
          existing.trip_title,
          remainingToRecord,
          now.split('T')[0],
          'Bank Transfer',
          existing.payment_reference ?? null,
          'Recorded automatically via 1-click Payment Verification',
          actor,
          now
        );
      }

      await db.run(
        `
        INSERT INTO booking_audit_logs (booking_id, timestamp, action, actor, note)
        VALUES (?, ?, ?, ?, ?)
      `,
        existing.id,
        now,
        'Payment Verified & Confirmed',
        actor,
        existing.payment_reference ? `Verified transaction ${existing.payment_reference}` : 'Payment verified'
      );

      const updated = await db.get<BookingRow>('SELECT * FROM bookings WHERE id = ?', existing.id);
      const updatedBooking = await mapBookingRow(db, updated!);
      syncBookingToSheets('booking_status_updated', updatedBooking);
      const trip = await getLiveTripById(db, updatedBooking.tripId);
      try {
        await sendBookingEmail(db, 'booking_confirmed', updatedBooking, trip);
      } catch {
        // Non-fatal: payment already committed
      }

      res.json({ booking: updatedBooking });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:id/resend-email', async (req, res, next) => {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const existing = await db.get<BookingRow>('SELECT * FROM bookings WHERE id = ?', id);
      if (!existing) {
        res.status(404).json({ error: 'Booking not found.' });
        return;
      }

      const booking = await mapBookingRow(db, existing);
      const trip = await getLiveTripById(db, booking.tripId);
      const template = booking.bookingStatus === 'Confirmed' ? 'booking_confirmed' : 'booking_pending';
      const result = await sendBookingEmail(db, template, booking, trip);
      res.json({ ok: true, template, ...result });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
