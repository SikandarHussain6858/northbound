import { Router } from 'express';
import type { AppDatabase } from '../db.js';
import { getLiveTripById, mapTripRow, type TripRow } from '../mappers.js';
import { createRequireAdminAuth } from '../middleware/auth.js';
import type { TripCustomField, TripStatus } from '../../src/types/trip.js';
import type { CustomAnswer } from '../../src/types/booking.js';

const VALID_STATUSES: TripStatus[] = ['Draft', 'Published', 'Completed'];

function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'expedition';
}

function escapeCsvCell(value: unknown): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function createTripsRouter(db: AppDatabase): Router {
  const router = Router();

  router.get('/', async (_req, res, next) => {
    try {
      const rows = await db.all<TripRow>(
        `
        SELECT
          t.*,
          COALESCE(SUM(CASE WHEN b.booking_status != 'Cancelled' THEN b.number_of_participants ELSE 0 END), 0) AS booked_seats
        FROM trips t
        LEFT JOIN bookings b ON b.trip_id = t.id
        WHERE t.status = 'Published'
        GROUP BY t.id
        ORDER BY t.departure_date ASC
      `
      );

      res.json({ trips: rows.map(mapTripRow) });
    } catch (err) {
      next(err);
    }
  });

  router.get('/:id', async (req, res, next) => {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const trip = await getLiveTripById(db, id);
      if (!trip || trip.status !== 'Published') {
        res.status(404).json({ error: 'Expedition not found.' });
        return;
      }
      res.json({ trip });
    } catch (err) {
      next(err);
    }
  });

  return router;
}

export function createAdminTripsRouter(db: AppDatabase): Router {
  const router = Router();
  router.use(createRequireAdminAuth(db));

  router.get('/', async (_req, res, next) => {
    try {
      const rows = await db.all<TripRow>(
        `
        SELECT
          t.*,
          COALESCE(SUM(CASE WHEN b.booking_status != 'Cancelled' THEN b.number_of_participants ELSE 0 END), 0) AS booked_seats
        FROM trips t
        LEFT JOIN bookings b ON b.trip_id = t.id
        GROUP BY t.id
        ORDER BY t.departure_date ASC
      `
      );

      res.json({ trips: rows.map(mapTripRow) });
    } catch (err) {
      next(err);
    }
  });

  router.post('/', async (req, res, next) => {
    try {
      const body = req.body ?? {};
      const title = typeof body.title === 'string' ? body.title.trim() : '';
      const destination = typeof body.destination === 'string' ? body.destination.trim() : '';
      const location = typeof body.location === 'string' ? body.location.trim() : '';
      const season = body.season === 'autumn-winter' || body.season === 'spring-summer' ? body.season : 'spring-summer';
      const dates = typeof body.dates === 'string' ? body.dates.trim() : '';
      const departureDate = typeof body.departureDate === 'string' ? body.departureDate.trim() : '';
      const returnDate = typeof body.returnDate === 'string' ? body.returnDate.trim() : '';
      const duration = typeof body.duration === 'string' ? body.duration.trim() : '';
      const pricePerPerson = Number(body.pricePerPerson);
      const totalSeats = Number(body.totalSeats);
      const image = typeof body.image === 'string' ? body.image.trim() : '';
      const description = typeof body.description === 'string' ? body.description.trim() : '';

      if (!title || !destination || !location || !dates || !departureDate || !returnDate || !duration || !image || !description) {
        res.status(400).json({ error: 'Missing required expedition fields.' });
        return;
      }
      if (!Number.isFinite(pricePerPerson) || pricePerPerson < 0 || !Number.isInteger(totalSeats) || totalSeats < 1) {
        res.status(400).json({ error: 'Price per person and total seats must be valid positive numbers.' });
        return;
      }

      const status: TripStatus = VALID_STATUSES.includes(body.status) ? body.status : 'Draft';
      const baseSlug = typeof body.id === 'string' && body.id.trim() ? slugify(body.id) : slugify(title);
      let tripId = baseSlug;
      let counter = 1;
      while (await db.get('SELECT 1 FROM trips WHERE id = ?', tripId)) {
        tripId = `${baseSlug}-${counter++}`;
      }

      const now = new Date().toISOString();
      const formattedPrice =
        typeof body.formattedPrice === 'string' && body.formattedPrice.trim()
          ? body.formattedPrice.trim()
          : `PKR ${pricePerPerson.toLocaleString('en-US')}`;
      const groupSize =
        typeof body.groupSize === 'string' && body.groupSize.trim()
          ? body.groupSize.trim()
          : `Max ${totalSeats} explorers`;

      await db.run(
        `
        INSERT INTO trips (
          id, title, destination, location, season, dates, departure_date, return_date,
          duration, price_per_person, formatted_price, group_size, total_seats,
          badge, badge_color, image, fallback_image, additional_images_json,
          description, highlights_json, itinerary_json, included_json, excluded_json,
          instructions_json, custom_fields_json, whatsapp_group_link, status, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `,
        tripId,
        title,
        destination,
        location,
        season,
        dates,
        departureDate,
        returnDate,
        duration,
        pricePerPerson,
        formattedPrice,
        groupSize,
        totalSeats,
        typeof body.badge === 'string' && body.badge.trim() ? body.badge.trim() : null,
        typeof body.badgeColor === 'string' && body.badgeColor.trim() ? body.badgeColor.trim() : null,
        image,
        typeof body.fallbackImage === 'string' && body.fallbackImage.trim() ? body.fallbackImage.trim() : null,
        JSON.stringify(Array.isArray(body.additionalImages) ? body.additionalImages : []),
        description,
        JSON.stringify(Array.isArray(body.highlights) ? body.highlights : []),
        JSON.stringify(Array.isArray(body.itinerary) ? body.itinerary : []),
        JSON.stringify(Array.isArray(body.included) ? body.included : []),
        JSON.stringify(Array.isArray(body.excluded) ? body.excluded : []),
        JSON.stringify(Array.isArray(body.instructions) ? body.instructions : []),
        JSON.stringify(Array.isArray(body.customFields) ? body.customFields : []),
        typeof body.whatsappGroupLink === 'string' && body.whatsappGroupLink.trim() ? body.whatsappGroupLink.trim() : null,
        status,
        now,
        now
      );

      const trip = await getLiveTripById(db, tripId);
      res.status(201).json({ trip });
    } catch (err) {
      next(err);
    }
  });

  router.put('/:id', async (req, res, next) => {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const existing = await getLiveTripById(db, id);
      if (!existing) {
        res.status(404).json({ error: 'Expedition not found.' });
        return;
      }

      const body = req.body ?? {};
      const title = typeof body.title === 'string' ? body.title.trim() : existing.title;
      const destination = typeof body.destination === 'string' ? body.destination.trim() : existing.destination;
      const location = typeof body.location === 'string' ? body.location.trim() : existing.location;
      const season = body.season === 'autumn-winter' || body.season === 'spring-summer' ? body.season : existing.season;
      const dates = typeof body.dates === 'string' ? body.dates.trim() : existing.dates;
      const departureDate = typeof body.departureDate === 'string' ? body.departureDate.trim() : existing.departureDate;
      const returnDate = typeof body.returnDate === 'string' ? body.returnDate.trim() : existing.returnDate;
      const duration = typeof body.duration === 'string' ? body.duration.trim() : existing.duration;
      const pricePerPerson = body.pricePerPerson !== undefined ? Number(body.pricePerPerson) : existing.pricePerPerson;
      const totalSeats = body.totalSeats !== undefined ? Number(body.totalSeats) : existing.totalSeats;
      const image = typeof body.image === 'string' ? body.image.trim() : existing.image;
      const description = typeof body.description === 'string' ? body.description.trim() : existing.description;

      if (!Number.isFinite(pricePerPerson) || pricePerPerson < 0 || !Number.isInteger(totalSeats) || totalSeats < 1) {
        res.status(400).json({ error: 'Price per person and total seats must be valid positive numbers.' });
        return;
      }

      const status: TripStatus = VALID_STATUSES.includes(body.status) ? body.status : existing.status;
      const formattedPrice =
        typeof body.formattedPrice === 'string' && body.formattedPrice.trim()
          ? body.formattedPrice.trim()
          : `PKR ${pricePerPerson.toLocaleString('en-US')}`;
      const groupSize =
        typeof body.groupSize === 'string' && body.groupSize.trim()
          ? body.groupSize.trim()
          : existing.groupSize;
      const now = new Date().toISOString();

      await db.run(
        `
        UPDATE trips SET
          title = ?, destination = ?, location = ?, season = ?, dates = ?,
          departure_date = ?, return_date = ?, duration = ?, price_per_person = ?,
          formatted_price = ?, group_size = ?, total_seats = ?, badge = ?, badge_color = ?,
          image = ?, fallback_image = ?, additional_images_json = ?, description = ?,
          highlights_json = ?, itinerary_json = ?, included_json = ?, excluded_json = ?,
          instructions_json = ?, custom_fields_json = ?, whatsapp_group_link = ?, status = ?, updated_at = ?
        WHERE id = ?
      `,
        title,
        destination,
        location,
        season,
        dates,
        departureDate,
        returnDate,
        duration,
        pricePerPerson,
        formattedPrice,
        groupSize,
        totalSeats,
        body.badge !== undefined ? (body.badge || null) : (existing.badge ?? null),
        body.badgeColor !== undefined ? (body.badgeColor || null) : (existing.badgeColor ?? null),
        image,
        body.fallbackImage !== undefined ? (body.fallbackImage || null) : (existing.fallbackImage ?? null),
        JSON.stringify(Array.isArray(body.additionalImages) ? body.additionalImages : existing.additionalImages ?? []),
        description,
        JSON.stringify(Array.isArray(body.highlights) ? body.highlights : existing.highlights),
        JSON.stringify(Array.isArray(body.itinerary) ? body.itinerary : existing.itinerary),
        JSON.stringify(Array.isArray(body.included) ? body.included : existing.included),
        JSON.stringify(Array.isArray(body.excluded) ? body.excluded : existing.excluded),
        JSON.stringify(Array.isArray(body.instructions) ? body.instructions : existing.instructions),
        JSON.stringify(Array.isArray(body.customFields) ? body.customFields : existing.customFields ?? []),
        body.whatsappGroupLink !== undefined ? (body.whatsappGroupLink || null) : (existing.whatsappGroupLink ?? null),
        status,
        now,
        id
      );

      const trip = await getLiveTripById(db, id);
      res.json({ trip });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/:id/status', async (req, res, next) => {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const status = req.body?.status as TripStatus | undefined;

      if (!status || !VALID_STATUSES.includes(status)) {
        res.status(400).json({ error: 'Invalid trip status. Must be Draft, Published, or Completed.' });
        return;
      }

      const existing = await getLiveTripById(db, id);
      if (!existing) {
        res.status(404).json({ error: 'Expedition not found.' });
        return;
      }

      await db.run('UPDATE trips SET status = ?, updated_at = ? WHERE id = ?', status, new Date().toISOString(), id);

      res.json({ trip: await getLiveTripById(db, id) });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/:id', async (req, res, next) => {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const existing = await getLiveTripById(db, id);
      if (!existing) {
        res.status(404).json({ error: 'Expedition not found.' });
        return;
      }

      const activeRow = await db.get<{ count: number }>(
        "SELECT COUNT(*) AS count FROM bookings WHERE trip_id = ? AND booking_status != 'Cancelled'",
        id
      );

      if (Number(activeRow?.count ?? 0) > 0) {
        res.status(409).json({
          error: `Cannot delete "${existing.title}" because it has ${activeRow?.count} active booking(s).`
        });
        return;
      }

      await db.run("DELETE FROM bookings WHERE trip_id = ? AND booking_status = 'Cancelled'", id);
      await db.run('DELETE FROM trips WHERE id = ?', id);
      res.json({ deleted: true, id });
    } catch (err) {
      next(err);
    }
  });

  router.get('/:id/manifest.csv', async (req, res, next) => {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const trip = await getLiveTripById(db, id);
      if (!trip) {
        res.status(404).json({ error: 'Expedition not found.' });
        return;
      }

      const statusFilter = typeof req.query.status === 'string' ? req.query.status : '';
      const rows = await db.all<{
        booking_reference: string;
        booking_status: string;
        customer_name: string;
        phone_number: string;
        email: string;
        number_of_participants: number;
        total_booking_amount: number;
        booking_date: string;
        special_requests: string | null;
        custom_answers_json: string;
      }>(
        `
        SELECT
          booking_reference,
          booking_status,
          customer_name,
          phone_number,
          email,
          number_of_participants,
          total_booking_amount,
          booking_date,
          special_requests,
          custom_answers_json
        FROM bookings
        WHERE trip_id = ?
          AND booking_status != 'Cancelled'
          ${statusFilter === 'Confirmed' ? "AND booking_status = 'Confirmed'" : ''}
        ORDER BY booking_date ASC
      `,
        id
      );

    const customFields: TripCustomField[] = trip.customFields ?? [];
    const customColumns = customFields.map((f) => ({ id: f.id, label: f.label }));

    const headers = [
      'Booking Ref',
      'Status',
      'Customer Name',
      'Phone',
      'Email',
      'Seats',
      'Amount (PKR)',
      'Booking Date',
      'Special Requests',
      ...customColumns.map((c) => c.label)
    ];

    const lines: string[] = [headers.map(escapeCsvCell).join(',')];

    for (const row of rows) {
      let answers: CustomAnswer[] = [];
      try {
        answers = JSON.parse(row.custom_answers_json || '[]') as CustomAnswer[];
      } catch {
        answers = [];
      }
      const answerMap = new Map<string, string>();
      for (const ans of answers) {
        answerMap.set(ans.fieldId, typeof ans.value === 'boolean' ? (ans.value ? 'Yes' : 'No') : String(ans.value ?? ''));
      }

      const cells = [
        row.booking_reference,
        row.booking_status,
        row.customer_name,
        row.phone_number,
        row.email,
        row.number_of_participants,
        row.total_booking_amount,
        row.booking_date,
        row.special_requests ?? '',
        ...customColumns.map((c) => answerMap.get(c.id) ?? '')
      ];
      lines.push(cells.map(escapeCsvCell).join(','));
    }

      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="manifest-${id}.csv"`);
      res.send(lines.join('\r\n'));
    } catch (err) {
      next(err);
    }
  });

  router.get('/:id/confirmed-phones', async (req, res, next) => {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const trip = await getLiveTripById(db, id);
      if (!trip) {
        res.status(404).json({ error: 'Expedition not found.' });
        return;
      }

      const rows = await db.all<{ phone_number: string; customer_name: string }>(
        `
        SELECT DISTINCT phone_number, customer_name
        FROM bookings
        WHERE trip_id = ? AND booking_status = 'Confirmed'
        ORDER BY booking_date ASC
      `,
        id
      );

      const formatPkPhone = (raw: string): string => {
        const digits = raw.replace(/\D/g, '');
        if (digits.startsWith('92')) return `+${digits}`;
        if (digits.startsWith('0')) return `+92${digits.slice(1)}`;
        return raw.startsWith('+') ? raw : `+${digits}`;
      };

      const phones = rows.map((r) => ({
        customerName: r.customer_name,
        phone: formatPkPhone(r.phone_number)
      }));

      res.json({
        tripId: id,
        count: phones.length,
        phones: phones.map((p) => p.phone),
        entries: phones
      });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
