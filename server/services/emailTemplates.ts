import crypto from 'node:crypto';
import type { Booking } from '../../src/types/booking.js';
import type { Trip } from '../../src/types/trip.js';
import type { PastTrip } from '../../src/types/pastTrip.js';
import type { CompanySettings } from '../../src/types/settings.js';

export type CampaignTemplateType =
  | 'trip_launch'
  | 'last_call'
  | 'past_trip_story'
  | 'custom_announcement'
  | 'custom_email';

export interface RenderedEmail {
  subject: string;
  preheader: string;
  html: string;
  text: string;
}

export interface CampaignRenderInput {
  templateType: CampaignTemplateType;
  recipientName: string;
  recipientEmail: string;
  settings: CompanySettings;
  trip?: Trip | null;
  pastTrip?: PastTrip | null;
  subject?: string;
  preheader?: string;
  eyebrow?: string;
  headline?: string;
  customMessage?: string;
  ctaLabel?: string;
  ctaUrl?: string;
  heroImage?: string;
  unsubscribeUrl?: string;
}

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function getPublicAppUrl(): string {
  return (process.env.PUBLIC_APP_URL || 'https://northboundbyhbr.vercel.app').replace(/\/+$/, '');
}

export function toAbsoluteUrl(pathOrUrl?: string | null): string | undefined {
  if (!pathOrUrl) return undefined;
  const trimmed = pathOrUrl.trim();
  if (!trimmed) return undefined;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (trimmed.startsWith('/')) return `${getPublicAppUrl()}${trimmed}`;
  return undefined;
}

export function formatPakistaniWhatsAppDigits(rawPhone?: string): string {
  const digits = (rawPhone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('92')) return digits;
  if (digits.startsWith('0')) return `92${digits.slice(1)}`;
  if (digits.length === 10 && digits.startsWith('3')) return `92${digits}`;
  return digits;
}

export function buildWhatsAppChatUrl(phone?: string, message?: string): string | undefined {
  const digits = formatPakistaniWhatsAppDigits(phone);
  if (!digits) return undefined;
  const query = message ? `?text=${encodeURIComponent(message)}` : '';
  return `https://wa.me/${digits}${query}`;
}

export function buildWhatsAppShareUrl(message: string): string {
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}

function getUnsubscribeSecret(): string {
  return (
    process.env.UNSUBSCRIBE_SECRET?.trim() ||
    process.env.SMTP_PASS?.trim() ||
    process.env.TURSO_AUTH_TOKEN?.trim() ||
    'northbound-unsubscribe-dev-secret'
  );
}

export function signUnsubscribeToken(email: string): string {
  const normalized = email.trim().toLowerCase();
  const payload = Buffer.from(normalized, 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getUnsubscribeSecret())
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

export function verifyUnsubscribeToken(token: string): string | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  if (!payload || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', getUnsubscribeSecret())
    .update(payload)
    .digest('base64url');

  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const email = Buffer.from(payload, 'base64url').toString('utf8').trim().toLowerCase();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
    return email;
  } catch {
    return null;
  }
}

export function buildUnsubscribeUrl(email: string): string {
  return `${getPublicAppUrl()}/api/unsubscribe?token=${encodeURIComponent(signUnsubscribeToken(email))}`;
}

function safeHref(url?: string | null): string | undefined {
  if (!url) return undefined;
  const trimmed = url.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return undefined;
}

function renderParagraphs(text: string): string {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map(
      (line) =>
        `<p style="margin:0 0 12px 0;font-size:15px;line-height:1.65;color:#334155;">${escapeHtml(line)}</p>`
    )
    .join('');
}

interface LayoutOptions {
  preheader: string;
  settings: CompanySettings;
  eyebrow?: string;
  eyebrowTone?: 'navy' | 'emerald' | 'amber' | 'rose';
  headline: string;
  heroImage?: string;
  heroAlt?: string;
  bodyHtml: string;
  primaryCta?: { label: string; url: string; tone?: 'navy' | 'emerald' };
  secondaryCta?: { label: string; url: string };
  unsubscribeUrl?: string;
}

function renderEmailLayout(opts: LayoutOptions): string {
  const publicUrl = getPublicAppUrl();
  const companyName = escapeHtml(opts.settings.companyName || 'Northbound by HBR');
  const tagline = escapeHtml(opts.settings.tagline || 'Curated Expeditions in Northern Pakistan');
  const logoUrl = `${publicUrl}/assets/northbound-logo-white.png`;
  const preheaderSafe = escapeHtml(opts.preheader);

  const toneMap = {
    navy: { bg: '#E2E8F0', fg: '#0F162A' },
    emerald: { bg: '#ECFDF5', fg: '#047857' },
    amber: { bg: '#FFFBEB', fg: '#B45309' },
    rose: { bg: '#FFF1F2', fg: '#BE123C' }
  };
  const eyebrowColors = toneMap[opts.eyebrowTone || 'navy'];

  const heroSection = opts.heroImage
    ? `
      <tr>
        <td style="padding:0;background-color:#0F162A;">
          <img src="${escapeHtml(opts.heroImage)}" alt="${escapeHtml(opts.heroAlt || opts.headline)}" width="600" style="display:block;width:100%;max-height:280px;object-fit:cover;border:0;" />
        </td>
      </tr>
    `
    : '';

  const eyebrowHtml = opts.eyebrow
    ? `<div style="display:inline-block;padding:5px 12px;border-radius:999px;background-color:${eyebrowColors.bg};color:${eyebrowColors.fg};font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;margin-bottom:14px;">${escapeHtml(opts.eyebrow)}</div>`
    : '';

  const primaryBg = opts.primaryCta?.tone === 'emerald' ? '#047857' : '#0F162A';
  const primaryButton = opts.primaryCta
    ? `
      <td style="padding:0 10px 10px 0;">
        <a href="${escapeHtml(opts.primaryCta.url)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;background-color:${primaryBg};color:#FFFFFF;font-size:14px;font-weight:700;text-decoration:none;padding:13px 24px;border-radius:10px;">
          ${escapeHtml(opts.primaryCta.label)}
        </a>
      </td>
    `
    : '';

  const secondaryButton = opts.secondaryCta
    ? `
      <td style="padding:0 0 10px 0;">
        <a href="${escapeHtml(opts.secondaryCta.url)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;background-color:#FFFFFF;color:#0F162A;border:1px solid #CBD5E1;font-size:14px;font-weight:600;text-decoration:none;padding:12px 20px;border-radius:10px;">
          ${escapeHtml(opts.secondaryCta.label)}
        </a>
      </td>
    `
    : '';

  const ctaSection =
    primaryButton || secondaryButton
      ? `
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:22px 0 8px 0;">
        <tr>
          ${primaryButton}
          ${secondaryButton}
        </tr>
      </table>
    `
      : '';

  const whatsappHelpUrl = buildWhatsAppChatUrl(
    opts.settings.whatsappNumber,
    `Assalam-o-Alaikum ${opts.settings.companyName || 'Northbound'}, I have a question about an upcoming expedition.`
  );
  const instagramUrl = safeHref(opts.settings.socialLinks?.instagram);
  const facebookUrl = safeHref(opts.settings.socialLinks?.facebook);
  const youtubeUrl = safeHref(opts.settings.socialLinks?.youtube);

  const footerLinks: string[] = [];
  if (whatsappHelpUrl) {
    footerLinks.push(
      `<a href="${escapeHtml(whatsappHelpUrl)}" style="color:#047857;font-weight:600;text-decoration:none;">WhatsApp Support</a>`
    );
  }
  if (instagramUrl) {
    footerLinks.push(
      `<a href="${escapeHtml(instagramUrl)}" style="color:#0F162A;font-weight:600;text-decoration:none;">Instagram</a>`
    );
  }
  if (facebookUrl) {
    footerLinks.push(
      `<a href="${escapeHtml(facebookUrl)}" style="color:#0F162A;font-weight:600;text-decoration:none;">Facebook</a>`
    );
  }
  if (youtubeUrl) {
    footerLinks.push(
      `<a href="${escapeHtml(youtubeUrl)}" style="color:#0F162A;font-weight:600;text-decoration:none;">YouTube</a>`
    );
  }
  footerLinks.push(
    `<a href="${escapeHtml(publicUrl)}" style="color:#0F162A;font-weight:600;text-decoration:none;">Website</a>`
  );

  const unsubscribeSection = opts.unsubscribeUrl
    ? `<p style="margin:12px 0 0 0;font-size:11px;color:#94A3B8;line-height:1.5;">You are receiving this email because you subscribed or traveled with ${companyName}. <a href="${escapeHtml(opts.unsubscribeUrl)}" style="color:#64748B;text-decoration:underline;">Unsubscribe in one click</a>.</p>`
    : '';

  const headlineHtml = opts.headline
    ? `<h1 style="margin:0 0 14px 0;font-family:Georgia,'Times New Roman',serif;font-size:24px;line-height:1.25;color:#0F162A;">${escapeHtml(opts.headline)}</h1>`
    : '';

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(opts.headline || opts.settings.companyName || 'Northbound by HBR')}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#F1F5F9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0F162A;">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${preheaderSafe}&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#F1F5F9;padding:24px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;background-color:#FFFFFF;border-radius:16px;overflow:hidden;border:1px solid #E2E8F0;box-shadow:0 8px 24px rgba(15,22,42,0.06);">
            <tr>
              <td style="background-color:#0F162A;padding:20px 28px;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                  <tr>
                    <td style="vertical-align:middle;">
                      <img src="${escapeHtml(logoUrl)}" alt="${companyName}" height="28" style="display:inline-block;height:28px;width:auto;vertical-align:middle;border:0;" />
                    </td>
                    <td align="right" style="vertical-align:middle;">
                      <span style="font-size:11px;color:#CBD5E1;letter-spacing:0.04em;">${tagline}</span>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            ${heroSection}
            <tr>
              <td style="padding:28px 28px 24px 28px;">
                ${eyebrowHtml}
                ${headlineHtml}
                ${opts.bodyHtml}
                ${ctaSection}
              </td>
            </tr>
            <tr>
              <td style="background-color:#F8FAFC;border-top:1px solid #E2E8F0;padding:20px 28px;text-align:center;">
                <p style="margin:0 0 8px 0;font-size:12px;color:#475569;">
                  ${footerLinks.join(' &nbsp;·&nbsp; ')}
                </p>
                <p style="margin:0;font-size:11px;color:#64748B;line-height:1.5;">
                  ${companyName}${opts.settings.officeAddress ? ` · ${escapeHtml(opts.settings.officeAddress)}` : ''}${opts.settings.contactEmail ? ` · ${escapeHtml(opts.settings.contactEmail)}` : ''}
                </p>
                ${unsubscribeSection}
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

export function buildBookingPendingEmail(params: {
  booking: Booking;
  trip?: Trip | null;
  settings: CompanySettings;
}): RenderedEmail {
  const { booking, trip, settings } = params;
  const publicUrl = getPublicAppUrl();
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

  const bankName = settings.bankDetails?.bankName || process.env.BANK_NAME || 'Meezan Bank Limited';
  const accountTitle =
    settings.bankDetails?.accountTitle || process.env.BANK_ACCOUNT_TITLE || 'Northbound by HBR';
  const accountNumber =
    settings.bankDetails?.iban ||
    settings.bankDetails?.accountNumber ||
    process.env.BANK_ACCOUNT_NUMBER ||
    'PK00MEZN0000000000000000';
  const tripPaymentInstructions = trip?.paymentInstructions?.trim();
  const instructions =
    tripPaymentInstructions ||
    settings.bankDetails?.instructions ||
    `Please use ${booking.bookingReference} as your payment reference and upload your receipt for verification.`;

  const whatsappSupport = buildWhatsAppChatUrl(
    settings.whatsappNumber,
    `Assalam-o-Alaikum, I registered for ${trip?.title || booking.tripTitle} (Ref: ${booking.bookingReference}) and have a question about payment.`
  );

  const bodyHtml = `
    <p style="margin:0 0 14px 0;font-size:15px;line-height:1.65;color:#334155;">
      Assalam-o-Alaikum <strong>${name}</strong>, thank you for registering with <strong>${escapeHtml(settings.companyName || 'Northbound by HBR')}</strong>. Your seat request is in queue and our team is verifying your details.
    </p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#F8FAFC;border:1px solid #E2E8F0;border-radius:12px;margin:16px 0;">
      <tr>
        <td style="padding:16px 18px;font-size:13px;line-height:1.7;color:#334155;">
          <div><strong>Booking ID:</strong> <span style="font-family:monospace;color:#0F162A;">${ref}</span></div>
          <div><strong>Expedition:</strong> ${tripTitle}</div>
          <div><strong>Destination:</strong> ${destination}</div>
          <div><strong>Dates:</strong> ${datesLabel}</div>
          <div><strong>Total Amount:</strong> ${amount}</div>
          <div><strong>Status:</strong> <span style="color:#B45309;font-weight:700;">Pending Verification</span></div>
        </td>
      </tr>
    </table>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#FFFBEB;border:1px solid #FDE68A;border-radius:12px;margin:16px 0;">
      <tr>
        <td style="padding:16px 18px;font-size:13px;line-height:1.65;color:#475569;">
          <div style="font-weight:700;color:#92400E;margin-bottom:6px;">Payment Instructions</div>
          ${
            tripPaymentInstructions
              ? `<div style="white-space:pre-line;">${escapeHtml(tripPaymentInstructions)}</div>`
              : `
                <div><strong>Bank:</strong> ${escapeHtml(bankName)}</div>
                <div><strong>Account Title:</strong> ${escapeHtml(accountTitle)}</div>
                <div><strong>IBAN / Account:</strong> <span style="font-family:monospace;">${escapeHtml(accountNumber)}</span></div>
                <div style="margin-top:6px;">${escapeHtml(instructions)}</div>
              `
          }
        </td>
      </tr>
    </table>
    <p style="margin:0;font-size:13px;line-height:1.6;color:#64748B;">
      Once verified, we will email your confirmed PDF Boarding Pass and private trip WhatsApp group link.
    </p>
  `;

  const subject = `Registration Received (${booking.bookingReference}) — ${trip?.title || booking.tripTitle}`;
  const preheader = `Booking ${booking.bookingReference} received for ${trip?.title || booking.tripTitle}. Track status or view bank instructions inside.`;

  const html = renderEmailLayout({
    preheader,
    settings,
    eyebrow: 'Pending Verification',
    eyebrowTone: 'amber',
    headline: 'We Received Your Registration',
    heroImage: toAbsoluteUrl(trip?.image),
    heroAlt: trip?.title || booking.tripTitle,
    bodyHtml,
    primaryCta: { label: 'Track Your Registration', url: `${publicUrl}/#/track`, tone: 'navy' },
    secondaryCta: whatsappSupport
      ? { label: 'Questions? Chat on WhatsApp', url: whatsappSupport }
      : undefined
  });

  const text = [
    `Assalam-o-Alaikum ${booking.customerName},`,
    `Thank you for registering for ${trip?.title || booking.tripTitle} (${booking.bookingReference}).`,
    `Destination: ${trip?.destination || trip?.location || 'Northern Pakistan'}`,
    `Dates: ${trip?.departureDate && trip?.returnDate ? `${trip.departureDate} to ${trip.returnDate}` : trip?.dates || 'Confirmed dates'}`,
    `Amount: ${booking.formattedAmount}`,
    `Status: Pending Verification`,
    '',
    'Payment Instructions:',
    tripPaymentInstructions || `${bankName} | ${accountTitle} | ${accountNumber} — ${instructions}`,
    '',
    `Track your registration: ${publicUrl}/#/track`
  ].join('\n');

  return { subject, preheader, html, text };
}

export function buildBookingConfirmedEmail(params: {
  booking: Booking;
  trip?: Trip | null;
  settings: CompanySettings;
  participant?: {
    name: string;
    email?: string;
    index?: number;
    total?: number;
  };
}): RenderedEmail {
  const { booking, trip, settings, participant } = params;
  const publicUrl = getPublicAppUrl();
  const recipientName = participant?.name?.trim() || booking.customerName;
  const name = escapeHtml(recipientName);
  const ref = escapeHtml(booking.bookingReference);
  const tripTitle = escapeHtml(trip?.title || booking.tripTitle);
  const destination = escapeHtml(trip?.destination || trip?.location || 'Northern Pakistan');
  const datesLabel = escapeHtml(
    trip?.departureDate && trip?.returnDate
      ? `${trip.departureDate} to ${trip.returnDate}`
      : trip?.dates || 'Confirmed dates'
  );
  const amount = escapeHtml(booking.formattedAmount);

  const tripDeepLink = trip?.id ? `${publicUrl}/?trip=${encodeURIComponent(trip.id)}` : publicUrl;
  const inviteFriendUrl = buildWhatsAppShareUrl(
    `Assalam-o-Alaikum! I just got confirmed for ${trip?.title || booking.tripTitle} (${trip?.dates || 'upcoming departure'}) with Northbound by HBR. Come join me before seats fill up: ${tripDeepLink}`
  );
  const whatsappGroupUrl = safeHref(trip?.whatsappGroupLink);

  const instructionsList =
    trip?.instructions && trip.instructions.length > 0
      ? `<ul style="margin:6px 0 0 18px;padding:0;color:#334155;">${trip.instructions
          .map((item) => `<li style="margin-bottom:4px;">${escapeHtml(item)}</li>`)
          .join('')}</ul>`
      : '<p style="margin:6px 0 0 0;color:#334155;">Our expedition lead will share exact pickup coordinates 48 hours before departure.</p>';

  const bodyHtml = `
    <p style="margin:0 0 14px 0;font-size:15px;line-height:1.65;color:#334155;">
      Assalam-o-Alaikum <strong>${name}</strong>, your payment has been verified and your spot for <strong>${tripTitle}</strong> is officially confirmed. Your personalized <strong>Boarding Pass PDF is attached</strong> to this email.
    </p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#ECFDF5;border:1px solid #A7F3D0;border-radius:12px;margin:16px 0;">
      <tr>
        <td style="padding:16px 18px;font-size:13px;line-height:1.7;color:#065F46;">
          <div><strong>Booking ID:</strong> <span style="font-family:monospace;">${ref}</span></div>
          ${
            participant && participant.total && participant.total > 1
              ? `<div><strong>Traveler:</strong> ${name} (Traveler ${(participant.index ?? 0) + 1} of ${participant.total})</div>`
              : ''
          }
          <div><strong>Expedition:</strong> ${tripTitle}</div>
          <div><strong>Destination:</strong> ${destination}</div>
          <div><strong>Dates:</strong> ${datesLabel}</div>
          <div><strong>Total Paid:</strong> ${amount}</div>
          <div><strong>Status:</strong> <strong>Confirmed</strong></div>
        </td>
      </tr>
    </table>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#F8FAFC;border:1px solid #E2E8F0;border-radius:12px;margin:16px 0;">
      <tr>
        <td style="padding:16px 18px;font-size:13px;line-height:1.6;">
          <div style="font-weight:700;color:#0F162A;">Trip Guidelines &amp; Pickup</div>
          ${instructionsList}
        </td>
      </tr>
    </table>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#F8FAFC;border:1px dashed #CBD5E1;border-radius:12px;margin:16px 0;">
      <tr>
        <td style="padding:14px 18px;font-size:13px;line-height:1.6;color:#334155;">
          <strong style="color:#0F162A;">Traveling with friends?</strong> Share the trip registration link directly on WhatsApp so they can book the same departure before seats close.
        </td>
      </tr>
    </table>
  `;

  const subject = `Confirmed & Boarding Pass Attached: ${booking.bookingReference} — ${trip?.title || booking.tripTitle}`;
  const preheader = `You're confirmed for ${trip?.title || booking.tripTitle}! Your PDF Boarding Pass is attached.`;

  const html = renderEmailLayout({
    preheader,
    settings,
    eyebrow: 'Booking Confirmed',
    eyebrowTone: 'emerald',
    headline: `Your Expedition is Confirmed, ${recipientName.split(' ')[0]}!`,
    heroImage: toAbsoluteUrl(trip?.image),
    heroAlt: trip?.title || booking.tripTitle,
    bodyHtml,
    primaryCta: whatsappGroupUrl
      ? { label: 'Join Trip WhatsApp Group', url: whatsappGroupUrl, tone: 'emerald' }
      : { label: 'View Your Booking', url: `${publicUrl}/#/track`, tone: 'emerald' },
    secondaryCta: { label: 'Invite a Friend on WhatsApp', url: inviteFriendUrl }
  });

  const text = [
    `Your Expedition is Confirmed, ${recipientName}!`,
    `Booking ID: ${booking.bookingReference}`,
    participant && participant.total && participant.total > 1
      ? `Traveler: ${recipientName} (Traveler ${(participant.index ?? 0) + 1} of ${participant.total})`
      : '',
    `Trip: ${trip?.title || booking.tripTitle}`,
    `Dates: ${trip?.departureDate && trip?.returnDate ? `${trip.departureDate} to ${trip.returnDate}` : trip?.dates || 'Confirmed dates'}`,
    `Total Paid: ${booking.formattedAmount}`,
    '',
    'Your personalized Boarding Pass PDF is attached to this email.',
    whatsappGroupUrl ? `Join Trip WhatsApp Group: ${whatsappGroupUrl}` : '',
    `Invite a friend to join this trip: ${tripDeepLink}`
  ]
    .filter(Boolean)
    .join('\n');

  return { subject, preheader, html, text };
}

export function buildBookingRejectedEmail(params: {
  booking: Booking;
  trip?: Trip | null;
  settings: CompanySettings;
}): RenderedEmail {
  const { booking, trip, settings } = params;
  const publicUrl = getPublicAppUrl();
  const reason = booking.rejectionReason || 'Your registration could not be confirmed at this time.';
  const whatsappUrl = buildWhatsAppChatUrl(
    settings.whatsappNumber,
    `Assalam-o-Alaikum, my registration ${booking.bookingReference} for ${trip?.title || booking.tripTitle} was marked as rejected. Can we resolve this?`
  );

  const bodyHtml = `
    <p style="margin:0 0 14px 0;font-size:15px;line-height:1.65;color:#334155;">
      Assalam-o-Alaikum <strong>${escapeHtml(booking.customerName)}</strong>, we reviewed your registration for <strong>${escapeHtml(trip?.title || booking.tripTitle)}</strong> (<span style="font-family:monospace;">${escapeHtml(booking.bookingReference)}</span>).
    </p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#FFF1F2;border:1px solid #FECDD3;border-radius:12px;margin:16px 0;">
      <tr>
        <td style="padding:16px 18px;font-size:13px;line-height:1.65;color:#881337;">
          <div style="font-weight:700;color:#9F1239;margin-bottom:4px;">Note from our team</div>
          <div>${escapeHtml(reason)}</div>
        </td>
      </tr>
    </table>
    <p style="margin:0;font-size:14px;line-height:1.65;color:#475569;">
      If this was a receipt readability or transfer timing issue, message us on WhatsApp and we will help you sort it out right away.
    </p>
  `;

  const subject = `Registration Update (${booking.bookingReference}) — ${trip?.title || booking.tripTitle}`;
  const preheader = `Action needed for booking ${booking.bookingReference}. Message us on WhatsApp to resolve.`;

  const html = renderEmailLayout({
    preheader,
    settings,
    eyebrow: 'Registration Update',
    eyebrowTone: 'rose',
    headline: 'Update on Your Registration',
    bodyHtml,
    primaryCta: whatsappUrl
      ? { label: 'Message Us on WhatsApp', url: whatsappUrl, tone: 'navy' }
      : { label: 'Browse Upcoming Trips', url: `${publicUrl}/#upcoming-trips`, tone: 'navy' },
    secondaryCta: whatsappUrl
      ? { label: 'Browse Upcoming Trips', url: `${publicUrl}/#upcoming-trips` }
      : undefined
  });

  const text = [
    `Assalam-o-Alaikum ${booking.customerName},`,
    `We reviewed your registration ${booking.bookingReference} for ${trip?.title || booking.tripTitle}.`,
    `Reason: ${reason}`,
    whatsappUrl ? `Message us on WhatsApp to resolve: ${whatsappUrl}` : '',
    `Browse upcoming trips: ${publicUrl}/#upcoming-trips`
  ]
    .filter(Boolean)
    .join('\n');

  return { subject, preheader, html, text };
}

export function buildNewsletterWelcomeEmail(params: {
  fullName: string;
  email: string;
  settings: CompanySettings;
  featuredTrip?: Trip | null;
}): RenderedEmail {
  const { fullName, email, settings, featuredTrip } = params;
  const publicUrl = getPublicAppUrl();
  const companyName = settings.companyName || 'Northbound by HBR';
  const greetingName =
    fullName && fullName !== 'Newsletter Subscriber' ? fullName.split(' ')[0] : 'Explorer';
  const unsubscribeUrl = buildUnsubscribeUrl(email);

  const featuredBlock = featuredTrip
    ? `
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#F8FAFC;border:1px solid #E2E8F0;border-radius:12px;margin:18px 0;">
        <tr>
          <td style="padding:16px 18px;">
            <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;color:#047857;margin-bottom:6px;">Next Upcoming Departure</div>
            <div style="font-family:Georgia,'Times New Roman',serif;font-size:18px;font-weight:700;color:#0F162A;margin-bottom:6px;">${escapeHtml(featuredTrip.title)}</div>
            <div style="font-size:13px;color:#475569;line-height:1.6;">
              ${escapeHtml(featuredTrip.destination)} · ${escapeHtml(featuredTrip.dates)} · <strong>${escapeHtml(featuredTrip.formattedPrice)}</strong>
            </div>
          </td>
        </tr>
      </table>
    `
    : '';

  const bodyHtml = `
    <p style="margin:0 0 12px 0;font-size:15px;line-height:1.65;color:#334155;">
      Assalam-o-Alaikum <strong>${escapeHtml(greetingName)}</strong>, welcome to <strong>${escapeHtml(companyName)}</strong>!
    </p>
    <p style="margin:0 0 12px 0;font-size:15px;line-height:1.65;color:#334155;">
      You are now on our priority list for small-group expeditions across Hunza, Skardu, Fairy Meadows, and Kumrat. Subscribers get early access before public seats fill up.
    </p>
    ${featuredBlock}
  `;

  const whatsappChat = buildWhatsAppChatUrl(
    settings.whatsappNumber,
    `Assalam-o-Alaikum ${companyName}, I just joined your email list and wanted to ask about upcoming trips!`
  );

  const subject = `Welcome to ${companyName} — You're on the Early-Access List`;
  const preheader = featuredTrip
    ? `Early access unlocked! Next up: ${featuredTrip.title} (${featuredTrip.dates}).`
    : 'Early access unlocked for upcoming Northern Pakistan expeditions.';

  const html = renderEmailLayout({
    preheader,
    settings,
    eyebrow: 'Early-Access Community',
    eyebrowTone: 'emerald',
    headline: 'Welcome to the Mountains',
    heroImage: featuredTrip ? toAbsoluteUrl(featuredTrip.image) : undefined,
    heroAlt: featuredTrip?.title || companyName,
    bodyHtml,
    primaryCta: featuredTrip
      ? {
          label: 'Explore This Expedition',
          url: `${publicUrl}/?trip=${encodeURIComponent(featuredTrip.id)}`,
          tone: 'navy'
        }
      : { label: 'Browse Upcoming Trips', url: `${publicUrl}/#upcoming-trips`, tone: 'navy' },
    secondaryCta: whatsappChat ? { label: 'Chat on WhatsApp', url: whatsappChat } : undefined,
    unsubscribeUrl
  });

  const text = [
    `Assalam-o-Alaikum ${greetingName}, welcome to ${companyName}!`,
    'You are now on our early-access list for upcoming Northern Pakistan expeditions.',
    featuredTrip
      ? `Next departure: ${featuredTrip.title} (${featuredTrip.dates}) — ${featuredTrip.formattedPrice}: ${publicUrl}/?trip=${encodeURIComponent(featuredTrip.id)}`
      : `Browse upcoming trips: ${publicUrl}/#upcoming-trips`,
    `Unsubscribe: ${unsubscribeUrl}`
  ].join('\n');

  return { subject, preheader, html, text };
}

export function buildCampaignEmail(input: CampaignRenderInput): RenderedEmail {
  const { templateType, recipientName, recipientEmail, settings, trip, pastTrip } = input;
  const publicUrl = getPublicAppUrl();
  const companyName = settings.companyName || 'Northbound by HBR';
  const firstName =
    recipientName && recipientName !== 'Newsletter Subscriber'
      ? recipientName.split(' ')[0]
      : 'Explorer';
  const unsubscribeUrl = input.unsubscribeUrl || buildUnsubscribeUrl(recipientEmail);

  if (templateType === 'custom_email') {
    const personalize = (s: string) => s.replace(/\{\{\s*name\s*\}\}/gi, firstName);
    const subject = personalize(input.subject?.trim() || `Message from ${companyName}`);
    const headline = input.headline?.trim() ? personalize(input.headline.trim()) : '';
    const eyebrow = input.eyebrow?.trim() || undefined;
    const rawMessage = input.customMessage?.trim() || '';
    const message = rawMessage ? personalize(rawMessage) : '';
    const preheader =
      input.preheader?.trim() ||
      (message ? message.replace(/\s+/g, ' ').slice(0, 120) : `Message from ${companyName}`);
    const ctaLabel = input.ctaLabel?.trim() || '';
    const ctaUrl = safeHref(input.ctaUrl?.trim()) || toAbsoluteUrl(input.ctaUrl?.trim()) || '';
    const primaryCta =
      ctaLabel && ctaUrl ? { label: ctaLabel, url: ctaUrl, tone: 'navy' as const } : undefined;
    const bodyHtml = message
      ? renderParagraphs(message)
      : '<p style="margin:0;font-size:15px;line-height:1.65;color:#94A3B8;font-style:italic;">Your custom email message will appear here...</p>';

    const html = renderEmailLayout({
      preheader,
      settings,
      eyebrow,
      eyebrowTone: 'navy',
      headline,
      heroImage: toAbsoluteUrl(input.heroImage),
      heroAlt: headline || companyName,
      bodyHtml,
      primaryCta,
      unsubscribeUrl
    });

    const text = [
      headline,
      message,
      primaryCta ? `${primaryCta.label}: ${primaryCta.url}` : '',
      `Unsubscribe: ${unsubscribeUrl}`
    ]
      .filter(Boolean)
      .join('\n\n');

    return { subject, preheader, html, text };
  }

  const tripUrl = trip?.id
    ? `${publicUrl}/?trip=${encodeURIComponent(trip.id)}`
    : `${publicUrl}/#upcoming-trips`;

  let defaultSubject = `Update from ${companyName}`;
  let defaultPreheader = `Explore curated Northern Pakistan expeditions with ${companyName}.`;
  let defaultEyebrow = 'Expedition Dispatch';
  let eyebrowTone: 'navy' | 'emerald' | 'amber' | 'rose' = 'navy';
  let defaultHeadline = 'Your Next Northern Escape Awaits';
  let defaultMessage = 'Join our next small-group departure from Islamabad.';
  let defaultCtaLabel = 'View Upcoming Trips';
  let defaultCtaUrl = tripUrl;
  let defaultHeroImage = toAbsoluteUrl(input.heroImage || trip?.image);
  let extraBlockHtml = '';
  let secondaryCta: { label: string; url: string } | undefined;

  if (templateType === 'trip_launch' && trip) {
    defaultSubject = `New Expedition Launch: ${trip.title} (${trip.dates})`;
    defaultPreheader = `${trip.destination} · ${trip.duration} · Starting at ${trip.formattedPrice}. Reserve your seat early.`;
    defaultEyebrow = 'New Expedition Launch';
    eyebrowTone = 'emerald';
    defaultHeadline = trip.title;
    defaultMessage = trip.description;
    defaultCtaLabel = 'Reserve Your Seat';
    defaultCtaUrl = tripUrl;
    defaultHeroImage = toAbsoluteUrl(input.heroImage || trip.image);

    const highlightsHtml =
      trip.highlights && trip.highlights.length > 0
        ? `<ul style="margin:10px 0 0 18px;padding:0;font-size:13px;line-height:1.65;color:#334155;">${trip.highlights
            .slice(0, 3)
            .map((h) => `<li style="margin-bottom:4px;">${escapeHtml(h)}</li>`)
            .join('')}</ul>`
        : '';

    extraBlockHtml = `
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#F8FAFC;border:1px solid #E2E8F0;border-radius:12px;margin:16px 0;">
        <tr>
          <td style="padding:16px 18px;font-size:13px;line-height:1.65;color:#334155;">
            <div><strong>Destination:</strong> ${escapeHtml(trip.destination)}</div>
            <div><strong>Dates:</strong> ${escapeHtml(trip.dates)} (${escapeHtml(trip.duration)})</div>
            <div><strong>Price:</strong> <strong style="color:#0F162A;">${escapeHtml(trip.formattedPrice)}</strong> per person</div>
            ${highlightsHtml}
          </td>
        </tr>
      </table>
    `;

    secondaryCta = {
      label: 'Share with a Friend',
      url: buildWhatsAppShareUrl(
        `Check out ${trip.title} (${trip.dates}) with ${companyName}! ${tripUrl}`
      )
    };
  } else if (templateType === 'last_call' && trip) {
    const seatsText =
      !trip.unlimitedCapacity && trip.spotsLeft !== null && trip.spotsLeft > 0
        ? `Only ${trip.spotsLeft} Seats Left`
        : 'Limited Seats Remaining';
    defaultSubject = `${seatsText}: ${trip.title} (${trip.dates})`;
    defaultPreheader = `Seats are filling fast for ${trip.title}. Lock in your spot before registration closes.`;
    defaultEyebrow = seatsText;
    eyebrowTone = 'amber';
    defaultHeadline = `Final Call for ${trip.title}`;
    defaultMessage = `Our ${trip.dates} departure to ${trip.destination} is almost full. If you have been thinking about joining this route, now is the best time to confirm your seat.`;
    defaultCtaLabel = 'Claim Your Seat Now';
    defaultCtaUrl = tripUrl;
    defaultHeroImage = toAbsoluteUrl(input.heroImage || trip.image);

    extraBlockHtml = `
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#FFFBEB;border:1px solid #FDE68A;border-radius:12px;margin:16px 0;">
        <tr>
          <td style="padding:14px 18px;font-size:13px;line-height:1.65;color:#78350F;">
            <strong>${escapeHtml(trip.destination)}</strong> · ${escapeHtml(trip.dates)} · <strong>${escapeHtml(trip.formattedPrice)}</strong> / person
          </td>
        </tr>
      </table>
    `;

    const waAsk = buildWhatsAppChatUrl(
      settings.whatsappNumber,
      `Assalam-o-Alaikum, are seats still open for ${trip.title} (${trip.dates})?`
    );
    if (waAsk) {
      secondaryCta = { label: 'Ask on WhatsApp', url: waAsk };
    }
  } else if (templateType === 'past_trip_story') {
    const storyTitle = pastTrip?.title || 'Highlights from the North';
    defaultSubject = pastTrip
      ? `Stories from ${pastTrip.title} — Plus What's Next`
      : `Highlights from the North — ${companyName}`;
    defaultPreheader = pastTrip
      ? `${pastTrip.location} (${pastTrip.dateLabel}) highlights & upcoming departures.`
      : `Relive moments from our recent northern routes.`;
    defaultEyebrow = pastTrip ? `${pastTrip.location} · ${pastTrip.dateLabel}` : 'Past Expedition';
    eyebrowTone = 'navy';
    defaultHeadline = storyTitle;
    defaultMessage =
      pastTrip?.summary ||
      'Thank you to everyone who traveled with us on our latest northern route. Here is a look back — and where we are heading next.';
    defaultHeroImage = toAbsoluteUrl(input.heroImage || pastTrip?.coverImage || trip?.image);

    const reelHref = safeHref(pastTrip?.reelUrl);
    if (trip) {
      defaultCtaLabel = `Reserve ${trip.title}`;
      defaultCtaUrl = tripUrl;
      extraBlockHtml = `
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#ECFDF5;border:1px solid #A7F3D0;border-radius:12px;margin:16px 0;">
          <tr>
            <td style="padding:14px 18px;font-size:13px;line-height:1.65;color:#065F46;">
              <strong>Up Next: ${escapeHtml(trip.title)}</strong><br/>
              ${escapeHtml(trip.dates)} · ${escapeHtml(trip.formattedPrice)} per person
            </td>
          </tr>
        </table>
      `;
      if (reelHref) {
        secondaryCta = { label: 'Watch Expedition Reel', url: reelHref };
      }
    } else if (reelHref) {
      defaultCtaLabel = 'Watch Expedition Reel';
      defaultCtaUrl = reelHref;
      secondaryCta = { label: 'Browse Upcoming Trips', url: `${publicUrl}/#upcoming-trips` };
    }
  } else {
    defaultSubject = `${companyName} — Expedition Update`;
    defaultPreheader = `A quick update from ${companyName}.`;
    defaultEyebrow = 'Community Update';
    defaultHeadline = `Greetings from ${companyName}`;
    defaultMessage =
      'We have exciting mountain routes and seasonal departures lined up. Reply to this email or message us on WhatsApp if you want help picking your next trip.';
    defaultCtaLabel = 'Explore Northbound';
    defaultCtaUrl = `${publicUrl}/#upcoming-trips`;
  }

  const subject = input.subject?.trim() || defaultSubject;
  const preheader = input.preheader?.trim() || defaultPreheader;
  const eyebrow = input.eyebrow?.trim() || defaultEyebrow;
  const headline = input.headline?.trim() || defaultHeadline;
  const message = input.customMessage?.trim() || defaultMessage;
  const ctaLabel = input.ctaLabel?.trim() || defaultCtaLabel;
  const ctaUrl = safeHref(input.ctaUrl?.trim()) || toAbsoluteUrl(input.ctaUrl?.trim()) || defaultCtaUrl;

  const bodyHtml = `
    <p style="margin:0 0 12px 0;font-size:15px;line-height:1.65;color:#334155;">
      Assalam-o-Alaikum <strong>${escapeHtml(firstName)}</strong>,
    </p>
    ${renderParagraphs(message)}
    ${extraBlockHtml}
  `;

  const html = renderEmailLayout({
    preheader,
    settings,
    eyebrow,
    eyebrowTone,
    headline,
    heroImage: defaultHeroImage,
    heroAlt: headline,
    bodyHtml,
    primaryCta: ctaLabel && ctaUrl ? { label: ctaLabel, url: ctaUrl, tone: 'navy' } : undefined,
    secondaryCta,
    unsubscribeUrl
  });

  const text = [
    `Assalam-o-Alaikum ${firstName},`,
    '',
    headline,
    message,
    '',
    ctaLabel && ctaUrl ? `${ctaLabel}: ${ctaUrl}` : '',
    `Unsubscribe: ${unsubscribeUrl}`
  ]
    .filter(Boolean)
    .join('\n');

  return { subject, preheader, html, text };
}
