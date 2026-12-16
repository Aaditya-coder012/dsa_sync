# Contest adapters

clist.by is the only source in V1 (`server/src/adapters/clist/ClistAdapter.js`). Platform names (Codeforces, LeetCode, CodeChef) are metadata from clist resource hosts; there are no per-platform API clients.

## What is verified and what is not
Publicly observable (third-party scripts and clist's own issue tracker): an authenticated API with `username` + `api_key` (header `Authorization: ApiKey user:key` or query params), a contest endpoint returning an `objects` list with `id`, `event`, `href`, `resource`, `start`/`end` (UTC, no zone suffix) and `duration` (seconds), and filters such as `limit`, `offset`, `order_by`, `end__gt`, `start__lt`, `resource_id__in`.
NOT verified here: the exact v4 response (pagination `meta`), the precise filter names, rate limits and terms of use. Before relying on it:
1. Create a clist account, open https://clist.by/api/v4/doc/ and copy your API key.
2. Set `CLIST_USERNAME`, `CLIST_API_KEY` in `server/.env` (try `CLIST_AUTH_MODE=query` if header auth is rejected).
3. Run the server and check the log line "Contest refresh finished". Compare a real response with `server/tests/fixtures/clistPage.json` and update the fixture/adapter if they differ.
4. Optionally set `CLIST_RESOURCE_IDS` (look ids up via the resource endpoint) so only your three platforms are fetched.

Failure policy: any fetch failure keeps stored contests untouched and records `lastError`. Missing contests are only counted when a fetch was complete; they become `stale`, never silently cancelled (auto-cancel is off unless `STALE_AUTO_CANCEL=true`).
Adding a source: implement `ContestSourceAdapter.fetchContests` and return it from `adapters/index.js`.
