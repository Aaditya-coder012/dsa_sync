# DSA Sync

One place to discover every coding contest. One calendar to never miss one.

React + Vite + Tailwind client, Express + MongoDB server, Google OAuth + Google Calendar, contests from clist.by.

## Quick start (Windows PowerShell)

Prerequisites: Node.js 18.18+ (`node -v`), Git, MongoDB (Atlas free tier, or Docker Desktop).

```powershell
# 1. From the project root (dsa-sync\)
npm run install:all

# 2. Local MongoDB (skip if you use Atlas)
docker compose up -d

# 3. Server configuration
Copy-Item server\.env.example server\.env
notepad server\.env      # fill in the values, see docs\deployment.md

# 4. Run (two terminals, both from the project root)
npm run dev:server       # API on http://localhost:5000
npm run dev:client       # App on http://localhost:5173
```

Health check: open http://localhost:5000/health, expect `{"status":"ok","db":"connected",...}`.

## Tests

```powershell
npm test                          # server unit + API tests, client tests (no database needed)
npm run test:db --prefix server   # integration tests with an in-memory MongoDB
```

## Docs

`docs/architecture.md`, `database.md`, `api.md`, `authentication.md`, `calendar-sync.md`, `contest-adapters.md`, `deployment.md`, plus `PROJECT_PROGRESS.md`, `DECISIONS.md`, `KNOWN_ISSUES.md`.

## Environment variables

See `server/.env.example` (all documented) and `client/.env.example`. Never commit `.env` files.
