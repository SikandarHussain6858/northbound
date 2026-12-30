import { Router } from 'express';
import crypto from 'node:crypto';
import type { AppDatabase, DbExecutor } from '../db.js';
import { syncBookingToSheets } from '../services/sheetsSync.js';
import { sendBookingEmail } from '../services/emailService.js';
import { getOrCreateBoardingPassPdf } from '../services/boardingPassService.js';
import {
  buildRegistrationsWorkbookBuffer,
  ExcelColumnSelectionError,
  parseSelectedColumnsQuery
} from '../services/excelExportService.js';
import type {
  Booking,
  BookingFormSnapshot,
  BookingStatus,
  BookingUploadedFile,
  CustomAnswer,
  Participant,
  PolicyAcknowledgement
} from '../../src/types/booking.js';
import type { Trip, TripCustomField } from '../../src/types/trip.js';
import { calculateTripPricing } from '../../src/types/pricing.js';
import {
  getLatestPublishedFormVersion,
  getLiveTripById,
  mapBookingRow,
  mapTripRow,
  type BookingRow,
  type TripRow
} from '../mappers.js';
import {
  createRequireAdminAuth,
  type AuthenticatedRequest
} from '../middleware/auth.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const VALID_STATUSES: BookingStatus[] = ['Pending', 'Confirmed', 'Rejected', 'Cancelled'];

const ALLOWED_UPLOAD_MIMES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'application/pdf': 'pdf'
};

const ALLOWED_RECEIPT_MIMES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp'
};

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

function parseFileUploadPayload(
  raw: unknown,
  label: string,
  imageOnly = false
): { fileName: string; mimeType: string; buffer: Buffer } | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const fileName = typeof obj.fileName === 'string' && obj.fileName.trim() ? obj.fileName.trim() : 'upload';
  const mimeType = typeof obj.mimeType === 'string' ? obj.mimeType.trim().toLowerCase() : '';
  const fileBase64 = typeof obj.fileBase64 === 'string' ? obj.fileBase64.trim() : '';

  if (!fileBase64 && !mimeType) return null;

  const allowedMap = imageOnly ? ALLOWED_RECEIPT_MIMES : ALLOWED_UPLOAD_MIMES;
  const ext = allowedMap[mimeType];
  if (!ext) {
    throw new HttpError(
      400,
      imageOnly
        ? `Invalid file type for "${label}". Only image files (JPG, PNG, or WEBP) are supported.`
        : `Invalid file type for "${label}". Allowed: JPG, PNG, WEBP, or PDF.`
    );
  }
  if (!fileBase64) {
    throw new HttpError(400, `File content is missing for "${label}".`);
  }

  const cleanBase64 = fileBase64.includes(',') ? fileBase64.split(',')[1] : fileBase64;
  const buffer = Buffer.from(cleanBase64, 'base64');
  if (buffer.length === 0 || buffer.length > 3 * 1024 * 1024) {
    throw new HttpError(400, `File for "${label}" must be between 1 byte and 3 MB.`);
  }

  const safeName = fileName.replace(/[^A-Za-z0-9._-]/g, '_').slice(0, 120) || `file.${ext}`;
  return {
    fileName: safeName,
    mimeType: mimeType === 'image/jpg' ? 'image/jpeg' : mimeType,
    buffer
  };
}

function isFieldMultiChoice(type: TripCustomField['type']): boolean {
  return type === 'checkboxes';
}

function isFieldSingleChoice(type: TripCustomField['type']): boolean {
  return type === 'multiple_choice' || type === 'dropdown' || type === 'select';
}

function findMatchingParticipantIndex(row: BookingRow, contact: string): number {
  const normalizedContact = contact.trim().toLowerCase();
  const normalizePhoneDigits = (raw: string): string => {
    const digits = raw.replace(/\D/g, '');
    if (digits.startsWith('0') && digits.length >= 10) return `92${digits.slice(1)}`;
    return digits;
  };
  const contactDigits = normalizePhoneDigits(contact);

  const matchesContact = (candidateEmail?: string | null, candidatePhone?: string | null): boolean => {
    const emailMatch =
      Boolean(candidateEmail) && candidateEmail!.trim().toLowerCase() === normalizedContact;
    const rowDigits = candidatePhone ? normalizePhoneDigits(candidatePhone) : '';
    const phoneMatch =
      contactDigits.length >= 7 &&
      rowDigits.length >= 7 &&
      (rowDigits === contactDigits ||
        rowDigits.endsWith(contactDigits) ||
        contactDigits.endsWith(rowDigits));
    return emailMatch || phoneMatch;
  };

  if (matchesContact(row.email, row.phone_number)) {
    return 0;
  }

  try {
    const parsed = JSON.parse(row.participants_json || '[]') as Array<{
      email?: string;
      phoneNumber?: string;
    }>;
    if (Array.isArray(parsed)) {
      for (let i = 0; i < parsed.length; i++) {
        if (matchesContact(parsed[i]?.email, parsed[i]?.phoneNumber)) {
          return i;
        }
      }
    }
  } catch {
    // Ignore malformed participants_json
  }

  return -1;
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
      const numberOfParticipants = Number(req.body?.numberOfParticipants ?? 1);
      const specialRequests =
        typeof req.body?.specialRequests === 'string' ? req.body.specialRequests.trim() : '';
      const idempotencyKey =
        typeof req.body?.idempotencyKey === 'string' && req.body.idempotencyKey.trim()
          ? req.body.idempotencyKey.trim().slice(0, 120)
          : '';
      const rawCustomAnswers = Array.isArray(req.body?.customAnswers)
        ? (req.body.customAnswers as Array<Record<string, unknown>>)
        : [];
      const rawParticipants = Array.isArray(req.body?.participants)
        ? (req.body.participants as Array<Record<string, unknown>>)
        : null;
      const rawPolicyAcks = Array.isArray(req.body?.policyAcknowledgements)
        ? (req.body.policyAcknowledgements as Array<Record<string, unknown>>)
        : [];
      const rawPaymentReceipt = req.body?.paymentReceipt;
      const paymentReference =
        typeof req.body?.paymentReference === 'string' ? req.body.paymentReference.trim() : '';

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
      if (!Number.isInteger(numberOfParticipants) || numberOfParticipants < 1 || numberOfParticipants > 50) {
        throw new HttpError(400, 'Number of participants must be an integer between 1 and 50.');
      }

      // Idempotency check to prevent duplicate submissions
      if (idempotencyKey) {
        const existingByKey = await db.get<BookingRow>(
          'SELECT * FROM bookings WHERE idempotency_key = ?',
          idempotencyKey
        );
        if (existingByKey) {
          const existingBooking = await mapBookingRow(db, existingByKey);
          const existingTrip = await getLiveTripById(db, existingByKey.trip_id);
          res.status(200).json({
            booking: existingBooking,
            tripSpotsLeft: existingTrip?.spotsLeft ?? null,
            deduplicated: true
          });
          return;
        }
      }

      const policyAckMap = new Map<string, boolean>();
      for (const ack of rawPolicyAcks) {
        if (ack && typeof ack.policyId === 'string') {
          policyAckMap.set(ack.policyId, Boolean(ack.accepted));
        }
      }

      const { bookingId, trip } = await db.transaction(async (tx) => {
        const trip = await getLiveTripById(tx, tripId);
        if (!trip || trip.status !== 'Published') {
          throw new HttpError(404, 'Selected expedition was not found or is no longer open.');
        }
        if (trip.registrationOpen === false) {
          throw new HttpError(400, 'Registration for this expedition is currently closed.');
        }
        if (trip.totalSeats > 0) {
          const remaining = Math.max(0, trip.totalSeats - trip.bookedSeats);
          if (numberOfParticipants > remaining) {
            throw new HttpError(
              409,
              remaining <= 0
                ? 'This expedition is currently full.'
                : `Only ${remaining} seat(s) remaining for this expedition.`
            );
          }
        }

        const publishedVersion = await getLatestPublishedFormVersion(tx, tripId);
        const activeFields = publishedVersion?.fields ?? trip.customFields ?? [];
        const activePolicies = publishedVersion?.policies ?? trip.policies ?? [];
        const receiptUploadEnabled =
          publishedVersion?.receiptUploadEnabled ?? trip.receiptUploadEnabled ?? true;
        const receiptUploadRequired =
          publishedVersion?.receiptUploadRequired ?? trip.receiptUploadRequired ?? false;
        const paymentInstructions =
          publishedVersion?.paymentInstructions ?? trip.paymentInstructions;
        const formVersionId = publishedVersion?.id ?? trip.activeFormVersionId ?? null;
        const formVersionNumber = publishedVersion?.versionNumber ?? trip.activeFormVersionNumber ?? 1;

        const now = new Date().toISOString();
        const bookingId = `bkg-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
        const bookingReference = await generateBookingReference(tx);

        // Validate & process custom form fields per traveler
        const uploadedFiles: BookingUploadedFile[] = [];

        const processCustomAnswers = async (
          answerList: Array<Record<string, unknown>>,
          travelerLabel?: string
        ): Promise<CustomAnswer[]> => {
          const perTravelerMap = new Map<string, Record<string, unknown>>();
          for (const ans of answerList) {
            if (ans && typeof ans.fieldId === 'string') {
              perTravelerMap.set(ans.fieldId, ans);
            }
          }
          const prefix = travelerLabel ? `${travelerLabel}: ` : '';
          const out: CustomAnswer[] = [];

          for (const field of activeFields) {
            const rawAns = perTravelerMap.get(field.id);
            const val = rawAns?.value;

            if (field.type === 'file_upload') {
              const parsedFile = parseFileUploadPayload(
                rawAns?.file ?? val,
                `${prefix}${field.label}`
              );
              if (field.required && !parsedFile) {
                throw new HttpError(
                  400,
                  `${prefix}Please upload the required file: "${field.label}"`
                );
              }
              if (parsedFile) {
                const fileId = `up_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
                await tx.run(
                  `
                  INSERT INTO media_files (id, bucket, filename, mime_type, data, size_bytes, created_at)
                  VALUES (?, 'form_uploads', ?, ?, ?, ?, ?)
                `,
                  fileId,
                  parsedFile.fileName,
                  parsedFile.mimeType,
                  parsedFile.buffer,
                  parsedFile.buffer.length,
                  now
                );
                const fileUrl = `/api/admin/uploads/files/${fileId}`;
                uploadedFiles.push({
                  fieldId: field.id,
                  label: travelerLabel ? `${travelerLabel} — ${field.label}` : field.label,
                  fileId,
                  fileName: parsedFile.fileName,
                  mimeType: parsedFile.mimeType,
                  sizeBytes: parsedFile.buffer.length,
                  url: fileUrl
                });
                out.push({
                  fieldId: field.id,
                  label: field.label,
                  fieldType: field.type,
                  value: parsedFile.fileName,
                  fileId,
                  fileName: parsedFile.fileName,
                  fileUrl,
                  mimeType: parsedFile.mimeType
                });
              } else {
                out.push({
                  fieldId: field.id,
                  label: field.label,
                  fieldType: field.type,
                  value: 'No file uploaded'
                });
              }
              continue;
            }

            if (isFieldMultiChoice(field.type)) {
              const arr = Array.isArray(val)
                ? val.map((v) => String(v).trim()).filter(Boolean)
                : [];
              if (field.required && arr.length === 0) {
                throw new HttpError(
                  400,
                  `${prefix}Please select at least one option for: "${field.label}"`
                );
              }
              out.push({
                fieldId: field.id,
                label: field.label,
                fieldType: field.type,
                value: arr
              });
              continue;
            }

            if (field.type === 'checkbox') {
              const checked = Boolean(val);
              if (field.required && !checked) {
                throw new HttpError(
                  400,
                  `${prefix}Please check and agree to: "${field.label}"`
                );
              }
              out.push({
                fieldId: field.id,
                label: field.label,
                fieldType: field.type,
                value: checked
              });
              continue;
            }

            const strVal = val !== undefined && val !== null ? String(val).trim() : '';
            if (field.required && strVal === '') {
              throw new HttpError(
                400,
                `${prefix}Please answer the required question: "${field.label}"`
              );
            }
            if (
              isFieldSingleChoice(field.type) &&
              strVal !== '' &&
              field.options &&
              field.options.length > 0 &&
              !field.options.includes(strVal)
            ) {
              throw new HttpError(400, `${prefix}Invalid selection for "${field.label}".`);
            }

            out.push({
              fieldId: field.id,
              label: field.label,
              fieldType: field.type,
              value:
                strVal !== '' ? (field.type === 'number' ? Number(strVal) : strVal) : 'Not answered'
            });
          }

          return out;
        };

        const leadRawAnswers =
          rawParticipants &&
          rawParticipants[0] &&
          Array.isArray(rawParticipants[0].customAnswers)
            ? (rawParticipants[0].customAnswers as Array<Record<string, unknown>>)
            : rawCustomAnswers;
        const formattedAnswers = await processCustomAnswers(
          leadRawAnswers,
          numberOfParticipants > 1 && rawParticipants ? 'Traveler 1' : undefined
        );

        const participants: Participant[] = [
          {
            name: customerName,
            phoneNumber,
            email,
            customAnswers: formattedAnswers
          }
        ];

        if (rawParticipants && numberOfParticipants > 1) {
          if (rawParticipants.length !== numberOfParticipants) {
            throw new HttpError(
              400,
              `Please provide details for all ${numberOfParticipants} travelers.`
            );
          }
          for (let idx = 1; idx < numberOfParticipants; idx++) {
            const rawGuest = rawParticipants[idx] || {};
            const guestLabel = `Traveler ${idx + 1}`;
            const guestName =
              typeof rawGuest.name === 'string' ? rawGuest.name.trim() : '';
            const guestPhone =
              typeof rawGuest.phoneNumber === 'string' ? rawGuest.phoneNumber.trim() : '';
            const guestEmail =
              typeof rawGuest.email === 'string' ? rawGuest.email.trim() : '';

            if (guestName.length < 2) {
              throw new HttpError(
                400,
                `${guestLabel}: Full name must be at least 2 characters.`
              );
            }
            if (guestPhone.length < 7) {
              throw new HttpError(
                400,
                `${guestLabel}: Please enter a valid phone or WhatsApp number.`
              );
            }
            if (!EMAIL_RE.test(guestEmail)) {
              throw new HttpError(
                400,
                `${guestLabel}: Please enter a valid email address.`
              );
            }

            const guestRawAnswers = Array.isArray(rawGuest.customAnswers)
              ? (rawGuest.customAnswers as Array<Record<string, unknown>>)
              : [];
            const guestFormattedAnswers = await processCustomAnswers(guestRawAnswers, guestLabel);

            participants.push({
              name: guestName,
              phoneNumber: guestPhone,
              email: guestEmail,
              customAnswers: guestFormattedAnswers
            });
          }
        } else {
          for (let idx = 1; idx < numberOfParticipants; idx++) {
            participants.push({
              name: `Guest ${idx + 1} (${customerName} Group)`
            });
          }
        }

        // Validate compulsory policy acknowledgements
        const policyAcknowledgements: PolicyAcknowledgement[] = [];
        for (const policy of activePolicies) {
          const accepted = policyAckMap.get(policy.id) ?? false;
          if (policy.required && !accepted) {
            throw new HttpError(
              400,
              `Please acknowledge the required trip policy: "${policy.title}"`
            );
          }
          policyAcknowledgements.push({
            policyId: policy.id,
            title: policy.title,
            accepted,
            acceptedAt: now
          });
        }

        // Validate & store optional/required payment receipt
        let paymentReceiptUrl: string | null = null;
        const parsedReceipt = parseFileUploadPayload(rawPaymentReceipt, 'Payment Receipt', true);
        if (parsedReceipt && !receiptUploadEnabled) {
          throw new HttpError(400, 'Payment receipt uploads are disabled for this trip.');
        }
        if (receiptUploadEnabled && receiptUploadRequired && !parsedReceipt) {
          throw new HttpError(400, 'Payment receipt upload is required for this trip.');
        }
        if (parsedReceipt) {
          const safeRef = bookingReference.replace(/[^A-Za-z0-9_-]/g, '');
          const ext = ALLOWED_UPLOAD_MIMES[parsedReceipt.mimeType] || 'bin';
          const receiptFilename = `${safeRef}-${Date.now()}.${ext}`;
          await tx.run(
            `
            INSERT INTO media_files (id, bucket, filename, mime_type, data, size_bytes, created_at)
            VALUES (?, 'receipts', ?, ?, ?, ?, ?)
          `,
            receiptFilename,
            receiptFilename,
            parsedReceipt.mimeType,
            parsedReceipt.buffer,
            parsedReceipt.buffer.length,
            now
          );
          paymentReceiptUrl = `/api/admin/uploads/receipts/${receiptFilename}`;
        }

        const pricingBreakdown = calculateTripPricing(
          trip.pricePerPerson,
          numberOfParticipants,
          trip.discounts,
          new Date(now)
        );
        const totalBookingAmount = pricingBreakdown.finalTotal;
        const formattedAmount = `PKR ${totalBookingAmount.toLocaleString('en-US')}`;

        const payment = {
          status: 'Unpaid',
          amountReceived: 0,
          notes: paymentReceiptUrl
            ? 'Payment receipt uploaded; awaiting manual admin verification'
            : 'Awaiting customer deposit verification'
        };

        const formSnapshot: BookingFormSnapshot = {
          versionNumber: formVersionNumber,
          fields: activeFields,
          policies: activePolicies,
          receiptUploadEnabled,
          paymentInstructions
        };

        await tx.run(
          `
          INSERT INTO bookings (
            id, booking_reference, trip_id, trip_title, customer_name, phone_number, email,
            number_of_participants, participants_json, total_booking_amount, formatted_amount,
            booking_date, booking_status, payment_json, special_requests, custom_answers_json,
            form_version_id, form_version_number, form_snapshot_json,
            policy_acknowledgements_json, uploaded_files_json,
            payment_receipt_url, payment_reference, idempotency_key,
            pricing_breakdown_json, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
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
          formVersionId,
          formVersionNumber,
          JSON.stringify(formSnapshot),
          JSON.stringify(policyAcknowledgements),
          JSON.stringify(uploadedFiles),
          paymentReceiptUrl,
          paymentReference || null,
          idempotencyKey || null,
          JSON.stringify(pricingBreakdown),
          now,
          now
        );

        const discountAuditSuffix =
          pricingBreakdown.totalDiscount > 0
            ? ` · Discounts: ${pricingBreakdown.appliedDiscounts
                .map((d) => d.label)
                .join(' + ')} (-PKR ${pricingBreakdown.totalDiscount.toLocaleString('en-US')})`
            : '';

        await tx.run(
          `
          INSERT INTO booking_audit_logs (booking_id, timestamp, action, actor, note)
          VALUES (?, ?, ?, ?, ?)
        `,
          bookingId,
          now,
          'Reservation Placed Online',
          'Customer',
          `Registration submitted via Form v${formVersionNumber} for ${numberOfParticipants} participant(s)${discountAuditSuffix}`
        );

        if (paymentReceiptUrl) {
          await tx.run(
            `
            INSERT INTO booking_audit_logs (booking_id, timestamp, action, actor, note)
            VALUES (?, ?, ?, ?, ?)
          `,
            bookingId,
            now,
            'Payment Proof Uploaded',
            customerName,
            paymentReference ? `Transaction ID: ${paymentReference}` : 'Receipt uploaded during registration (Pending verification)'
          );
        }

        // Auto-upsert permanent customer records for lead + all group travelers with valid emails
        const seenCustomerEmails = new Set<string>();
        const travelersToUpsert = [
          { name: customerName, phone: phoneNumber, email },
          ...participants
            .slice(1)
            .filter((p) => p.email && EMAIL_RE.test(p.email))
            .map((p) => ({
              name: p.name,
              phone: p.phoneNumber || phoneNumber,
              email: p.email!
            }))
        ];

        for (const t of travelersToUpsert) {
          const normalizedEmail = t.email.trim().toLowerCase();
          if (seenCustomerEmails.has(normalizedEmail)) continue;
          seenCustomerEmails.add(normalizedEmail);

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
              t.name,
              t.phone,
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
              t.name,
              normalizedEmail,
              t.phone,
              trip.id,
              trip.title,
              now,
              now
            );
          }
        }

        return { bookingId, trip };
      });

      const createdRow = await db.get<BookingRow>('SELECT * FROM bookings WHERE id = ?', bookingId);
      const booking = await mapBookingRow(db, createdRow!);
      const updatedTrip = await getLiveTripById(db, trip.id);
      syncBookingToSheets('booking_created', booking);
      try {
        await sendBookingEmail(db, 'booking_pending', booking, trip);
      } catch {
        // Non-fatal: booking already committed
      }

      res.status(201).json({
        booking,
        tripSpotsLeft: updatedTrip?.spotsLeft ?? null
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

      const trip = await getLiveTripById(db, row.trip_id);
      if (trip && trip.receiptUploadEnabled === false) {
        res.status(400).json({ error: 'Payment receipt uploads are disabled for this trip.' });
        return;
      }

      const body = req.body ?? {};
      const paymentReference = typeof body.paymentReference === 'string' ? body.paymentReference.trim() : '';
      const mimeType = typeof body.mimeType === 'string' ? body.mimeType.trim().toLowerCase() : '';
      const fileBase64 = typeof body.fileBase64 === 'string' ? body.fileBase64.trim() : '';

      const ext = ALLOWED_RECEIPT_MIMES[mimeType];
      if (!ext) {
        res.status(400).json({ error: 'Invalid receipt file type. Only image files (JPG, PNG, or WEBP) are supported.' });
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
        'UPDATE bookings SET payment_receipt_url = ?, payment_reference = ?, updated_at = ? WHERE id = ?',
        receiptUrl,
        paymentReference || row.payment_reference || null,
        now,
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

      const matchedIdx = row ? findMatchingParticipantIndex(row, contact) : -1;
      if (!row || matchedIdx === -1) {
        res.status(404).json({ error: 'No booking found matching that reference and email/phone.' });
        return;
      }

      const booking = await mapBookingRow(db, row);
      const trip = await getLiveTripById(db, booking.tripId);
      const participants = Array.isArray(booking.participants) ? booking.participants : [];
      const matched = participants[matchedIdx];
      const matchedParticipant = {
        index: matchedIdx,
        total: Math.max(1, booking.numberOfParticipants || participants.length || 1),
        name: (matched?.name && matched.name.trim()) || booking.customerName,
        email:
          matchedIdx === 0
            ? matched?.email || booking.email
            : matched?.email || undefined,
        phoneNumber:
          matchedIdx === 0
            ? matched?.phoneNumber || booking.phoneNumber
            : matched?.phoneNumber || undefined,
        customAnswers:
          matchedIdx === 0
            ? matched?.customAnswers && matched.customAnswers.length > 0
              ? matched.customAnswers
              : booking.customAnswers || []
            : matched?.customAnswers || []
      };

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
          rejectionReason: booking.rejectionReason,
          boardingPassAvailable: booking.bookingStatus === 'Confirmed',
          payment: booking.payment,
          specialRequests: booking.specialRequests,
          customAnswers: booking.customAnswers
        },
        matchedParticipant,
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

  router.post('/track/boarding-pass', async (req, res, next) => {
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

      const matchedIdx = row ? findMatchingParticipantIndex(row, contact) : -1;
      if (!row || matchedIdx === -1) {
        res.status(404).json({ error: 'No booking found matching that reference and email/phone.' });
        return;
      }

      if (row.booking_status !== 'Confirmed') {
        res.status(403).json({
          error: 'Boarding pass is only available after your booking has been Confirmed.'
        });
        return;
      }

      const booking = await mapBookingRow(db, row);
      const trip = await getLiveTripById(db, booking.tripId);
      const { filename, buffer } = await getOrCreateBoardingPassPdf(db, booking, trip, matchedIdx);

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.send(buffer);
    } catch (err) {
      next(err);
    }
  });

  return router;
}

async function approveBookingCore(
  db: AppDatabase,
  bookingId: string,
  actor: string,
  note?: string
): Promise<{ booking: Booking; alreadyConfirmed: boolean }> {
  const txResult = await db.transaction(async (tx) => {
    const existing = await tx.get<BookingRow>('SELECT * FROM bookings WHERE id = ?', bookingId);
    if (!existing) {
      throw new HttpError(404, 'Booking not found.');
    }

    if (existing.booking_status === 'Confirmed') {
      return { alreadyConfirmed: true as const, existing };
    }

    const now = new Date().toISOString();
    const payment = {
      status: 'Paid',
      method: 'Bank Transfer',
      amountReceived: existing.total_booking_amount,
      paymentDate: now,
      notes: existing.payment_reference
        ? `Verified ref: ${existing.payment_reference}`
        : note || 'Approved & verified by admin'
    };

    await tx.run(
      `
      UPDATE bookings
      SET booking_status = 'Confirmed',
          payment_json = ?,
          payment_verified_at = ?,
          payment_verified_by = ?,
          rejection_reason = NULL,
          updated_at = ?
      WHERE id = ?
    `,
      JSON.stringify(payment),
      now,
      actor,
      now,
      existing.id
    );

    await tx.run(
      `
      INSERT INTO booking_audit_logs (booking_id, timestamp, action, actor, note)
      VALUES (?, ?, ?, ?, ?)
    `,
      existing.id,
      now,
      'Booking Approved & Confirmed',
      actor,
      note ||
        (existing.payment_reference
          ? `Verified transaction ${existing.payment_reference}`
          : 'Approved and confirmed by admin')
    );

    return { alreadyConfirmed: false as const, existingId: existing.id };
  });

  const targetId = txResult.alreadyConfirmed ? txResult.existing.id : txResult.existingId;
  const updatedRow = await db.get<BookingRow>('SELECT * FROM bookings WHERE id = ?', targetId);
  let updatedBooking = await mapBookingRow(db, updatedRow!);
  const trip = await getLiveTripById(db, updatedBooking.tripId);

  // Ensure Boarding Pass PDF is generated and stored for Confirmed booking
  await getOrCreateBoardingPassPdf(db, updatedBooking, trip);

  // Prevent duplicate confirmation emails
  if (!updatedBooking.confirmationEmailSentAt) {
    try {
      const emailRes = await sendBookingEmail(db, 'booking_confirmed', updatedBooking, trip);
      if (emailRes.status === 'sent' || emailRes.status === 'logged') {
        await db.run(
          'UPDATE bookings SET confirmation_email_sent_at = ? WHERE id = ?',
          new Date().toISOString(),
          updatedBooking.id
        );
      }
    } catch {
      // Non-fatal: approval already committed
    }
  }

  const finalRow = await db.get<BookingRow>('SELECT * FROM bookings WHERE id = ?', targetId);
  updatedBooking = await mapBookingRow(db, finalRow!);
  if (!txResult.alreadyConfirmed) {
    syncBookingToSheets('booking_status_updated', updatedBooking);
  }

  return { booking: updatedBooking, alreadyConfirmed: txResult.alreadyConfirmed };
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
        rejected: number;
        cancelled: number;
      }>(
        `
        SELECT
          COUNT(*) AS total,
          COALESCE(SUM(CASE WHEN booking_status = 'Pending' THEN 1 ELSE 0 END), 0) AS pending,
          COALESCE(SUM(CASE WHEN booking_status = 'Confirmed' THEN 1 ELSE 0 END), 0) AS confirmed,
          COALESCE(SUM(CASE WHEN booking_status = 'Rejected' THEN 1 ELSE 0 END), 0) AS rejected,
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
          rejected: Number(countsRow?.rejected ?? 0),
          cancelled: Number(countsRow?.cancelled ?? 0)
        }
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/export.xlsx', async (req, res, next) => {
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
      const bookings = await Promise.all(rows.map((row) => mapBookingRow(db, row)));

      const tripRows =
        tripFilter && tripFilter !== 'All'
          ? await db.all<TripRow>('SELECT * FROM trips WHERE id = ?', tripFilter)
          : await db.all<TripRow>('SELECT * FROM trips');
      const tripsById = new Map<string, Trip>();
      for (const tr of tripRows) {
        tripsById.set(tr.id, mapTripRow(tr));
      }

      const selectedTrip = tripFilter && tripFilter !== 'All' ? tripsById.get(tripFilter) : undefined;
      const sheetTitle = selectedTrip ? selectedTrip.title : 'All Registrations';
      const selectedColumns = parseSelectedColumnsQuery(req.query as Record<string, unknown>);
      const buffer = await buildRegistrationsWorkbookBuffer(
        bookings,
        tripsById,
        sheetTitle,
        selectedColumns
      );
      const dateStamp = new Date().toISOString().split('T')[0];
      const safeScope =
        tripFilter && tripFilter !== 'All'
          ? tripFilter.replace(/[^A-Za-z0-9_-]/g, '_')
          : 'all';

      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      );
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="northbound-registrations-${safeScope}-${dateStamp}.xlsx"`
      );
      res.send(buffer);
    } catch (err) {
      if (err instanceof ExcelColumnSelectionError) {
        res.status(400).json({ error: err.message });
        return;
      }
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

  router.post('/:id/approve', async (req: AuthenticatedRequest, res, next) => {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const note = typeof req.body?.note === 'string' ? req.body.note.trim() : undefined;
      const actor = req.adminUser?.name || req.adminUser?.email || 'Admin';
      const result = await approveBookingCore(db, id, actor, note);
      res.json(result);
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
      const note = typeof req.body?.note === 'string' ? req.body.note.trim() : undefined;
      const actor = req.adminUser?.email || req.adminUser?.name || 'admin';
      const result = await approveBookingCore(db, id, actor, note);
      res.json(result);
    } catch (err) {
      if (err instanceof HttpError) {
        res.status(err.status).json({ error: err.message });
        return;
      }
      next(err);
    }
  });

  router.post('/:id/reject', async (req: AuthenticatedRequest, res, next) => {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim() : '';

      if (!reason) {
        res.status(400).json({ error: 'A rejection reason is required.' });
        return;
      }

      const existing = await db.get<BookingRow>('SELECT * FROM bookings WHERE id = ?', id);
      if (!existing) {
        res.status(404).json({ error: 'Booking not found.' });
        return;
      }

      const now = new Date().toISOString();
      const actor = req.adminUser?.name || req.adminUser?.email || 'Admin';

      await db.transaction(async (tx) => {
        await tx.run(
          `
          UPDATE bookings
          SET booking_status = 'Rejected',
              rejection_reason = ?,
              updated_at = ?
          WHERE id = ?
        `,
          reason,
          now,
          existing.id
        );

        await tx.run(
          `
          INSERT INTO booking_audit_logs (booking_id, timestamp, action, actor, note)
          VALUES (?, ?, ?, ?, ?)
        `,
          existing.id,
          now,
          'Booking Rejected',
          actor,
          reason
        );
      });

      const updatedRow = await db.get<BookingRow>('SELECT * FROM bookings WHERE id = ?', existing.id);
      const updatedBooking = await mapBookingRow(db, updatedRow!);
      const trip = await getLiveTripById(db, updatedBooking.tripId);
      syncBookingToSheets('booking_status_updated', updatedBooking);

      try {
        await sendBookingEmail(db, 'booking_rejected', updatedBooking, trip);
      } catch {
        // Non-fatal
      }

      const refreshed = await db.get<BookingRow>('SELECT * FROM bookings WHERE id = ?', existing.id);
      res.json({ booking: await mapBookingRow(db, refreshed!) });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:id/notes', async (req: AuthenticatedRequest, res, next) => {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const content = typeof req.body?.content === 'string' ? req.body.content.trim() : '';
      if (!content) {
        res.status(400).json({ error: 'Note content is required.' });
        return;
      }

      const existing = await db.get<BookingRow>('SELECT * FROM bookings WHERE id = ?', id);
      if (!existing) {
        res.status(404).json({ error: 'Booking not found.' });
        return;
      }

      const now = new Date().toISOString();
      const actor = req.adminUser?.name || req.adminUser?.email || 'Admin';

      const insertRes = await db.run(
        `
        INSERT INTO booking_notes (booking_id, author, content, created_at)
        VALUES (?, ?, ?, ?)
      `,
        existing.id,
        actor,
        content,
        now
      );

      await db.run(
        `
        INSERT INTO booking_audit_logs (booking_id, timestamp, action, actor, note)
        VALUES (?, ?, ?, ?, ?)
      `,
        existing.id,
        now,
        'Internal Note Added',
        actor,
        content
      );

      const updatedRow = await db.get<BookingRow>('SELECT * FROM bookings WHERE id = ?', existing.id);
      res.status(201).json({
        note: {
          id: Number(insertRes.lastInsertRowid ?? 0),
          bookingId: existing.id,
          author: actor,
          content,
          createdAt: now
        },
        booking: await mapBookingRow(db, updatedRow!)
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/:id/boarding-pass.pdf', async (req, res, next) => {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const row = await db.get<BookingRow>('SELECT * FROM bookings WHERE id = ?', id);
      if (!row) {
        res.status(404).json({ error: 'Booking not found.' });
        return;
      }
      if (row.booking_status !== 'Confirmed') {
        res.status(400).json({
          error: 'Boarding pass PDF is only available for Confirmed bookings.'
        });
        return;
      }

      const booking = await mapBookingRow(db, row);
      const trip = await getLiveTripById(db, booking.tripId);
      const { filename, buffer } = await getOrCreateBoardingPassPdf(db, booking, trip);

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.send(buffer);
    } catch (err) {
      next(err);
    }
  });

  router.patch('/:id/status', async (req: AuthenticatedRequest, res, next) => {
    try {
      const nextStatus = req.body?.status as BookingStatus;
      const note = typeof req.body?.note === 'string' ? req.body.note.trim() : '';

      if (!VALID_STATUSES.includes(nextStatus)) {
        throw new HttpError(400, 'Status must be Pending, Confirmed, Rejected, or Cancelled.');
      }

      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const actor = req.adminUser?.name || 'Admin';

      if (nextStatus === 'Confirmed') {
        const result = await approveBookingCore(db, id, actor, note || 'Confirmed by admin');
        res.json({ booking: result.booking });
        return;
      }

      const txResult = await db.transaction(async (tx) => {
        const existing = await tx.get<BookingRow>('SELECT * FROM bookings WHERE id = ?', id);

        if (!existing) {
          throw new HttpError(404, 'Booking not found.');
        }

        const previousStatus = existing.booking_status as BookingStatus;
        if (previousStatus === nextStatus) {
          return { unchanged: true as const, existing };
        }

        const now = new Date().toISOString();
        await tx.run(
          'UPDATE bookings SET booking_status = ?, rejection_reason = ?, updated_at = ? WHERE id = ?',
          nextStatus,
          nextStatus === 'Rejected' ? note || existing.rejection_reason || 'Rejected by admin' : existing.rejection_reason ?? null,
          now,
          existing.id
        );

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

      if (nextStatus === 'Rejected') {
        const trip = await getLiveTripById(db, updatedBooking.tripId);
        try {
          await sendBookingEmail(db, 'booking_rejected', updatedBooking, trip);
        } catch {
          // Non-fatal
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
      const template =
        booking.bookingStatus === 'Confirmed'
          ? 'booking_confirmed'
          : booking.bookingStatus === 'Rejected'
          ? 'booking_rejected'
          : 'booking_pending';
      const result = await sendBookingEmail(db, template, booking, trip);
      res.json({ ok: true, template, ...result });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/:id', async (req: AuthenticatedRequest, res, next) => {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const body = req.body ?? {};
      const actor = req.adminUser?.name || req.adminUser?.email || 'Admin';

      const updatedId = await db.transaction(async (tx) => {
        const existing = await tx.get<BookingRow>('SELECT * FROM bookings WHERE id = ?', id);
        if (!existing) {
          throw new HttpError(404, 'Booking not found.');
        }

        const customerName =
          typeof body.customerName === 'string' ? body.customerName.trim() : existing.customer_name;
        const phoneNumber =
          typeof body.phoneNumber === 'string' ? body.phoneNumber.trim() : existing.phone_number;
        const email = typeof body.email === 'string' ? body.email.trim() : existing.email;
        const numberOfParticipants =
          body.numberOfParticipants !== undefined
            ? Number(body.numberOfParticipants)
            : existing.number_of_participants;
        const specialRequests =
          body.specialRequests !== undefined
            ? typeof body.specialRequests === 'string'
              ? body.specialRequests.trim() || null
              : null
            : existing.special_requests;
        const paymentReference =
          body.paymentReference !== undefined
            ? typeof body.paymentReference === 'string'
              ? body.paymentReference.trim() || null
              : null
            : existing.payment_reference ?? null;

        if (customerName.length < 2) {
          throw new HttpError(400, 'Full name must be at least 2 characters.');
        }
        if (phoneNumber.length < 7) {
          throw new HttpError(400, 'Please enter a valid phone or WhatsApp number.');
        }
        if (!EMAIL_RE.test(email)) {
          throw new HttpError(400, 'Please enter a valid email address.');
        }
        if (!Number.isInteger(numberOfParticipants) || numberOfParticipants < 1 || numberOfParticipants > 50) {
          throw new HttpError(400, 'Participants must be an integer between 1 and 50.');
        }

        const trip = await getLiveTripById(tx, existing.trip_id);
        const isActiveStatus =
          existing.booking_status !== 'Cancelled' && existing.booking_status !== 'Rejected';
        if (
          trip &&
          trip.totalSeats > 0 &&
          isActiveStatus &&
          numberOfParticipants > existing.number_of_participants
        ) {
          const otherBooked = Math.max(0, trip.bookedSeats - existing.number_of_participants);
          if (otherBooked + numberOfParticipants > trip.totalSeats) {
            const availableForBooking = Math.max(0, trip.totalSeats - otherBooked);
            throw new HttpError(
              409,
              `Cannot increase participants to ${numberOfParticipants}: only ${availableForBooking} seat(s) available for this trip.`
            );
          }
        }

        const unitPrice =
          trip?.pricePerPerson ??
          Math.round(existing.total_booking_amount / Math.max(1, existing.number_of_participants));
        const pricingBreakdown = calculateTripPricing(
          unitPrice,
          numberOfParticipants,
          trip?.discounts,
          new Date(existing.booking_date || Date.now())
        );
        const totalBookingAmount = pricingBreakdown.finalTotal;
        const formattedAmount = `PKR ${totalBookingAmount.toLocaleString('en-US')}`;

        let nextCustomAnswers: CustomAnswer[] = [];
        try {
          nextCustomAnswers = JSON.parse(existing.custom_answers_json || '[]') as CustomAnswer[];
        } catch {
          nextCustomAnswers = [];
        }

        if (Array.isArray(body.customAnswers)) {
          const existingById = new Map(nextCustomAnswers.map((a) => [a.fieldId, a]));
          nextCustomAnswers = (body.customAnswers as Array<Record<string, unknown>>)
            .filter((a) => a && typeof a.fieldId === 'string')
            .map((a) => {
              const prev = existingById.get(String(a.fieldId));
              return {
                fieldId: String(a.fieldId),
                label: typeof a.label === 'string' ? a.label : prev?.label || String(a.fieldId),
                fieldType:
                  typeof a.fieldType === 'string' ? a.fieldType : prev?.fieldType,
                value:
                  a.value !== undefined
                    ? (a.value as string | number | boolean | string[])
                    : prev?.value ?? '',
                fileId: prev?.fileId,
                fileName: prev?.fileName,
                fileUrl: prev?.fileUrl,
                mimeType: prev?.mimeType
              };
            });
        }

        let existingParticipants: Participant[] = [];
        try {
          existingParticipants = JSON.parse(existing.participants_json || '[]') as Participant[];
        } catch {
          existingParticipants = [];
        }
        const participants: Participant[] = [
          {
            ...(existingParticipants[0] || {}),
            name: customerName,
            phoneNumber,
            email,
            customAnswers: nextCustomAnswers
          },
          ...Array.from({ length: Math.max(0, numberOfParticipants - 1) }).map((_, idx) => {
            const prevGuest = existingParticipants[idx + 1];
            return prevGuest && prevGuest.name
              ? prevGuest
              : { name: `Guest ${idx + 2} (${customerName} Group)` };
          })
        ];

        const now = new Date().toISOString();
        await tx.run(
          `
          UPDATE bookings
          SET customer_name = ?,
              phone_number = ?,
              email = ?,
              number_of_participants = ?,
              participants_json = ?,
              total_booking_amount = ?,
              formatted_amount = ?,
              special_requests = ?,
              payment_reference = ?,
              custom_answers_json = ?,
              pricing_breakdown_json = ?,
              updated_at = ?
          WHERE id = ?
        `,
          customerName,
          phoneNumber,
          email,
          numberOfParticipants,
          JSON.stringify(participants),
          totalBookingAmount,
          formattedAmount,
          specialRequests,
          paymentReference,
          JSON.stringify(nextCustomAnswers),
          JSON.stringify(pricingBreakdown),
          now,
          existing.id
        );

        await tx.run(
          `
          INSERT INTO booking_audit_logs (booking_id, timestamp, action, actor, note)
          VALUES (?, ?, ?, ?, ?)
        `,
          existing.id,
          now,
          'Registration Edited',
          actor,
          typeof body.editNote === 'string' && body.editNote.trim()
            ? body.editNote.trim()
            : 'Updated registration details in admin spreadsheet'
        );

        return existing.id;
      });

      const updatedRow = await db.get<BookingRow>('SELECT * FROM bookings WHERE id = ?', updatedId);
      res.json({ booking: await mapBookingRow(db, updatedRow!) });
    } catch (err) {
      if (err instanceof HttpError) {
        res.status(err.status).json({ error: err.message });
        return;
      }
      next(err);
    }
  });

  router.delete('/:id', async (req, res, next) => {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      await db.transaction(async (tx) => {
        const existing = await tx.get<BookingRow>('SELECT * FROM bookings WHERE id = ?', id);
        if (!existing) {
          throw new HttpError(404, 'Booking not found.');
        }

        const mediaIds = new Set<string>();
        if (existing.boarding_pass_file_id) {
          mediaIds.add(existing.boarding_pass_file_id);
        }
        if (existing.payment_receipt_url) {
          const receiptFile = existing.payment_receipt_url.split('/').pop();
          if (receiptFile) mediaIds.add(receiptFile);
        }
        if (existing.uploaded_files_json) {
          try {
            const files = JSON.parse(existing.uploaded_files_json) as BookingUploadedFile[];
            for (const f of files) {
              if (f.fileId) mediaIds.add(f.fileId);
            }
          } catch {
            // Ignore malformed JSON
          }
        }

        for (const mediaId of mediaIds) {
          await tx.run('DELETE FROM media_files WHERE id = ? OR filename = ?', mediaId, mediaId);
        }

        await tx.run('DELETE FROM bookings WHERE id = ?', existing.id);
      });

      res.json({ deleted: true, id });
    } catch (err) {
      if (err instanceof HttpError) {
        res.status(err.status).json({ error: err.message });
        return;
      }
      next(err);
    }
  });

  return router;
}
