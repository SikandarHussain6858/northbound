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
- **Success (`201`):** `{ "booking": Booking, "tripSpotsLeft": number }`
- **Errors:** `400` (validation / missing custom field), `404` (trip not found/unpublished), `409` (insufficient seats / sold out)
- **Side Effects:** Inserts into `bookings` + `booking_audit_logs` inside `BEGIN IMMEDIATE`. *(V2: optional Google Sheet append; V3: sends Pending email; V4: upserts `customers`.)*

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

## Planned Endpoints — Next Phases

### Phase 2 (V2) — Trip Management, Manifest Export & Sheets Mirror `[PLANNED - V2]`
- `GET /api/admin/trips` — List all trips (`Draft`, `Published`, `Completed`) with live `bookedSeats` & `spotsLeft`.
- `POST /api/admin/trips` — Create a new expedition (including `customFields` questionnaire schema).
- `PUT /api/admin/trips/:id` — Update trip details, pricing, capacity, status, or `customFields`.
- `PATCH /api/admin/trips/:id/status` — Quick Publish / Unpublish / Mark Completed toggle.
- `DELETE /api/admin/trips/:id` — Delete trip (blocked with `409` if active bookings exist).
- `GET /api/admin/trips/:id/manifest.csv` — 1-click Passenger Manifest CSV export (name, phone, email, seats, pickup point, CNIC, custom answers).

### Phase 3 (V3) — Payment Verification, Automated Emails & WhatsApp Handoff `[PLANNED - V3]`
- `POST /api/bookings/:bookingReference/payment-proof` — Public endpoint for customer to upload IBFT receipt image (`<= 5MB`) and/or transaction reference ID (matched against booking reference + email/phone).
- `GET /api/admin/uploads/receipts/:filename` — Admin-protected receipt image preview.
- `POST /api/admin/bookings/:id/verify-payment` — 1-click **Verify Payment & Confirm** (`amountReceived`, `method`, `referenceNumber`, `note`) → sets `Paid` + `Confirmed`, appends audit log, triggers Confirmation Email with `whatsappGroupLink`.
- `POST /api/admin/bookings/:id/resend-email` — Manually resend Pending or Confirmed email if needed.
- `GET /api/admin/trips/:id/confirmed-phones` — Returns formatted WhatsApp-ready phone list for confirmed passengers.

### Phase 4 (V4) — Permanent Traveler Database & Marketing `[PLANNED - V4]`
- `POST /api/subscribers` — Public newsletter subscription endpoint wired to `Subscribe.tsx`, saved into `customers`.
- `GET /api/admin/customers` — Filterable Traveler & Subscriber directory (`?source=`, `?tripId=`, `?optIn=`, `?search=`).
- `GET /api/admin/customers/export.csv` — Export filtered WhatsApp Broadcast / marketing contact list.
- `POST /api/admin/campaigns/trip-launch` — Send New Trip Launch announcement email to selected opted-in travelers.

### Phase 5 (V5) — Per-Trip Finance & Company Settings `[PLANNED - V5]`
- `GET/POST/PUT/DELETE /api/admin/expenses` — Trip-linked and overhead expenses.
- `GET/POST/DELETE /api/admin/refunds` — Customer refund registry.
- `GET /api/admin/finance/trips/:id` — Isolated per-trip P&L statement.
- `GET/PUT /api/admin/settings` — Editable company contact info, bank/IBFT instructions, and WhatsApp support number.
