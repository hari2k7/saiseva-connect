<div align="center">

<img src="public/icon-192.png" alt="SaiSeva Connect logo" width="96" />

# SaiSeva Connect

**Activity reporting and management platform for a non-profit service organisation**

Built for the Sri Sathya Sai Seva Organisations, Coimbatore District: 25 local units (Samithis) record their spiritual, education and service activities, and the district office turns them into official reports.

![Next.js](https://img.shields.io/badge/Next.js_14-000000?logo=nextdotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL_17-4169E1?logo=postgresql&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-06B6D4?logo=tailwindcss&logoColor=white)
![Vercel](https://img.shields.io/badge/Vercel-000000?logo=vercel&logoColor=white)
![PWA](https://img.shields.io/badge/PWA-offline_ready-5A0FC8?logo=pwa&logoColor=white)

</div>

---

## Overview

Before SaiSeva Connect, activity reports were collected on paper and in chat messages, then retyped into spreadsheets at the end of every quarter. The app replaces that with a phone-friendly web app that:

- lets each Samithi convenor log an activity in under a minute, **even without internet**
- gives the district office a live dashboard, calendar and searchable activity list
- builds the **official PDF report** and an **Excel export** for any date range in one click
- runs in production on free-tier infrastructure, with daily encrypted backups and health checks

The app is live for the district and holds real organisation data, so no public demo is linked here.

## Features

### For Samithi convenors
- **Activity form** with wing → category → activity type, beneficiary counts, location, remarks and extra fields per activity type (for example, the number of patients at an eye camp)
- **Up to 3 photos per activity**, compressed on the phone and uploaded straight to cloud storage
- **Works offline:** entries are queued in IndexedDB and synced automatically when the connection returns, with a duplicate guard so nothing is saved twice
- **Activity history** with filters (dates, status, wing, category, type) and paging
- **Drafts** stay private to the Samithi; submitted activities can still be corrected, and every change is recorded in an audit trail

### For the district office (operators)
- **Dashboard** with financial-year counts (April–March) by wing and Samithi
- **Calendar** and **activity list** across all Samithis, with full activity details and change history
- **Report Builder:** filter by period (financial-year quarters, last year, custom range), Samithi, wing or category, then download the **Official PDF** or an **Excel** file with clickable photo links
- **Settings:** update convenor details and reset Samithi passwords

### For administrators
- **Data-driven taxonomy:** add, rename or remove categories, activity types and custom fields from the UI, with no code change. Items already used by past activities are hidden rather than deleted, so history and reports never break.

## Tech stack

| Layer | Technology |
|---|---|
| Framework | Next.js 14 (App Router, React Server Components, Server Actions, Edge middleware) |
| Language | TypeScript |
| UI | Tailwind CSS, Recharts |
| Database | PostgreSQL 17 on Supabase, accessed with the raw `pg` driver (parameterised SQL, no ORM) |
| Auth | bcrypt password hashes, HS256 JWT session cookie (`jose`) with server-side revocation |
| Files | Cloudinary (private assets, signed upload tickets and signed view links) |
| Reports | `@react-pdf/renderer` for PDF, `exceljs` for Excel |
| Offline | Service worker, IndexedDB (`idb`), Web Locks API |
| Hosting | Vercel (Mumbai region, next to the database) |
| Ops | GitHub Actions: daily encrypted backups and daily health checks |

## Architecture

```mermaid
flowchart LR
    subgraph Phone["Convenor's phone (PWA)"]
        UI[Next.js pages]
        SW[Service worker]
        IDB[(IndexedDB<br/>offline queue)]
    end

    subgraph Vercel["Vercel (bom1)"]
        MW[Edge middleware<br/>JWT check]
        SA[Server Actions<br/>and API routes]
    end

    DB[(Supabase Postgres<br/>ap-south-1)]
    CLD[(Cloudinary<br/>private photos)]
    GHA[GitHub Actions<br/>backup and health check]

    UI --> MW --> SA --> DB
    SW -. offline .-> IDB -. sync when online .-> SA
    UI -- signed upload --> CLD
    SA -- signed links --> CLD
    GHA --> DB
    GHA --> CLD
```

## Engineering highlights

- **Offline-first data entry.** The activity form is cached by the service worker and served when the phone has no signal. Entries wait in IndexedDB and sync later. A `navigator.locks` lock stops two tabs from syncing at once, and every entry carries a `client_ref` so the database uses `ON CONFLICT DO NOTHING` to ignore repeated syncs.
- **One validation path.** Online saves and offline syncs go through a single parser (`src/lib/activity-input.ts`): counts in range, real dates not in the future, and wing, category and type that belong together.
- **Secure, revocable sessions.** The cookie holds only a user ID and a token version. The user is re-read from the database on every request, so a password reset signs that user out everywhere.
- **Secure photo uploads.** The server signs an upload ticket limited to one folder for one Samithi and one activity, and only photos from that folder can be attached. Photos are private and shown through short-lived signed links.
- **Taxonomy as data.** Wings, categories, activity types and custom fields are database rows, and per-type values are stored in a JSONB column. The organisation can change its reporting structure without a deployment.
- **Full audit trail.** Every edit to a submitted activity records the field, old value and new value, and past activities keep the convenor name that was saved at the time.
- **Correct dates in India.** All date logic uses IST `YYYY-MM-DD` strings and an April–March financial year (`src/lib/fiscal.ts`), avoiding UTC off-by-one errors between the server and the phone.
- **Fast, bounded reports.** The PDF renderer was restructured (one page element per chunk of activities), which made it about 13x faster. Lists that grow forever are paged or capped.
- **Production operations on a free tier.** Separate TEST and PRODUCTION environments, Row Level Security on every table, and daily jobs that back up, encrypt and validate the database, keep it from pausing, and alert on database size, storage use, app errors and site uptime. A full restore has been tested end to end.

## Project structure

```
src/
├── app/
│   ├── page.tsx              # Login
│   ├── dashboard/            # Convenor home
│   ├── activities/           # Activity form, history, details
│   ├── operator/             # District dashboard, calendar, Samithis, reports, settings
│   ├── admin/                # Admin area
│   ├── api/                  # Offline sync, PDF report, client error logging
│   └── actions.ts            # Server actions (login, save, delete)
├── components/               # Shared UI (activity details, offline sync, top bar)
├── lib/                      # auth, db pool, validation, photos, fiscal year, formatting
└── middleware.ts             # Edge JWT check
database/
├── schema.sql                # Full schema
├── seed_data.sql             # Wings, categories, Samithis
└── migrations/               # Additive, re-runnable SQL migrations
scripts/                      # Backup, health check, password and photo maintenance
.github/workflows/            # Daily backup and health check
public/sw.js                  # Service worker (offline support)
```

## Getting started

### Prerequisites
- Node.js 20 or later
- A PostgreSQL 17 database (a free Supabase project works)
- A Cloudinary account (free tier), for photo uploads

### Setup

```bash
git clone https://github.com/hari2k7/saiseva-connect.git
cd saiseva-connect
npm install
```

Create a `.env` file in the project root:

| Variable | Description |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string (Supabase session pooler, port 5432) |
| `SESSION_SECRET` | At least 32 random characters, used to sign session cookies |
| `CLOUDINARY_CLOUD_NAME` | Cloudinary cloud name |
| `CLOUDINARY_API_KEY` | Cloudinary API key |
| `CLOUDINARY_API_SECRET` | Cloudinary API secret |

Create the tables and starting data, then set login passwords:

```bash
npm run db:setup
node scripts/set-passwords.mjs --generate
```

Run the app:

```bash
npm run dev
```

Open http://localhost:3000.

### Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the development server |
| `npm run build` | Production build with type checking |
| `npm run start` | Serve the production build |
| `npm run db:setup` | Create the schema and load seed data |

## Operations

| Job | Schedule | What it does |
|---|---|---|
| [Database backup](.github/workflows/db-backup.yml) | Daily, 02:00 IST | `pg_dump`, validate, encrypt with GPG AES-256, keep for 30 days |
| [Health check](.github/workflows/health-check.yml) | Daily, 09:00 IST | Keep the database awake, check database and photo storage use, report app errors, check the site is up |

A failed job sends an email alert through GitHub. The restore procedure is in [docs/BACKUP_RESTORE.md](docs/BACKUP_RESTORE.md).

## Author

Developed by [hari2k7](https://github.com/hari2k7).

Built as volunteer work for the Sri Sathya Sai Seva Organisations.
