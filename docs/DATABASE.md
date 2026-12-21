# Database

## 1. Database Engine
- **Database:** SQLite / libSQL via `@libsql/client` (supports both remote **Turso** `libsql://...` in production and local SQLite `file:` / `:memory:` in development & tests)
- **File Location (Local):** `server/data/northbound.sqlite` (configurable via `DB_PATH`; `:memory:` in automated tests; `TURSO_DATABASE_URL` + `TURSO_AUTH_TOKEN` in production)
- **Pragmas:** `PRAGMA journal_mode = WAL;` (local file), `PRAGMA foreign_keys = ON;`
- **Portability:** Standard relational SQL types (`TEXT`, `INTEGER`, `BLOB`) designed for Turso & clean future migration if needed.

---

## 2. Naming Conventions
- **Tables:** `snake_case`, plural (`trips`, `bookings`, `booking_audit_logs`, `admin_users`, `admin_sessions`, `email_logs`, `customers`, `payment_transactions`, `expenses`, `refunds`, `company_settings`)
- **Columns:** `snake_case` (`price_per_person`, `booking_status`, `created_at`)
- **JSON Columns:** Suffixed with `_json` (`custom_fields_json`, `participants_json`, `custom_answers_json`)
- **Primary Keys:** `id TEXT PRIMARY KEY` (prefixed strings like `bkg-...`, `adm-01`, or slug IDs for trips), or `INTEGER PRIMARY KEY AUTOINCREMENT` for append-only logs
- **Foreign Keys:** `<singular_table>_id` (`trip_id`, `booking_id`, `user_id`)
- **Timestamps:** ISO-8601 UTC strings (`created_at`, `updated_at`, `booking_date`, `timestamp`) or Unix ms integers (`expires_at`)

---

## 3. Tables

### Live Tables (V1–V5)

#### `trips`
- **Purpose:** Stores curated Northern Pakistan expeditions, pricing, capacity (`total_seats = 0` means unlimited capacity; `> 0` means an optional seat cap), registration status (`registration_open`: `1` open, `0` closed), itinerary, and per-trip registration form schema (`custom_fields_json`).
- **Columns:** `id`, `title`, `destination`, `location`, `season`, `dates`, `departure_date`, `return_date`, `duration`, `price_per_person`, `formatted_price`, `group_size`, `total_seats`, `registration_open`, `badge`, `badge_color`, `image`, `fallback_image`, `additional_images_json`, `description`, `highlights_json`, `itinerary_json`, `included_json`, `excluded_json`, `instructions_json`, `custom_fields_json`, `whatsapp_group_link`, `discounts_json`, `status` (`Draft` | `Published` | `Archived` | `Completed`), `is_financially_reconciled`, `reconciled_at`, `created_at`, `updated_at`.

#### `bookings`
- **Purpose:** Stores every customer reservation submitted via the website or admin panel.
- **Columns:** `id`, `booking_reference` (UNIQUE, `NB-YYYY-XXXX`), `trip_id` (FK → `trips.id`), `trip_title`, `customer_name`, `phone_number`, `email`, `number_of_participants`, `participants_json`, `total_booking_amount`, `formatted_amount`, `pricing_breakdown_json`, `booking_date`, `booking_status` (`Pending` | `Confirmed` | `Cancelled`), `payment_json`, `special_requests`, `custom_answers_json`, `payment_receipt_url`, `payment_reference`, `payment_verified_at`, `payment_verified_by`, `created_at`, `updated_at`.

#### `booking_audit_logs`
- **Purpose:** Immutable chronological history of every booking creation, status change, and payment verification.
- **Columns:** `id` (AUTOINCREMENT), `booking_id` (FK → `bookings.id` ON DELETE CASCADE), `timestamp`, `action`, `actor`, `note`.

#### `admin_users`
- **Purpose:** Administrator accounts with `scrypt` salted password hashes.
- **Columns:** `id`, `email` (UNIQUE), `password_hash`, `name`, `role` (`admin`).

#### `admin_sessions`
- **Purpose:** Active 24-hour Bearer sessions for authenticated admins.
- **Columns:** `token` (PK), `user_id` (FK → `admin_users.id` ON DELETE CASCADE), `expires_at`, `created_at`.

#### `email_logs` *(Live — V3)*
- **Purpose:** Track automated Pending & Confirmed booking emails for delivery tracking and manual retry.
- **Columns:** `id` (AUTOINCREMENT), `booking_id` (FK → `bookings.id` ON DELETE CASCADE), `recipient_email`, `template`, `subject`, `status`, `provider`, `error_message`, `created_at`.

#### `customers` *(Live — V4)*
- **Purpose:** Permanent traveler & marketing audience database auto-populated from bookings and footer newsletter subscriptions.
- **Columns:** `id`, `full_name`, `email` (UNIQUE, case-insensitive), `phone_number`, `source` (`booking` | `newsletter`), `marketing_opt_in` (INTEGER 0/1), `trips_count` (INTEGER), `last_trip_id`, `last_trip_title`, `tags_json`, `created_at`, `updated_at`.

#### `email_campaigns` *(Live — V4 Marketing Studio)*
- **Purpose:** Audit log of marketing email blasts sent from Admin → Audience.
- **Columns:** `id`, `template_type` (`trip_launch` | `last_call` | `past_trip_story` | `custom_announcement`), `subject`, `preheader`, `trip_id`, `past_trip_id`, `segment`, `destination_filter`, `headline`, `custom_message`, `cta_label`, `cta_url`, `recipients_count`, `sent_count`, `failed_count`, `sent_by`, `created_at`.

#### `payment_transactions` *(Live — V5)*
- **Purpose:** Ledger of full or partial customer payments linked to bookings and trips.
- **Columns:** `id`, `booking_id` (FK → `bookings.id` ON DELETE CASCADE), `booking_reference`, `customer_name`, `trip_id`, `trip_title`, `amount`, `payment_date`, `payment_method`, `reference_number`, `notes`, `recorded_by`, `created_at`.

#### `expenses` *(Live — V5)*
- **Purpose:** Trip-linked and company overhead expenses with paid/unpaid status tracking.
- **Columns:** `id`, `trip_id`, `trip_title`, `category`, `amount`, `date`, `payment_method`, `is_paid` (INTEGER 0/1), `description`, `vendor_or_recipient`, `receipt_attachment`, `recorded_by`, `created_at`, `updated_at`.

#### `refunds` *(Live — V5)*
- **Purpose:** Customer refund registry linked to bookings and trips.
- **Columns:** `id`, `booking_id` (FK → `bookings.id` ON DELETE CASCADE), `booking_reference`, `customer_name`, `trip_id`, `trip_title`, `amount`, `reason`, `date`, `payment_method`, `status` (`Completed` | `Pending` | `Rejected`), `transaction_reference`, `notes`, `recorded_by`, `created_at`.

#### `company_settings` *(Live — V5)*
- **Purpose:** Editable company profile, contact details, social links, and IBFT/bank instructions (`id = 'default'`).
- **Columns:** `id` (PK), `company_name`, `tagline`, `introduction`, `contact_email`, `support_phone`, `whatsapp_number`, `office_address`, `social_links_json`, `bank_details_json`, `updated_at`.

#### `media_files` *(Live — Deployment)*
- **Purpose:** Stores uploaded IBFT payment receipts (`bucket = 'receipts'`, private behind `requireAdminAuth`), registration form uploads (`bucket = 'form_uploads'`), and admin-uploaded trip images & policy PDFs (`bucket = 'media'`, served publicly with immutable cache headers at `GET /api/media/:id`) in Turso/SQLite.
- **Columns:** `id` (PK), `bucket`, `filename`, `mime_type`, `data` (`BLOB`), `size_bytes`, `created_at`.

#### `past_trips` *(Live)*
- **Purpose:** Admin-managed showcase of completed expeditions with cover/gallery photos and optional Instagram/YouTube/MP4 reel URLs.
- **Columns:** `id` (PK), `title`, `location`, `date_label`, `summary`, `cover_image`, `gallery_images_json`, `reel_url`, `participants_count`, `sort_order`, `created_at`, `updated_at`.

---

## 4. Relationships
- `trips (1) → bookings (N)`: Each trip has many bookings; `bookedSeats` is dynamically aggregated from `bookings WHERE booking_status != 'Cancelled'`.
- `bookings (1) → booking_audit_logs (N)`: Each booking has an ordered audit trail (cascades on delete).
- `admin_users (1) → admin_sessions (N)`: Each admin can have active sessions (cascades on delete).
- *(V4)* `customers (1) → bookings (N)`: Returning travelers link to one canonical customer profile.

---

## 5. Constraints
- **Required:** All core booking contact fields (`customer_name`, `phone_number`, `email`, `number_of_participants`), `trip_id`, `booking_status`.
- **Unique:** `bookings.booking_reference`, `admin_users.email`, *(V4)* `customers.email`.
- **Foreign Keys:** Enforced via `PRAGMA foreign_keys = ON`.

---

## 6. Indexes
- `idx_bookings_trip_id` on `bookings(trip_id)` — fast live seat calculation and per-trip filtering.
- `idx_bookings_status` on `bookings(booking_status)` — fast status counts and inbox filtering.
- `idx_audit_booking_id` on `booking_audit_logs(booking_id)` — fast audit trail retrieval.
- *(V4 Planned)* `idx_customers_email` and `idx_customers_phone` — fast upsert & audience filtering.

---

## 7. Data Validation
- Enforced server-side before every write: valid email format, phone >= 7 chars, `number_of_participants` integer `1..12`, required `customFields` present, and atomic `spotsLeft >= numberOfParticipants` check.

---

## 8. Soft Delete
- **Bookings:** Never hard-deleted in normal operations; transitioned to `booking_status = 'Cancelled'` to preserve audit history.
- **Trips (V2):** Prefer `status = 'Draft'` or `'Completed'` over deletion; block hard-delete if non-cancelled bookings exist.

---

## 9. Auditing
- Every booking creation and status mutation appends a row to `booking_audit_logs` recording `timestamp`, `action`, `actor` (`Customer` or authenticated `adminUser.name`), and optional `note`.

---

## 10. Sensitive Data
- **Sensitive fields:** `admin_users.password_hash`, `admin_sessions.token`, customer CNIC/passport numbers inside `custom_answers_json`, phone numbers, emails, and *(V3)* bank transfer receipts.
- **Protection:** Passwords hashed with random 16-byte salt + `crypto.scryptSync`; admin data only exposed behind `requireAdminAuth`; DB file excluded from Git.

---

## 11. Migration Rules
Schema changes must:
1. Be documented in `docs/DATABASE.md` first.
2. Run idempotently on boot (e.g., `CREATE TABLE IF NOT EXISTS` or `PRAGMA table_info` column check before `ALTER TABLE ADD COLUMN`).
3. Be verified by automated API tests (`npm run test:api`).
4. Never destroy existing production rows in `northbound.sqlite`.

---

## 12. Seed Data
- `server/seedData.ts` seeds 4 Northern Pakistan expeditions (`hunza-autumn`, `skardu-winter`, `fairy-meadows-trek`, `kumrat-katora`), 4 sample bookings, and the default admin (`admin@northbound.pk` / `admin`) **only** when their respective tables are empty.
