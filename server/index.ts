import express, { type Request, type Response, type NextFunction } from 'express';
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
import { createRequireAdminAuth } from './middleware/auth.js';

export function createApp(dbPath?: string) {
  const db = initDatabase(dbPath);
  const app = express();

  app.use(express.json({ limit: '8mb' }));

  app.get('/api/health', (_req, res) => {
    const tripCount = db.prepare('SELECT COUNT(*) AS count FROM trips').get() as { count: number };
    const bookingCount = db.prepare('SELECT COUNT(*) AS count FROM bookings').get() as { count: number };
    res.json({
      status: 'ok',
      database: 'sqlite',
      trips: Number(tripCount.count),
      bookings: Number(bookingCount.count)
    });
  });

  app.use('/api/trips', createTripsRouter(db));
  app.use('/api/bookings', createPublicBookingsRouter(db));
  app.use('/api/subscribers', createPublicSubscribersRouter(db));
  app.use('/api/settings', createPublicSettingsRouter(db));
  app.use('/api/admin', createAuthRouter(db));
  app.use('/api/admin/trips', createAdminTripsRouter(db));
  app.use('/api/admin/bookings', createAdminBookingsRouter(db));
  app.use('/api/admin/customers', createAdminCustomersRouter(db));
  app.use('/api/admin/campaigns', createAdminCampaignsRouter(db));
  app.use('/api/admin/settings', createAdminSettingsRouter(db));
  app.use('/api/admin/finance', createAdminFinanceRouter(db));
  app.use('/api/admin/expenses', createAdminExpensesRouter(db));
  app.use('/api/admin/refunds', createAdminRefundsRouter(db));

  const requireAdminAuth = createRequireAdminAuth(db);
  app.get('/api/admin/uploads/receipts/:filename', requireAdminAuth, (req, res) => {
    const rawName = Array.isArray(req.params.filename) ? req.params.filename[0] : req.params.filename;
    const safeName = path.basename(rawName || '');
    if (!safeName || safeName !== rawName) {
      res.status(400).json({ error: 'Invalid receipt filename.' });
      return;
    }
    const filePath = path.resolve(process.cwd(), 'server', 'uploads', 'receipts', safeName);
    if (!fs.existsSync(filePath)) {
      res.status(404).json({ error: 'Receipt file not found.' });
      return;
    }
    res.sendFile(filePath);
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
  const { app } = createApp();
  app.listen(port, '127.0.0.1', () => {
    console.log(`[Northbound API] Listening on http://127.0.0.1:${port}`);
  });
}
