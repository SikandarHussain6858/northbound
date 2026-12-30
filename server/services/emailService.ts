import nodemailer from 'nodemailer';
import type { AppDatabase } from '../db.js';
import type { Booking } from '../../src/types/booking.js';
import type { Trip } from '../../src/types/trip.js';
import { getCompanySettings } from '../routes/settings.js';
import { getLiveTripById } from '../mappers.js';
import { getOrCreateBoardingPassPdf } from './boardingPassService.js';
import {
  buildBookingConfirmedEmail,
  buildBookingPendingEmail,
  buildBookingRejectedEmail,
  buildNewsletterWelcomeEmail,
  buildUnsubscribeUrl
} from './emailTemplates.js';

export type EmailTemplate = 'booking_pending' | 'booking_confirmed' | 'booking_rejected';

export interface EmailAttachment {
  filename: string;
  content: Buffer;
  contentType: string;
}

export interface EmailDeliveryParams {
  to: string;
  subject: string;
  html: string;
  text?: string;
  replyTo?: string;
  headers?: Record<string, string>;
  attachments?: EmailAttachment[];
  maxAttempts?: number;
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

async function deliverOnce(
  params: Omit<EmailDeliveryParams, 'maxAttempts'>
): Promise<Omit<EmailDeliveryResult, 'attempts'>> {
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
          reply_to: params.replyTo || undefined,
          subject: params.subject,
          html: params.html,
          text: params.text || undefined,
          headers: params.headers || undefined,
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
        replyTo: params.replyTo,
        subject: params.subject,
        html: params.html,
        text: params.text,
        headers: params.headers,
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

export async function deliverEmail(params: EmailDeliveryParams): Promise<EmailDeliveryResult> {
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

export async function deliverEmailBatch(
  messages: Array<Omit<EmailDeliveryParams, 'maxAttempts'>>
): Promise<EmailDeliveryResult[]> {
  if (messages.length === 0) return [];

  const resendKey = process.env.RESEND_API_KEY?.trim();
  const smtpUser = process.env.SMTP_USER?.trim();
  const smtpPass = process.env.SMTP_PASS?.replace(/\s+/g, '');

  // Use pooled SMTP when Gmail/SMTP is active (and Resend isn't overriding)
  if (!resendKey && smtpUser && smtpPass) {
    const host = process.env.SMTP_HOST?.trim() || 'smtp.gmail.com';
    const port = Number(process.env.SMTP_PORT || 465);
    const fromEmail = process.env.EMAIL_FROM?.trim() || `Northbound by HBR <${smtpUser}>`;

    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      pool: true,
      maxConnections: 3,
      maxMessages: 100,
      auth: { user: smtpUser, pass: smtpPass },
      connectionTimeout: 8000,
      greetingTimeout: 8000,
      socketTimeout: 12000
    });

    const results: EmailDeliveryResult[] = [];
    try {
      for (let i = 0; i < messages.length; i++) {
        const msg = messages[i];
        const attachmentName = msg.attachments?.[0]?.filename;
        let sent = false;
        let lastErr = '';
        let attempts = 0;

        for (let attempt = 1; attempt <= 2; attempt++) {
          attempts = attempt;
          try {
            await transporter.sendMail({
              from: fromEmail,
              to: msg.to,
              replyTo: msg.replyTo,
              subject: msg.subject,
              html: msg.html,
              text: msg.text,
              headers: msg.headers,
              attachments: msg.attachments?.map((att) => ({
                filename: att.filename,
                content: att.content,
                contentType: att.contentType
              }))
            });
            sent = true;
            break;
          } catch (err) {
            lastErr = err instanceof Error ? err.message : 'SMTP batch send failed';
            if (attempt < 2 && process.env.NODE_ENV !== 'test') {
              await sleep(250);
            }
          }
        }

        results.push(
          sent
            ? { status: 'sent', provider: 'smtp', attempts, attachmentName }
            : { status: 'failed', provider: 'smtp', error: lastErr, attempts, attachmentName }
        );

        if (i < messages.length - 1 && process.env.NODE_ENV !== 'test') {
          await sleep(120);
        }
      }
    } finally {
      transporter.close();
    }
    return results;
  }

  const results: EmailDeliveryResult[] = [];
  for (const msg of messages) {
    results.push(await deliverEmail({ ...msg, maxAttempts: 2 }));
  }
  return results;
}

export async function sendBookingEmail(
  db: AppDatabase,
  template: EmailTemplate,
  booking: Booking,
  trip?: Trip | null
): Promise<EmailDeliveryResult> {
  const settings = await getCompanySettings(db);

  if (template === 'booking_confirmed' && booking.bookingStatus === 'Confirmed') {
    const rawParticipants =
      booking.participants && booking.participants.length > 0
        ? booking.participants
        : [{ name: booking.customerName, email: booking.email, phoneNumber: booking.phoneNumber }];
    const totalTravelers = rawParticipants.length;

    const recipients = rawParticipants
      .map((p, idx) => ({
        idx,
        name: p.name?.trim() || booking.customerName,
        email: p.email?.trim() || (idx === 0 ? booking.email : '')
      }))
      .filter((r) => Boolean(r.email));

    let firstSuccess: EmailDeliveryResult | null = null;
    let lastResult: EmailDeliveryResult | null = null;

    for (const recipient of recipients) {
      const bp = await getOrCreateBoardingPassPdf(db, booking, trip, recipient.idx);
      const rendered = buildBookingConfirmedEmail({
        booking,
        trip,
        settings,
        participant: {
          name: recipient.name,
          email: recipient.email,
          index: recipient.idx,
          total: totalTravelers
        }
      });

      const result = await deliverEmail({
        to: recipient.email,
        replyTo: settings.contactEmail || undefined,
        subject: rendered.subject,
        html: rendered.html,
        text: rendered.text,
        attachments: [
          {
            filename: bp.filename,
            content: bp.buffer,
            contentType: 'application/pdf'
          }
        ]
      });

      await db.run(
        `
        INSERT INTO email_logs (
          booking_id, recipient_email, template, subject, status, provider, error_message, attachment_name, attempts, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `,
        booking.id,
        recipient.email,
        template,
        rendered.subject,
        result.status,
        result.provider,
        result.error ?? null,
        result.attachmentName ?? null,
        result.attempts,
        new Date().toISOString()
      );

      lastResult = result;
      if (!firstSuccess && (result.status === 'sent' || result.status === 'logged')) {
        firstSuccess = result;
      }
    }

    return (
      firstSuccess ||
      lastResult || {
        status: 'failed',
        provider: 'console',
        error: 'No valid recipient emails found for booking.',
        attempts: 1
      }
    );
  }

  const rendered =
    template === 'booking_rejected'
      ? buildBookingRejectedEmail({ booking, trip, settings })
      : buildBookingPendingEmail({ booking, trip, settings });

  const now = new Date().toISOString();
  const result = await deliverEmail({
    to: booking.email,
    replyTo: settings.contactEmail || undefined,
    subject: rendered.subject,
    html: rendered.html,
    text: rendered.text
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
    rendered.subject,
    result.status,
    result.provider,
    result.error ?? null,
    result.attachmentName ?? null,
    result.attempts,
    now
  );

  return result;
}

export async function sendWelcomeEmail(
  db: AppDatabase,
  params: { email: string; fullName: string }
): Promise<EmailDeliveryResult> {
  const settings = await getCompanySettings(db);
  const nextTripRow = await db.get<{ id: string }>(
    "SELECT id FROM trips WHERE status = 'Published' ORDER BY departure_date ASC LIMIT 1"
  );
  const featuredTrip = nextTripRow ? await getLiveTripById(db, nextTripRow.id) : null;
  const rendered = buildNewsletterWelcomeEmail({
    fullName: params.fullName,
    email: params.email,
    settings,
    featuredTrip
  });
  const unsubscribeUrl = buildUnsubscribeUrl(params.email);

  return deliverEmail({
    to: params.email,
    replyTo: settings.contactEmail || undefined,
    subject: rendered.subject,
    html: rendered.html,
    text: rendered.text,
    headers: {
      'List-Unsubscribe': `<${unsubscribeUrl}>`,
      'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click'
    },
    maxAttempts: 2
  });
}
