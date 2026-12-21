import { Router } from 'express';
import crypto from 'node:crypto';
import type { AppDatabase } from '../db.js';
import {
  getLatestFormVersion,
  getLatestPublishedFormVersion,
  getLiveTripById,
  mapFormVersionRow,
  mapTripRow,
  type TripFormVersionRow,
  type TripRow
} from '../mappers.js';
import { createRequireAdminAuth } from '../middleware/auth.js';
import {
  buildRegistrationsWorkbookBuffer,
  ExcelColumnSelectionError,
  parseSelectedColumnsQuery
} from '../services/excelExportService.js';
import type {
  Trip,
  TripCustomField,
  TripDiscounts,
  TripPolicy,
  TripStatus
} from '../../src/types/trip.js';
import type { BookingUploadedFile, CustomAnswer } from '../../src/types/booking.js';
import { mapBookingRow, type BookingRow } from '../mappers.js';

const VALID_STATUSES: TripStatus[] = ['Draft', 'Published', 'Archived', 'Completed'];

function slugify(text: string): string {
  return (
    text
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'expedition'
  );
}

function escapeCsvCell(value: unknown): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function deriveDatesAndDuration(
  departureDate: string,
  returnDate: string,
  datesInput?: string,
  durationInput?: string
): { dates: string; duration: string } {
  let dates = (datesInput || '').trim();
  let duration = (durationInput || '').trim();

  if (departureDate && returnDate && (!dates || !duration)) {
    const d1 = new Date(departureDate);
    const d2 = new Date(returnDate);
    if (!Number.isNaN(d1.getTime()) && !Number.isNaN(d2.getTime())) {
      const diffDays = Math.max(1, Math.ceil(Math.abs(d2.getTime() - d1.getTime()) / (1000 * 60 * 60 * 24)) + 1);
      if (!duration) {
        duration = `${diffDays} Days / ${Math.max(0, diffDays - 1)} Nights`;
      }
      if (!dates) {
        const opts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric', year: 'numeric' };
        dates = `${d1.toLocaleDateString('en-US', opts)} - ${d2.toLocaleDateString('en-US', opts)}`;
      }
    }
  }

  return {
    dates: dates || (departureDate && returnDate ? `${departureDate} - ${returnDate}` : 'Dates TBD'),
    duration: duration || 'Multi-day Expedition'
  };
}

function getMissingPublishFields(fields: {
  title: string;
  destination: string;
  departureDate: string;
  returnDate: string;
  image: string;
  description: string;
}): string[] {
  const missing: string[] = [];
  if (!fields.title.trim()) missing.push('title');
  if (!fields.destination.trim()) missing.push('destination');
  if (!fields.departureDate.trim()) missing.push('departure date');
  if (!fields.returnDate.trim()) missing.push('return date');
  if (!fields.image.trim()) missing.push('cover photo');
  if (!fields.description.trim()) missing.push('description');
  return missing;
}

function normalizeFields(raw: unknown): TripCustomField[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((f): f is Record<string, unknown> => Boolean(f && typeof f === 'object'))
    .map((f, idx) => ({
      id: typeof f.id === 'string' && f.id.trim() ? f.id.trim() : `cf-${idx + 1}`,
      label: typeof f.label === 'string' ? f.label.trim() : '',
      type: (typeof f.type === 'string' ? f.type : 'short_text') as TripCustomField['type'],
      required: Boolean(f.required),
      options: Array.isArray(f.options)
        ? f.options.map((o) => String(o).trim()).filter(Boolean)
        : undefined,
      placeholder: typeof f.placeholder === 'string' ? f.placeholder : undefined,
      helpText: typeof f.helpText === 'string' ? f.helpText : undefined
    }))
    .filter((f) => f.label.length > 0);
}

function normalizeAdditionalImages(raw: unknown, primaryImage: string): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  if (primaryImage) seen.add(primaryImage.trim());
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim();
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    out.push(trimmed);
    if (out.length >= 11) break;
  }
  return out;
}

function sanitizePdfUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim().slice(0, 500);
  if (!trimmed) return undefined;
  if (trimmed.startsWith('/api/media/') || /^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  return undefined;
}

function normalizePolicies(raw: unknown): TripPolicy[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((p): p is Record<string, unknown> => Boolean(p && typeof p === 'object'))
    .map((p, idx) => {
      const pdfUrl = sanitizePdfUrl(p.pdfUrl);
      const pdfName =
        typeof p.pdfName === 'string' && p.pdfName.trim()
          ? p.pdfName.trim().slice(0, 160)
          : undefined;
      const checkboxLabel =
        typeof p.checkboxLabel === 'string' && p.checkboxLabel.trim()
          ? p.checkboxLabel.trim().slice(0, 300)
          : undefined;
      const rawTitle = typeof p.title === 'string' ? p.title.trim() : '';
      const title = rawTitle || (pdfUrl || checkboxLabel ? 'Trip Policies & Details' : '');

      return {
        id: typeof p.id === 'string' && p.id.trim() ? p.id.trim() : `pol-${idx + 1}`,
        title,
        content: typeof p.content === 'string' ? p.content.trim() : '',
        required: Boolean(p.required),
        ...(pdfUrl ? { pdfUrl } : {}),
        ...(pdfName ? { pdfName } : {}),
        ...(checkboxLabel ? { checkboxLabel } : {})
      };
    })
    .filter(
      (p) =>
        p.title.length > 0 ||
        p.content.length > 0 ||
        Boolean(p.pdfUrl) ||
        Boolean(p.checkboxLabel)
    );
}

function formConfigChanged(
  latest: {
    fields: TripCustomField[];
    policies: TripPolicy[];
    receiptUploadEnabled: boolean;
    receiptUploadRequired: boolean;
    paymentInstructions?: string;
  },
  next: {
    fields: TripCustomField[];
    policies: TripPolicy[];
    receiptUploadEnabled: boolean;
    receiptUploadRequired: boolean;
    paymentInstructions?: string;
  }
): boolean {
  return (
    JSON.stringify(latest.fields) !== JSON.stringify(next.fields) ||
    JSON.stringify(latest.policies) !== JSON.stringify(next.policies) ||
    latest.receiptUploadEnabled !== next.receiptUploadEnabled ||
    latest.receiptUploadRequired !== next.receiptUploadRequired ||
    (latest.paymentInstructions || '') !== (next.paymentInstructions || '')
  );
}

function normalizeAndValidateDiscounts(
  raw: unknown,
  isPublishing: boolean
): { discounts?: TripDiscounts; error?: string } {
  if (!raw || typeof raw !== 'object') {
    return { discounts: undefined };
  }
  const obj = raw as Record<string, unknown>;
  const stackingMode = obj.stackingMode === 'stack' ? 'stack' : 'best';
  const result: TripDiscounts = { stackingMode };

  if (obj.earlyBird && typeof obj.earlyBird === 'object') {
    const eb = obj.earlyBird as Record<string, unknown>;
    const enabled = Boolean(eb.enabled);
    const type = eb.type === 'percentage' ? 'percentage' : 'fixed';
    const rawVal = Number(eb.value ?? 0);
    const validUntil = typeof eb.validUntil === 'string' ? eb.validUntil.trim() : '';
    const label = typeof eb.label === 'string' && eb.label.trim() ? eb.label.trim().slice(0, 80) : undefined;

    if (enabled) {
      if (!Number.isFinite(rawVal) || rawVal < 0 || (isPublishing && rawVal <= 0)) {
        return { error: 'Early Bird discount value must be greater than 0.' };
      }
      if (type === 'percentage' && rawVal > 100) {
        return { error: 'Early Bird percentage discount cannot exceed 100%.' };
      }
      if (validUntil && !/^\d{4}-\d{2}-\d{2}$/.test(validUntil)) {
        return { error: 'Early Bird valid-until date must be in YYYY-MM-DD format.' };
      }
      if (isPublishing && !validUntil) {
        return { error: 'Please choose a Valid Until date for the Early Bird discount before publishing.' };
      }
      result.earlyBird = {
        enabled: true,
        type,
        value: type === 'percentage' ? Math.round(rawVal * 100) / 100 : Math.round(rawVal),
        validUntil,
        ...(label ? { label } : {})
      };
    }
  }

  if (obj.group && typeof obj.group === 'object') {
    const gd = obj.group as Record<string, unknown>;
    const enabled = Boolean(gd.enabled);
    const minParticipants = Math.floor(Number(gd.minParticipants ?? 0));
    const type = gd.type === 'percentage' ? 'percentage' : 'fixed';
    const rawVal = Number(gd.value ?? 0);
    const label = typeof gd.label === 'string' && gd.label.trim() ? gd.label.trim().slice(0, 80) : undefined;

    if (enabled) {
      if (!Number.isFinite(minParticipants) || minParticipants < 2) {
        return { error: 'Group discount minimum travelers must be at least 2.' };
      }
      if (!Number.isFinite(rawVal) || rawVal < 0 || (isPublishing && rawVal <= 0)) {
        return { error: 'Group discount value must be greater than 0.' };
      }
      if (type === 'percentage' && rawVal > 100) {
        return { error: 'Group percentage discount cannot exceed 100%.' };
      }
      result.group = {
        enabled: true,
        minParticipants,
        type,
        value: type === 'percentage' ? Math.round(rawVal * 100) / 100 : Math.round(rawVal),
        ...(label ? { label } : {})
      };
    }
  }

  if (!result.earlyBird && !result.group) {
    return { discounts: undefined };
  }
  return { discounts: result };
}

export function createTripsRouter(db: AppDatabase): Router {
  const router = Router();

  router.get('/', async (_req, res, next) => {
    try {
      const rows = await db.all<TripRow>(
        `
        SELECT
          t.*,
          COALESCE(SUM(CASE WHEN b.booking_status NOT IN ('Cancelled', 'Rejected') THEN b.number_of_participants ELSE 0 END), 0) AS booked_seats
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

      const publishedVersion = await getLatestPublishedFormVersion(db, id);
      if (publishedVersion) {
        trip.customFields = publishedVersion.fields;
        trip.policies = publishedVersion.policies;
        trip.receiptUploadEnabled = publishedVersion.receiptUploadEnabled;
        trip.receiptUploadRequired = publishedVersion.receiptUploadRequired;
        trip.paymentInstructions = publishedVersion.paymentInstructions ?? trip.paymentInstructions;
        trip.activeFormVersionId = publishedVersion.id;
        trip.activeFormVersionNumber = publishedVersion.versionNumber;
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
          COALESCE(SUM(CASE WHEN b.booking_status NOT IN ('Cancelled', 'Rejected') THEN b.number_of_participants ELSE 0 END), 0) AS booked_seats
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

  router.get('/:id/form-versions', async (req, res, next) => {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const trip = await getLiveTripById(db, id);
      if (!trip) {
        res.status(404).json({ error: 'Expedition not found.' });
        return;
      }

      const rows = await db.all<TripFormVersionRow>(
        `
        SELECT
          fv.*,
          COUNT(b.id) AS submission_count
        FROM trip_form_versions fv
        LEFT JOIN bookings b ON b.form_version_id = fv.id
        WHERE fv.trip_id = ?
        GROUP BY fv.id
        ORDER BY fv.version_number DESC
      `,
        id
      );

      res.json({ versions: rows.map(mapFormVersionRow) });
    } catch (err) {
      next(err);
    }
  });

  router.post('/', async (req, res, next) => {
    try {
      const body = req.body ?? {};
      const status: TripStatus = VALID_STATUSES.includes(body.status) ? body.status : 'Draft';
      const rawTitle = typeof body.title === 'string' ? body.title.trim() : '';
      const title = rawTitle || (status === 'Published' ? '' : 'Untitled Draft Expedition');
      const destination = typeof body.destination === 'string' ? body.destination.trim() : '';
      const location =
        typeof body.location === 'string' && body.location.trim()
          ? body.location.trim()
          : destination
          ? `${destination} · Northern Pakistan`
          : '';
      const season =
        body.season === 'autumn-winter' || body.season === 'spring-summer'
          ? body.season
          : 'spring-summer';
      const departureDate = typeof body.departureDate === 'string' ? body.departureDate.trim() : '';
      const returnDate = typeof body.returnDate === 'string' ? body.returnDate.trim() : '';
      const { dates, duration } = deriveDatesAndDuration(
        departureDate,
        returnDate,
        typeof body.dates === 'string' ? body.dates : undefined,
        typeof body.duration === 'string' ? body.duration : undefined
      );
      const pricePerPerson =
        body.pricePerPerson === undefined || body.pricePerPerson === ''
          ? 0
          : Number(body.pricePerPerson);
      const totalSeats = Number.isInteger(Number(body.totalSeats)) && Number(body.totalSeats) > 0 ? Number(body.totalSeats) : 0;
      const registrationOpen = body.registrationOpen !== false;
      const image = typeof body.image === 'string' ? body.image.trim() : '';
      const description = typeof body.description === 'string' ? body.description.trim() : '';

      if (!Number.isFinite(pricePerPerson) || pricePerPerson < 0) {
        res.status(400).json({ error: 'Price per person must be a valid non-negative number.' });
        return;
      }
      if (status === 'Published') {
        const missing = getMissingPublishFields({
          title,
          destination,
          departureDate,
          returnDate,
          image,
          description
        });
        if (missing.length > 0) {
          res.status(400).json({
            error: `Missing required expedition fields to publish: ${missing.join(', ')}.`
          });
          return;
        }
      }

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
          : totalSeats > 0
          ? `Max ${totalSeats} participants`
          : 'Open Registration';

      const customFields = normalizeFields(body.customFields);
      const policies = normalizePolicies(body.policies);
      const activities = Array.isArray(body.activities)
        ? body.activities.map((a: unknown) => String(a).trim()).filter(Boolean)
        : [];
      const receiptUploadEnabled = body.receiptUploadEnabled !== false;
      const receiptUploadRequired = Boolean(body.receiptUploadRequired) && receiptUploadEnabled;
      const paymentInstructions =
        typeof body.paymentInstructions === 'string' && body.paymentInstructions.trim()
          ? body.paymentInstructions.trim()
          : null;

      const { discounts, error: discountError } = normalizeAndValidateDiscounts(
        body.discounts,
        status === 'Published'
      );
      if (discountError) {
        res.status(400).json({ error: discountError });
        return;
      }

      const versionId = `fv_${tripId}_v1_${crypto.randomBytes(3).toString('hex')}`;
      const isPublishedFlag = status === 'Published' ? 1 : 0;

      await db.transaction(async (tx) => {
        await tx.run(
          `
          INSERT INTO trips (
            id, title, destination, location, season, dates, departure_date, return_date,
            duration, price_per_person, formatted_price, group_size, total_seats,
            badge, badge_color, image, fallback_image, additional_images_json,
            description, activities_json, highlights_json, itinerary_json, included_json, excluded_json,
            instructions_json, policies_json, receipt_upload_enabled, receipt_upload_required,
            payment_instructions, active_form_version_id, active_form_version_number,
            custom_fields_json, whatsapp_group_link, discounts_json, registration_open, status, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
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
          JSON.stringify(normalizeAdditionalImages(body.additionalImages, image)),
          description,
          JSON.stringify(activities),
          JSON.stringify(Array.isArray(body.highlights) ? body.highlights : []),
          JSON.stringify(Array.isArray(body.itinerary) ? body.itinerary : []),
          JSON.stringify(Array.isArray(body.included) ? body.included : []),
          JSON.stringify(Array.isArray(body.excluded) ? body.excluded : []),
          JSON.stringify(Array.isArray(body.instructions) ? body.instructions : []),
          JSON.stringify(policies),
          receiptUploadEnabled ? 1 : 0,
          receiptUploadRequired ? 1 : 0,
          paymentInstructions,
          versionId,
          1,
          JSON.stringify(customFields),
          typeof body.whatsappGroupLink === 'string' && body.whatsappGroupLink.trim() ? body.whatsappGroupLink.trim() : null,
          discounts ? JSON.stringify(discounts) : null,
          registrationOpen ? 1 : 0,
          status,
          now,
          now
        );

        await tx.run(
          `
          INSERT INTO trip_form_versions (
            id, trip_id, version_number, fields_json, policies_json,
            receipt_upload_enabled, receipt_upload_required, payment_instructions,
            is_published, created_at
          ) VALUES (?, ?, 1, ?, ?, ?, ?, ?, ?, ?)
        `,
          versionId,
          tripId,
          JSON.stringify(customFields),
          JSON.stringify(policies),
          receiptUploadEnabled ? 1 : 0,
          receiptUploadRequired ? 1 : 0,
          paymentInstructions,
          isPublishedFlag,
          now
        );
      });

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
      const season =
        body.season === 'autumn-winter' || body.season === 'spring-summer'
          ? body.season
          : existing.season;
      const departureDate = typeof body.departureDate === 'string' ? body.departureDate.trim() : existing.departureDate;
      const returnDate = typeof body.returnDate === 'string' ? body.returnDate.trim() : existing.returnDate;
      const { dates, duration } = deriveDatesAndDuration(
        departureDate,
        returnDate,
        typeof body.dates === 'string' ? body.dates : existing.dates,
        typeof body.duration === 'string' ? body.duration : existing.duration
      );
      const pricePerPerson =
        body.pricePerPerson !== undefined ? Number(body.pricePerPerson) : existing.pricePerPerson;
      const totalSeats =
        body.totalSeats !== undefined && Number.isInteger(Number(body.totalSeats)) && Number(body.totalSeats) >= 0
          ? Number(body.totalSeats)
          : existing.totalSeats;
      const registrationOpen =
        body.registrationOpen !== undefined
          ? Boolean(body.registrationOpen)
          : existing.registrationOpen !== false;
      const image = typeof body.image === 'string' ? body.image.trim() : existing.image;
      const description = typeof body.description === 'string' ? body.description.trim() : existing.description;

      if (!Number.isFinite(pricePerPerson) || pricePerPerson < 0) {
        res.status(400).json({ error: 'Price per person must be a valid non-negative number.' });
        return;
      }

      const status: TripStatus = VALID_STATUSES.includes(body.status) ? body.status : existing.status;
      if (status === 'Published') {
        const missing = getMissingPublishFields({
          title,
          destination,
          departureDate,
          returnDate,
          image,
          description
        });
        if (missing.length > 0) {
          res.status(400).json({
            error: `Missing required expedition fields to publish: ${missing.join(', ')}.`
          });
          return;
        }
      }
      const formattedPrice =
        typeof body.formattedPrice === 'string' && body.formattedPrice.trim()
          ? body.formattedPrice.trim()
          : `PKR ${pricePerPerson.toLocaleString('en-US')}`;
      const groupSize =
        typeof body.groupSize === 'string' && body.groupSize.trim()
          ? body.groupSize.trim()
          : totalSeats > 0
          ? `Max ${totalSeats} participants`
          : 'Open Registration';
      const now = new Date().toISOString();

      const nextCustomFields =
        body.customFields !== undefined ? normalizeFields(body.customFields) : existing.customFields ?? [];
      const nextPolicies =
        body.policies !== undefined ? normalizePolicies(body.policies) : existing.policies ?? [];
      const nextActivities =
        body.activities !== undefined
          ? Array.isArray(body.activities)
            ? body.activities.map((a: unknown) => String(a).trim()).filter(Boolean)
            : []
          : existing.activities ?? [];
      const nextReceiptEnabled =
        body.receiptUploadEnabled !== undefined
          ? Boolean(body.receiptUploadEnabled)
          : existing.receiptUploadEnabled ?? true;
      const nextReceiptRequired =
        (body.receiptUploadRequired !== undefined
          ? Boolean(body.receiptUploadRequired)
          : existing.receiptUploadRequired ?? false) && nextReceiptEnabled;
      const nextPaymentInstructions =
        body.paymentInstructions !== undefined
          ? typeof body.paymentInstructions === 'string' && body.paymentInstructions.trim()
            ? body.paymentInstructions.trim()
            : undefined
          : existing.paymentInstructions;

      const { discounts: nextDiscounts, error: discountError } =
        body.discounts !== undefined
          ? normalizeAndValidateDiscounts(body.discounts, status === 'Published')
          : normalizeAndValidateDiscounts(existing.discounts, status === 'Published');
      if (discountError) {
        res.status(400).json({ error: discountError });
        return;
      }

      await db.transaction(async (tx) => {
        const latestVersion = await getLatestFormVersion(tx, id);
        let activeVersionId = latestVersion?.id ?? existing.activeFormVersionId ?? `fv_${id}_v1`;
        let activeVersionNumber = latestVersion?.versionNumber ?? existing.activeFormVersionNumber ?? 1;

        const nextConfig = {
          fields: nextCustomFields,
          policies: nextPolicies,
          receiptUploadEnabled: nextReceiptEnabled,
          receiptUploadRequired: nextReceiptRequired,
          paymentInstructions: nextPaymentInstructions
        };

        const changed = latestVersion ? formConfigChanged(latestVersion, nextConfig) : true;
        const isPublishedStatus = status === 'Published';

        if (!latestVersion) {
          activeVersionId = `fv_${id}_v1_${crypto.randomBytes(3).toString('hex')}`;
          activeVersionNumber = 1;
          await tx.run(
            `
            INSERT INTO trip_form_versions (
              id, trip_id, version_number, fields_json, policies_json,
              receipt_upload_enabled, receipt_upload_required, payment_instructions,
              is_published, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `,
            activeVersionId,
            id,
            activeVersionNumber,
            JSON.stringify(nextCustomFields),
            JSON.stringify(nextPolicies),
            nextReceiptEnabled ? 1 : 0,
            nextReceiptRequired ? 1 : 0,
            nextPaymentInstructions ?? null,
            isPublishedStatus ? 1 : 0,
            now
          );
        } else if (changed) {
          const bookingsOnLatest = await tx.get<{ count: number }>(
            'SELECT COUNT(*) AS count FROM bookings WHERE form_version_id = ?',
            latestVersion.id
          );
          const hasSubmissions = Number(bookingsOnLatest?.count ?? 0) > 0;

          if (latestVersion.isPublished || hasSubmissions) {
            // Create a new immutable form version so historical submissions retain their original schema
            activeVersionNumber = latestVersion.versionNumber + 1;
            activeVersionId = `fv_${id}_v${activeVersionNumber}_${crypto.randomBytes(3).toString('hex')}`;
            await tx.run(
              `
              INSERT INTO trip_form_versions (
                id, trip_id, version_number, fields_json, policies_json,
                receipt_upload_enabled, receipt_upload_required, payment_instructions,
                is_published, created_at
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `,
              activeVersionId,
              id,
              activeVersionNumber,
              JSON.stringify(nextCustomFields),
              JSON.stringify(nextPolicies),
              nextReceiptEnabled ? 1 : 0,
              nextReceiptRequired ? 1 : 0,
              nextPaymentInstructions ?? null,
              isPublishedStatus ? 1 : 0,
              now
            );
          } else {
            await tx.run(
              `
              UPDATE trip_form_versions SET
                fields_json = ?, policies_json = ?,
                receipt_upload_enabled = ?, receipt_upload_required = ?,
                payment_instructions = ?, is_published = ?
              WHERE id = ?
            `,
              JSON.stringify(nextCustomFields),
              JSON.stringify(nextPolicies),
              nextReceiptEnabled ? 1 : 0,
              nextReceiptRequired ? 1 : 0,
              nextPaymentInstructions ?? null,
              isPublishedStatus ? 1 : 0,
              latestVersion.id
            );
          }
        } else if (isPublishedStatus && !latestVersion.isPublished) {
          await tx.run('UPDATE trip_form_versions SET is_published = 1 WHERE id = ?', latestVersion.id);
        }

        await tx.run(
          `
          UPDATE trips SET
            title = ?, destination = ?, location = ?, season = ?, dates = ?,
            departure_date = ?, return_date = ?, duration = ?, price_per_person = ?,
            formatted_price = ?, group_size = ?, total_seats = ?, badge = ?, badge_color = ?,
            image = ?, fallback_image = ?, additional_images_json = ?, description = ?,
            activities_json = ?, highlights_json = ?, itinerary_json = ?, included_json = ?, excluded_json = ?,
            instructions_json = ?, policies_json = ?, receipt_upload_enabled = ?, receipt_upload_required = ?,
            payment_instructions = ?, active_form_version_id = ?, active_form_version_number = ?,
            custom_fields_json = ?, whatsapp_group_link = ?, discounts_json = ?, registration_open = ?, status = ?, updated_at = ?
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
          body.badge !== undefined ? body.badge || null : existing.badge ?? null,
          body.badgeColor !== undefined ? body.badgeColor || null : existing.badgeColor ?? null,
          image,
          body.fallbackImage !== undefined ? body.fallbackImage || null : existing.fallbackImage ?? null,
          JSON.stringify(
            normalizeAdditionalImages(
              body.additionalImages !== undefined ? body.additionalImages : existing.additionalImages ?? [],
              image
            )
          ),
          description,
          JSON.stringify(nextActivities),
          JSON.stringify(Array.isArray(body.highlights) ? body.highlights : existing.highlights),
          JSON.stringify(Array.isArray(body.itinerary) ? body.itinerary : existing.itinerary),
          JSON.stringify(Array.isArray(body.included) ? body.included : existing.included),
          JSON.stringify(Array.isArray(body.excluded) ? body.excluded : existing.excluded),
          JSON.stringify(Array.isArray(body.instructions) ? body.instructions : existing.instructions),
          JSON.stringify(nextPolicies),
          nextReceiptEnabled ? 1 : 0,
          nextReceiptRequired ? 1 : 0,
          nextPaymentInstructions ?? null,
          activeVersionId,
          activeVersionNumber,
          JSON.stringify(nextCustomFields),
          body.whatsappGroupLink !== undefined ? body.whatsappGroupLink || null : existing.whatsappGroupLink ?? null,
          nextDiscounts ? JSON.stringify(nextDiscounts) : null,
          registrationOpen ? 1 : 0,
          status,
          now,
          id
        );
      });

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
        res.status(400).json({ error: 'Invalid trip status. Must be Draft, Published, Archived, or Completed.' });
        return;
      }

      const existing = await getLiveTripById(db, id);
      if (!existing) {
        res.status(404).json({ error: 'Expedition not found.' });
        return;
      }

      if (status === 'Published') {
        const missing = getMissingPublishFields({
          title: existing.title,
          destination: existing.destination,
          departureDate: existing.departureDate,
          returnDate: existing.returnDate,
          image: existing.image,
          description: existing.description
        });
        if (missing.length > 0) {
          res.status(400).json({
            error: `Cannot publish incomplete draft. Please fill in: ${missing.join(', ')}.`
          });
          return;
        }
        const { error: discountError } = normalizeAndValidateDiscounts(existing.discounts, true);
        if (discountError) {
          res.status(400).json({ error: discountError });
          return;
        }
      }

      await db.run('UPDATE trips SET status = ?, updated_at = ? WHERE id = ?', status, new Date().toISOString(), id);
      if (status === 'Published') {
        const latestVersion = await getLatestFormVersion(db, id);
        if (latestVersion && !latestVersion.isPublished) {
          await db.run('UPDATE trip_form_versions SET is_published = 1 WHERE id = ?', latestVersion.id);
        }
      }

      res.json({ trip: await getLiveTripById(db, id) });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/:id/registration', async (req, res, next) => {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const registrationOpen = Boolean(req.body?.registrationOpen);

      const existing = await getLiveTripById(db, id);
      if (!existing) {
        res.status(404).json({ error: 'Expedition not found.' });
        return;
      }

      await db.run(
        'UPDATE trips SET registration_open = ?, updated_at = ? WHERE id = ?',
        registrationOpen ? 1 : 0,
        new Date().toISOString(),
        id
      );

      res.json({ trip: await getLiveTripById(db, id) });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/:id', async (req, res, next) => {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const force = req.query.force === 'true' || req.query.force === '1';
      const existing = await getLiveTripById(db, id);
      if (!existing) {
        res.status(404).json({ error: 'Expedition not found.' });
        return;
      }

      const activeRow = await db.get<{ count: number }>(
        "SELECT COUNT(*) AS count FROM bookings WHERE trip_id = ? AND booking_status NOT IN ('Cancelled', 'Rejected')",
        id
      );

      if (!force && Number(activeRow?.count ?? 0) > 0) {
        res.status(409).json({
          error: `Cannot delete "${existing.title}" because it has ${activeRow?.count} active booking(s).`
        });
        return;
      }

      await db.transaction(async (tx) => {
        if (force) {
          const bookingRows = await tx.all<{
            boarding_pass_file_id: string | null;
            payment_receipt_url: string | null;
            uploaded_files_json: string | null;
          }>(
            'SELECT boarding_pass_file_id, payment_receipt_url, uploaded_files_json FROM bookings WHERE trip_id = ?',
            id
          );
          for (const b of bookingRows) {
            const mediaIds = new Set<string>();
            if (b.boarding_pass_file_id) mediaIds.add(b.boarding_pass_file_id);
            if (b.payment_receipt_url) {
              const receiptFile = b.payment_receipt_url.split('/').pop();
              if (receiptFile) mediaIds.add(receiptFile);
            }
            if (b.uploaded_files_json) {
              try {
                const files = JSON.parse(b.uploaded_files_json) as BookingUploadedFile[];
                for (const f of files) {
                  if (f.fileId) mediaIds.add(f.fileId);
                }
              } catch {
                // Ignore malformed JSON
              }
            }
            for (const mediaId of mediaIds) {
              await tx.run('DELETE FROM media_files WHERE id = ? OR filename = ?', mediaId, mediaId);
            }
          }
          await tx.run('DELETE FROM bookings WHERE trip_id = ?', id);
        } else {
          await tx.run("DELETE FROM bookings WHERE trip_id = ? AND booking_status IN ('Cancelled', 'Rejected')", id);
        }
        await tx.run('DELETE FROM trip_form_versions WHERE trip_id = ?', id);
        await tx.run('DELETE FROM trips WHERE id = ?', id);
      });

      res.json({ deleted: true, id });
    } catch (err) {
      next(err);
    }
  });

  router.get('/:id/responses.xlsx', async (req, res, next) => {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const trip = await getLiveTripById(db, id);
      if (!trip) {
        res.status(404).json({ error: 'Expedition not found.' });
        return;
      }

      const statusFilter = typeof req.query.status === 'string' ? req.query.status : 'All';
      const hasStatus = statusFilter && statusFilter !== 'All';
      const rows = await db.all<BookingRow>(
        `
        SELECT *
        FROM bookings
        WHERE trip_id = ?
          ${hasStatus ? 'AND booking_status = ?' : ''}
        ORDER BY booking_date DESC, created_at DESC
      `,
        ...(hasStatus ? [id, statusFilter] : [id])
      );

      const bookings = await Promise.all(rows.map((r) => mapBookingRow(db, r)));
      const tripsById = new Map<string, Trip>([[trip.id, trip]]);
      const selectedColumns = parseSelectedColumnsQuery(req.query as Record<string, unknown>);
      const buffer = await buildRegistrationsWorkbookBuffer(
        bookings,
        tripsById,
        trip.title,
        selectedColumns
      );

      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      );
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="responses-${id.replace(/[^A-Za-z0-9_-]/g, '_')}.xlsx"`
      );
      res.send(buffer);
    } catch (err) {
      if (err instanceof ExcelColumnSelectionError) {
        res.status(400).json({ error: err.message });
        return;
      }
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
      const statusClause =
        statusFilter === 'All'
          ? ''
          : statusFilter === 'Confirmed' || statusFilter === 'Pending' || statusFilter === 'Rejected' || statusFilter === 'Cancelled'
          ? `AND booking_status = '${statusFilter}'`
          : "AND booking_status NOT IN ('Cancelled', 'Rejected')";

      const rows = await db.all<{
        booking_reference: string;
        booking_status: string;
        customer_name: string;
        phone_number: string;
        email: string;
        number_of_participants: number;
        total_booking_amount: number;
        booking_date: string;
        form_version_number: number | null;
        special_requests: string | null;
        payment_reference: string | null;
        payment_receipt_url: string | null;
        policy_acknowledgements_json: string | null;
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
          form_version_number,
          special_requests,
          payment_reference,
          payment_receipt_url,
          policy_acknowledgements_json,
          custom_answers_json
        FROM bookings
        WHERE trip_id = ?
          ${statusClause}
        ORDER BY booking_date ASC
      `,
        id
      );

      const customColumnsMap = new Map<string, string>();
      for (const f of trip.customFields ?? []) {
        customColumnsMap.set(f.id, f.label);
      }

      const parsedAnswersPerRow: Array<Map<string, string>> = [];
      for (const row of rows) {
        let answers: CustomAnswer[] = [];
        try {
          answers = JSON.parse(row.custom_answers_json || '[]') as CustomAnswer[];
        } catch {
          answers = [];
        }
        const answerMap = new Map<string, string>();
        for (const ans of answers) {
          if (!customColumnsMap.has(ans.fieldId)) {
            customColumnsMap.set(ans.fieldId, ans.label);
          }
          let displayVal = '';
          if (Array.isArray(ans.value)) {
            displayVal = ans.value.join('; ');
          } else if (typeof ans.value === 'boolean') {
            displayVal = ans.value ? 'Yes' : 'No';
          } else if (ans.fileName) {
            displayVal = ans.fileName;
          } else {
            displayVal = String(ans.value ?? '');
          }
          answerMap.set(ans.fieldId, displayVal);
        }
        parsedAnswersPerRow.push(answerMap);
      }

      const customColumns = Array.from(customColumnsMap.entries()).map(([fieldId, label]) => ({
        id: fieldId,
        label
      }));

      const headers = [
        'Booking Ref',
        'Status',
        'Customer Name',
        'Phone',
        'Email',
        'Seats',
        'Amount (PKR)',
        'Booking Date',
        'Payment Ref',
        'Receipt Uploaded',
        'Policies Accepted',
        'Special Requests',
        'Form Version',
        ...customColumns.map((c) => c.label)
      ];

      const lines: string[] = [headers.map(escapeCsvCell).join(',')];

      rows.forEach((row, index) => {
        const answerMap = parsedAnswersPerRow[index];
        let policiesSummary = '';
        try {
          const acks = JSON.parse(row.policy_acknowledgements_json || '[]') as Array<{ accepted: boolean }>;
          if (acks.length > 0) {
            policiesSummary = `${acks.filter((a) => a.accepted).length}/${acks.length}`;
          }
        } catch {
          policiesSummary = '';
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
          row.payment_reference ?? '',
          row.payment_receipt_url ? 'Yes' : 'No',
          policiesSummary,
          row.special_requests ?? '',
          row.form_version_number ? `v${row.form_version_number}` : 'v1',
          ...customColumns.map((c) => answerMap.get(c.id) ?? '')
        ];
        lines.push(cells.map(escapeCsvCell).join(','));
      });

      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="manifest-${id}.csv"`);
      res.send('\uFEFF' + lines.join('\r\n'));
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
