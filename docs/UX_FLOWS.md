# UX Flows

## Flow 1 — Public Seat Reservation (Solo & Group) `[LIVE - V1+]`
1. Visitor lands on `/` and browses Hero Next Departure card, Destinations, or Upcoming Expeditions (`GET /api/trips`).
2. Visitor clicks **Reserve Seat** (or opens a direct shareable link `/?trip=<id>`).
3. `ReservationModal` opens as an adaptive guided wizard with sticky header (live total + step progress) and `localStorage` draft auto-save per trip:
   - **Step 1 (`Your Details` / `Group & Lead`):** Visitor picks traveler count (with one-click Group Discount pill when eligible) and enters Traveler 1 contact details + custom questionnaire.
   - **Step 2 (`Group Members`, shown only for 2+ travelers):** Visitor fills Travelers `2–N` one at a time via a horizontal pill switcher with completion checkmarks.
   - **Step 3 (`Payment & Confirm`):** Visitor reviews the travelers summary (with quick `Edit` links), copies IBFT payment instructions, optionally uploads an image receipt with instant thumbnail preview, acknowledges trip policy PDFs to unlock submit, and adds optional notes.
4. Visitor clicks **Submit Registration** → button shows spinner while `POST /api/bookings` runs (with idempotency key).
5. **Success:** Confirmation view displays `NB-YYYY-XXXX`, full registered travelers list (for groups), PKR total & savings, and "Pending"; draft is cleared and `spotsLeft` refreshes across the page. Once manually verified/approved by admin, every traveler receives their own confirmation email and personalized Boarding Pass PDF, and can also view their personalized pass via **Track My Booking**.
6. **Failure:** Sticky footer inline rose error banner shows exact validation or server error (`400` / `409`) without scrolling away from the action buttons.
7. **Sold Out / Closed State:** When `spotsLeft === 0` or `registrationOpen === false`, card button and modal block new submissions.

---

## Flow 2 — Admin Bookings Inbox `[LIVE - V1]`
1. Admin opens `#/admin` → unauthenticated users see `AdminLogin`.
2. Admin signs in (`POST /api/admin/login`) → redirected to **Bookings Inbox**.
3. Inbox displays 4 clickable status metric cards (`Total`, `Pending`, `Confirmed`, `Cancelled`), search bar, trip/status filters, Refresh button, and live table.
4. Admin clicks a booking row to open `BookingDetailModal` and review participant details, custom questionnaire answers, special requests, and audit trail.
5. Admin optionally adds a note and clicks **Confirm Reservation**, **Cancel Reservation**, or **Re-open as Pending** (`PATCH /api/admin/bookings/:id/status`).
6. **Success:** Toast confirms update, sidebar pending badge updates, and trip `spotsLeft` updates live.
7. **Failure:** Inline error inside modal (e.g., `409` if re-opening a cancelled booking on a full trip).

---

## Flow 3 — Launching a Trip & Replacing Google Forms/Sheets `[PLANNED - V2]`
1. Admin opens **Trips & Expeditions** (`#/admin/trips`) and clicks **Create New Trip**.
2. Admin fills itinerary, dates, PKR price, seat capacity, and configures per-trip registration questions (`customFields` builder).
3. Admin saves as `Published` (`POST /api/admin/trips`) → trip goes live on the website immediately.
4. Admin clicks **Copy Booking Link** (`https://.../ ?trip=<id>`) and pastes it into Instagram Bio / WhatsApp Status.
5. Before departure, admin clicks **Export Manifest CSV** on the trip (or in Bookings Inbox) to download the ready-to-print coaster/hotel passenger sheet.
6. *(Optional)* If Google Sheets sync is configured in `.env`, every booking create/confirm automatically mirrors to the linked Google Sheet.

---

## Flow 4 — Manual IBFT Verification, Emails & WhatsApp Group Handoff `[PLANNED - V3]`
1. Immediately after `POST /api/bookings` succeeds, the customer sees bank account / IBFT instructions and an optional **"Upload IBFT Receipt / Enter Transaction ID"** card right on the confirmation screen (and also receives an automated **Pending Booking Email** with their `NB-YYYY-XXXX` reference and bank details).
2. Customer uploads screenshot / enters IBFT ref (`POST /api/bookings/:ref/payment-proof`).
3. In Admin **Bookings Inbox**, the booking displays a **"Receipt Uploaded"** badge.
4. Admin opens the booking, previews the IBFT receipt image, and clicks **1-Click Verify Payment & Confirm** (`POST /api/admin/bookings/:id/verify-payment`).
5. Backend marks booking `Confirmed` + `Paid`, appends audit log, and automatically sends the **Official Confirmation Email** containing pickup details, trip guidelines, and a **"Join Trip WhatsApp Group"** button (using the trip's `whatsappGroupLink`).
6. Admin can also click **Message on WhatsApp** next to any booking to open `wa.me/92...` pre-filled with the traveler's name, `NB-YYYY-XXXX`, and group invite link, or click **Copy Confirmed Phone Numbers** per trip.

---

## Flow 5 — Traveler Database & New Trip Marketing `[PLANNED - V4]`
1. Every booking automatically upserts the traveler into `customers`; footer newsletter signups (`Subscribe.tsx`) save via `POST /api/subscribers`.
2. Admin opens **Travelers & Audience** (`#/admin/audience`).
3. Admin filters by segment (e.g., "All Past Travelers", "Booked Hunza", "Newsletter Subscribers", "Marketing Opt-In").
4. Admin either clicks **Export WhatsApp Broadcast List** (CSV / copy numbers) or **Send New Trip Launch Email** to announce a newly published departure.
