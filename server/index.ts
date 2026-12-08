import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import rateLimit from 'express-rate-limit';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { initDatabase } from './db.js';
import { createTripsRouter, createAdminTripsRouter } from './routes/trips.js';
import { createPublicBookingsRouter, createAdminBookingsRouter } from './routes/bookings.js';
import { createAuthRouter } from './routes/auth.js';
import {
  createPublicSubscribersRouter,
  createAdminCustomersRouter,
  createAdminCampaignsRouter
} from './routes/customers.js';
import { createPublicSettingsRouter, createAdminSettingsRouter } from './routes/settings.js';
import {
  createAdminFinanceRouter,
  createAdminExpensesRouter,
  createAdminRefundsRouter
} from './routes/finance.js';
import { createPublicMediaRouter, createAdminMediaRouter } from './routes/media.js';
import { createPublicPastTripsRouter, createAdminPastTripsRouter } from './routes/pastTrips.js';
import { createRequireAdminAuth } from './middleware/auth.js';

export async function createApp(dbPath?: string) {
  const db = await initDatabase(dbPath);
  const app = express();
  const skipRateLimit = dbPath === ':memory:' || process.env.NODE_ENV === 'test';

  app.set('trust proxy', 1);
  app.use(express.json({ limit: '8mb' }));

  const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 15,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => skipRateLimit,
    message: { error: 'Too many login attempts. Please wait 15 minutes and try again.' }
  });

  const bookingLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 30,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => skipRateLimit,
    message: { error: 'Too many booking requests. Please wait a few minutes and try again.' }
  });

  const subscriberLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 15,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => skipRateLimit,
    message: { error: 'Too many subscription requests. Please wait a few minutes and try again.' }
  });

  app.get('/api/health', async (_req, res, next) => {
    try {
      const tripCount = await db.get<{ count: number }>('SELECT COUNT(*) AS count FROM trips');
      const bookingCount = await db.get<{ count: number }>('SELECT COUNT(*) AS count FROM bookings');
      res.json({
        status: 'ok',
        database: db.isRemote ? 'turso' : 'sqlite',
        trips: Number(tripCount?.count ?? 0),
        bookings: Number(bookingCount?.count ?? 0)
      });
    } catch (err) {
      next(err);
    }
  });

  app.use('/api/admin/login', loginLimiter);
  app.use('/api/bookings', bookingLimiter);
  app.use('/api/subscribers', subscriberLimiter);

  app.use('/api/trips', createTripsRouter(db));
  app.use('/api/bookings', createPublicBookingsRouter(db));
  app.use('/api/subscribers', createPublicSubscribersRouter(db));
  app.use('/api/settings', createPublicSettingsRouter(db));
  app.use('/api/media', createPublicMediaRouter(db));
  app.use('/api/past-trips', createPublicPastTripsRouter(db));
  app.use('/api/admin', createAuthRouter(db));
  app.use('/api/admin/trips', createAdminTripsRouter(db));
  app.use('/api/admin/past-trips', createAdminPastTripsRouter(db));
  app.use('/api/admin/bookings', createAdminBookingsRouter(db));
  app.use('/api/admin/customers', createAdminCustomersRouter(db));
  app.use('/api/admin/campaigns', createAdminCampaignsRouter(db));
  app.use('/api/admin/settings', createAdminSettingsRouter(db));
  app.use('/api/admin/finance', createAdminFinanceRouter(db));
  app.use('/api/admin/expenses', createAdminExpensesRouter(db));
  app.use('/api/admin/refunds', createAdminRefundsRouter(db));
  app.use('/api/admin/media', createAdminMediaRouter(db));

  const requireAdminAuth = createRequireAdminAuth(db);
  app.get('/api/admin/uploads/receipts/:filename', requireAdminAuth, async (req, res, next) => {
    try {
      const rawName = Array.isArray(req.params.filename) ? req.params.filename[0] : req.params.filename;
      const safeName = path.basename(rawName || '');
      if (!safeName || safeName !== rawName) {
        res.status(400).json({ error: 'Invalid receipt filename.' });
        return;
      }

      const row = await db.get<{ mime_type: string; data: Uint8Array | ArrayBuffer }>(
        "SELECT mime_type, data FROM media_files WHERE bucket = 'receipts' AND filename = ?",
        safeName
      );

      if (row?.data) {
        const buffer =
          row.data instanceof ArrayBuffer ? Buffer.from(row.data) : Buffer.from(row.data);
        res.setHeader('Content-Type', row.mime_type);
        res.setHeader('Cache-Control', 'private, max-age=3600');
        res.send(buffer);
        return;
      }

      const filePath = path.resolve(process.cwd(), 'server', 'uploads', 'receipts', safeName);
      if (!fs.existsSync(filePath)) {
        res.status(404).json({ error: 'Receipt file not found.' });
        return;
      }
      res.sendFile(filePath);
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/admin/uploads/files/:id', requireAdminAuth, async (req, res, next) => {
    try {
      const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const safeId = path.basename(rawId || '');
      if (!safeId || safeId !== rawId) {
        res.status(400).json({ error: 'Invalid file ID.' });
        return;
      }

      const row = await db.get<{ filename: string; mime_type: string; data: Uint8Array | ArrayBuffer }>(
        "SELECT filename, mime_type, data FROM media_files WHERE id = ? AND bucket IN ('form_uploads', 'receipts')",
        safeId
      );

      if (!row?.data) {
        res.status(404).json({ error: 'Uploaded file not found.' });
        return;
      }

      const buffer =
        row.data instanceof ArrayBuffer ? Buffer.from(row.data) : Buffer.from(row.data);
      const isDownload = req.query.download === '1' || req.query.download === 'true';
      res.setHeader('Content-Type', row.mime_type);
      res.setHeader(
        'Content-Disposition',
        `${isDownload ? 'attachment' : 'inline'}; filename="${row.filename.replace(/"/g, '')}"`
      );
      res.setHeader('Cache-Control', 'private, max-age=3600');
      res.send(buffer);
    } catch (err) {
      next(err);
    }
  });

  // Unknown API route handler
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Centralized error handler
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    console.error('[API Error]', err);
    res.status(500).json({ error: 'Internal server error. Please try again.' });
  });

  return { app, db };
}

const isMainModule =
  process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isMainModule) {
  const port = Number(process.env.PORT || 3001);
  const host = process.env.HOST || '0.0.0.0';
  createApp()
    .then(({ app, db }) => {
      app.listen(port, host, () => {
        console.log(`[Northbound API] Listening on http://${host}:${port} (db: ${db.isRemote ? 'turso' : 'sqlite'})`);
      });
    })
    .catch((err) => {
      console.error('[Northbound API] Failed to start:', err);
      process.exit(1);
    });
}
