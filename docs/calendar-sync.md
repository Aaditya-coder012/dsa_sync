# Calendar synchronization

Single business path: `calendarSyncService.syncContestForUser` (manual, automatic and recovery all use it).

1. Check calendar connected and not `reauthRequired`.
2. Look up the mapping. If it is synced and `syncedHash` equals `contentHash:status`, return `unchanged` (no Google call).
3. Upsert the mapping as `pending` with a **deterministic Google event id** (`dsa` + sha256(userId:contestId)). Unique index {userId, contestId} blocks duplicates.
4. Call Google: insert (409 -> update/restore) or, if previously synced, update (404 -> insert).
5. Mark `synced` (or `cancelled`), store `syncedHash`.

Failure handling
- Google succeeded but the DB write failed: mapping stays `pending`; the retry reuses the same id, gets 409, updates, and marks synced. The recovery job (every 10 min) retries `pending`/`error` mappings up to 5 attempts.
- Revoked/expired token: user flagged `reauthRequired`, mapping `reauth_required`, API returns 403 `CALENDAR_REAUTH_REQUIRED`.
- Rate limits/5xx: bounded retries with backoff.

Automatic sync (after each refresh): for each new/changed contest, users with an existing mapping (any autoSync setting) get the update; users with `autoSync` on, a connected calendar and the platform followed get a new event.

Event: `<Platform>: <title>`, description with URL and "Added and kept up to date by DSA Sync", exact UTC start/end, popup reminder 60 minutes before.

Cancellation policy: the event is kept, retitled `[Cancelled] ...`, marked transparent; the mapping status becomes `cancelled`. `DELETE /api/calendar/event/:id` removes the Google event and sets mapping `deleted`; syncing again restores it.
