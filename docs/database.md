# Database

Relationships: `User 1 --< CalendarEvent >-- 1 Contest`.

## User
googleId (unique), name, email (lowercase, unique), avatar, followedPlatforms[] (default: all), autoSync (default false), calendar { connected, encryptedRefreshToken (select:false, AES-256-GCM), scopes, calendarId, reauthRequired, connectedAt }, createdAt, updatedAt.
Index: { autoSync, calendar.connected, followedPlatforms } for auto-sync eligibility.

## Contest
externalId (clist id), platform, title, url, startTime, endTime (UTC), duration (seconds, derived from the instants), status (`scheduled`|`cancelled`; upcoming/live/completed are derived at read time), lastUpdated (content change), createdAt, plus contentHash (change detection), lastSeenAt, missedRefreshCount, stale, cancelledAt.
Indexes: unique { platform, externalId }; { startTime }; { platform, startTime }; { status, startTime }; { endTime }.

## CalendarEvent
userId, contestId, googleEventId (deterministic), calendarId, syncedAt, status (pending|synced|error|reauth_required|deleted|cancelled), plus syncedHash, lastError, attempts.
Indexes: unique { userId, contestId } (duplicate prevention); { contestId, status }; { status, updatedAt } (recovery).

## JobState
Lock + health per job (`contest-refresh`, `calendar-recovery`).

Consistency: Google and MongoDB cannot share a transaction. The mapping is written as `pending` with the deterministic event id BEFORE calling Google; any retry re-uses that id (see calendar-sync.md).
