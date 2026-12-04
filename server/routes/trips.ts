import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { getLiveTripById, mapTripRow, type TripRow } from '../mappers.js';

export function createTripsRouter(db: DatabaseSync): Router {
  const router = Router();

  router.get('/', (_req, res) => {
    const rows = db
      .prepare(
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
      )
      .all() as unknown as TripRow[];

    res.json({ trips: rows.map(mapTripRow) });
  });

  router.get('/:id', (req, res) => {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const trip = getLiveTripById(db, id);
    if (!trip || trip.status !== 'Published') {
      res.status(404).json({ error: 'Expedition not found.' });
      return;
    }
    res.json({ trip });
  });

  return router;
}
