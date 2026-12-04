# Code Style & Conventions

## 1. General Principles
- Prefer readable, explicit TypeScript over clever abstractions.
- Keep route handlers, components, and hooks focused on a single responsibility.
- Reuse existing UI components (`AdminTripsView`, `TripFormModal`, `BookingDetailModal`, `csvExport.ts`) when migrating V2–V5 features to the backend rather than rewriting from scratch.
- Prefer consistency with existing Northbound by HBR patterns over introducing new libraries.

---

## 2. Naming
- **React Components & Files:** `PascalCase` (`ReservationModal.tsx`, `AdminBookingsView.tsx`)
- **Hooks & Utilities:** `camelCase` (`usePublicTrips`, `notifyTripsRefresh`, `exportTransactionsToCSV`)
- **Constants:** `UPPER_SNAKE_CASE` (`SESSION_STORAGE_KEY`, `VALID_STATUSES`)
- **Server Files:** `camelCase` (`seedData.ts`, `mappers.ts`, `routes/bookings.ts`)
- **Database Tables & Columns:** `snake_case` (`booking_audit_logs`, `price_per_person`, `custom_answers_json`)
- **API Routes:** Lowercase kebab-case nouns under `/api` (public) and `/api/admin` (protected)

---

## 3. Folder Structure
- `src/components/` — Public website components
- `src/components/admin/` — Admin Panel views & modals
- `src/services/` — HTTP client (`api.ts`), authentication (`authService.ts`)
- `src/types/` — Shared TypeScript interfaces used by both frontend and backend
- `src/utils/` — Pure helpers (`csvExport.ts`, `imageUtils.ts`)
- `server/routes/` — Express routers grouped by domain (`auth.ts`, `trips.ts`, `bookings.ts`, ...)
- `server/middleware/` — Reusable Express middleware (`auth.ts`)
- `server/services/` — *(V2+)* External integrations (`emailService.ts`, `sheetsSync.ts`, `whatsappUtils.ts`)
- `docs/` — Project documentation (source of truth)

---

## 4. Imports
- Keep imports grouped cleanly: React/Node built-ins → third-party packages → local relative imports.
- In `server/`, keep shared types imported from `../src/types/...` so frontend and backend contracts never drift.
- Never leave unused imports (`noUnusedLocals` and `noUnusedParameters` are enforced in `tsconfig.json` and `tsconfig.server.json`).

---

## 5. Components
- Always declare React hooks (`useState`, `useEffect`, `useCallback`) **before** any conditional early `return null;`.
- Handle loading, empty, error, and disabled states explicitly on every async view or form.
- Disable submit buttons while an API request is in flight (`isSubmitting` / `isUpdating`).

---

## 6. Functions
- Keep functions focused on one logical job.
- Coerce Express 5 `req.params.id` safely (`Array.isArray(req.params.id) ? req.params.id[0] : req.params.id`) to satisfy strict TypeScript typing.

---

## 7. Error Handling
- **Server:** Throw typed `HttpError(status, message)` for expected `400/401/404/409` cases; let unexpected exceptions fall through to the centralized error handler in `server/index.ts` (returning `500` JSON without stack traces).
- **Transactions:** Wrap multi-step SQLite writes in `BEGIN IMMEDIATE ... COMMIT` with `ROLLBACK` in `catch`.
- **Frontend:** Catch `ApiError` from `src/services/api.ts` and display `err.message` in an inline rose alert banner. Never swallow errors silently.

---

## 8. Comments
- Explain *why* a decision exists (e.g., atomic seat locking, Meta WhatsApp policy workaround, non-blocking email delivery).
- Avoid narrating obvious syntax.

---

## 9. Logging
- Use structured prefixed `console.error('[API Error]', ...)` / `console.log('[Northbound API]', ...)` on the server.
- Never log secrets, tokens, passwords, or CNICs.

---

## 10. Type Checking & Build
- **Client Type Check:** `npx tsc` (`tsconfig.json`)
- **Server Type Check:** `npx tsc -p tsconfig.server.json`
- **Full Build:** `npm run build` (`tsc && tsc -p tsconfig.server.json && vite build`)

---

## 11. Do
- Update `docs/` and `openapi.yaml` whenever adding endpoints or tables.
- Keep CSV exports RFC-4180 escaped with UTF-8 BOM (`\uFEFF`) so Excel opens them cleanly.
- Verify both `npm run test:api` and `npm run build` before finishing any phase.

## 12. Don't
- Don't save new operational data to `localStorage` (`src/data/store.ts`).
- Don't introduce heavyweight dependencies when Node 24 built-ins (`node:sqlite`, `node:crypto`, `fetch`) already solve the problem.
- Don't modify unrelated public landing page animations when working on backend/admin phases.
