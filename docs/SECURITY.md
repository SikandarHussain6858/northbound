# Security Guidelines

## 1. Authentication
- **Method:** Email + Password (`POST /api/admin/login`) issuing cryptographically random 48-char hex Bearer tokens (`nb_sess_...`) stored in `admin_sessions` with a 24-hour TTL.
- **Password Storage:** Salted `crypto.scryptSync` (64-byte derived key, 16-byte random salt) verified with `crypto.timingSafeEqual`.
- **Session Expiry:** Expired tokens are pruned and rejected with `401 Unauthorized`; frontend automatically clears local session on `401`.

---

## 2. Authorization
- **Roles:** `Public` (unauthenticated visitors) and `Admin` (authenticated expedition staff).
- **Permissions:**
  - **Public:** `GET /api/health`, `GET /api/trips`, `GET /api/trips/:id`, `POST /api/bookings`, *(V3)* `POST /api/bookings/:ref/payment-proof`, *(V4)* `POST /api/subscribers`.
  - **Admin (`requireAdminAuth` middleware):** All `/api/admin/*` routes (bookings inbox, status updates, trip CRUD, manifest export, payment verification, traveler CRM, finance).
- **Rule:** Authorization is always enforced server-side via `server/middleware/auth.ts`, never solely by hiding UI buttons.

---

## 3. Secrets
- Never hard-code production passwords, API keys, SMTP credentials, or Google Sheets keys in source files.
- Never commit `.env` or `server/data/*.sqlite*` (both are listed in `.gitignore`).
- Never expose private server secrets via `VITE_*` client environment variables.
- Override default dev admin credentials (`admin@northbound.pk` / `admin`) via `ADMIN_EMAIL` and `ADMIN_PASSWORD` in production.

---

## 4. Environment Variables
- **Public (Frontend):** None required in V1 (API served under same-origin `/api`).
- **Private (Server `.env`):**
  - `PORT` (default `3001`)
  - `DB_PATH` (default `server/data/northbound.sqlite`)
  - `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME`
  - *(V2 Optional)* `GOOGLE_SHEETS_WEBHOOK_URL` or `GOOGLE_SERVICE_ACCOUNT_JSON`, `GOOGLE_SHEET_ID`
  - *(V3 Planned)* `EMAIL_PROVIDER` (`resend` | `smtp`), `RESEND_API_KEY` or `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`, `PUBLIC_APP_URL`

---

## 5. API Security
- **Input Validation:** Strict server-side type, format, length, and required custom-field checks on every `POST`/`PUT`/`PATCH`.
- **SQL Injection Prevention:** 100% parameterized prepared statements (`db.prepare(...).run/get/all(...)`); never interpolate user input into SQL strings.
- **Price & Seat Integrity:** Server computes `totalBookingAmount` from DB `price_per_person` and enforces `spotsLeft` inside `BEGIN IMMEDIATE` transactions.
- **Body Size Limits:** Express JSON limit capped (`1mb` for standard routes; dedicated multipart/upload limit for V3 receipt uploads).
- **Rate Limiting (Planned before public launch):** Add rate limiting on `POST /api/admin/login`, `POST /api/bookings`, and `POST /api/subscribers`.

---

## 6. Data Protection
- **Sensitive Data:** Customer CNIC/passport numbers, phone numbers, emails, IBFT receipts, and admin tokens.
- **Exposure Control:** Public endpoints (`GET /api/trips`) must never return customer PII or booking details.
- **Receipt Access (V3):** Payment receipts uploaded by customers should only be viewable by authenticated Admins (`GET /api/admin/uploads/receipts/:file`), not exposed as a guessable public directory.

---

## 7. Logging
- **Never log:** Passwords, `password_hash`, Bearer tokens, SMTP/Resend API keys, or raw CNIC numbers.
- **Log:** Unexpected server errors (`[API Error]`), failed external email/Sheets sync attempts (with sanitized error message), and business audit trails in `booking_audit_logs`.

---

## 8. File Uploads *(Live — V3 IBFT Payment Receipts)*
- **Allowed file types:** `image/jpeg`, `image/png`, `image/webp` for payment receipts (images only; `application/pdf` is accepted for custom form `file_upload` fields and admin trip policy PDFs).
- **Maximum size:** `3 MB` per upload.
- **Filename rules:** Generate random UUID filenames on the server; never trust user-supplied filenames or paths.
- **Storage:** `server/uploads/receipts/` (gitignored) or cloud object storage (R2/S3).

---

## 9. Security Checklist
- [x] Salted `scrypt` password hashing & Bearer session auth implemented
- [x] Server-side `requireAdminAuth` middleware enforced on `/api/admin/*`
- [x] Parameterized SQLite queries & server-side input validation
- [x] Atomic seat reservation preventing overbooking
- [x] `.env` and SQLite DB files gitignored
- [ ] Rate limiting added on login & public booking/subscribe endpoints (before production launch)
- [ ] File upload MIME/size validation & private admin serving (in V3)
- [ ] HTTPS / secure reverse proxy configured on production host
