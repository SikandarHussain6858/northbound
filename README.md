# Northbound by HBR

Full-stack group expedition booking platform and step-wise operations admin panel for curated northern Pakistan tours (Hunza, Skardu, Fairy Meadows, Kumrat, Deosai).

## Features

- **Public Expedition Storefront:** Browse published trips with itineraries, dates, PKR pricing, and real-time remaining seats (`GET /api/trips`).
- **Atomic Seat Reservation:** Per-trip booking form with custom questionnaire fields, server-side validation, `NB-YYYY-XXXX` booking references, and `BEGIN IMMEDIATE` SQLite transactions to prevent overbooking (`POST /api/bookings`).
- **Admin Operations Portal (`#/admin`):** Scrypt-hashed authentication with 24-hour Bearer sessions and a live Bookings Inbox to confirm, cancel, or re-open reservations with audit logging.
- **OpenAPI 3.1 Contract:** Documented REST API specification in [`openapi.yaml`](openapi.yaml).

## Tech Stack

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, Three.js, Lucide React
- **Backend:** Node.js, Express 5, TypeScript (`tsx`)
- **Database:** SQLite (`node:sqlite` with WAL mode and foreign keys enabled)

## Project Structure

```text
├── docs/                   # Source-of-truth specs (PRD, Architecture, DB, API, Roadmap)
├── openapi.yaml            # OpenAPI 3.1 REST API contract
├── server/                 # Express API server, SQLite schema, auth middleware, routes
├── scripts/                # Automated API integration test suites (v1–v5)
└── src/                    # React + TypeScript frontend (public storefront & #/admin)
```

## Quick Start

```bash
# Install dependencies
npm install

# Start Express API (:3001) and Vite frontend (:5173) together
npm run dev

# Type-check client & server and build production bundle
npm run build

# Run automated backend API integration tests
npm run test:api
```

## Documentation

- [Product Requirements (PRD)](docs/PRD.md)
- [System Architecture](docs/ARCHITECTURE.md)
- [Database Schema](docs/DATABASE.md)
- [API Documentation](docs/API.md) & [OpenAPI Spec](openapi.yaml)
- [Testing Guide](docs/TESTING.md)
