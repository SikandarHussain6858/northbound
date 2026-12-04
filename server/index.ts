import express, { type Request, type Response, type NextFunction } from 'express';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { initDatabase } from './db.js';
import { createTripsRouter, createAdminTripsRouter } from './routes/trips.js';
import { createPublicBookingsRouter, createAdminBookingsRouter } from './routes/bookings.js';
import { createAuthRouter } from './routes/auth.js';

export function createApp(dbPath?: string) {
  const db = initDatabase(dbPath);
  const app = express();

  app.use(express.json({ limit: '1mb' }));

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
  app.use('/api/admin', createAuthRouter(db));
  app.use('/api/admin/trips', createAdminTripsRouter(db));
  app.use('/api/admin/bookings', createAdminBookingsRouter(db));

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
