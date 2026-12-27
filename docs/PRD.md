# Product Requirements Document (PRD)

## 1. Product Overview
- **Product Name:** Northbound by HBR
- **One-Line Description:** Full-stack group expedition booking platform and step-wise operations admin panel for curated northern Pakistan tours (Hunza, Skardu, Fairy Meadows, Kumrat, Deosai).
- **Product Type:** Public Touring Agency Web App + Internal Admin Operations Portal
- **Primary Platform:** Web (Responsive Desktop & Mobile)

---

## 2. Problem
- **What problem are we solving?** Group tour operators in Pakistan currently juggle Google Forms for registration, Google Sheets for passenger tracking, WhatsApp chats for IBFT payment screenshots, manual confirmation replies, and scattered contact lists for marketing.
- **Why does this problem matter?** Manual copying between Forms, Sheets, and WhatsApp causes overbooking, missed payment verifications, slow customer confirmations, and lost repeat-customer leads.
- **How are users solving this today?** Google Forms + Google Sheets + manual WhatsApp messages + manual bank statement cross-checking.

---

## 3. Goal
- **Primary Goal:** Replace fragmented Google Forms / Sheets / manual WhatsApp tracking with one unified, SQLite-backed booking & operations platform built cleanly in incremental phases.
- **Secondary Goals:**
  - Eliminate overbooking with atomic server-side seat reservations.
  - Automate booking receipt & confirmation emails and streamline WhatsApp group onboarding.
  - Build a permanent traveler & subscriber database for repeat trip launches.
  - Scale the Admin Panel step-by-step (Bookings → Trips → Payments/Comms → Traveler CRM → Per-Trip Finance).

---

## 4. Target Users

### User Type 1 — Public Traveler / Explorer
- **Description:** Domestic and international travelers (ages 20–45) discovering and booking curated northern Pakistan group trips via Instagram, WhatsApp links, or the website.
- **Needs:**
  - Clear trip itineraries, dates, pricing in PKR, and real-time seats remaining.
  - Fast mobile-friendly booking form with trip-specific questions (CNIC, pickup point, gear rental).
  - Instant booking reference (`NB-YYYY-XXXX`), clear bank transfer (IBFT) instructions, and timely confirmation with WhatsApp group access.
- **Pain Points:**
  - Filling clunky Google Forms with no live seat count or instant confirmation.
  - Waiting hours on WhatsApp to confirm if their seat or bank transfer was received.

### User Type 2 — Expedition Director / Admin (Northbound by HBR)
- **Description:** Tour agency owner and operations coordinators managing departures, passenger rosters, payments, and marketing.
- **Needs:**
  - Single live Bookings Inbox with instant Confirm/Cancel actions.
  - Easy trip creation with custom registration questions and shareable booking links.
  - 1-click passenger manifest exports (for coaster drivers & hotels), fast IBFT verification, WhatsApp group handoff, and a reusable traveler contact list.
- **Pain Points:**
  - Cross-checking WhatsApp payment screenshots against Google Sheets manually.
  - Re-creating Google Forms for every new departure and manually chasing repeat customers.

---

## 5. User Stories
- **V1 (Live):** As a traveler, I want to book seats on a published trip and answer its custom questions so that my seats are reserved immediately and I get a booking reference.
- **V1 (Live):** As an admin, I want to log in and view/confirm/cancel bookings in one inbox so that seat availability stays accurate.
- **V2 (Planned):** As an admin, I want to create and publish trips with custom form fields and a direct shareable link so I never need Google Forms again.
- **V2 (Planned):** As an admin, I want to export a 1-click Passenger Manifest CSV per trip (and optionally mirror bookings to Google Sheets) so drivers and hotels have clean rosters.
- **V3 (Planned):** As a traveler, I want to upload my IBFT receipt or transaction ID and receive automatic pending/confirmation emails with the trip WhatsApp group link.
- **V3 (Planned):** As an admin, I want a 1-click "Verify Payment & Confirm" button, a 1-click "Message on WhatsApp" button, and a "Copy Confirmed Phone Numbers" button per trip.
- **V4 (Planned):** As an admin, I want every traveler and newsletter subscriber stored in a permanent Traveler Database so I can filter past guests and launch new trips via email or WhatsApp broadcast.
- **V5 (Planned):** As an admin, I want per-trip finance management (income, vendor expenses, refunds, net profit) and editable website settings backed by the database.

---

## 6. Core Features

### Feature 1 — Public Trips & Per-Trip Booking Form `[LIVE - V1]`
- **Purpose:** Serve published trips with live seat counts and accept validated bookings with custom questionnaire answers.
- **User Flow:** Visitor views trips (`Hero` / `UpcomingTrips` / `Destinations`) → clicks **Reserve Seat** → fills contact info, guest count, and trip `customFields` → submits `POST /api/bookings` → receives `NB-YYYY-XXXX` confirmation; `spotsLeft` updates immediately.
- **Acceptance Criteria:**
  - Required custom fields are validated both client-side and server-side (`400` on missing).
  - Atomic seat check prevents overbooking (`409 Conflict`).
  - Sold-out trips (`spotsLeft === 0`) disable booking cleanly.

### Feature 2 — Admin Step 1: Auth & Simple Bookings Inbox `[LIVE - V1]`
- **Purpose:** Give the agency owner a secure, simple inbox to review and act on incoming bookings.
- **User Flow:** Admin visits `#/admin` → logs in (`POST /api/admin/login`) → searches/filters bookings → opens detail drawer to read custom answers → clicks Confirm, Cancel, or Re-open (`PATCH /api/admin/bookings/:id/status`).
- **Acceptance Criteria:**
  - Unauthenticated requests to `/api/admin/*` return `401`.
  - Cancelling releases seats; re-opening verifies capacity (`409` if full).

### Feature 3 — Trip Management, Shareable Links & Manifest Export `[PLANNED - V2]`
- **Purpose:** Replace Google Forms & Google Sheets with built-in Trip CRUD, direct shareable trip links (`/?trip=<id>`), 1-click per-trip Passenger Manifest CSV/Excel export, and optional Google Sheets webhook/API mirror.

### Feature 4 — Manual Payment Verification, Emails & WhatsApp Handoff `[PLANNED - V3]`
- **Purpose:** Optional IBFT receipt/reference upload, 1-click "Verify Payment & Confirm", automated Pending & Confirmed emails (Resend / Nodemailer SMTP), per-trip `whatsappGroupLink`, 1-click `wa.me` pre-filled message button, and "Copy Confirmed Phone Numbers".

### Feature 5 — Permanent Traveler Database & Marketing `[PLANNED - V4]`
- **Purpose:** Auto-save/update every traveler in `customers`, wire `Subscribe.tsx` to `POST /api/subscribers`, and add an Admin Audience view to filter travelers, send New Trip Launch emails, or export WhatsApp Broadcast contact lists.

### Feature 6 — Per-Trip Finance Management & Company Settings `[PLANNED - V5]`
- **Purpose:** Connect existing per-trip P&L, expenses, refunds, and company bank/contact settings UI to real SQLite APIs.

---

## 7. Non-Goals
- **Direct online payment gateway integration** (Stripe / JazzCash / EasyPaisa checkout APIs) — manual IBFT/Cash verification fits Pakistani group tour operations.
- **Silent force-adding users into WhatsApp Groups** — disallowed by Meta/WhatsApp policy; unofficial bots risk banning the business number. Use official invite links + pre-filled `wa.me` messages instead.
- **Complex multi-role RBAC** (super-admin vs accountant vs editor) — single-tier Admin role is sufficient for V1–V5.

---

## 8. Phased Scope Summary
- **V1 (Live):** Express + SQLite backend, `GET /api/trips`, `POST /api/bookings`, Admin Auth, Simple Bookings Inbox.
- **V2 (Next):** Admin Trip CRUD (`/api/admin/trips`), Shareable Trip Links, Per-Trip Passenger Manifest CSV Export, Optional Google Sheets Mirror.
- **V3:** IBFT Receipt Upload, 1-Click Verify Payment & Confirm, Automated Pending/Confirmed Emails, Trip WhatsApp Group Link + 1-Click WhatsApp Message + Copy Confirmed Numbers.
- **V4:** Permanent `customers` CRM table, `POST /api/subscribers`, Admin Audience view + New Trip Launch Email + WhatsApp Broadcast Export.
- **V5:** Per-Trip Finance APIs (Expenses, Refunds, Trip P&L) + Company Settings API.

---

## 9. Success Metrics
- **Primary Metrics:**
  - Zero double-bookings or seat count mismatches.
  - 100% of public form submissions persisted in SQLite and visible in Admin within 1 second.
  - Under 30 seconds for an admin to verify a booking and send confirmation + WhatsApp group invite.
- **Secondary Metrics:**
  - 100% of past travelers and newsletter subscribers captured in `customers`.

---

## 10. Constraints
- **Technical:** React 18 + TypeScript + Vite frontend, Node 24 + Express + built-in `node:sqlite` backend; schema kept Postgres-portable.
- **Business:** All pricing and financials in Pakistani Rupee (**PKR**).
- **Design:** Preserve the public landing page's Northbound by HBR visual identity (`#0F162A` navy, Volkhov + Poppins, photographic Karakoram mountain hero).

---

## 11. Assumptions
- Single-server deployment with persistent disk volume for `northbound.sqlite` (or migration to hosted PostgreSQL when scaling).
- Admin configures SMTP/Resend credentials and optional Google Sheets credentials via `.env` when activating V2/V3 integrations.

---

## 12. Open Questions
- **Email Provider (for V3):** Resend API vs Gmail/Google Workspace SMTP via Nodemailer?
- **Google Sheets Mirror (for V2):** Needed immediately in V2 or is 1-click Passenger Manifest CSV export sufficient first?
- **Receipt Storage (for V3):** Local disk (`server/uploads/receipts/`) vs cloud object storage (Cloudflare R2 / S3)?

---

## 13. Definition of Done
A phase/feature is complete when:
- [ ] All planned requirements and API endpoints are implemented
- [ ] Critical user flows work end-to-end
- [ ] Automated API tests (`npm run test:api`) pass
- [ ] Full client + server TypeScript & Vite build (`npm run build`) succeeds
- [ ] Security rules in `docs/SECURITY.md` are satisfied
- [ ] Relevant files in `docs/` and `openapi.yaml` are updated
