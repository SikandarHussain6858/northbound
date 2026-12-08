import nodemailer from 'nodemailer';
import type { AppDatabase } from '../db.js';
import type { Booking } from '../../src/types/booking.js';
import type { Trip } from '../../src/types/trip.js';
import { getCompanySettings } from '../routes/settings.js';
import { getOrCreateBoardingPassPdf } from './boardingPassService.js';

export type EmailTemplate = 'booking_pending' | 'booking_confirmed' | 'booking_rejected';

export interface EmailAttachment {
  filename: string;
  content: Buffer;
  contentType: string;
}

export interface EmailDeliveryResult {
  status: 'sent' | 'logged' | 'failed';
  provider: 'resend' | 'smtp' | 'console';
  error?: string;
  attempts: number;
  attachmentName?: string;
}

async function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function deliverOnce(params: {
  to: string;
  subject: string;
  html: string;
  attachments?: EmailAttachment[];
}): Promise<Omit<EmailDeliveryResult, 'attempts'>> {
  const resendKey = process.env.RESEND_API_KEY?.trim();
  const smtpUser = process.env.SMTP_USER?.trim();
  const smtpPass = process.env.SMTP_PASS?.replace(/\s+/g, '');
  const attachmentName = params.attachments?.[0]?.filename;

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
          html: params.html,
          attachments: params.attachments?.map((att) => ({
            filename: att.filename,
            content: att.content.toString('base64')
          }))
        }),
        signal: AbortSignal.timeout(8000)
      });
      if (response.ok) {
        return { status: 'sent', provider: 'resend', attachmentName };
      }
      return {
        status: 'failed',
        provider: 'resend',
        error: `Resend API returned ${response.status}`,
        attachmentName
      };
    } catch (err) {
      return {
        status: 'failed',
        provider: 'resend',
        error: err instanceof Error ? err.message : 'Resend request failed',
        attachmentName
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
        html: params.html,
        attachments: params.attachments?.map((att) => ({
          filename: att.filename,
          content: att.content,
          contentType: att.contentType
        }))
      });
      return { status: 'sent', provider: 'smtp', attachmentName };
    } catch (err) {
      return {
        status: 'failed',
        provider: 'smtp',
        error: err instanceof Error ? err.message : 'SMTP send failed',
        attachmentName
      };
    }
  }

  const attachInfo = params.attachments?.length
    ? ` | Attachments=${params.attachments.map((a) => `${a.filename} (${a.content.length}B)`).join(', ')}`
    : '';
  console.log(`[EmailService:console] To=${params.to} | Subject="${params.subject}"${attachInfo}`);
  return { status: 'logged', provider: 'console', attachmentName };
}

export async function deliverEmail(params: {
  to: string;
  subject: string;
  html: string;
  attachments?: EmailAttachment[];
  maxAttempts?: number;
}): Promise<EmailDeliveryResult> {
  const maxAttempts = params.maxAttempts ?? 3;
  let lastResult: Omit<EmailDeliveryResult, 'attempts'> = {
    status: 'failed',
    provider: 'console',
    error: 'No attempts executed'
  };

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    lastResult = await deliverOnce(params);
    if (lastResult.status !== 'failed') {
      return { ...lastResult, attempts: attempt };
    }
    if (attempt < maxAttempts && process.env.NODE_ENV !== 'test') {
      await sleep(300 * attempt);
    }
  }

  return { ...lastResult, attempts: maxAttempts };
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
  const tripTitle = escapeHtml(trip?.title || booking.tripTitle);
  const destination = escapeHtml(trip?.destination || trip?.location || 'Northern Pakistan');
  const datesLabel = escapeHtml(
    trip?.departureDate && trip?.returnDate
      ? `${trip.departureDate} to ${trip.returnDate}`
      : trip?.dates || 'Confirmed dates'
  );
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
    const tripPaymentInstructions = trip?.paymentInstructions?.trim();
    const instructions =
      tripPaymentInstructions ||
      settings.bankDetails?.instructions ||
      `Please use ${booking.bookingReference} as your payment reference and upload your receipt for manual verification.`;

    return {
      subject: `Registration Received (${booking.bookingReference}) — ${trip?.title || booking.tripTitle}`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #0F162A;">
          <h2>Assalam-o-Alaikum ${name},</h2>
          <p>Thank you for registering with <strong>${companyName}</strong> for <strong>${tripTitle}</strong>.</p>
          <div style="background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 8px; padding: 14px; margin: 14px 0;">
            <p style="margin: 4px 0;"><strong>Booking ID:</strong> ${ref}</p>
            <p style="margin: 4px 0;"><strong>Trip:</strong> ${tripTitle}</p>
            <p style="margin: 4px 0;"><strong>Destination:</strong> ${destination}</p>
            <p style="margin: 4px 0;"><strong>Dates:</strong> ${datesLabel}</p>
            <p style="margin: 4px 0;"><strong>Participants:</strong> ${booking.numberOfParticipants}</p>
            <p style="margin: 4px 0;"><strong>Total Amount:</strong> ${amount}</p>
            <p style="margin: 4px 0;"><strong>Status:</strong> <span style="color: #B45309; font-weight: bold;">Pending</span></p>
          </div>
          <div style="background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 8px; padding: 16px; margin: 16px 0;">
            <h3 style="margin-top: 0;">Payment Instructions</h3>
            ${
              tripPaymentInstructions
                ? `<p style="margin: 0; white-space: pre-line; font-size: 13px; color: #334155;">${escapeHtml(tripPaymentInstructions)}</p>`
                : `
                  <p style="margin: 4px 0;"><strong>Bank:</strong> ${escapeHtml(bankName)}</p>
                  <p style="margin: 4px 0;"><strong>Account Title:</strong> ${escapeHtml(accountTitle)}</p>
                  <p style="margin: 4px 0;"><strong>IBAN / Account:</strong> ${escapeHtml(accountNumber)}</p>
                  <p style="margin-bottom: 0; font-size: 13px; color: #475569;">${escapeHtml(instructions)}</p>
                `
            }
          </div>
          <p style="font-size: 12px; color: #64748B;">Our team will manually verify your payment and send your confirmed boarding pass shortly.</p>
        </div>
      `
    };
  }

  if (template === 'booking_rejected') {
    const reason = escapeHtml(
      booking.rejectionReason || 'Your registration could not be confirmed at this time.'
    );

    return {
      subject: `Registration Update (${booking.bookingReference}) — ${trip?.title || booking.tripTitle}`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #0F162A;">
          <h2>Assalam-o-Alaikum ${name},</h2>
          <p>We have reviewed your registration for <strong>${tripTitle}</strong> (${ref}).</p>
          <p><strong>Status:</strong> <span style="color: #BE123C; font-weight: bold;">Rejected</span></p>
          <div style="background: #FFF1F2; border: 1px solid #FECDD3; border-radius: 8px; padding: 16px; margin: 16px 0;">
            <h3 style="margin-top: 0; color: #9F1239;">Reason</h3>
            <p style="margin-bottom: 0; color: #881337;">${reason}</p>
          </div>
          <p style="font-size: 13px; color: #475569;">If you have questions or would like to submit an updated payment receipt, please reply to this email or contact ${companyName}.</p>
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
    subject: `Confirmed & Boarding Pass Attached: ${booking.bookingReference} — ${trip?.title || booking.tripTitle}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #0F162A;">
        <h2>Your Expedition is Confirmed, ${name}!</h2>
        <p>We have verified your payment and confirmed your registration for <strong>${tripTitle}</strong>.</p>
        <div style="background: #ECFDF5; border: 1px solid #A7F3D0; border-radius: 8px; padding: 14px; margin: 14px 0;">
          <p style="margin: 4px 0;"><strong>Booking ID:</strong> ${ref}</p>
          <p style="margin: 4px 0;"><strong>Trip:</strong> ${tripTitle}</p>
          <p style="margin: 4px 0;"><strong>Destination:</strong> ${destination}</p>
          <p style="margin: 4px 0;"><strong>Dates:</strong> ${datesLabel}</p>
          <p style="margin: 4px 0;"><strong>Status:</strong> <span style="color: #047857; font-weight: bold;">Confirmed</span></p>
          <p style="margin: 4px 0;"><strong>Total Paid:</strong> ${amount}</p>
        </div>
        <p><strong>Your personalized Boarding Pass PDF is attached to this email.</strong> Please keep it handy for check-in at departure.</p>
        ${whatsappButton}
        <div style="background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 8px; padding: 16px; margin: 16px 0;">
          <h3 style="margin-top: 0;">Trip Guidelines &amp; Pickup</h3>
          ${instructionsList}
        </div>
        <p style="font-size: 12px; color: #64748B;">${companyName} — See you in the mountains!</p>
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
  const attachments: EmailAttachment[] = [];

  if (template === 'booking_confirmed' && booking.bookingStatus === 'Confirmed') {
    const bp = await getOrCreateBoardingPassPdf(db, booking, trip);
    attachments.push({
      filename: bp.filename,
      content: bp.buffer,
      contentType: 'application/pdf'
    });
  }

  const now = new Date().toISOString();
  const result = await deliverEmail({
    to: booking.email,
    subject,
    html,
    attachments: attachments.length > 0 ? attachments : undefined
  });

  await db.run(
    `
    INSERT INTO email_logs (
      booking_id, recipient_email, template, subject, status, provider, error_message, attachment_name, attempts, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `,
    booking.id,
    booking.email,
    template,
    subject,
    result.status,
    result.provider,
    result.error ?? null,
    result.attachmentName ?? null,
    result.attempts,
    now
  );

  return result;
}
