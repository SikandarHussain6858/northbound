# Northbound by HBR — Agent Instructions

This repository uses the **`docs/`** folder as its single source of truth for product scope, design system, architecture, database schema, API contracts, security, testing, and phased roadmap.

Before implementing any feature or fix, read the relevant documents in `docs/`:
- **[docs/AGENTS.md](docs/AGENTS.md)** — Full operational rules, planning, validation, and completion criteria
- **[docs/ROADMAP.md](docs/ROADMAP.md)** — Phased implementation plan (V1 Live → V2 → V3 → V4 → V5)
- **[docs/PRD.md](docs/PRD.md)** — Product requirements, user stories, and non-goals
- **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)** — System architecture and dependency rules
- **[docs/DATABASE.md](docs/DATABASE.md)** — SQLite schema, conventions, and migration rules
- **[docs/API.md](docs/API.md)** & **[openapi.yaml](openapi.yaml)** — REST API contracts
- **[docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md)** — Visual language, colors, typography, and states
- **[docs/SECURITY.md](docs/SECURITY.md)** — Auth, PII protection, secrets, and upload rules
- **[docs/CODE_STYLE.md](docs/CODE_STYLE.md)** — TypeScript, React, and Express conventions
- **[docs/TESTING.md](docs/TESTING.md)** — Automated test commands (`npm run test:api`, `npm run build`)
- **[docs/UX_FLOWS.md](docs/UX_FLOWS.md)** — Critical end-to-end user journeys

## Quick Commands
- `npm run dev` — Start Express API (`:3001`) and Vite frontend (`:5173`) together
- `npm run test:api` — Run automated backend API integration tests
- `npm run build` — Type-check client + server and build production bundle
