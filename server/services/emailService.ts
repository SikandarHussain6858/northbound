import nodemailer from 'nodemailer';
import type { AppDatabase } from '../db.js';
import type { Booking } from '../../src/types/booking.js';
import type { Trip } from '../../src/types/trip.js';
import { getCompanySettings } from '../routes/settings.js';

export type EmailTemplate = 'booking_pending' | 'booking_confirmed';

export interface EmailDeliveryResult {
  status: 'sent' | 'logged' | 'failed';
  provider: 'resend' | 'smtp' | 'console';
  error?: string;
}

export async function deliverEmail(params: {
  to: string;
  subject: string;
  html: string;
}): Promise<EmailDeliveryResult> {
  const resendKey = process.env.RESEND_API_KEY?.trim();
  const smtpUser = process.env.SMTP_USER?.trim();
  const smtpPass = process.env.SMTP_PASS?.replace(/\s+/g, '');

  if (resendKey) {
    const fromEmail = process.env.EMAIL_FROM?.trim() || 'Northbound by HBR <bookings@northbound.pk>';
    try {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${resendKey}`
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [params.to],
          subject: params.subject,
          html: params.html
        }),
        signal: AbortSignal.timeout(8000)
      });
      if (response.ok) {
        return { status: 'sent', provider: 'resend' };
      }
      return { status: 'failed', provider: 'resend', error: `Resend API returned ${response.status}` };
    } catch (err) {
      return {
        status: 'failed',
        provider: 'resend',
        error: err instanceof Error ? err.message : 'Resend request failed'
      };
    }
  }

  if (smtpUser && smtpPass) {
    const host = process.env.SMTP_HOST?.trim() || 'smtp.gmail.com';
    const port = Number(process.env.SMTP_PORT || 465);
    const fromEmail = process.env.EMAIL_FROM?.trim() || `Northbound by HBR <${smtpUser}>`;
    try {
      const transporter = nodemailer.createTransport({
        host,
        port,
        secure: port === 465,
        auth: { user: smtpUser, pass: smtpPass },
        connectionTimeout: 8000,
        greetingTimeout: 8000,
        socketTimeout: 10000
      });
      await transporter.sendMail({
        from: fromEmail,
        to: params.to,
        subject: params.subject,
        html: params.html
      });
      return { status: 'sent', provider: 'smtp' };
    } catch (err) {
      return {
        status: 'failed',
        provider: 'smtp',
        error: err instanceof Error ? err.message : 'SMTP send failed'
      };
    }
  }

  console.log(`[EmailService:console] To=${params.to} | Subject="${params.subject}"`);
  return { status: 'logged', provider: 'console' };
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function buildEmailContent(
  db: AppDatabase,
  template: EmailTemplate,
  booking: Booking,
  trip?: Trip | null
): Promise<{ subject: string; html: string }> {
  const settings = await getCompanySettings(db);
  const name = escapeHtml(booking.customerName);
  const ref = escapeHtml(booking.bookingReference);
  const tripTitle = escapeHtml(booking.tripTitle);
  const amount = escapeHtml(booking.formattedAmount);
  const companyName = escapeHtml(settings.companyName || 'Northbound by HBR');

  if (template === 'booking_pending') {
    const bankName = settings.bankDetails?.bankName || process.env.BANK_NAME || 'Meezan Bank Limited';
    const accountTitle = settings.bankDetails?.accountTitle || process.env.BANK_ACCOUNT_TITLE || 'Northbound by HBR';
    const accountNumber =
      settings.bankDetails?.iban ||
      settings.bankDetails?.accountNumber ||
      process.env.BANK_ACCOUNT_NUMBER ||
      'PK00MEZN0000000000000000';
    const instructions =
      settings.bankDetails?.instructions ||
      `Please use ${booking.bookingReference} as your payment reference and upload your receipt on the confirmation screen.`;

    return {
      subject: `Reservation Received: ${booking.bookingReference} — ${booking.tripTitle}`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #0F162A;">
          <h2>Assalam-o-Alaikum ${name},</h2>
          <p>Thank you for reserving your seat(s) with <strong>${companyName}</strong> for <strong>${tripTitle}</strong>.</p>
          <p><strong>Booking Reference:</strong> ${ref}<br/>
          <strong>Seats:</strong> ${booking.numberOfParticipants}<br/>
          <strong>Total Amount:</strong> ${amount}<br/>
          <strong>Status:</strong> Pending Payment Verification</p>
          <div style="background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 8px; padding: 16px; margin: 16px 0;">
            <h3 style="margin-top: 0;">IBFT / Bank Transfer Instructions</h3>
            <p style="margin: 4px 0;"><strong>Bank:</strong> ${escapeHtml(bankName)}</p>
            <p style="margin: 4px 0;"><strong>Account Title:</strong> ${escapeHtml(accountTitle)}</p>
            <p style="margin: 4px 0;"><strong>IBAN / Account:</strong> ${escapeHtml(accountNumber)}</p>
            <p style="margin-bottom: 0; font-size: 13px; color: #475569;">${escapeHtml(instructions)}</p>
          </div>
          <p style="font-size: 12px; color: #64748B;">${companyName} — Curated Northern Pakistan Expeditions</p>
        </div>
      `
    };
  }

  const whatsappButton = trip?.whatsappGroupLink
    ? `<p style="margin: 20px 0;"><a href="${escapeHtml(trip.whatsappGroupLink)}" style="display: inline-block; background: #16A34A; color: #FFFFFF; padding: 12px 20px; border-radius: 8px; text-decoration: none; font-weight: bold;">Join Trip WhatsApp Group</a></p>`
    : '';

  const instructionsList =
    trip?.instructions && trip.instructions.length > 0
      ? `<ul>${trip.instructions.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul>`
      : '<p>Our expedition lead will share exact pickup coordinates 48 hours before departure.</p>';

  return {
    subject: `Confirmed: ${booking.bookingReference} — ${booking.tripTitle}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #0F162A;">
        <h2>Your Expedition is Confirmed, ${name}!</h2>
        <p>We have verified your payment and confirmed your spot(s) for <strong>${tripTitle}</strong>.</p>
        <p><strong>Booking Reference:</strong> ${ref}<br/>
        <strong>Seats Confirmed:</strong> ${booking.numberOfParticipants}<br/>
        <strong>Total Paid:</strong> ${amount}</p>
        ${whatsappButton}
        <div style="background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 8px; padding: 16px; margin: 16px 0;">
          <h3 style="margin-top: 0;">Trip Guidelines &amp; Pickup</h3>
          ${instructionsList}
        </div>
        <p style="font-size: 12px; color: #64748B;">Northbound by HBR — See you in the mountains!</p>
      </div>
    `
  };
}

export async function sendBookingEmail(
  db: AppDatabase,
  template: EmailTemplate,
  booking: Booking,
  trip?: Trip | null
): Promise<EmailDeliveryResult> {
  const { subject, html } = await buildEmailContent(db, template, booking, trip);
  const now = new Date().toISOString();
  const result = await deliverEmail({ to: booking.email, subject, html });

  await db.run(
    `
    INSERT INTO email_logs (
      booking_id, recipient_email, template, subject, status, provider, error_message, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `,
    booking.id,
    booking.email,
    template,
    subject,
    result.status,
    result.provider,
    result.error ?? null,
    now
  );

  return result;
}
