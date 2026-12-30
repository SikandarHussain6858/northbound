# API Documentation

## Conventions
- **Base URL:** `/api` (proxied to `http://127.0.0.1:3001/api` in Vite dev)
- **Authentication:** `Authorization: Bearer <token>` for all `/api/admin/*` routes
- **Content-Type:** `application/json` (except `multipart/form-data` for V3 receipt uploads and `text/csv` for V2 manifest exports)
- **Error Format:** `{ "error": "Human-readable error message" }`
- **OpenAPI Spec:** Machine-readable contract maintained in `openapi.yaml`

---

## Live Endpoints — Version 1 `[LIVE - V1]`

### `GET /api/health`
- **Purpose:** Verify API server and SQLite connectivity.
- **Auth:** Public
- **Success (`200`):** `{ "status": "ok", "database": "sqlite", "trips": 4, "bookings": 4 }`

### `GET /api/trips`
- **Purpose:** List all `Published` expeditions with dynamically computed `bookedSeats` and `spotsLeft`.
- **Auth:** Public
- **Success (`200`):** `{ "trips": Trip[] }`

### `GET /api/trips/:id`
- **Purpose:** Fetch a single `Published` expedition with live `spotsLeft` and `customFields`.
- **Auth:** Public
- **Success (`200`):** `{ "trip": Trip }` | **Errors:** `404`

### `POST /api/bookings`
- **Purpose:** Create a new `Pending` booking with server-side validation, required `customFields` enforcement, and atomic seat reservation.
- **Auth:** Public
- **Request Body:** `{ tripId, customerName, phoneNumber, email, numberOfParticipants, specialRequests?, customAnswers? }`
- **Success (`201`):** `{ "booking": Booking, "tripSpotsLeft": number }` (includes server-computed `pricingBreakdown` when discounts apply).
- **Errors:** `400` (validation / missing custom field), `404` (trip not found/unpublished), `409` (insufficient seats / sold out)
- **Side Effects:** Inserts into `bookings` + `booking_audit_logs` inside `BEGIN IMMEDIATE`. Requires a valid email for every traveler in group bookings (`participants`), and upserts all travelers with valid emails into `customers`. *(V2: optional Google Sheet append; V3: sends Pending email; V4: upserts `customers`.)*

### `POST /api/admin/login`
- **Purpose:** Authenticate admin email/password and issue 24-hour Bearer token.
- **Auth:** Public
- **Request Body:** `{ email, password }`
- **Success (`200`):** `{ "token": string, "expiresAt": number, "user": AdminUser }`
- **Errors:** `400`, `401`

### `GET /api/admin/me`
- **Purpose:** Validate current Bearer session and return admin profile.
- **Auth:** Admin Bearer
- **Success (`200`):** `{ "user": AdminUser }` | **Errors:** `401`

### `POST /api/admin/logout`
- **Purpose:** Revoke active session token in `admin_sessions`.
- **Auth:** Admin Bearer (gracefully succeeds if token missing)
- **Success (`200`):** `{ "success": true }`

### `GET /api/admin/bookings`
- **Purpose:** List bookings newest-first with optional filters (`?status=`, `?tripId=`, `?search=`) and global status counts.
- **Auth:** Admin Bearer
- **Success (`200`):** `{ "bookings": Booking[], "counts": { total, pending, confirmed, cancelled } }`

### `GET /api/admin/bookings/:id`
- **Purpose:** Get single booking with full `participants`, `customAnswers`, and `auditTrail`.
- **Auth:** Admin Bearer
- **Success (`200`):** `{ "booking": Booking }` | **Errors:** `401`, `404`

### `PATCH /api/admin/bookings/:id/status`
- **Purpose:** Transition booking status (`Pending` | `Confirmed` | `Cancelled`) with audit log entry and seat-capacity check when re-opening a cancelled booking.
- **Auth:** Admin Bearer
- **Request Body:** `{ status: 'Pending' | 'Confirmed' | 'Cancelled', note?: string }`
- **Success (`200`):** `{ "booking": Booking }`
- **Errors:** `400`, `401`, `404`, `409`

---

## Live Endpoints — Phases 2–5 `[LIVE]`

### Phase 2 (V2) — Trip Management, Manifest Export & Sheets Mirror `[LIVE - V2]`
- `GET /api/admin/trips` — List all trips (`Draft`, `Published`, `Completed`) with live `bookedSeats` & `spotsLeft`.
- `GET /api/media/:id` — Public endpoint serving admin-uploaded trip images and trip policy PDFs (`inline` by default, `attachment` with `?download=1`) with immutable cache headers.
- `POST /api/admin/media` — Admin-protected upload endpoint accepting JPG, PNG, WEBP, GIF images and `application/pdf` policy documents (`<= 3 MB`, base64 JSON).
- `POST /api/admin/trips` — Create a new expedition (supports partial `Draft` auto-saves; enforces required fields when `status = 'Published'`, including `customFields`, `discounts` for Early Bird & Group discounts, and `policies` with optional PDF attachment + acknowledgement checkbox).
- `PUT /api/admin/trips/:id` — Update trip details, pricing, `discounts`, capacity, status, `whatsappGroupLink`, or `customFields` (enforces required fields when publishing).
- `PATCH /api/admin/trips/:id/status` — Quick Publish / Unpublish / Archive / Mark Completed toggle (rejects publishing incomplete drafts with `400`).
- `PATCH /api/admin/trips/:id/registration` — Toggle `registrationOpen` (Google-Form-style accepting responses switch).
- `DELETE /api/admin/trips/:id` — Delete trip (blocked with `409` if active bookings exist unless `?force=true` is passed).
- `GET /api/admin/trips/:id/responses.xlsx` — Export single-trip registrations and custom form answers as a styled Excel (`.xlsx`) workbook; supports optional repeatable `?col=<columnId>` (or `?columns=...`) query parameters to export only selected columns (returns `400` if no valid column matches).
- `GET /api/admin/trips/:id/manifest.csv` — UTF-8 BOM Passenger Manifest CSV export (`?status=All|Pending|Confirmed|Rejected`).
- `GET /api/admin/bookings/export.xlsx` — Export filtered registrations across one or all trips as a styled Excel (`.xlsx`) workbook; supports optional repeatable `?col=<columnId>` (or `?columns=...`) query parameters to export only selected columns (returns `400` if no valid column matches).
- `PATCH /api/admin/bookings/:id` — Edit registration details and custom form answers.
- `DELETE /api/admin/bookings/:id` — Permanently delete a registration row and clean up its uploaded media files.

### Phase 3 (V3) — Payment Verification, Automated Emails & WhatsApp Handoff `[LIVE - V3]`
- `POST /api/bookings/:bookingReference/payment-proof` — Public endpoint for customer to upload IBFT receipt image (`JPG`, `PNG`, `WEBP`, `<= 3 MB`, base64 JSON) and/or transaction reference ID.
- `GET /api/admin/uploads/receipts/:filename` — Admin-protected receipt preview.
- `POST /api/admin/bookings/:id/verify-payment` — 1-click **Verify Payment & Confirm** → sets `Paid` + `Confirmed`, records `payment_transactions` row if unpaid, appends audit log, generates individual PDF Boarding Passes and sends personalized Confirmation Emails to every traveler in the booking (with `whatsappGroupLink`).
- `POST /api/admin/bookings/:id/resend-email` — Manually resend Pending or Confirmed email.
- `GET /api/admin/trips/:id/confirmed-phones` — Returns formatted Pakistani (`+92...`) phone list for confirmed passengers.

### Phase 4 (V4) — Permanent Traveler Database & Marketing `[LIVE - V4]`
- `POST /api/subscribers` — Public newsletter subscription endpoint wired to `Subscribe.tsx`, saved into `customers` (`source = 'newsletter'`) and sends a branded Welcome email to fresh signups.
- `GET /api/unsubscribe?token=...` & `POST /api/unsubscribe?token=...` — One-click HMAC-signed unsubscribe endpoint (`marketing_opt_in = 0`) + `POST /api/unsubscribe/resubscribe?token=...` undo handler.
- `POST /api/bookings/track` — Public self-service booking tracker (`{ bookingReference, contact }`); verifies lead or any group traveler's email/phone before returning booking details, individual boarding pass download, and (only when `Confirmed`) `whatsappGroupLink`.
- `GET /api/admin/customers` — Filterable Traveler & Subscriber directory (`?segment=`, `?destination=`, `?search=`).
- `GET /api/admin/customers/broadcast.csv` — Export filtered WhatsApp Broadcast contact list CSV.
- `GET /api/admin/campaigns` — List recent sent email campaigns from `email_campaigns`.
- `POST /api/admin/campaigns/preview` — Render live branded campaign preview HTML, text, subject, and opted-in recipient count.
- `POST /api/admin/campaigns/test` — Send a `[TEST]`-prefixed campaign preview to the admin or specified test email.
- `POST /api/admin/campaigns/send` — Send personalized segmented marketing campaign (`trip_launch`, `last_call`, `past_trip_story`, `custom_announcement`, `custom_email`) with pooled SMTP + `List-Unsubscribe` headers and log to `email_campaigns`.
- `POST /api/admin/campaigns/trip-launch` — Backward-compatible Trip Launch endpoint delegating to the branded template engine.

### Phase 5 (V5) — Company Settings *(Finance endpoints disabled)* `[LIVE - V5]`
- `GET /api/settings` — Public company contact info, introduction, and social links (used by `Footer.tsx`).
- `GET /api/admin/settings` & `PUT /api/admin/settings` — Editable company contact info, social links, and IBFT/bank details (used in V3 emails).
- **Disabled:** `/api/admin/finance/*`, `/api/admin/expenses/*`, and `/api/admin/refunds/*` are unmounted and return `404` while the underlying DB tables remain dormant.
