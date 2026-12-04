# Northbound by HBR — Phased Implementation Plan & Roadmap

This roadmap tracks completed work and lays out the exact step-wise plan for the upcoming phases, replacing Google Forms, Google Sheets, manual WhatsApp tracking, and scattered marketing lists one clean milestone at a time.

---

## Phase 1 (Version 1) — Core Backend, Public Booking Form & Admin Bookings Inbox `[COMPLETED ✅]`
- Express + Node 24 SQLite (`server/data/northbound.sqlite`) with relational schema & atomic seat locking (`BEGIN IMMEDIATE`).
- `GET /api/trips`, `GET /api/trips/:id`, `POST /api/bookings` (per-trip `customFields` validation + overbooking protection `409`).
- Real Admin Auth (`scrypt` + 24h Bearer token) + Step-1 **Bookings Inbox** (`GET /api/admin/bookings`, `PATCH /api/admin/bookings/:id/status`).
- Verified with `scripts/test-api-v1.ts` (9/9 passing) and `npm run build`.

---

## Phase 2 (Version 2) — Replacing Google Forms & Google Sheets `[COMPLETED ✅]`
**Goal:** Launching a trip on the website becomes your registration form, with direct shareable links, 1-click Passenger Manifest exports, and an optional Google Sheets mirror.

### Deliverables
1. **Admin Trip Management APIs & UI (`/api/admin/trips`):**
   - Add `GET /api/admin/trips`, `POST /api/admin/trips`, `PUT /api/admin/trips/:id`, `PATCH /api/admin/trips/:id/status`, `DELETE /api/admin/trips/:id` (protect trips with active bookings from accidental deletion).
   - Enable **Trips & Expeditions** in `AdminSidebar` and connect existing `AdminTripsView.tsx` + `TripFormModal.tsx` (including the built-in `customFields` Google-Form-style builder) to the SQLite backend.
2. **Direct Shareable Trip Links (Instagram Bio / WhatsApp Status):**
   - Support URL query/hash deep-link (`/?trip=hunza-autumn`) in `App.tsx` that automatically scrolls to the trip and opens its `ReservationModal`.
   - Add a **Copy Booking Link** button next to every trip in `AdminTripsView`.
3. **1-Click Passenger Manifest Export (Coaster / Hotel Check-In Roster):**
   - Add `GET /api/admin/trips/:id/manifest.csv` exporting confirmed (or all active) passengers with booking ref, name, phone, email, seat count, special requests, and dynamic `customFields` columns (CNIC, emergency contact, pickup point, gear rental).
   - Add an **Export Manifest CSV** button per trip in `AdminTripsView` and in `AdminBookingsView` (when filtered by trip).
4. **Optional Google Sheets Mirror (`server/services/sheetsSync.ts`):**
   - Non-blocking helper triggered on booking create/status change when `GOOGLE_SHEETS_WEBHOOK_URL` (Apps Script webhook or Google Sheets API credentials) is configured in `.env`. Gracefully skipped when unconfigured.

### Verification Gate
- `scripts/test-api-v2.ts`: Create Draft trip (hidden publicly) → Publish trip (visible publicly) → Update `customFields` → Download manifest CSV → Block delete when active bookings exist.

---

## Phase 3 (Version 3) — Fast Payment Verification, Automated Emails & WhatsApp Handoff `[COMPLETED ✅]`
**Goal:** Cut manual WhatsApp/bank cross-checking to one click, automate Pending & Confirmed emails, and streamline WhatsApp Group onboarding safely within Meta's rules.

### Deliverables
1. **Manual Payment Proof & 1-Click Verification:**
   - Extend `bookings` schema (`payment_receipt_url`, `payment_reference`, `payment_verified_at`, `payment_verified_by`).
   - Add optional **Upload IBFT Receipt / Enter Transaction ID** step on the `ReservationModal` confirmation screen (`POST /api/bookings/:bookingReference/payment-proof`, `<= 5MB`, validated image/PDF stored privately in `server/uploads/receipts/`).
   - Add Admin receipt preview (`GET /api/admin/uploads/receipts/:filename`) and a 1-click **"Verify Payment & Confirm"** button (`POST /api/admin/bookings/:id/verify-payment`) in `AdminBookingsView` and `BookingDetailModal`.
2. **Automated Booking Emails (`server/services/emailService.ts`):**
   - Configurable provider via `.env` (Resend API or Nodemailer SMTP) with `email_logs` table for delivery tracking & manual retry (`POST /api/admin/bookings/:id/resend-email`).
   - **On Form Submit (`Pending`):** Auto-email customer their `NB-YYYY-XXXX` reference + Northbound by HBR bank account / IBFT instructions.
   - **On Admin Confirm (`Confirmed`):** Auto-email Official Confirmation, pickup details, trip guidelines, and the **"Join Trip WhatsApp Group"** button.
3. **WhatsApp Group Workflow (95% Automated, Ban-Safe):**
   - Add `whatsapp_group_link` field (`https://chat.whatsapp.com/...`) to `trips` & `TripFormModal`.
   - Include a prominent **"Join Trip WhatsApp Group"** button in the Confirmation Email.
   - Add a 1-click **"Message on WhatsApp"** button next to every booking in Admin (opens `wa.me/92...` pre-filled with customer name, `NB-YYYY-XXXX`, and trip WhatsApp group invite link).
   - Add a 1-click **"Copy Confirmed Phone Numbers"** button per trip for quick bulk check/add.

### Verification Gate
- `scripts/test-api-v3.ts`: Reject invalid MIME/oversized receipt (`400`) → Accept valid receipt (`200`) → 1-click Verify Payment & Confirm updates status + payment + writes `email_logs` → `GET /api/admin/trips/:id/confirmed-phones` returns formatted Pakistani numbers.

---

## Phase 4 (Version 4) — Permanent Traveler Database & Marketing `[COMPLETED ✅]` `[NEXT]`
**Goal:** Turn every past traveler and website visitor into a reusable, segmented marketing audience for new trip launches.

### Deliverables
1. **Permanent `customers` Table & Auto-Upsert:**
   - Create `customers` table (`id`, `full_name`, `email`, `phone_number`, `source`, `marketing_opt_in`, `trips_count`, `last_trip_id`, `last_trip_title`, `tags_json`, `created_at`, `updated_at`).
   - Automatically upsert into `customers` on every `POST /api/bookings` (and backfill existing bookings on migration).
2. **Wire Footer Subscribe Form (`Subscribe.tsx`):**
   - Add `POST /api/subscribers` and connect `src/components/Subscribe.tsx` so newsletter signups persist in `customers` with `source = 'newsletter'` and `marketing_opt_in = 1`.
3. **Admin Audience / Past Travelers View (`#/admin/audience`):**
   - Filter travelers by "Went on any trip", specific destination (e.g., "Hunza"), "Newsletter Subscribers", or "Marketing Opt-In".
   - 1-click **Export WhatsApp Broadcast List** (CSV / copy numbers).
   - **Send New Trip Launch Email** (`POST /api/admin/campaigns/trip-launch`) to opted-in travelers using the V3 email service.

### Verification Gate
- `scripts/test-api-v4.ts`: Booking upserts customer & increments `trips_count` on repeat booking → `POST /api/subscribers` saves & deduplicates email → `GET /api/admin/customers` filters accurately → Export CSV returns valid broadcast rows.

---

## Phase 5 (Version 5) — Per-Trip Finance, P&L & Company Settings `[COMPLETED ✅]`
**Goal:** Migrate the remaining localStorage admin modules to SQLite so financial accounting and company settings are persisted server-side.

### Deliverables
1. **Per-Trip Finance APIs:** Back existing `AdminFinanceView.tsx` and `TripFinanceDetailView.tsx` with `expenses`, `refunds`, and `payment_transactions` SQLite tables (`/api/admin/finance/*`, `/api/admin/expenses`, `/api/admin/refunds`).
2. **Company Settings API:** Back `AdminSettingsView.tsx` and `Footer.tsx` with `company_settings` table (`/api/settings` public contact info + `/api/admin/settings` editor for bank account/IBFT details used in V3 emails).
3. **Retire `src/data/store.ts`:** Remove legacy `localStorage` fallback once all modules run on SQLite.
