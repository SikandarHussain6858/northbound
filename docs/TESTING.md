# Testing Strategy

## 1. Testing Goals
Verify every critical booking, seat-availability, authentication, and operations flow end-to-end against a real Express server and SQLite database so regressions are caught immediately.

Critical functionality to always cover:
- Public trip listing & live `spotsLeft` calculation
- Public booking submission, required `customFields` validation, and overbooking protection (`409`)
- Admin authentication (`401` guard, valid/invalid login, session expiry/logout)
- Admin booking status transitions (`Pending` → `Confirmed` → `Cancelled` → `Pending`) and seat release/reclaim
- *(V2)* Admin Trip CRUD, publish/unpublish visibility, and Passenger Manifest CSV export
- *(V3)* IBFT receipt upload validation, 1-click Verify Payment & Confirm, email trigger logging, WhatsApp invite link generation
- *(V4)* Customer auto-upsert on booking, `POST /api/subscribers`, and Audience filtering/export

---

## 2. Test Types

### Integration Testing (Primary Automated Gate)
- Runs Express (`createApp(':memory:')`) on an ephemeral loopback port (`127.0.0.1:0`) with real HTTP `fetch` calls and an isolated in-memory SQLite database.
- Fast (< 2 seconds), deterministic, zero external dependencies.

### Type Checking & Production Bundling
- Validates both client (`tsconfig.json`) and server (`tsconfig.server.json`) with `strict: true`, plus Vite production bundle (`vite build`).

### Manual End-to-End Verification
- Run `npm run dev` (API `:3001` + Web `:5173`) and verify critical user journeys across public site and `#/admin` in the browser.

---

## 3. Testing Tools
- **Integration Runner:** Node.js `node:assert/strict` + `tsx` (`scripts/test-api-v1.ts`, extendable per phase)
- **Type Check & Build:** `tsc` + `vite build`

---

## 4. Test File Structure
```text
scripts/
├── test-api-v1.ts   # Live V1 integration tests (9 end-to-end assertions)
├── test-api-v2.ts   # (Planned V2) Trip CRUD, shareable links, manifest CSV
├── test-api-v3.ts   # (Planned V3) Receipt upload, payment verify, email mock, WhatsApp helpers
└── test-api-v4.ts   # (Planned V4) Customers CRM upsert, subscribers, audience export
```

---

## 5. Critical User Flows

### Flow 1 — Public Booking & Overbooking Guard `[LIVE - V1]`
1. `GET /api/trips` returns published trips with `spotsLeft`.
2. `POST /api/bookings` with missing required custom field → `400`.
3. `POST /api/bookings` requesting more seats than `spotsLeft` → `409`.
4. `POST /api/bookings` with valid data → `201`, `NB-YYYY-XXXX` generated, `spotsLeft` decremented.

### Flow 2 — Admin Login & Status Transition `[LIVE - V1]`
1. `GET /api/admin/bookings` without Bearer token → `401`.
2. `POST /api/admin/login` with valid credentials → `200` + Bearer token.
3. `PATCH /api/admin/bookings/:id/status` to `Confirmed`, then `Cancelled` → `200`, `auditTrail` appended, cancelled seats released back to `GET /api/trips/:id`.

### Flow 3 — Trip Launch & Manifest Export `[PLANNED - V2]`
1. Admin creates a `Draft` trip (`POST /api/admin/trips`) → hidden from `GET /api/trips`.
2. Admin publishes trip → appears on `GET /api/trips` and opens directly via `/?trip=<id>`.
3. Admin downloads `GET /api/admin/trips/:id/manifest.csv` → valid CSV containing confirmed passengers + custom answers.

### Flow 4 — Payment Verification & Automated Comms `[PLANNED - V3]`
1. Customer submits booking + uploads IBFT receipt image (`<= 5MB`, valid MIME).
2. Pending email logged/sent with `NB-YYYY-XXXX` and bank details.
3. Admin clicks **Verify Payment & Confirm** → booking becomes `Confirmed` + `Paid`, Confirmation Email with `whatsappGroupLink` logged/sent.

---

## 6. Coverage Priorities
1. Atomic seat math & overbooking prevention
2. Authentication & `/api/admin/*` route guards
3. Required per-trip questionnaire & file upload validation
4. Status transitions & audit log integrity
5. Customer deduplication & CSV escaping

---

## 7. Commands
- **API Integration Tests:** `npm run test:api`
- **Client Type Check:** `npx tsc`
- **Server Type Check:** `npx tsc -p tsconfig.server.json`
- **Full Build (Types + Bundle):** `npm run build`
- **Local Full-Stack Dev:** `npm run dev`

---

## 8. Definition of Done
- [ ] `npm run test:api` passes with 0 failures
- [ ] `npm run build` exits with code 0 (zero client/server TS errors)
- [ ] All new endpoints added to `openapi.yaml` and `docs/API.md`
- [ ] Critical UI flows manually verified in browser when UI changes are made
- [ ] No zero-byte files or unintended changes left in workspace
