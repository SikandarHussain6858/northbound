# Architecture

## 1. System Overview
Northbound by HBR is a full-stack web application combining a public expedition storefront with a step-wise internal Admin Panel. A React + TypeScript single-page app communicates over `/api/*` with a Node.js + Express REST server backed by an embedded relational SQLite database.

---

## 2. Architecture Pattern
- **Pattern:** Modular Monolith (Frontend SPA + Express API in one repository)
- **Reason:** Zero deployment overhead for a small touring agency, shared TypeScript domain types (`src/types/`) between client and server, single-command local development (`npm run dev`), and straightforward migration path to PostgreSQL or a separate API host later.

---

## 3. Technology Stack
- **Frontend:** React 18, TypeScript, Vite 6, Tailwind CSS 3, Lucide Icons
- **Backend:** Node.js 24, Express 5, TypeScript (`tsx` in dev)
- **Database:** Node 24 built-in `node:sqlite` (`DatabaseSync`, WAL mode, `server/data/northbound.sqlite`)
- **Authentication:** Server-side `crypto.scryptSync` password hashes + 24-hour Bearer tokens in `admin_sessions`
- **Storage (V3 Planned):** Local disk (`server/uploads/receipts/`) or Cloudflare R2 / S3 for IBFT receipt images
- **Email (V3 Planned):** Resend API or Nodemailer (Gmail / Google Workspace SMTP)
- **WhatsApp Handoff (V3 Planned):** Per-trip official WhatsApp Group invite links + `wa.me` deep links (optional Meta WhatsApp Cloud API later)
- **Sheets Sync (V2 Optional):** Google Sheets API / webhook mirror on booking create & confirm

---

## 4. System Components

### Frontend (`src/`)
- Renders public landing page (animated Karakoram Hero, Upcoming Trips, Destinations, Past Trips, Subscribe) and hash-routed Admin Panel (`#/admin/*`).
- Communicates exclusively through `src/services/api.ts` and `src/services/authService.ts` for all live backend features.
- Synchronizes UI state after mutations using lightweight custom window events (`northbound-trips-refresh`, `northbound-admin-bookings-updated`, `northbound-auth-expired`).

### Backend (`server/`)
- Enforces all business rules: input validation, required per-trip `customFields` validation, atomic seat reservation (`BEGIN IMMEDIATE`), server-authoritative PKR price calculation, unique `NB-YYYY-XXXX` booking references, and Bearer token auth.
- Exposes `createApp(dbPath?)` in `server/index.ts` so integration tests run against isolated `:memory:` SQLite databases.

### Database (`server/db.ts`)
- Relational SQLite schema with foreign keys enabled (`PRAGMA foreign_keys = ON`) and Write-Ahead Logging (`PRAGMA journal_mode = WAL`).
- Idempotently seeds initial expeditions, sample bookings, and the default admin user when tables are empty.

---

## 5. Architecture Diagram

```mermaid
flowchart LR
    Visitor["Public Visitor Browser"] -->|"HTTP :5173 (Vite / Static)"| SPA["React SPA (src/)"]
    Admin["Admin Browser (#/admin)"] --> SPA
    SPA -->|"/api/* (Vite Proxy -> :3001)"| Express["Express API (server/)"]
    Express --> Auth["Auth Middleware (Bearer)"]
    Express --> Routes["Route Handlers (trips, bookings, auth)"]
    Routes --> DB["SQLite (server/data/northbound.sqlite)"]
    Routes -.->|"V3 Planned"| Email["Email Service (Resend / SMTP)"]
    Routes -.->|"V2 Optional"| Sheets["Google Sheets Mirror"]
```

---

## 6. Data Flow (Public Booking Submission)
1. Visitor opens `ReservationModal` for a published trip and fills contact details + per-trip `customFields`.
2. Frontend validates required fields and disables the submit button (`isSubmitting = true`).
3. `src/services/api.ts` sends `POST /api/bookings`.
4. Express validates fields, starts `BEGIN IMMEDIATE`, checks trip `status === 'Published'`, validates required `customFields`, and checks `numberOfParticipants <= spotsLeft`.
5. Server computes `totalBookingAmount = pricePerPerson * numberOfParticipants`, generates `NB-YYYY-XXXX`, inserts into `bookings` and `booking_audit_logs`, and commits.
6. *(V3+)* Server upserts traveler into `customers` and queues a non-blocking Pending confirmation email with IBFT instructions.
7. API returns `201 Created` with `booking` and `tripSpotsLeft`; frontend shows confirmation screen and refreshes `/api/trips`.

---

## 7. Project Structure

```text
d:/projects/ui design/
├── docs/                   # Project source of truth (PRD, Architecture, DB, API, Roadmap)
├── AGENTS.md               # Root AI agent rules pointing to docs/
├── openapi.yaml            # OpenAPI 3.1 contract
├── server/
│   ├── index.ts            # Express app factory & HTTP listener (:3001)
│   ├── db.ts               # SQLite init, schema, scrypt helpers, seeding
│   ├── mappers.ts          # SQL row <-> TypeScript domain mappers
│   ├── seedData.ts         # Initial Pakistan expeditions & sample bookings
│   ├── middleware/auth.ts  # Bearer token session middleware
│   └── routes/             # auth.ts, trips.ts, bookings.ts (+ future V2-V5 routes)
├── scripts/
│   └── test-api-v1.ts      # Automated end-to-end API integration tests
└── src/
    ├── App.tsx             # Public site + hash-routed Admin Panel
    ├── components/         # Public UI & admin/ components
    ├── services/           # api.ts (HTTP client), authService.ts
    ├── types/              # Shared TypeScript interfaces (trip, booking, auth, finance)
    ├── utils/              # csvExport.ts, imageUtils.ts
    └── data/store.ts       # Legacy localStorage store (retained only for unmigrated V5 UI)
```

---

## 8. Dependency Rules
- UI components must never access SQLite or call raw `fetch` directly — always use `src/services/api.ts`.
- New V1–V5 features must persist to SQLite via Express endpoints, **never** back to `localStorage` (`src/data/store.ts`).
- Server routes must reuse `server/mappers.ts` and `server/middleware/auth.ts` instead of duplicating SQL mappers or token checks.
- All price calculations and seat availability checks are authoritative on the server; never trust client-submitted totals.

---

## 9. Key Technical Decisions
- **Decision:** Node 24 built-in `node:sqlite` (`DatabaseSync`) instead of `better-sqlite3` or external Postgres for V1–V4.
  - **Context:** Windows development machine without requiring Visual Studio C++ Build Tools or external cloud DB setup.
  - **Alternatives:** `better-sqlite3` (native compilation risk on Windows), Supabase/Postgres (extra cloud setup).
  - **Reason:** Zero-config, synchronous transactions (`BEGIN IMMEDIATE`), standard SQL easily portable to PostgreSQL later.
- **Decision:** Hash-based Admin routing (`#/admin/*`).
  - **Context:** Public site uses anchor navigation (`#destinations`, `#upcoming-trips`) and static hosting simplicity.
  - **Reason:** Cleanly isolates Admin routes without needing server-side SPA fallback rewrites during dev.

---

## 10. Performance Considerations
- Index `bookings(trip_id)`, `bookings(booking_status)`, `booking_audit_logs(booking_id)`, and (V4) `customers(email)` / `customers(phone_number)`.
- Compute `bookedSeats` via a single `LEFT JOIN ... GROUP BY` query rather than N+1 queries.
- Run external side effects (emails in V3, Google Sheets sync in V2) asynchronously or non-blockingly so booking submission stays under 200ms.

---

## 11. Scalability Considerations
- WAL mode supports concurrent reads alongside serialized `BEGIN IMMEDIATE` writes for thousands of bookings per month.
- Standard SQL queries in `server/` can be swapped to `pg` / Supabase PostgreSQL when moving to multi-instance cloud hosting.

---

## 12. Failure Scenarios
- **Database unavailable / locked:** Return `500` JSON error without leaking stack traces; frontend displays retryable error banner.
- **Overbooking race condition:** `BEGIN IMMEDIATE` serializes seat check + insert; second concurrent request cleanly receives `409 Conflict`.
- **External email / Google Sheets failure (V2/V3):** Booking creation/confirmation still succeeds in SQLite; failure is recorded in `email_logs` / server error logs with manual retry option in Admin.
- **Expired admin session:** Server returns `401`; `api.ts` dispatches `northbound-auth-expired`, clears client storage, and redirects to `AdminLogin`.
