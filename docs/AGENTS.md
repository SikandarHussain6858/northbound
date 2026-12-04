# AI Coding Agent Instructions

## 1. Project Context
- **Project:** Northbound by HBR
- **Purpose:** Public northern Pakistan expedition booking website + step-wise internal Admin Panel backed by Express & SQLite.
- **Primary Users:** Public travelers reserving seats online and the agency's Expedition Director managing bookings, trips, payments, comms, and marketing.

---

## 2. Source of Truth
Before making significant changes, read the relevant files inside `docs/`:
- `docs/PRD.md` — Product goals, user stories, phased scope, non-goals
- `docs/ROADMAP.md` — Current phase status and exact next-phase plan (V1 → V5)
- `docs/DESIGN_SYSTEM.md` — Brand palette, Volkhov/Poppins typography, component tokens
- `docs/ARCHITECTURE.md` — Modular monolith structure, data flows, dependency rules
- `docs/DATABASE.md` — SQLite schema, naming conventions, migration rules
- `docs/API.md` & `openapi.yaml` — REST endpoints, payloads, status codes
- `docs/SECURITY.md` — Auth, authorization, secrets, upload & PII protection
- `docs/CODE_STYLE.md` — TypeScript, React hook ordering, Express conventions
- `docs/TESTING.md` — Automated API tests, type-checking, build verification
- `docs/UX_FLOWS.md` — End-to-end user journeys & loading/error/empty states

Do not contradict these documents without first identifying the conflict and asking the user.

---

## 3. General Rules
- Understand existing code before modifying it.
- Reuse existing UI components (`AdminTripsView`, `TripFormModal`, `BookingDetailModal`, `csvExport.ts`) when enabling V2–V5 phases instead of rewriting them.
- Persist all new data in SQLite via `server/` APIs — never add new `localStorage` persistence in `src/data/store.ts`.
- Enforce all validation, seat availability, and auth checks server-side.
- Keep secrets out of source files, prompts, logs, and Git.
- Avoid unnecessary dependencies when Node 24 built-ins suffice.
- Keep changes focused on the active phase; do not alter unrelated public landing page visuals.

---

## 4. Planning
Before implementing a non-trivial task:
1. Read the relevant `docs/` files (`ROADMAP.md`, `DATABASE.md`, `API.md`, `SECURITY.md`).
2. Inspect affected files in `server/` and `src/`.
3. Identify schema migrations, API endpoints, UI states, and tests required.
4. Confirm any unresolved decisions (e.g., email provider, storage target) before coding.

---

## 5. Implementation
- Build one coherent phase/feature at a time.
- Keep SQLite migrations idempotent so existing `northbound.sqlite` data is never broken.
- Declare all React hooks before any conditional early `return null`.
- Handle loading, empty, error, and disabled/in-flight states in every UI flow.

---

## 6. Validation
After implementation, always run and verify:
1. `npm run test:api` (automated integration suite)
2. `npm run build` (`tsc && tsc -p tsconfig.server.json && vite build`)
3. Check for unintended edits or 0-byte files.

---

## 7. Documentation
Whenever behavior, schema, or endpoints change, update the matching files in `docs/` and `openapi.yaml` in the same task so documentation stays aligned with the code.

---

## 8. Conflict Handling
If requirements or docs conflict, do not guess — highlight the conflict and ask for clarification.

---

## 9. Completion Criteria
A task is complete only when:
- [ ] Phase requirements and acceptance criteria are satisfied
- [ ] `npm run test:api` passes
- [ ] `npm run build` succeeds with zero TypeScript errors
- [ ] Security rules in `docs/SECURITY.md` are respected
- [ ] `docs/` and `openapi.yaml` reflect the implemented changes
