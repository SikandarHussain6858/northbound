import { createClient, type Client, type InValue, type ResultSet, type Transaction } from '@libsql/client';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  SEED_TRIPS,
  SEED_BOOKINGS,
  SEED_TRANSACTIONS,
  SEED_EXPENSES,
  SEED_REFUNDS,
  SEED_COMPANY_SETTINGS
} from './seedData.js';

export interface DbRunResult {
  rowsAffected: number;
  lastInsertRowid?: bigint;
}

export interface DbExecutor {
  get<T = Record<string, unknown>>(sql: string, ...args: InValue[]): Promise<T | undefined>;
  all<T = Record<string, unknown>>(sql: string, ...args: InValue[]): Promise<T[]>;
  run(sql: string, ...args: InValue[]): Promise<DbRunResult>;
  exec(sql: string): Promise<void>;
}

export interface AppDatabase extends DbExecutor {
  isRemote: boolean;
  transaction<T>(fn: (tx: DbExecutor) => Promise<T>): Promise<T>;
  close(): void;
}

function normalizeArgs(args: unknown[]): InValue[] {
  return args.map((v) => (v === undefined ? null : (v as InValue)));
}

function rowsToObjects<T>(rs: ResultSet): T[] {
  return rs.rows.map((row) => {
    const obj: Record<string, unknown> = {};
    for (let i = 0; i < rs.columns.length; i++) {
      obj[rs.columns[i]] = row[i];
    }
    return obj as T;
  });
}

function createExecutor(runner: Pick<Client | Transaction, 'execute' | 'executeMultiple'>): DbExecutor {
  return {
    async get<T = Record<string, unknown>>(sql: string, ...args: InValue[]): Promise<T | undefined> {
      const rs = await runner.execute({ sql, args: normalizeArgs(args) });
      const rows = rowsToObjects<T>(rs);
      return rows[0];
    },
    async all<T = Record<string, unknown>>(sql: string, ...args: InValue[]): Promise<T[]> {
      const rs = await runner.execute({ sql, args: normalizeArgs(args) });
      return rowsToObjects<T>(rs);
    },
    async run(sql: string, ...args: InValue[]): Promise<DbRunResult> {
      const rs = await runner.execute({ sql, args: normalizeArgs(args) });
      return {
        rowsAffected: rs.rowsAffected,
        lastInsertRowid: rs.lastInsertRowid
      };
    },
    async exec(sql: string): Promise<void> {
      await runner.executeMultiple(sql);
    }
  };
}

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

export async function initDatabase(dbPath?: string): Promise<AppDatabase> {
  let url: string;
  let authToken: string | undefined;
  let isRemote = false;
  let isMemory = false;

  const rawRemoteUrl = process.env.TURSO_DATABASE_URL?.trim().replace(/^["']|["']$/g, '').trim();

  if (dbPath === ':memory:') {
    url = ':memory:';
    isMemory = true;
  } else if (dbPath) {
    const resolved = path.resolve(dbPath);
    fs.mkdirSync(path.dirname(resolved), { recursive: true });
    url = pathToFileURL(resolved).href;
  } else if (rawRemoteUrl) {
    url = rawRemoteUrl;
    const rawToken = process.env.TURSO_AUTH_TOKEN?.trim()
      .replace(/^["']|["']$/g, '')
      .replace(/\s+/g, '');
    authToken = rawToken || undefined;
    isRemote = true;
  } else {
    const localPath = path.resolve(
      process.env.DB_PATH || path.join(process.cwd(), 'server', 'data', 'northbound.sqlite')
    );
    fs.mkdirSync(path.dirname(localPath), { recursive: true });
    url = pathToFileURL(localPath).href;
  }

  const client = createClient(authToken ? { url, authToken } : { url });
  const baseExecutor = createExecutor(client);

  const db: AppDatabase = {
    ...baseExecutor,
    isRemote,
    async transaction<T>(fn: (tx: DbExecutor) => Promise<T>): Promise<T> {
      const tx = await client.transaction('write');
      try {
        const result = await fn(createExecutor(tx));
        await tx.commit();
        return result;
      } catch (err) {
        try {
          await tx.rollback();
        } catch {
          // Ignore rollback error if transaction already closed
        }
        throw err;
      }
    },
    close(): void {
      client.close();
    }
  };

  if (!isMemory && !isRemote) {
    await db.run('PRAGMA journal_mode = WAL');
  }
  try {
    await db.run('PRAGMA foreign_keys = ON');
  } catch (err) {
    if (isRemote) {
      let host = 'invalid-url';
      try {
        host = new URL(url).host;
      } catch {
        // Keep invalid-url marker
      }
      const tokenSha8 = authToken
        ? crypto.createHash('sha256').update(authToken).digest('hex').slice(0, 8)
        : 'none';
      console.error(
        `[DB] Remote connection failed: host=${host} urlLen=${url.length} tokenLen=${authToken?.length ?? 0} tokenSha8=${tokenSha8}`
      );
    }
    throw err;
  }

  await db.exec(`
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

    CREATE TABLE IF NOT EXISTS customers (
      id TEXT PRIMARY KEY,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      phone_number TEXT,
      source TEXT NOT NULL,
      marketing_opt_in INTEGER NOT NULL DEFAULT 1,
      trips_count INTEGER NOT NULL DEFAULT 0,
      last_trip_id TEXT,
      last_trip_title TEXT,
      tags_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS email_campaigns (
      id TEXT PRIMARY KEY,
      template_type TEXT NOT NULL,
      subject TEXT NOT NULL,
      preheader TEXT,
      trip_id TEXT,
      past_trip_id TEXT,
      segment TEXT NOT NULL,
      destination_filter TEXT,
      headline TEXT,
      custom_message TEXT,
      cta_label TEXT,
      cta_url TEXT,
      recipients_count INTEGER NOT NULL DEFAULT 0,
      sent_count INTEGER NOT NULL DEFAULT 0,
      failed_count INTEGER NOT NULL DEFAULT 0,
      sent_by TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS payment_transactions (
      id TEXT PRIMARY KEY,
      booking_id TEXT NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
      booking_reference TEXT NOT NULL,
      customer_name TEXT NOT NULL,
      trip_id TEXT NOT NULL,
      trip_title TEXT NOT NULL,
      amount INTEGER NOT NULL,
      payment_date TEXT NOT NULL,
      payment_method TEXT NOT NULL,
      reference_number TEXT,
      notes TEXT,
      recorded_by TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS expenses (
      id TEXT PRIMARY KEY,
      trip_id TEXT,
      trip_title TEXT,
      category TEXT NOT NULL,
      amount INTEGER NOT NULL,
      date TEXT NOT NULL,
      payment_method TEXT NOT NULL,
      is_paid INTEGER NOT NULL DEFAULT 1,
      description TEXT NOT NULL,
      vendor_or_recipient TEXT,
      receipt_attachment TEXT,
      recorded_by TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS refunds (
      id TEXT PRIMARY KEY,
      booking_id TEXT NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
      booking_reference TEXT NOT NULL,
      customer_name TEXT NOT NULL,
      trip_id TEXT NOT NULL,
      trip_title TEXT NOT NULL,
      amount INTEGER NOT NULL,
      reason TEXT NOT NULL,
      date TEXT NOT NULL,
      payment_method TEXT NOT NULL,
      status TEXT NOT NULL,
      transaction_reference TEXT,
      notes TEXT,
      recorded_by TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS company_settings (
      id TEXT PRIMARY KEY,
      company_name TEXT NOT NULL,
      tagline TEXT NOT NULL,
      introduction TEXT NOT NULL,
      contact_email TEXT NOT NULL,
      support_phone TEXT NOT NULL,
      whatsapp_number TEXT NOT NULL,
      office_address TEXT NOT NULL,
      social_links_json TEXT NOT NULL,
      bank_details_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS media_files (
      id TEXT PRIMARY KEY,
      bucket TEXT NOT NULL,
      filename TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      data BLOB NOT NULL,
      size_bytes INTEGER NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS past_trips (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      location TEXT NOT NULL,
      date_label TEXT NOT NULL,
      summary TEXT NOT NULL,
      cover_image TEXT NOT NULL,
      gallery_images_json TEXT NOT NULL DEFAULT '[]',
      reel_url TEXT,
      participants_count INTEGER,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_media_bucket_filename ON media_files(bucket, filename);
    CREATE INDEX IF NOT EXISTS idx_tx_booking_id ON payment_transactions(booking_id);
    CREATE INDEX IF NOT EXISTS idx_tx_trip_id ON payment_transactions(trip_id);
    CREATE INDEX IF NOT EXISTS idx_expenses_trip_id ON expenses(trip_id);
    CREATE INDEX IF NOT EXISTS idx_refunds_trip_id ON refunds(trip_id);

    CREATE TABLE IF NOT EXISTS trip_form_versions (
      id TEXT PRIMARY KEY,
      trip_id TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
      version_number INTEGER NOT NULL,
      fields_json TEXT NOT NULL,
      policies_json TEXT NOT NULL DEFAULT '[]',
      receipt_upload_enabled INTEGER NOT NULL DEFAULT 1,
      receipt_upload_required INTEGER NOT NULL DEFAULT 0,
      payment_instructions TEXT,
      is_published INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      UNIQUE(trip_id, version_number)
    );
    CREATE INDEX IF NOT EXISTS idx_form_versions_trip_id ON trip_form_versions(trip_id);

    CREATE TABLE IF NOT EXISTS booking_notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      booking_id TEXT NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
      author TEXT NOT NULL,
      content TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_booking_notes_booking_id ON booking_notes(booking_id);
  `);

  // Idempotent Phase 3, Phase 5 & Dynamic Registration column migrations
  const tripCols = (await db.all<{ name: string }>('PRAGMA table_info(trips)')).map((c) => c.name);
  if (!tripCols.includes('whatsapp_group_link')) {
    await db.run('ALTER TABLE trips ADD COLUMN whatsapp_group_link TEXT');
  }
  if (!tripCols.includes('is_financially_reconciled')) {
    await db.run('ALTER TABLE trips ADD COLUMN is_financially_reconciled INTEGER NOT NULL DEFAULT 0');
  }
  if (!tripCols.includes('reconciled_at')) {
    await db.run('ALTER TABLE trips ADD COLUMN reconciled_at TEXT');
  }
  if (!tripCols.includes('activities_json')) {
    await db.run("ALTER TABLE trips ADD COLUMN activities_json TEXT NOT NULL DEFAULT '[]'");
  }
  if (!tripCols.includes('policies_json')) {
    await db.run("ALTER TABLE trips ADD COLUMN policies_json TEXT NOT NULL DEFAULT '[]'");
  }
  if (!tripCols.includes('receipt_upload_enabled')) {
    await db.run('ALTER TABLE trips ADD COLUMN receipt_upload_enabled INTEGER NOT NULL DEFAULT 1');
  }
  if (!tripCols.includes('receipt_upload_required')) {
    await db.run('ALTER TABLE trips ADD COLUMN receipt_upload_required INTEGER NOT NULL DEFAULT 0');
  }
  if (!tripCols.includes('payment_instructions')) {
    await db.run('ALTER TABLE trips ADD COLUMN payment_instructions TEXT');
  }
  if (!tripCols.includes('active_form_version_id')) {
    await db.run('ALTER TABLE trips ADD COLUMN active_form_version_id TEXT');
  }
  if (!tripCols.includes('active_form_version_number')) {
    await db.run('ALTER TABLE trips ADD COLUMN active_form_version_number INTEGER NOT NULL DEFAULT 1');
  }
  if (!tripCols.includes('registration_open')) {
    await db.run('ALTER TABLE trips ADD COLUMN registration_open INTEGER NOT NULL DEFAULT 1');
  }
  if (!tripCols.includes('discounts_json')) {
    await db.run('ALTER TABLE trips ADD COLUMN discounts_json TEXT');
  }

  const bookingCols = (await db.all<{ name: string }>('PRAGMA table_info(bookings)')).map((c) => c.name);
  if (!bookingCols.includes('payment_receipt_url')) {
    await db.run('ALTER TABLE bookings ADD COLUMN payment_receipt_url TEXT');
  }
  if (!bookingCols.includes('payment_reference')) {
    await db.run('ALTER TABLE bookings ADD COLUMN payment_reference TEXT');
  }
  if (!bookingCols.includes('payment_verified_at')) {
    await db.run('ALTER TABLE bookings ADD COLUMN payment_verified_at TEXT');
  }
  if (!bookingCols.includes('payment_verified_by')) {
    await db.run('ALTER TABLE bookings ADD COLUMN payment_verified_by TEXT');
  }
  if (!bookingCols.includes('form_version_id')) {
    await db.run('ALTER TABLE bookings ADD COLUMN form_version_id TEXT');
  }
  if (!bookingCols.includes('form_version_number')) {
    await db.run('ALTER TABLE bookings ADD COLUMN form_version_number INTEGER');
  }
  if (!bookingCols.includes('form_snapshot_json')) {
    await db.run('ALTER TABLE bookings ADD COLUMN form_snapshot_json TEXT');
  }
  if (!bookingCols.includes('policy_acknowledgements_json')) {
    await db.run("ALTER TABLE bookings ADD COLUMN policy_acknowledgements_json TEXT NOT NULL DEFAULT '[]'");
  }
  if (!bookingCols.includes('uploaded_files_json')) {
    await db.run("ALTER TABLE bookings ADD COLUMN uploaded_files_json TEXT NOT NULL DEFAULT '[]'");
  }
  if (!bookingCols.includes('rejection_reason')) {
    await db.run('ALTER TABLE bookings ADD COLUMN rejection_reason TEXT');
  }
  if (!bookingCols.includes('boarding_pass_file_id')) {
    await db.run('ALTER TABLE bookings ADD COLUMN boarding_pass_file_id TEXT');
  }
  if (!bookingCols.includes('pricing_breakdown_json')) {
    await db.run('ALTER TABLE bookings ADD COLUMN pricing_breakdown_json TEXT');
  }
  if (!bookingCols.includes('confirmation_email_sent_at')) {
    await db.run('ALTER TABLE bookings ADD COLUMN confirmation_email_sent_at TEXT');
  }
  if (!bookingCols.includes('idempotency_key')) {
    await db.run('ALTER TABLE bookings ADD COLUMN idempotency_key TEXT');
  }
  await db.run('CREATE INDEX IF NOT EXISTS idx_bookings_idempotency ON bookings(idempotency_key)');

  const emailCols = (await db.all<{ name: string }>('PRAGMA table_info(email_logs)')).map((c) => c.name);
  if (!emailCols.includes('attachment_name')) {
    await db.run('ALTER TABLE email_logs ADD COLUMN attachment_name TEXT');
  }
  if (!emailCols.includes('attempts')) {
    await db.run('ALTER TABLE email_logs ADD COLUMN attempts INTEGER NOT NULL DEFAULT 1');
  }

  const shouldSeedDemo = !db.isRemote || process.env.SEED_DEMO_DATA === 'true';

  await seedDatabase(db, shouldSeedDemo);
  await backfillTripFormVersions(db);

  if (shouldSeedDemo) {
    await backfillCustomersFromBookings(db);

    // Idempotent photo migration: replace legacy template/Unsplash URLs on seeded trips with local /photos/
    for (const t of SEED_TRIPS) {
      await db.run(
        `
        UPDATE trips
        SET image = ?, fallback_image = ?, additional_images_json = ?
        WHERE id = ? AND (image LIKE 'https://images.unsplash.com/%' OR fallback_image LIKE '/assets/%')
      `,
        t.image,
        t.fallbackImage ?? null,
        JSON.stringify(t.additionalImages ?? []),
        t.id
      );
    }
  }

  return db;
}

async function backfillCustomersFromBookings(db: AppDatabase): Promise<void> {
  const existingRow = await db.get<{ count: number }>('SELECT COUNT(*) AS count FROM customers');
  if (Number(existingRow?.count ?? 0) > 0) return;

  const rows = await db.all<{
    customer_name: string;
    email: string;
    phone_number: string;
    trip_id: string;
    trip_title: string;
    booking_date: string;
  }>(
    `
    SELECT customer_name, email, phone_number, trip_id, trip_title, booking_date
    FROM bookings
    WHERE booking_status != 'Cancelled'
    ORDER BY booking_date ASC
  `
  );

  for (const row of rows) {
    const email = row.email.trim().toLowerCase();
    if (!email) continue;
    const now = row.booking_date || new Date().toISOString();
    const existing = await db.get<{ id: string; trips_count: number }>(
      'SELECT id, trips_count FROM customers WHERE email = ?',
      email
    );
    if (existing) {
      await db.run(
        `
        UPDATE customers
        SET full_name = ?, phone_number = ?, trips_count = trips_count + 1,
            last_trip_id = ?, last_trip_title = ?, updated_at = ?
        WHERE id = ?
      `,
        row.customer_name,
        row.phone_number,
        row.trip_id,
        row.trip_title,
        now,
        existing.id
      );
    } else {
      const id = `cust_${email.replace(/[^a-z0-9]/g, '_').slice(0, 32)}_${Date.now().toString(36)}`;
      await db.run(
        `
        INSERT INTO customers (
          id, full_name, email, phone_number, source, marketing_opt_in,
          trips_count, last_trip_id, last_trip_title, tags_json, created_at, updated_at
        ) VALUES (?, ?, ?, ?, 'booking', 1, 1, ?, ?, '[]', ?, ?)
      `,
        id,
        row.customer_name,
        email,
        row.phone_number,
        row.trip_id,
        row.trip_title,
        now,
        now
      );
    }
  }
}

async function seedDatabase(db: AppDatabase, shouldSeedDemo: boolean): Promise<void> {
  const adminCountRow = await db.get<{ count: number }>('SELECT COUNT(*) AS count FROM admin_users');
  if (Number(adminCountRow?.count ?? 0) === 0) {
    const adminEmail = (process.env.ADMIN_EMAIL || 'admin@northbound.pk').trim().toLowerCase();
    const adminPassword = process.env.ADMIN_PASSWORD || 'admin';
    const adminName = process.env.ADMIN_NAME || 'Expedition Director';

    await db.run(
      `
      INSERT INTO admin_users (id, email, password_hash, name, role)
      VALUES (?, ?, ?, ?, 'admin')
    `,
      'adm-01',
      adminEmail,
      hashPassword(adminPassword),
      adminName
    );
  }

  const settingsCountRow = await db.get<{ count: number }>('SELECT COUNT(*) AS count FROM company_settings');
  if (Number(settingsCountRow?.count ?? 0) === 0) {
    await db.run(
      `
      INSERT INTO company_settings (
        id, company_name, tagline, introduction, contact_email, support_phone,
        whatsapp_number, office_address, social_links_json, bank_details_json, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `,
      'default',
      SEED_COMPANY_SETTINGS.companyName,
      SEED_COMPANY_SETTINGS.tagline,
      SEED_COMPANY_SETTINGS.introduction,
      SEED_COMPANY_SETTINGS.contactEmail,
      SEED_COMPANY_SETTINGS.supportPhone,
      SEED_COMPANY_SETTINGS.whatsappNumber,
      SEED_COMPANY_SETTINGS.officeAddress,
      JSON.stringify(SEED_COMPANY_SETTINGS.socialLinks),
      JSON.stringify(SEED_COMPANY_SETTINGS.bankDetails ?? {}),
      new Date().toISOString()
    );
  }

  if (!shouldSeedDemo) {
    return;
  }

  const tripCountRow = await db.get<{ count: number }>('SELECT COUNT(*) AS count FROM trips');
  if (Number(tripCountRow?.count ?? 0) === 0) {
    for (const t of SEED_TRIPS) {
      await db.run(
        `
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
      `,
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

  const bookingCountRow = await db.get<{ count: number }>('SELECT COUNT(*) AS count FROM bookings');
  if (Number(bookingCountRow?.count ?? 0) === 0) {
    for (const b of SEED_BOOKINGS) {
      await db.run(
        `
        INSERT INTO bookings (
          id, booking_reference, trip_id, trip_title, customer_name, phone_number, email,
          number_of_participants, participants_json, total_booking_amount, formatted_amount,
          booking_date, booking_status, payment_json, special_requests, custom_answers_json,
          created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `,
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
        await db.run(
          `
          INSERT INTO booking_audit_logs (booking_id, timestamp, action, actor, note)
          VALUES (?, ?, ?, ?, ?)
        `,
          b.id,
          log.timestamp,
          log.action,
          log.actor,
          log.note ?? null
        );
      }
    }
  }

  const txCountRow = await db.get<{ count: number }>('SELECT COUNT(*) AS count FROM payment_transactions');
  if (Number(txCountRow?.count ?? 0) === 0) {
    for (const tx of SEED_TRANSACTIONS) {
      const hasBooking = await db.get('SELECT 1 FROM bookings WHERE id = ?', tx.bookingId);
      if (hasBooking) {
        await db.run(
          `
          INSERT OR IGNORE INTO payment_transactions (
            id, booking_id, booking_reference, customer_name, trip_id, trip_title,
            amount, payment_date, payment_method, reference_number, notes, recorded_by, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `,
          tx.id,
          tx.bookingId,
          tx.bookingReference,
          tx.customerName,
          tx.tripId,
          tx.tripTitle,
          tx.amount,
          tx.paymentDate,
          tx.paymentMethod,
          tx.referenceNumber ?? null,
          tx.notes ?? null,
          tx.recordedBy,
          tx.createdAt
        );
      }
    }
  }

  const expCountRow = await db.get<{ count: number }>('SELECT COUNT(*) AS count FROM expenses');
  if (Number(expCountRow?.count ?? 0) === 0) {
    for (const exp of SEED_EXPENSES) {
      await db.run(
        `
        INSERT OR IGNORE INTO expenses (
          id, trip_id, trip_title, category, amount, date, payment_method, is_paid,
          description, vendor_or_recipient, receipt_attachment, recorded_by, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `,
        exp.id,
        exp.tripId ?? null,
        exp.tripTitle ?? null,
        exp.category,
        exp.amount,
        exp.date,
        exp.paymentMethod,
        exp.isPaid ? 1 : 0,
        exp.description,
        exp.vendorOrRecipient ?? null,
        exp.receiptAttachment ?? null,
        exp.recordedBy,
        exp.createdAt,
        exp.updatedAt
      );
    }
  }

  const rfdCountRow = await db.get<{ count: number }>('SELECT COUNT(*) AS count FROM refunds');
  if (Number(rfdCountRow?.count ?? 0) === 0) {
    for (const rfd of SEED_REFUNDS) {
      const hasBooking = await db.get('SELECT 1 FROM bookings WHERE id = ?', rfd.bookingId);
      if (hasBooking) {
        await db.run(
          `
          INSERT OR IGNORE INTO refunds (
            id, booking_id, booking_reference, customer_name, trip_id, trip_title,
            amount, reason, date, payment_method, status, transaction_reference,
            notes, recorded_by, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `,
          rfd.id,
          rfd.bookingId,
          rfd.bookingReference,
          rfd.customerName,
          rfd.tripId,
          rfd.tripTitle,
          rfd.amount,
          rfd.reason,
          rfd.date,
          rfd.paymentMethod,
          rfd.status,
          rfd.transactionReference ?? null,
          rfd.notes ?? null,
          rfd.recordedBy,
          rfd.createdAt
        );
      }
    }
  }
}

async function backfillTripFormVersions(db: AppDatabase): Promise<void> {
  const trips = await db.all<{
    id: string;
    custom_fields_json: string;
    policies_json: string | null;
    receipt_upload_enabled: number | null;
    receipt_upload_required: number | null;
    payment_instructions: string | null;
    status: string;
    created_at: string;
  }>(
    'SELECT id, custom_fields_json, policies_json, receipt_upload_enabled, receipt_upload_required, payment_instructions, status, created_at FROM trips'
  );

  for (const trip of trips) {
    const existing = await db.get<{ id: string; version_number: number }>(
      'SELECT id, version_number FROM trip_form_versions WHERE trip_id = ? ORDER BY version_number DESC LIMIT 1',
      trip.id
    );
    if (!existing) {
      const versionId = `fv_${trip.id}_v1`;
      const isPublished = trip.status === 'Published' ? 1 : 0;
      await db.run(
        `
        INSERT INTO trip_form_versions (
          id, trip_id, version_number, fields_json, policies_json,
          receipt_upload_enabled, receipt_upload_required, payment_instructions,
          is_published, created_at
        ) VALUES (?, ?, 1, ?, ?, ?, ?, ?, ?, ?)
      `,
        versionId,
        trip.id,
        trip.custom_fields_json || '[]',
        trip.policies_json || '[]',
        trip.receipt_upload_enabled ?? 1,
        trip.receipt_upload_required ?? 0,
        trip.payment_instructions ?? null,
        isPublished,
        trip.created_at || new Date().toISOString()
      );
      await db.run(
        'UPDATE trips SET active_form_version_id = ?, active_form_version_number = 1 WHERE id = ?',
        versionId,
        trip.id
      );
    }
  }
}
