import type { DbExecutor } from './db.js';
import type {
  Trip,
  TripCustomField,
  TripDiscounts,
  TripFormVersion,
  TripPolicy
} from '../src/types/trip.js';
import type {
  Booking,
  BookingAuditLog,
  BookingEmailLog,
  BookingInternalNote,
  BookingPricingBreakdown
} from '../src/types/booking.js';

export interface TripRow {
  id: string;
  title: string;
  destination: string;
  location: string;
  season: string;
  dates: string;
  departure_date: string;
  return_date: string;
  duration: string;
  price_per_person: number;
  formatted_price: string;
  group_size: string;
  total_seats: number;
  badge: string | null;
  badge_color: string | null;
  image: string;
  fallback_image: string | null;
  additional_images_json: string;
  description: string;
  activities_json?: string | null;
  highlights_json: string;
  itinerary_json: string;
  included_json: string;
  excluded_json: string;
  instructions_json: string;
  policies_json?: string | null;
  receipt_upload_enabled?: number | null;
  receipt_upload_required?: number | null;
  payment_instructions?: string | null;
  active_form_version_id?: string | null;
  active_form_version_number?: number | null;
  custom_fields_json: string;
  whatsapp_group_link?: string | null;
  discounts_json?: string | null;
  registration_open?: number | null;
  status: string;
  is_financially_reconciled?: number | null;
  reconciled_at?: string | null;
  created_at: string;
  updated_at: string;
  booked_seats?: number;
}

export interface TripFormVersionRow {
  id: string;
  trip_id: string;
  version_number: number;
  fields_json: string;
  policies_json: string;
  receipt_upload_enabled: number;
  receipt_upload_required: number;
  payment_instructions: string | null;
  is_published: number;
  created_at: string;
  submission_count?: number;
}

export interface BookingRow {
  id: string;
  booking_reference: string;
  trip_id: string;
  trip_title: string;
  customer_name: string;
  phone_number: string;
  email: string;
  number_of_participants: number;
  participants_json: string;
  total_booking_amount: number;
  formatted_amount: string;
  booking_date: string;
  booking_status: string;
  payment_json: string;
  special_requests: string | null;
  custom_answers_json: string;
  form_version_id?: string | null;
  form_version_number?: number | null;
  form_snapshot_json?: string | null;
  policy_acknowledgements_json?: string | null;
  uploaded_files_json?: string | null;
  rejection_reason?: string | null;
  boarding_pass_file_id?: string | null;
  confirmation_email_sent_at?: string | null;
  idempotency_key?: string | null;
  payment_receipt_url?: string | null;
  payment_reference?: string | null;
  payment_verified_at?: string | null;
  payment_verified_by?: string | null;
  pricing_breakdown_json?: string | null;
}

function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function mapFormVersionRow(row: TripFormVersionRow): TripFormVersion {
  return {
    id: row.id,
    tripId: row.trip_id,
    versionNumber: Number(row.version_number),
    fields: safeJsonParse<TripCustomField[]>(row.fields_json, []),
    policies: safeJsonParse<TripPolicy[]>(row.policies_json, []),
    receiptUploadEnabled: row.receipt_upload_enabled !== 0,
    receiptUploadRequired: row.receipt_upload_required === 1,
    paymentInstructions: row.payment_instructions ?? undefined,
    isPublished: row.is_published === 1,
    createdAt: row.created_at,
    submissionCount: row.submission_count !== undefined ? Number(row.submission_count) : undefined
  };
}

export async function getLatestFormVersion(
  db: DbExecutor,
  tripId: string
): Promise<TripFormVersion | null> {
  const row = await db.get<TripFormVersionRow>(
    'SELECT * FROM trip_form_versions WHERE trip_id = ? ORDER BY version_number DESC LIMIT 1',
    tripId
  );
  return row ? mapFormVersionRow(row) : null;
}

export async function getLatestPublishedFormVersion(
  db: DbExecutor,
  tripId: string
): Promise<TripFormVersion | null> {
  const row = await db.get<TripFormVersionRow>(
    'SELECT * FROM trip_form_versions WHERE trip_id = ? AND is_published = 1 ORDER BY version_number DESC LIMIT 1',
    tripId
  );
  if (row) return mapFormVersionRow(row);
  return getLatestFormVersion(db, tripId);
}

export function mapTripRow(row: TripRow): Trip {
  const bookedSeats = Number(row.booked_seats ?? 0);
  const totalSeats = Number(row.total_seats ?? 0);
  const unlimitedCapacity = totalSeats <= 0;
  const registrationOpen = row.registration_open !== 0;
  const spotsLeft = unlimitedCapacity ? null : Math.max(0, totalSeats - bookedSeats);

  return {
    id: row.id,
    title: row.title,
    destination: row.destination,
    location: row.location,
    season: row.season as Trip['season'],
    dates: row.dates,
    departureDate: row.departure_date,
    returnDate: row.return_date,
    duration: row.duration,
    pricePerPerson: row.price_per_person,
    formattedPrice: row.formatted_price,
    price: row.formatted_price,
    groupSize: row.group_size || (unlimitedCapacity ? 'Open Registration' : `Max ${totalSeats} participants`),
    totalSeats,
    bookedSeats,
    spotsLeft,
    unlimitedCapacity,
    registrationOpen,
    badge: row.badge ?? undefined,
    badgeColor: row.badge_color ?? undefined,
    image: row.image,
    fallbackImage: row.fallback_image ?? undefined,
    additionalImages: safeJsonParse(row.additional_images_json, []),
    description: row.description,
    activities: safeJsonParse(row.activities_json, []),
    highlights: safeJsonParse(row.highlights_json, []),
    itinerary: safeJsonParse(row.itinerary_json, []),
    included: safeJsonParse(row.included_json, []),
    excluded: safeJsonParse(row.excluded_json, []),
    instructions: safeJsonParse(row.instructions_json, []),
    policies: safeJsonParse(row.policies_json, []),
    receiptUploadEnabled:
      row.receipt_upload_enabled !== undefined && row.receipt_upload_enabled !== null
        ? row.receipt_upload_enabled !== 0
        : true,
    receiptUploadRequired: row.receipt_upload_required === 1,
    paymentInstructions: row.payment_instructions ?? undefined,
    activeFormVersionId: row.active_form_version_id ?? undefined,
    activeFormVersionNumber:
      row.active_form_version_number !== undefined && row.active_form_version_number !== null
        ? Number(row.active_form_version_number)
        : 1,
    customFields: safeJsonParse(row.custom_fields_json, []),
    whatsappGroupLink: row.whatsapp_group_link ?? undefined,
    discounts: safeJsonParse<TripDiscounts | undefined>(row.discounts_json, undefined),
    status: row.status as Trip['status'],
    isFinanciallyReconciled:
      row.is_financially_reconciled !== undefined && row.is_financially_reconciled !== null
        ? Boolean(row.is_financially_reconciled)
        : undefined,
    reconciledAt: row.reconciled_at ?? undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

export async function getLiveTripById(db: DbExecutor, tripId: string): Promise<Trip | null> {
  const row = await db.get<TripRow>(
    `
      SELECT
        t.*,
        COALESCE(SUM(CASE WHEN b.booking_status NOT IN ('Cancelled', 'Rejected') THEN b.number_of_participants ELSE 0 END), 0) AS booked_seats
      FROM trips t
      LEFT JOIN bookings b ON b.trip_id = t.id
      WHERE t.id = ?
      GROUP BY t.id
    `,
    tripId
  );

  return row ? mapTripRow(row) : null;
}

export async function getAuditTrail(db: DbExecutor, bookingId: string): Promise<BookingAuditLog[]> {
  const rows = await db.all<{ timestamp: string; action: string; actor: string; note: string | null }>(
    `
      SELECT timestamp, action, actor, note
      FROM booking_audit_logs
      WHERE booking_id = ?
      ORDER BY id ASC
    `,
    bookingId
  );

  return rows.map((r) => ({
    timestamp: r.timestamp,
    action: r.action,
    actor: r.actor,
    note: r.note ?? undefined
  }));
}

export async function getBookingNotes(db: DbExecutor, bookingId: string): Promise<BookingInternalNote[]> {
  const rows = await db.all<{
    id: number;
    booking_id: string;
    author: string;
    content: string;
    created_at: string;
  }>(
    `
      SELECT id, booking_id, author, content, created_at
      FROM booking_notes
      WHERE booking_id = ?
      ORDER BY id DESC
    `,
    bookingId
  );

  return rows.map((r) => ({
    id: Number(r.id),
    bookingId: r.booking_id,
    author: r.author,
    content: r.content,
    createdAt: r.created_at
  }));
}

export async function getBookingEmailLogs(db: DbExecutor, bookingId: string): Promise<BookingEmailLog[]> {
  const rows = await db.all<{
    id: number;
    template: string;
    recipient_email: string;
    subject: string;
    status: string;
    provider: string;
    error_message: string | null;
    attachment_name: string | null;
    attempts: number | null;
    created_at: string;
  }>(
    `
      SELECT id, template, recipient_email, subject, status, provider, error_message, attachment_name, attempts, created_at
      FROM email_logs
      WHERE booking_id = ?
      ORDER BY id DESC
    `,
    bookingId
  );

  return rows.map((r) => ({
    id: Number(r.id),
    template: r.template,
    recipientEmail: r.recipient_email,
    subject: r.subject,
    status: r.status,
    provider: r.provider,
    errorMessage: r.error_message ?? undefined,
    attachmentName: r.attachment_name ?? undefined,
    attempts: Number(r.attempts ?? 1),
    createdAt: r.created_at
  }));
}

export async function mapBookingRow(db: DbExecutor, row: BookingRow): Promise<Booking> {
  const [auditTrail, internalNotes, emailLogs] = await Promise.all([
    getAuditTrail(db, row.id),
    getBookingNotes(db, row.id),
    getBookingEmailLogs(db, row.id)
  ]);

  return {
    id: row.id,
    bookingReference: row.booking_reference,
    tripId: row.trip_id,
    tripTitle: row.trip_title,
    customerName: row.customer_name,
    phoneNumber: row.phone_number,
    email: row.email,
    numberOfParticipants: row.number_of_participants,
    participants: safeJsonParse(row.participants_json, []),
    totalBookingAmount: row.total_booking_amount,
    formattedAmount: row.formatted_amount,
    pricingBreakdown: safeJsonParse<BookingPricingBreakdown | undefined>(
      row.pricing_breakdown_json,
      undefined
    ),
    bookingDate: row.booking_date,
    bookingStatus: row.booking_status as Booking['bookingStatus'],
    payment: safeJsonParse(row.payment_json, { status: 'Unpaid', amountReceived: 0 }),
    specialRequests: row.special_requests ?? undefined,
    customAnswers: safeJsonParse(row.custom_answers_json, []),
    formVersionId: row.form_version_id ?? undefined,
    formVersionNumber:
      row.form_version_number !== undefined && row.form_version_number !== null
        ? Number(row.form_version_number)
        : undefined,
    formSnapshot: safeJsonParse(row.form_snapshot_json, undefined),
    policyAcknowledgements: safeJsonParse(row.policy_acknowledgements_json, []),
    uploadedFiles: safeJsonParse(row.uploaded_files_json, []),
    rejectionReason: row.rejection_reason ?? undefined,
    internalNotes,
    boardingPassFileId: row.boarding_pass_file_id ?? undefined,
    boardingPassAvailable: Boolean(row.boarding_pass_file_id && row.booking_status === 'Confirmed'),
    confirmationEmailSentAt: row.confirmation_email_sent_at ?? undefined,
    emailLogs,
    paymentReceiptUrl: row.payment_receipt_url ?? undefined,
    paymentReference: row.payment_reference ?? undefined,
    paymentVerifiedAt: row.payment_verified_at ?? undefined,
    paymentVerifiedBy: row.payment_verified_by ?? undefined,
    auditTrail
  };
}
