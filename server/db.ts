import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { SEED_TRIPS, SEED_BOOKINGS } from './seedData.js';

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  const actualBuf = crypto.scryptSync(password, salt, 64);
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  if (actualBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

export function initDatabase(dbPath?: string): DatabaseSync {
  const targetPath =
    dbPath || process.env.DB_PATH || path.resolve(process.cwd(), 'server', 'data', 'northbound.sqlite');

  if (targetPath !== ':memory:') {
    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  }

  const db = new DatabaseSync(targetPath);

  if (targetPath !== ':memory:') {
    db.exec('PRAGMA journal_mode = WAL;');
  }
  db.exec('PRAGMA foreign_keys = ON;');

  db.exec(`
    CREATE TABLE IF NOT EXISTS trips (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      destination TEXT NOT NULL,
      location TEXT NOT NULL,
      season TEXT NOT NULL,
      dates TEXT NOT NULL,
      departure_date TEXT NOT NULL,
      return_date TEXT NOT NULL,
      duration TEXT NOT NULL,
      price_per_person INTEGER NOT NULL,
      formatted_price TEXT NOT NULL,
      group_size TEXT NOT NULL,
      total_seats INTEGER NOT NULL,
      badge TEXT,
      badge_color TEXT,
      image TEXT NOT NULL,
      fallback_image TEXT,
      additional_images_json TEXT NOT NULL,
      description TEXT NOT NULL,
      highlights_json TEXT NOT NULL,
      itinerary_json TEXT NOT NULL,
      included_json TEXT NOT NULL,
      excluded_json TEXT NOT NULL,
      instructions_json TEXT NOT NULL,
      custom_fields_json TEXT NOT NULL,
      status TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS bookings (
      id TEXT PRIMARY KEY,
      booking_reference TEXT NOT NULL UNIQUE,
      trip_id TEXT NOT NULL REFERENCES trips(id),
      trip_title TEXT NOT NULL,
      customer_name TEXT NOT NULL,
      phone_number TEXT NOT NULL,
      email TEXT NOT NULL,
      number_of_participants INTEGER NOT NULL,
      participants_json TEXT NOT NULL,
      total_booking_amount INTEGER NOT NULL,
      formatted_amount TEXT NOT NULL,
      booking_date TEXT NOT NULL,
      booking_status TEXT NOT NULL,
      payment_json TEXT NOT NULL,
      special_requests TEXT,
      custom_answers_json TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_bookings_trip_id ON bookings(trip_id);
    CREATE INDEX IF NOT EXISTS idx_bookings_status ON bookings(booking_status);

    CREATE TABLE IF NOT EXISTS booking_audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      booking_id TEXT NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
      timestamp TEXT NOT NULL,
      action TEXT NOT NULL,
      actor TEXT NOT NULL,
      note TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_audit_booking_id ON booking_audit_logs(booking_id);

    CREATE TABLE IF NOT EXISTS admin_users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      name TEXT NOT NULL,
      role TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS admin_sessions (
      token TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
      expires_at INTEGER NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS email_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      booking_id TEXT NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
      recipient_email TEXT NOT NULL,
      template TEXT NOT NULL,
      subject TEXT NOT NULL,
      status TEXT NOT NULL,
      provider TEXT NOT NULL,
      error_message TEXT,
      created_at TEXT NOT NULL
    );
  `);

  // Idempotent Phase 3 column migrations
  const tripCols = (db.prepare('PRAGMA table_info(trips)').all() as Array<{ name: string }>).map(
    (c) => c.name
  );
  if (!tripCols.includes('whatsapp_group_link')) {
    db.exec('ALTER TABLE trips ADD COLUMN whatsapp_group_link TEXT');
  }

  const bookingCols = (db.prepare('PRAGMA table_info(bookings)').all() as Array<{ name: string }>).map(
    (c) => c.name
  );
  if (!bookingCols.includes('payment_receipt_url')) {
    db.exec('ALTER TABLE bookings ADD COLUMN payment_receipt_url TEXT');
  }
  if (!bookingCols.includes('payment_reference')) {
    db.exec('ALTER TABLE bookings ADD COLUMN payment_reference TEXT');
  }
  if (!bookingCols.includes('payment_verified_at')) {
    db.exec('ALTER TABLE bookings ADD COLUMN payment_verified_at TEXT');
  }
  if (!bookingCols.includes('payment_verified_by')) {
    db.exec('ALTER TABLE bookings ADD COLUMN payment_verified_by TEXT');
  }

  seedDatabase(db);
  return db;
}

function seedDatabase(db: DatabaseSync): void {
  const tripCountRow = db.prepare('SELECT COUNT(*) AS count FROM trips').get() as { count: number };
  if (tripCountRow.count === 0) {
    const insertTrip = db.prepare(`
      INSERT INTO trips (
        id, title, destination, location, season, dates, departure_date, return_date,
        duration, price_per_person, formatted_price, group_size, total_seats,
        badge, badge_color, image, fallback_image, additional_images_json,
        description, highlights_json, itinerary_json, included_json, excluded_json,
        instructions_json, custom_fields_json, status, created_at, updated_at
      ) VALUES (
        ?, ?, ?, ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?
      )
    `);

    for (const t of SEED_TRIPS) {
      insertTrip.run(
        t.id,
        t.title,
        t.destination,
        t.location,
        t.season,
        t.dates,
        t.departureDate,
        t.returnDate,
        t.duration,
        t.pricePerPerson,
        t.formattedPrice,
        t.groupSize,
        t.totalSeats,
        t.badge ?? null,
        t.badgeColor ?? null,
        t.image,
        t.fallbackImage ?? null,
        JSON.stringify(t.additionalImages ?? []),
        t.description,
        JSON.stringify(t.highlights ?? []),
        JSON.stringify(t.itinerary ?? []),
        JSON.stringify(t.included ?? []),
        JSON.stringify(t.excluded ?? []),
        JSON.stringify(t.instructions ?? []),
        JSON.stringify(t.customFields ?? []),
        t.status,
        t.createdAt,
        t.updatedAt
      );
    }
  }

  const bookingCountRow = db.prepare('SELECT COUNT(*) AS count FROM bookings').get() as { count: number };
  if (bookingCountRow.count === 0) {
    const insertBooking = db.prepare(`
      INSERT INTO bookings (
        id, booking_reference, trip_id, trip_title, customer_name, phone_number, email,
        number_of_participants, participants_json, total_booking_amount, formatted_amount,
        booking_date, booking_status, payment_json, special_requests, custom_answers_json,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const insertAudit = db.prepare(`
      INSERT INTO booking_audit_logs (booking_id, timestamp, action, actor, note)
      VALUES (?, ?, ?, ?, ?)
    `);

    for (const b of SEED_BOOKINGS) {
      insertBooking.run(
        b.id,
        b.bookingReference,
        b.tripId,
        b.tripTitle,
        b.customerName,
        b.phoneNumber,
        b.email,
        b.numberOfParticipants,
        JSON.stringify(b.participants),
        b.totalBookingAmount,
        b.formattedAmount,
        b.bookingDate,
        b.bookingStatus,
        JSON.stringify(b.payment),
        b.specialRequests ?? null,
        JSON.stringify(b.customAnswers ?? []),
        b.bookingDate,
        b.bookingDate
      );

      for (const log of b.auditTrail) {
        insertAudit.run(b.id, log.timestamp, log.action, log.actor, log.note ?? null);
      }
    }
  }

  const adminCountRow = db.prepare('SELECT COUNT(*) AS count FROM admin_users').get() as { count: number };
  if (adminCountRow.count === 0) {
    const adminEmail = (process.env.ADMIN_EMAIL || 'admin@northbound.pk').trim().toLowerCase();
    const adminPassword = process.env.ADMIN_PASSWORD || 'admin';
    const adminName = process.env.ADMIN_NAME || 'Expedition Director';

    db.prepare(`
      INSERT INTO admin_users (id, email, password_hash, name, role)
      VALUES (?, ?, ?, ?, 'admin')
    `).run('adm-01', adminEmail, hashPassword(adminPassword), adminName);
  }
}
