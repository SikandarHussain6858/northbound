import { Router } from 'express';
import crypto from 'node:crypto';
import type { AppDatabase } from '../db.js';
import { createRequireAdminAuth } from '../middleware/auth.js';
import type { PastTrip } from '../../src/types/pastTrip.js';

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

function isValidOptionalUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return trimmed;
    }
  } catch {
    // Invalid URL
  }
  return '__INVALID__';
}

export function createPublicPastTripsRouter(db: AppDatabase): Router {
  const router = Router();

  router.get('/', async (_req, res, next) => {
    try {
      const rows = await db.all<PastTripRow>(
        'SELECT * FROM past_trips ORDER BY sort_order ASC, created_at DESC'
      );
      res.json({ pastTrips: rows.map(mapPastTripRow) });
    } catch (err) {
      next(err);
    }
  });

  return router;
}

export function createAdminPastTripsRouter(db: AppDatabase): Router {
  const router = Router();
  router.use(createRequireAdminAuth(db));

  router.get('/', async (_req, res, next) => {
    try {
      const rows = await db.all<PastTripRow>(
        'SELECT * FROM past_trips ORDER BY sort_order ASC, created_at DESC'
      );
      res.json({ pastTrips: rows.map(mapPastTripRow) });
    } catch (err) {
      next(err);
    }
  });

  router.post('/', async (req, res, next) => {
    try {
      const body = req.body ?? {};
      const title = typeof body.title === 'string' ? body.title.trim() : '';
      const location = typeof body.location === 'string' ? body.location.trim() : '';
      const dateLabel = typeof body.dateLabel === 'string' ? body.dateLabel.trim() : '';
      const summary = typeof body.summary === 'string' ? body.summary.trim() : '';
      const coverImage = typeof body.coverImage === 'string' ? body.coverImage.trim() : '';

      if (!title || !location || !dateLabel || !summary || !coverImage) {
        res.status(400).json({ error: 'Title, location, date, summary, and cover photo are required.' });
        return;
      }

      const reelUrl = isValidOptionalUrl(body.reelUrl);
      if (reelUrl === '__INVALID__') {
        res.status(400).json({ error: 'Reel URL must be a valid http:// or https:// link.' });
        return;
      }

      const galleryImages = Array.isArray(body.galleryImages)
        ? body.galleryImages
            .filter((x: unknown): x is string => typeof x === 'string' && x.trim().length > 0)
            .map((x: string) => x.trim())
        : [];

      const rawParticipants = body.participantsCount;
      let participantsCount: number | null = null;
      if (rawParticipants !== undefined && rawParticipants !== null && rawParticipants !== '') {
        const parsed = Number(rawParticipants);
        if (!Number.isInteger(parsed) || parsed < 1) {
          res.status(400).json({ error: 'Participants count must be a positive whole number.' });
          return;
        }
        participantsCount = parsed;
      }

      const sortOrder = Number.isInteger(Number(body.sortOrder)) ? Number(body.sortOrder) : 0;
      const id = `past_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
      const now = new Date().toISOString();

      await db.run(
        `
        INSERT INTO past_trips (
          id, title, location, date_label, summary, cover_image, gallery_images_json,
          reel_url, participants_count, sort_order, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `,
        id,
        title,
        location,
        dateLabel,
        summary,
        coverImage,
        JSON.stringify(galleryImages),
        reelUrl,
        participantsCount,
        sortOrder,
        now,
        now
      );

      const created = await db.get<PastTripRow>('SELECT * FROM past_trips WHERE id = ?', id);
      res.status(201).json({ pastTrip: mapPastTripRow(created!) });
    } catch (err) {
      next(err);
    }
  });

  router.put('/:id', async (req, res, next) => {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const existing = await db.get<PastTripRow>('SELECT * FROM past_trips WHERE id = ?', id);
      if (!existing) {
        res.status(404).json({ error: 'Past trip not found.' });
        return;
      }

      const body = req.body ?? {};
      const title = typeof body.title === 'string' ? body.title.trim() : existing.title;
      const location = typeof body.location === 'string' ? body.location.trim() : existing.location;
      const dateLabel = typeof body.dateLabel === 'string' ? body.dateLabel.trim() : existing.date_label;
      const summary = typeof body.summary === 'string' ? body.summary.trim() : existing.summary;
      const coverImage = typeof body.coverImage === 'string' ? body.coverImage.trim() : existing.cover_image;

      if (!title || !location || !dateLabel || !summary || !coverImage) {
        res.status(400).json({ error: 'Title, location, date, summary, and cover photo are required.' });
        return;
      }

      let reelUrl: string | null = existing.reel_url;
      if (body.reelUrl !== undefined) {
        const validated = isValidOptionalUrl(body.reelUrl);
        if (validated === '__INVALID__') {
          res.status(400).json({ error: 'Reel URL must be a valid http:// or https:// link.' });
          return;
        }
        reelUrl = validated;
      }

      const galleryImages = Array.isArray(body.galleryImages)
        ? body.galleryImages
            .filter((x: unknown): x is string => typeof x === 'string' && x.trim().length > 0)
            .map((x: string) => x.trim())
        : mapPastTripRow(existing).galleryImages;

      let participantsCount: number | null = existing.participants_count;
      if (body.participantsCount !== undefined) {
        if (body.participantsCount === null || body.participantsCount === '') {
          participantsCount = null;
        } else {
          const parsed = Number(body.participantsCount);
          if (!Number.isInteger(parsed) || parsed < 1) {
            res.status(400).json({ error: 'Participants count must be a positive whole number.' });
            return;
          }
          participantsCount = parsed;
        }
      }

      const sortOrder =
        body.sortOrder !== undefined && Number.isInteger(Number(body.sortOrder))
          ? Number(body.sortOrder)
          : existing.sort_order;
      const now = new Date().toISOString();

      await db.run(
        `
        UPDATE past_trips SET
          title = ?, location = ?, date_label = ?, summary = ?, cover_image = ?,
          gallery_images_json = ?, reel_url = ?, participants_count = ?, sort_order = ?, updated_at = ?
        WHERE id = ?
      `,
        title,
        location,
        dateLabel,
        summary,
        coverImage,
        JSON.stringify(galleryImages),
        reelUrl,
        participantsCount,
        sortOrder,
        now,
        id
      );

      const updated = await db.get<PastTripRow>('SELECT * FROM past_trips WHERE id = ?', id);
      res.json({ pastTrip: mapPastTripRow(updated!) });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/:id', async (req, res, next) => {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const existing = await db.get('SELECT id FROM past_trips WHERE id = ?', id);
      if (!existing) {
        res.status(404).json({ error: 'Past trip not found.' });
        return;
      }
      await db.run('DELETE FROM past_trips WHERE id = ?', id);
      res.json({ deleted: true, id });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
