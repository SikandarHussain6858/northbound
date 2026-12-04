import type { Booking } from '../../src/types/booking.js';

export type SheetsSyncEvent = 'booking_created' | 'booking_status_updated';

/**
 * Non-blocking optional Google Sheets mirror.
 * Triggered on booking creation or status change when GOOGLE_SHEETS_WEBHOOK_URL is configured.
 * Gracefully skipped when unconfigured; errors are logged and never block the API response.
 */
export function syncBookingToSheets(event: SheetsSyncEvent, booking: Booking): void {
  const webhookUrl = process.env.GOOGLE_SHEETS_WEBHOOK_URL?.trim();
  if (!webhookUrl) {
    return;
  }

  const payload = {
    event,
    syncedAt: new Date().toISOString(),
    booking: {
      id: booking.id,
      bookingReference: booking.bookingReference,
      tripId: booking.tripId,
      tripTitle: booking.tripTitle,
      customerName: booking.customerName,
      phoneNumber: booking.phoneNumber,
      email: booking.email,
      numberOfParticipants: booking.numberOfParticipants,
      totalBookingAmount: booking.totalBookingAmount,
      formattedAmount: booking.formattedAmount,
      bookingDate: booking.bookingDate,
      bookingStatus: booking.bookingStatus,
      specialRequests: booking.specialRequests ?? '',
      customAnswers: booking.customAnswers ?? []
    }
  };

  void fetch(webhookUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(5000)
  }).catch((err: unknown) => {
    console.warn('[SheetsSync] Non-blocking webhook sync failed:', err instanceof Error ? err.message : err);
  });
}
