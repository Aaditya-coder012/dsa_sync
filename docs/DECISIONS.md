# Decisions

| ID | Date | Decision | Why / alternatives |
|---|---|---|---|
| D-001 | 2026-12-11 | JavaScript (CommonJS server, ESM client), no TypeScript | Mandated stack |
| D-002 | 2026-12-11 | clist.by is the only source, behind `ClistAdapter` | Architecture doc; adapter boundary keeps swapping cheap |
| D-003 | 2026-12-11 | Contest `status` stored as scheduled/cancelled; upcoming/live/completed derived at read time | Avoids stale statuses between refreshes |
| D-004 | 2026-12-11 | `autoSync` default false | Writing to a calendar should be opt-in |
| D-005 | 2026-12-11 | Server-side sessions in MongoDB (connect-mongo), not JWT | Revocable, tokens stay server-side |
| D-006 | 2026-12-11 | Same-origin `/api` via Vite proxy / Vercel rewrite | Avoids cross-site cookie problems; OAuth redirect URIs on the client origin |
| D-007 | 2026-12-11 | Deterministic Google event ids | Retry after partial failure cannot create duplicates |
| D-008 | 2026-12-11 | Cancelled contest: keep event, mark `[Cancelled]`; DELETE endpoint removes event and marks mapping `deleted` | Never silently delete a user's calendar entry |
| D-009 | 2026-12-11 | Missing contests become `stale`; auto-cancel optional and off | clist cancellation signalling unverified |
| D-010 | 2026-12-11 | Own small logger, sanitizer and CSRF header check instead of extra packages; Express 4 | Fewer dependencies; Express 5 conflicts with common sanitizers |
| D-011 | 2026-12-11 | Vitest for the client, Jest + Supertest for the server, mongodb-memory-server for DB tests | Vitest fits Vite |
| D-012 | 2026-12-11 | `shared/` folder not created | Nothing genuinely shared (client keeps a small constants copy) |
| D-013 | 2026-12-11 | DELETE /api/calendar/event returns 200 `{removed}` | Consistent response envelope |
| D-014 | 2026-12-11 | Tailwind v3.4 | Stable config-based setup |
