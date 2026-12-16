# API

Envelope: success `{ "success": true, "data": {...}, "meta": {...} }`; failure `{ "success": false, "error": { "code", "message", "details?" } }`.
State-changing requests (POST/PUT/DELETE) must send `X-Requested-With: dsa-sync` and, if present, an `Origin` equal to `CLIENT_URL`. Cookie: `dsasync.sid` (HttpOnly).

| Method & URL | Auth | Notes |
|---|---|---|
| GET /api/auth/google?returnTo=/path | no | 302 to Google. 503 `GOOGLE_NOT_CONFIGURED` if unset |
| GET /api/auth/google/callback | no | validates state, 302 to `CLIENT_URL/auth/callback?next=...` or `?error=CODE` |
| POST /api/auth/logout | no | destroys session. 200 `{loggedOut:true}` |
| GET /api/auth/me | yes | `{user}`. 401 `UNAUTHENTICATED` |
| GET /api/contests | optional | query: `platform` (all\|followed\|csv ids), `status` (active\|upcoming\|live\|completed\|cancelled\|all), `from`,`to` (ISO UTC), `q`, `sort` (startTime\|-startTime), `page`, `limit` (<=100). `meta`: total, page, totalPages, serverTime, sourceHealth. 400 `VALIDATION_ERROR` |
| GET /api/contests/:id | optional | 400 invalid id, 404 |
| GET /api/platforms | no | `{platforms:[{id,name}]}` |
| PUT /api/users/platforms | yes | body `{platforms?: string[], autoSync?: boolean}` (at least one). 400 on unknown platform |
| GET /api/calendar/connect | yes | 302 to Google (calendar.events scope, offline) |
| GET /api/calendar/callback | yes (session) | always 302 to `CLIENT_URL/settings?calendar=connected\|denied\|scope_missing\|no_refresh_token\|invalid_state\|error` |
| POST /api/calendar/sync/:contestId | yes | 201 created, 200 updated/unchanged. 403 `CALENDAR_NOT_CONNECTED`/`CALENDAR_REAUTH_REQUIRED`, 404, 409 `CONTEST_ENDED`, 502 `CALENDAR_SYNC_FAILED` |
| DELETE /api/calendar/event/:contestId | yes | deletes the Google event and marks the mapping `deleted`. 200 `{removed}` (idempotent) |

Example
```
GET /api/contests?platform=codeforces&status=upcoming&limit=1
-> { "success": true, "data": { "contests": [ { "id": "...", "platform": "codeforces", "platformName": "Codeforces",
     "title": "...", "url": "https://...", "startTime": "2026-12-12T14:35:00.000Z", "endTime": "...", "duration": 7200,
     "status": "upcoming", "stale": false, "syncState": null } ] },
     "meta": { "total": 1, "page": 1, "limit": 1, "totalPages": 1, "serverTime": "...", "sourceHealth": { "lastSuccessAt": "...", "stale": false } } }
```
Other status codes: 400 validation, 401 unauthenticated, 403 CSRF, 429 rate limited, 500 generic (no internals leaked).
