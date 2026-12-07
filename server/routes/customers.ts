import { Router } from 'express';
import crypto from 'node:crypto';
import type { AppDatabase } from '../db.js';
import { createRequireAdminAuth } from '../middleware/auth.js';
import { getLiveTripById } from '../mappers.js';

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

function escapeCsvCell(value: unknown): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function createPublicSubscribersRouter(db: AppDatabase): Router {
  const router = Router();

  router.post('/', async (req, res, next) => {
    try {
      const body = req.body ?? {};
      const rawEmail = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
      const fullName = typeof body.fullName === 'string' && body.fullName.trim() ? body.fullName.trim() : 'Newsletter Subscriber';

      if (!rawEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail)) {
        res.status(400).json({ error: 'Please enter a valid email address.' });
        return;
      }

      const now = new Date().toISOString();
      const existing = await db.get<CustomerRow>('SELECT * FROM customers WHERE email = ?', rawEmail);

      if (existing) {
        await db.run('UPDATE customers SET marketing_opt_in = 1, updated_at = ? WHERE id = ?', now, existing.id);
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

      const created = await db.get<CustomerRow>('SELECT * FROM customers WHERE id = ?', id);
      res.status(201).json({ subscriber: mapCustomerRow(created!), deduplicated: false });
    } catch (err) {
      next(err);
    }
  });

  return router;
}

export function createAdminCustomersRouter(db: AppDatabase): Router {
  const router = Router();
  router.use(createRequireAdminAuth(db));

  async function queryFilteredCustomers(query: Record<string, unknown>): Promise<Customer[]> {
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
          const tripMatch = (c.lastTripTitle || '').toLowerCase().includes(destination) ||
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

  router.get('/', async (req, res, next) => {
    try {
      const customers = await queryFilteredCustomers(req.query as Record<string, unknown>);
      res.json({ customers, total: customers.length });
    } catch (err) {
      next(err);
    }
  });

  router.get('/broadcast.csv', async (req, res, next) => {
    try {
      const customers = (await queryFilteredCustomers(req.query as Record<string, unknown>)).filter(
        (c) => Boolean(c.phoneNumber)
      );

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

export function createAdminCampaignsRouter(db: AppDatabase): Router {
  const router = Router();
  router.use(createRequireAdminAuth(db));

  router.post('/trip-launch', async (req, res, next) => {
    try {
      const body = req.body ?? {};
      const tripId = typeof body.tripId === 'string' ? body.tripId.trim() : '';
      const customMessage = typeof body.message === 'string' ? body.message.trim() : '';

      const trip = tripId ? await getLiveTripById(db, tripId) : null;
      if (!trip) {
        res.status(404).json({ error: 'Selected expedition not found.' });
        return;
      }

      const recipients = await db.all<{ email: string; full_name: string }>(
        'SELECT email, full_name FROM customers WHERE marketing_opt_in = 1'
      );

    const subject = `New Expedition Launch: ${trip.title} (${trip.dates})`;
    const resendKey = process.env.RESEND_API_KEY?.trim();
    const fromEmail = process.env.EMAIL_FROM?.trim() || 'Northbound by HBR <bookings@northbound.pk>';

    let sentCount = 0;
    for (const r of recipients) {
      if (resendKey) {
        try {
          const resp = await fetch('https://api.resend.com/emails', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${resendKey}`
            },
            body: JSON.stringify({
              from: fromEmail,
              to: [r.email],
              subject,
              html: `<p>Assalam-o-Alaikum ${r.full_name},</p><p>${customMessage || `We just launched ${trip.title} (${trip.dates}) starting at ${trip.formattedPrice}!`}</p>`
            }),
            signal: AbortSignal.timeout(5000)
          });
          if (resp.ok) sentCount++;
        } catch {
          // Continue sending to remaining recipients
        }
      } else {
        console.log(`[CampaignEmail:console] To=${r.email} | Subject="${subject}"`);
        sentCount++;
      }
    }

      res.json({
        ok: true,
        tripId: trip.id,
        subject,
        recipientsCount: recipients.length,
        sentCount
      });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
