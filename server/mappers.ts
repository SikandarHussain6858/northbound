import type { DatabaseSync } from 'node:sqlite';
import type { Trip } from '../src/types/trip.js';
import type { Booking, BookingAuditLog } from '../src/types/booking.js';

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
  highlights_json: string;
  itinerary_json: string;
  included_json: string;
  excluded_json: string;
  instructions_json: string;
  custom_fields_json: string;
  whatsapp_group_link?: string | null;
  status: string;
  is_financially_reconciled?: number | null;
  reconciled_at?: string | null;
  created_at: string;
  updated_at: string;
  booked_seats?: number;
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
  payment_receipt_url?: string | null;
  payment_reference?: string | null;
  payment_verified_at?: string | null;
  payment_verified_by?: string | null;
}

export function mapTripRow(row: TripRow): Trip {
  const bookedSeats = Number(row.booked_seats ?? 0);
  const spotsLeft = Math.max(0, row.total_seats - bookedSeats);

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
    groupSize: row.group_size,
    totalSeats: row.total_seats,
    bookedSeats,
    spotsLeft,
    badge: row.badge ?? undefined,
    badgeColor: row.badge_color ?? undefined,
    image: row.image,
    fallbackImage: row.fallback_image ?? undefined,
    additionalImages: JSON.parse(row.additional_images_json),
    description: row.description,
    highlights: JSON.parse(row.highlights_json),
    itinerary: JSON.parse(row.itinerary_json),
    included: JSON.parse(row.included_json),
    excluded: JSON.parse(row.excluded_json),
    instructions: JSON.parse(row.instructions_json),
    customFields: JSON.parse(row.custom_fields_json),
    whatsappGroupLink: row.whatsapp_group_link ?? undefined,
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

export function getLiveTripById(db: DatabaseSync, tripId: string): Trip | null {
  const row = db
    .prepare(
      `
      SELECT
        t.*,
        COALESCE(SUM(CASE WHEN b.booking_status != 'Cancelled' THEN b.number_of_participants ELSE 0 END), 0) AS booked_seats
      FROM trips t
      LEFT JOIN bookings b ON b.trip_id = t.id
      WHERE t.id = ?
      GROUP BY t.id
    `
    )
    .get(tripId) as TripRow | undefined;

  return row ? mapTripRow(row) : null;
}

export function getAuditTrail(db: DatabaseSync, bookingId: string): BookingAuditLog[] {
  const rows = db
    .prepare(
      `
      SELECT timestamp, action, actor, note
      FROM booking_audit_logs
      WHERE booking_id = ?
      ORDER BY id ASC
    `
    )
    .all(bookingId) as Array<{ timestamp: string; action: string; actor: string; note: string | null }>;

  return rows.map((r) => ({
    timestamp: r.timestamp,
    action: r.action,
    actor: r.actor,
    note: r.note ?? undefined
  }));
}

export function mapBookingRow(db: DatabaseSync, row: BookingRow): Booking {
  return {
    id: row.id,
    bookingReference: row.booking_reference,
    tripId: row.trip_id,
    tripTitle: row.trip_title,
    customerName: row.customer_name,
    phoneNumber: row.phone_number,
    email: row.email,
    numberOfParticipants: row.number_of_participants,
    participants: JSON.parse(row.participants_json),
    totalBookingAmount: row.total_booking_amount,
    formattedAmount: row.formatted_amount,
    bookingDate: row.booking_date,
    bookingStatus: row.booking_status as Booking['bookingStatus'],
    payment: JSON.parse(row.payment_json),
    specialRequests: row.special_requests ?? undefined,
    customAnswers: JSON.parse(row.custom_answers_json),
    paymentReceiptUrl: row.payment_receipt_url ?? undefined,
    paymentReference: row.payment_reference ?? undefined,
    paymentVerifiedAt: row.payment_verified_at ?? undefined,
    paymentVerifiedBy: row.payment_verified_by ?? undefined,
    auditTrail: getAuditTrail(db, row.id)
  };
}
