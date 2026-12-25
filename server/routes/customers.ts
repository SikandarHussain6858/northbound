import { Router } from 'express';
import crypto from 'node:crypto';
import type { AppDatabase } from '../db.js';
import { createRequireAdminAuth, type AuthenticatedRequest } from '../middleware/auth.js';
import { getLiveTripById } from '../mappers.js';
import { getCompanySettings } from './settings.js';
import { deliverEmail, deliverEmailBatch, sendWelcomeEmail } from '../services/emailService.js';
import {
  buildCampaignEmail,
  buildUnsubscribeUrl,
  escapeHtml,
  getPublicAppUrl,
  verifyUnsubscribeToken,
  type CampaignTemplateType
} from '../services/emailTemplates.js';
import type { PastTrip } from '../../src/types/pastTrip.js';
import type { Trip } from '../../src/types/trip.js';

export interface CustomerRow {
  id: string;
  full_name: string;
  email: string;
  phone_number: string | null;
  source: string;
  marketing_opt_in: number;
  trips_count: number;
  last_trip_id: string | null;
  last_trip_title: string | null;
  tags_json: string;
  created_at: string;
  updated_at: string;
}

export interface Customer {
  id: string;
  fullName: string;
  email: string;
  phoneNumber?: string;
  source: string;
  marketingOptIn: boolean;
  tripsCount: number;
  lastTripId?: string;
  lastTripTitle?: string;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

interface PastTripRow {
  id: string;
  title: string;
  location: string;
  date_label: string;
  summary: string;
  cover_image: string;
  gallery_images_json: string;
  reel_url: string | null;
  participants_count: number | null;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

interface EmailCampaignRow {
  id: string;
  template_type: string;
  subject: string;
  preheader: string | null;
  trip_id: string | null;
  past_trip_id: string | null;
  segment: string;
  destination_filter: string | null;
  headline: string | null;
  custom_message: string | null;
  cta_label: string | null;
  cta_url: string | null;
  recipients_count: number;
  sent_count: number;
  failed_count: number;
  sent_by: string;
  created_at: string;
}

export interface EmailCampaign {
  id: string;
  templateType: string;
  subject: string;
  preheader?: string;
  tripId?: string;
  pastTripId?: string;
  segment: string;
  destinationFilter?: string;
  headline?: string;
  customMessage?: string;
  ctaLabel?: string;
  ctaUrl?: string;
  recipientsCount: number;
  sentCount: number;
  failedCount: number;
  sentBy: string;
  createdAt: string;
}

function mapCustomerRow(row: CustomerRow): Customer {
  let tags: string[] = [];
  try {
    tags = JSON.parse(row.tags_json || '[]') as string[];
  } catch {
    tags = [];
  }
  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    phoneNumber: row.phone_number ?? undefined,
    source: row.source,
    marketingOptIn: row.marketing_opt_in === 1,
    tripsCount: row.trips_count,
    lastTripId: row.last_trip_id ?? undefined,
    lastTripTitle: row.last_trip_title ?? undefined,
    tags,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function mapCampaignRow(row: EmailCampaignRow): EmailCampaign {
  return {
    id: row.id,
    templateType: row.template_type,
    subject: row.subject,
    preheader: row.preheader ?? undefined,
    tripId: row.trip_id ?? undefined,
    pastTripId: row.past_trip_id ?? undefined,
    segment: row.segment,
    destinationFilter: row.destination_filter ?? undefined,
    headline: row.headline ?? undefined,
    customMessage: row.custom_message ?? undefined,
    ctaLabel: row.cta_label ?? undefined,
    ctaUrl: row.cta_url ?? undefined,
    recipientsCount: Number(row.recipients_count ?? 0),
    sentCount: Number(row.sent_count ?? 0),
    failedCount: Number(row.failed_count ?? 0),
    sentBy: row.sent_by,
    createdAt: row.created_at
  };
}

function mapPastTripRow(row: PastTripRow): PastTrip {
  let galleryImages: string[] = [];
  try {
    const parsed = JSON.parse(row.gallery_images_json || '[]');
    if (Array.isArray(parsed)) {
      galleryImages = parsed.filter((x): x is string => typeof x === 'string' && x.trim().length > 0);
    }
  } catch {
    galleryImages = [];
  }
  return {
    id: row.id,
    title: row.title,
    location: row.location,
    dateLabel: row.date_label,
    summary: row.summary,
    coverImage: row.cover_image,
    galleryImages,
    reelUrl: row.reel_url ?? undefined,
    participantsCount: row.participants_count ?? undefined,
    sortOrder: Number(row.sort_order ?? 0),
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function escapeCsvCell(value: unknown): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export async function queryFilteredCustomers(
  db: AppDatabase,
  query: Record<string, unknown>
): Promise<Customer[]> {
  const segment = typeof query.segment === 'string' ? query.segment : 'all';
  const destination = typeof query.destination === 'string' ? query.destination.trim().toLowerCase() : '';
  const search = typeof query.search === 'string' ? query.search.trim().toLowerCase() : '';

  const rows = await db.all<CustomerRow>('SELECT * FROM customers ORDER BY updated_at DESC');

  return rows
    .map(mapCustomerRow)
    .filter((c) => {
      if (segment === 'travelers' && c.tripsCount < 1) return false;
      if (segment === 'newsletter' && c.source !== 'newsletter') return false;
      if (segment === 'opted_in' && !c.marketingOptIn) return false;
      if (destination) {
        const tripMatch =
          (c.lastTripTitle || '').toLowerCase().includes(destination) ||
          (c.lastTripId || '').toLowerCase().includes(destination);
        if (!tripMatch) return false;
      }
      if (search) {
        const text = `${c.fullName} ${c.email} ${c.phoneNumber || ''} ${c.lastTripTitle || ''}`.toLowerCase();
        if (!text.includes(search)) return false;
      }
      return true;
    });
}

function renderUnsubscribeStatusPage(params: {
  title: string;
  heading: string;
  message: string;
  actionButton?: { label: string; actionUrl: string };
}): string {
  const publicUrl = getPublicAppUrl();
  const actionHtml = params.actionButton
    ? `<form method="POST" action="${escapeHtml(params.actionButton.actionUrl)}" style="margin-top:20px;">
        <button type="submit" style="background:#0F162A;color:#FFFFFF;border:0;border-radius:10px;padding:12px 22px;font-size:14px;font-weight:600;cursor:pointer;">
          ${escapeHtml(params.actionButton.label)}
        </button>
      </form>`
    : '';

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(params.title)}</title>
  </head>
  <body style="margin:0;padding:40px 16px;background:#F1F5F9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#0F162A;">
    <div style="max-width:480px;margin:0 auto;background:#FFFFFF;border:1px solid #E2E8F0;border-radius:16px;padding:32px;text-align:center;box-shadow:0 8px 24px rgba(15,22,42,0.06);">
      <h1 style="margin:0 0 12px 0;font-family:Georgia,serif;font-size:24px;color:#0F162A;">${escapeHtml(params.heading)}</h1>
      <p style="margin:0;font-size:14px;line-height:1.6;color:#475569;">${escapeHtml(params.message)}</p>
      ${actionHtml}
      <p style="margin:24px 0 0 0;font-size:12px;">
        <a href="${escapeHtml(publicUrl)}" style="color:#0F162A;font-weight:600;text-decoration:none;">Return to Northbound by HBR</a>
      </p>
    </div>
  </body>
</html>`;
}

export function createPublicSubscribersRouter(db: AppDatabase): Router {
  const router = Router();

  router.post('/', async (req, res, next) => {
    try {
      const body = req.body ?? {};
      const rawEmail = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
      const fullName =
        typeof body.fullName === 'string' && body.fullName.trim()
          ? body.fullName.trim()
          : 'Newsletter Subscriber';

      if (!rawEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail)) {
        res.status(400).json({ error: 'Please enter a valid email address.' });
        return;
      }

      const now = new Date().toISOString();
      const existing = await db.get<CustomerRow>('SELECT * FROM customers WHERE email = ?', rawEmail);

      if (existing) {
        await db.run(
          'UPDATE customers SET marketing_opt_in = 1, updated_at = ? WHERE id = ?',
          now,
          existing.id
        );
        const updated = await db.get<CustomerRow>('SELECT * FROM customers WHERE id = ?', existing.id);
        res.status(200).json({ subscriber: mapCustomerRow(updated!), deduplicated: true });
        return;
      }

      const id = `cust_${crypto.randomUUID().slice(0, 12)}`;
      await db.run(
        `
        INSERT INTO customers (
          id, full_name, email, phone_number, source, marketing_opt_in,
          trips_count, last_trip_id, last_trip_title, tags_json, created_at, updated_at
        ) VALUES (?, ?, ?, NULL, 'newsletter', 1, 0, NULL, NULL, '[]', ?, ?)
      `,
        id,
        fullName,
        rawEmail,
        now,
        now
      );

      // Send instant welcome email on fresh signup (never block signup if SMTP fails)
      try {
        await sendWelcomeEmail(db, { email: rawEmail, fullName });
      } catch (err) {
        console.error('[WelcomeEmail] Failed to send welcome email:', err);
      }

      const created = await db.get<CustomerRow>('SELECT * FROM customers WHERE id = ?', id);
      res.status(201).json({ subscriber: mapCustomerRow(created!), deduplicated: false });
    } catch (err) {
      next(err);
    }
  });

  return router;
}

export function createPublicUnsubscribeRouter(db: AppDatabase): Router {
  const router = Router();

  router.get('/', async (req, res, next) => {
    try {
      const token = typeof req.query.token === 'string' ? req.query.token : '';
      const email = verifyUnsubscribeToken(token);
      if (!email) {
        res.status(400).send(
          renderUnsubscribeStatusPage({
            title: 'Invalid Unsubscribe Link',
            heading: 'Invalid or Expired Link',
            message: 'We could not verify this unsubscribe link. Please contact us if you still wish to opt out.'
          })
        );
        return;
      }

      const now = new Date().toISOString();
      await db.run(
        'UPDATE customers SET marketing_opt_in = 0, updated_at = ? WHERE email = ?',
        now,
        email
      );

      res.status(200).send(
        renderUnsubscribeStatusPage({
          title: 'Unsubscribed — Northbound by HBR',
          heading: 'You Have Unsubscribed',
          message: `${email} will no longer receive promotional expedition announcements. You will still receive booking confirmations if you register for a trip.`,
          actionButton: {
            label: 'Unsubscribed by mistake? Re-subscribe',
            actionUrl: `/api/unsubscribe/resubscribe?token=${encodeURIComponent(token)}`
          }
        })
      );
    } catch (err) {
      next(err);
    }
  });

  // RFC 8058 One-Click Unsubscribe POST handler
  router.post('/', async (req, res, next) => {
    try {
      const token = typeof req.query.token === 'string' ? req.query.token : '';
      const email = verifyUnsubscribeToken(token);
      if (!email) {
        res.status(400).json({ error: 'Invalid unsubscribe token.' });
        return;
      }

      const now = new Date().toISOString();
      await db.run(
        'UPDATE customers SET marketing_opt_in = 0, updated_at = ? WHERE email = ?',
        now,
        email
      );
      res.status(200).json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  router.post('/resubscribe', async (req, res, next) => {
    try {
      const token = typeof req.query.token === 'string' ? req.query.token : '';
      const email = verifyUnsubscribeToken(token);
      if (!email) {
        res.status(400).send(
          renderUnsubscribeStatusPage({
            title: 'Invalid Link',
            heading: 'Invalid Link',
            message: 'We could not verify this re-subscribe link.'
          })
        );
        return;
      }

      const now = new Date().toISOString();
      await db.run(
        'UPDATE customers SET marketing_opt_in = 1, updated_at = ? WHERE email = ?',
        now,
        email
      );

      res.status(200).send(
        renderUnsubscribeStatusPage({
          title: 'Subscribed — Northbound by HBR',
          heading: "You're Back on the List!",
          message: `${email} is subscribed again for early-access expedition announcements.`
        })
      );
    } catch (err) {
      next(err);
    }
  });

  return router;
}

export function createAdminCustomersRouter(db: AppDatabase): Router {
  const router = Router();
  router.use(createRequireAdminAuth(db));

  router.get('/', async (req, res, next) => {
    try {
      const customers = await queryFilteredCustomers(db, req.query as Record<string, unknown>);
      res.json({ customers, total: customers.length });
    } catch (err) {
      next(err);
    }
  });

  router.get('/broadcast.csv', async (req, res, next) => {
    try {
      const customers = (
        await queryFilteredCustomers(db, req.query as Record<string, unknown>)
      ).filter((c) => Boolean(c.phoneNumber));

      const headers = ['Full Name', 'Phone Number', 'Email', 'Trips Count', 'Last Trip', 'Source'];
      const lines = [headers.map(escapeCsvCell).join(',')];

      for (const c of customers) {
        lines.push(
          [
            c.fullName,
            c.phoneNumber ?? '',
            c.email,
            c.tripsCount,
            c.lastTripTitle ?? '',
            c.source
          ]
            .map(escapeCsvCell)
            .join(',')
        );
      }

      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="whatsapp-broadcast-list.csv"');
      res.send(lines.join('\r\n'));
    } catch (err) {
      next(err);
    }
  });

  return router;
}

const VALID_CAMPAIGN_TEMPLATES: CampaignTemplateType[] = [
  'trip_launch',
  'last_call',
  'past_trip_story',
  'custom_announcement',
  'custom_email'
];

interface PreparedCampaign {
  templateType: CampaignTemplateType;
  segment: string;
  destination: string;
  search: string;
  trip: Trip | null;
  pastTrip: PastTrip | null;
  subject?: string;
  preheader?: string;
  eyebrow?: string;
  headline?: string;
  customMessage?: string;
  ctaLabel?: string;
  ctaUrl?: string;
  recipients: Customer[];
}

async function prepareCampaignPayload(
  db: AppDatabase,
  body: Record<string, unknown>
): Promise<{ error?: { status: number; message: string }; data?: PreparedCampaign }> {
  const rawTemplate = typeof body.templateType === 'string' ? body.templateType.trim() : 'trip_launch';
  const templateType: CampaignTemplateType = VALID_CAMPAIGN_TEMPLATES.includes(
    rawTemplate as CampaignTemplateType
  )
    ? (rawTemplate as CampaignTemplateType)
    : 'trip_launch';

  const tripId = typeof body.tripId === 'string' ? body.tripId.trim() : '';
  const pastTripId = typeof body.pastTripId === 'string' ? body.pastTripId.trim() : '';
  const segment = typeof body.segment === 'string' && body.segment.trim() ? body.segment.trim() : 'all';
  const destination = typeof body.destination === 'string' ? body.destination.trim() : '';
  const search = typeof body.search === 'string' ? body.search.trim() : '';

  const trip = tripId ? await getLiveTripById(db, tripId) : null;
  if ((templateType === 'trip_launch' || templateType === 'last_call') && !trip) {
    return { error: { status: 404, message: 'Selected expedition not found.' } };
  }

  let pastTrip: PastTrip | null = null;
  if (pastTripId) {
    const ptRow = await db.get<PastTripRow>('SELECT * FROM past_trips WHERE id = ?', pastTripId);
    if (!ptRow) {
      return { error: { status: 404, message: 'Selected past trip not found.' } };
    }
    pastTrip = mapPastTripRow(ptRow);
  }

  const filtered = await queryFilteredCustomers(db, { segment, destination, search });
  const recipients = filtered.filter((c) => c.marketingOptIn);

  return {
    data: {
      templateType,
      segment,
      destination,
      search,
      trip,
      pastTrip,
      subject: typeof body.subject === 'string' ? body.subject.trim() : undefined,
      preheader: typeof body.preheader === 'string' ? body.preheader.trim() : undefined,
      eyebrow: typeof body.eyebrow === 'string' ? body.eyebrow.trim() : undefined,
      headline: typeof body.headline === 'string' ? body.headline.trim() : undefined,
      customMessage:
        typeof body.customMessage === 'string'
          ? body.customMessage.trim()
          : typeof body.message === 'string'
          ? body.message.trim()
          : undefined,
      ctaLabel: typeof body.ctaLabel === 'string' ? body.ctaLabel.trim() : undefined,
      ctaUrl: typeof body.ctaUrl === 'string' ? body.ctaUrl.trim() : undefined,
      recipients
    }
  };
}

export function createAdminCampaignsRouter(db: AppDatabase): Router {
  const router = Router();
  router.use(createRequireAdminAuth(db));

  router.get('/', async (_req, res, next) => {
    try {
      const rows = await db.all<EmailCampaignRow>(
        'SELECT * FROM email_campaigns ORDER BY created_at DESC LIMIT 50'
      );
      res.json({ campaigns: rows.map(mapCampaignRow) });
    } catch (err) {
      next(err);
    }
  });

  router.post('/preview', async (req, res, next) => {
    try {
      const prepared = await prepareCampaignPayload(db, (req.body ?? {}) as Record<string, unknown>);
      if (prepared.error || !prepared.data) {
        res.status(prepared.error?.status || 400).json({ error: prepared.error?.message || 'Invalid campaign payload.' });
        return;
      }
      if (
        prepared.data.templateType === 'custom_email' &&
        (!prepared.data.subject || !prepared.data.customMessage)
      ) {
        res.status(400).json({ error: 'Custom email requires both a subject and a message body.' });
        return;
      }

      const data = prepared.data;
      const settings = await getCompanySettings(db);
      const sampleRecipient = data.recipients[0];
      const rendered = buildCampaignEmail({
        templateType: data.templateType,
        recipientName: sampleRecipient?.fullName || 'Explorer',
        recipientEmail: sampleRecipient?.email || settings.contactEmail || 'explorer@northbound.pk',
        settings,
        trip: data.trip,
        pastTrip: data.pastTrip,
        subject: data.subject,
        preheader: data.preheader,
        eyebrow: data.eyebrow,
        headline: data.headline,
        customMessage: data.customMessage,
        ctaLabel: data.ctaLabel,
        ctaUrl: data.ctaUrl
      });

      res.json({
        templateType: data.templateType,
        subject: rendered.subject,
        preheader: rendered.preheader,
        html: rendered.html,
        text: rendered.text,
        recipientsCount: data.recipients.length
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/test', async (req, res, next) => {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const prepared = await prepareCampaignPayload(db, body);
      if (prepared.error || !prepared.data) {
        res.status(prepared.error?.status || 400).json({ error: prepared.error?.message || 'Invalid campaign payload.' });
        return;
      }
      if (
        prepared.data.templateType === 'custom_email' &&
        (!prepared.data.subject || !prepared.data.customMessage)
      ) {
        res.status(400).json({ error: 'Custom email requires both a subject and a message body.' });
        return;
      }

      const settings = await getCompanySettings(db);
      const adminUser = (req as AuthenticatedRequest).adminUser;
      const rawTestEmail =
        typeof body.testEmail === 'string' && body.testEmail.trim()
          ? body.testEmail.trim().toLowerCase()
          : adminUser?.email || settings.contactEmail;

      if (!rawTestEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawTestEmail)) {
        res.status(400).json({ error: 'Please enter a valid test email address.' });
        return;
      }

      const data = prepared.data;
      const unsubscribeUrl = buildUnsubscribeUrl(rawTestEmail);
      const rendered = buildCampaignEmail({
        templateType: data.templateType,
        recipientName: adminUser?.name || 'Admin',
        recipientEmail: rawTestEmail,
        settings,
        trip: data.trip,
        pastTrip: data.pastTrip,
        subject: data.subject,
        preheader: data.preheader,
        eyebrow: data.eyebrow,
        headline: data.headline,
        customMessage: data.customMessage,
        ctaLabel: data.ctaLabel,
        ctaUrl: data.ctaUrl,
        unsubscribeUrl
      });

      const result = await deliverEmail({
        to: rawTestEmail,
        replyTo: settings.contactEmail || undefined,
        subject: `[TEST] ${rendered.subject}`,
        html: rendered.html,
        text: rendered.text,
        headers: {
          'List-Unsubscribe': `<${unsubscribeUrl}>`,
          'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click'
        },
        maxAttempts: 2
      });

      res.json({
        ok: result.status !== 'failed',
        to: rawTestEmail,
        status: result.status,
        provider: result.provider,
        error: result.error
      });
    } catch (err) {
      next(err);
    }
  });

  async function executeAndLogCampaign(
    req: AuthenticatedRequest,
    data: PreparedCampaign
  ): Promise<{ campaign: EmailCampaign; recipientsCount: number; sentCount: number; failedCount: number }> {
    const settings = await getCompanySettings(db);
    const messages = data.recipients.map((recipient) => {
      const unsubscribeUrl = buildUnsubscribeUrl(recipient.email);
      const rendered = buildCampaignEmail({
        templateType: data.templateType,
        recipientName: recipient.fullName,
        recipientEmail: recipient.email,
        settings,
        trip: data.trip,
        pastTrip: data.pastTrip,
        subject: data.subject,
        preheader: data.preheader,
        eyebrow: data.eyebrow,
        headline: data.headline,
        customMessage: data.customMessage,
        ctaLabel: data.ctaLabel,
        ctaUrl: data.ctaUrl,
        unsubscribeUrl
      });

      return {
        to: recipient.email,
        replyTo: settings.contactEmail || undefined,
        subject: rendered.subject,
        html: rendered.html,
        text: rendered.text,
        headers: {
          'List-Unsubscribe': `<${unsubscribeUrl}>`,
          'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click'
        }
      };
    });

    const results = await deliverEmailBatch(messages);
    let sentCount = 0;
    let failedCount = 0;
    for (const r of results) {
      if (r.status === 'sent' || r.status === 'logged') {
        sentCount++;
      } else {
        failedCount++;
      }
    }

    const previewSample = buildCampaignEmail({
      templateType: data.templateType,
      recipientName: data.recipients[0]?.fullName || 'Explorer',
      recipientEmail: data.recipients[0]?.email || settings.contactEmail || 'explorer@northbound.pk',
      settings,
      trip: data.trip,
      pastTrip: data.pastTrip,
      subject: data.subject,
      preheader: data.preheader,
      eyebrow: data.eyebrow,
      headline: data.headline,
      customMessage: data.customMessage,
      ctaLabel: data.ctaLabel,
      ctaUrl: data.ctaUrl
    });

    const id = `cmp_${crypto.randomUUID().slice(0, 12)}`;
    const now = new Date().toISOString();
    const sentBy = req.adminUser?.email || 'admin';

    await db.run(
      `
      INSERT INTO email_campaigns (
        id, template_type, subject, preheader, trip_id, past_trip_id,
        segment, destination_filter, headline, custom_message, cta_label, cta_url,
        recipients_count, sent_count, failed_count, sent_by, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `,
      id,
      data.templateType,
      previewSample.subject,
      previewSample.preheader,
      data.trip?.id ?? null,
      data.pastTrip?.id ?? null,
      data.segment,
      data.destination || null,
      data.headline || null,
      data.customMessage || null,
      data.ctaLabel || null,
      data.ctaUrl || null,
      data.recipients.length,
      sentCount,
      failedCount,
      sentBy,
      now
    );

    const saved = await db.get<EmailCampaignRow>('SELECT * FROM email_campaigns WHERE id = ?', id);
    return {
      campaign: mapCampaignRow(saved!),
      recipientsCount: data.recipients.length,
      sentCount,
      failedCount
    };
  }

  router.post('/send', async (req, res, next) => {
    try {
      const prepared = await prepareCampaignPayload(db, (req.body ?? {}) as Record<string, unknown>);
      if (prepared.error || !prepared.data) {
        res.status(prepared.error?.status || 400).json({ error: prepared.error?.message || 'Invalid campaign payload.' });
        return;
      }
      if (
        prepared.data.templateType === 'custom_email' &&
        (!prepared.data.subject || !prepared.data.customMessage)
      ) {
        res.status(400).json({ error: 'Custom email requires both a subject and a message body.' });
        return;
      }

      if (prepared.data.recipients.length === 0) {
        res.status(400).json({ error: 'No opted-in recipients match the selected audience filter.' });
        return;
      }

      const outcome = await executeAndLogCampaign(req as AuthenticatedRequest, prepared.data);
      res.json({ ok: true, ...outcome });
    } catch (err) {
      next(err);
    }
  });

  // Backward-compatible trip-launch endpoint using the new branded template engine + campaign log
  router.post('/trip-launch', async (req, res, next) => {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const prepared = await prepareCampaignPayload(db, {
        ...body,
        templateType: 'trip_launch',
        segment: typeof body.segment === 'string' ? body.segment : 'all'
      });

      if (prepared.error || !prepared.data) {
        res.status(prepared.error?.status || 400).json({ error: prepared.error?.message || 'Selected expedition not found.' });
        return;
      }

      const outcome = await executeAndLogCampaign(req as AuthenticatedRequest, prepared.data);
      res.json({
        ok: true,
        tripId: prepared.data.trip?.id,
        subject: outcome.campaign.subject,
        recipientsCount: outcome.recipientsCount,
        sentCount: outcome.sentCount,
        failedCount: outcome.failedCount,
        campaign: outcome.campaign
      });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
