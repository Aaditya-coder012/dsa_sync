# Known issues

| ID | Description | Status | Next action |
|---|---|---|---|
| KI-001 | clist.by v4 contract (auth style, filter names, pagination meta, rate limits, terms) not verified against live docs/real key | OPEN | Follow docs/contest-adapters.md; adjust adapter + fixture |
| KI-002 | `npm run test:db` (refresh pipeline, calendar sync, job lock against MongoDB) written but NOT executed in the authoring sandbox (no mongod / download blocked) | OPEN | Run `npm run test:db --prefix server` on your machine; report failures |
| KI-003 | Google OAuth and Calendar flows never exercised against real Google | OPEN | Manual test with your credentials (docs/authentication.md) |
| KI-004 | No explicit cancellation signal known from clist; cancelled contests are only detected via the optional missing-contest policy | OPEN | Check real data; extend normalizer if clist exposes one |
| KI-005 | No end-to-end browser tests; no load test of the 500 ms target | OPEN | Measure `GET /api/contests` on deployed data |
| KI-006 | Google "Testing" consent mode limits users and expires refresh tokens after 7 days | OPEN | Publish/verify the app for real users |
| KI-007 | Client displays user timezone from localStorage (not stored on the server) | ACCEPTED | - |
