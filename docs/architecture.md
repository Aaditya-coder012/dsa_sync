# Architecture

```
clist.by -> ClistAdapter -> raw records -> Normalizer -> Validator -> Contest (MongoDB)
 -> Express REST API -> React dashboard
 refresh diff -> calendarSyncService -> calendarService -> Google Calendar
```

Layers (server): routes -> thin controllers -> services (business rules) -> models. External sources live in `adapters/`; Google Calendar code lives in `services/calendar/calendarService.js` only.

Key flows
- Refresh (every 30 min, node-cron): lock -> fetch -> normalize -> validate -> classify (insert/update/unchanged) -> bulk write -> reconcile -> record health -> propagate changes to calendars.
- Manual sync: POST /api/calendar/sync/:contestId -> `syncContestForUser`.
- Automatic sync: after a refresh, `propagateContestChanges` calls the same `syncContestForUser`.
- Time: all instants are UTC `Date`s; the client formats with `Intl` in the chosen timezone; countdowns use absolute instants plus the server clock offset.
- Client: same-origin `/api` (Vite proxy in dev, Vercel rewrite in production) so the session cookie and OAuth redirects stay first-party.
