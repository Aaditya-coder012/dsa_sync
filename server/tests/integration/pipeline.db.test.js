// Needs a MongoDB. Uses mongodb-memory-server (downloads a mongod binary on first run).
// Run with: npm run test:db
process.env.NODE_ENV = 'test';
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const Contest = require('../../src/models/Contest');
const User = require('../../src/models/User');
const CalendarEvent = require('../../src/models/CalendarEvent');
const JobState = require('../../src/models/JobState');
const { refreshContests } = require('../../src/services/contest/contestRefreshService');
const { syncContestForUser, removeContestFromCalendar, propagateContestChanges, recoverPendingSyncs } = require('../../src/services/calendar/calendarSyncService');
const { listContests } = require('../../src/services/contest/contestService');
const { CalendarError } = require('../../src/services/calendar/calendarService');
const { encrypt } = require('../../src/utils/crypto');
const { withLock } = require('../../src/jobs/lock');
const { SourceError } = require('../../src/adapters/ContestSourceAdapter');

let mongod;
beforeAll(async () => { mongod = await MongoMemoryServer.create(); await mongoose.connect(mongod.getUri()); await Promise.all([Contest.init(), CalendarEvent.init(), User.init()]); }, 300000);
afterAll(async () => { await mongoose.disconnect(); if (mongod) await mongod.stop(); });
beforeEach(async () => { await Promise.all([Contest, User, CalendarEvent, JobState].map((m) => m.deleteMany({}))); });

const NOW = new Date('2026-12-10T00:00:00Z');
const rec = (id, over = {}) => ({ sourceId: String(id), resourceHost: 'codeforces.com', title: `Round ${id}`, url: `https://codeforces.com/contests/${id}`, start: '2026-12-12T14:35:00', end: '2026-12-12T16:35:00', duration: 7200, ...over });
const adapterReturning = (records, complete = true) => ({ name: 't', fetchContests: async () => ({ records, rejected: 0, complete, window: { endAfter: NOW, startBefore: new Date('2027-02-01T00:00:00Z') } }) });
const failingAdapter = { name: 't', fetchContests: async () => { throw new SourceError('down'); } };

describe('refresh pipeline', () => {
  test('is idempotent: same data twice converges to the same state', async () => {
    const a = adapterReturning([rec(1), rec(2)]);
    await refreshContests({ adapter: a, now: NOW });
    const s2 = await refreshContests({ adapter: a, now: new Date(NOW.getTime() + 1800000) });
    expect(await Contest.countDocuments()).toBe(2);
    expect(s2).toMatchObject({ inserted: 0, updated: 0, unchanged: 2, ok: true });
  });
  test('detects a changed start time and reports it', async () => {
    await refreshContests({ adapter: adapterReturning([rec(1)]), now: NOW });
    const changes = jest.fn();
    await refreshContests({ adapter: adapterReturning([rec(1, { start: '2026-12-12T15:35:00', end: '2026-12-12T17:35:00' })]), now: NOW, onChanges: changes });
    expect((await Contest.findOne()).startTime.toISOString()).toBe('2026-12-12T15:35:00.000Z');
    expect(changes).toHaveBeenCalledTimes(1);
  });
  test('source failure preserves last-known-good data and records the error', async () => {
    await refreshContests({ adapter: adapterReturning([rec(1)]), now: NOW });
    const s = await refreshContests({ adapter: failingAdapter, now: NOW });
    expect(s.ok).toBe(false);
    expect(await Contest.countDocuments({ status: 'scheduled' })).toBe(1);
    expect((await JobState.findById('contest-refresh')).lastError).toMatch(/down/);
  });
  test('malformed records are rejected individually', async () => {
    const s = await refreshContests({ adapter: adapterReturning([rec(1), rec(2, { start: 'garbage' }), rec(3, { url: 'nope' })]), now: NOW });
    expect(s.inserted).toBe(1);
    expect(s.rejected).toBe(2);
  });
  test('incomplete or empty fetches never mark anything missing', async () => {
    await refreshContests({ adapter: adapterReturning([rec(1), rec(2)]), now: NOW });
    await refreshContests({ adapter: adapterReturning([rec(1)], false), now: new Date(NOW.getTime() + 1000) });
    await refreshContests({ adapter: adapterReturning([]), now: new Date(NOW.getTime() + 2000) });
    expect((await Contest.findOne({ externalId: '2' })).missedRefreshCount).toBe(0);
  });
  test('complete fetch missing a contest flags it stale after N misses, never cancels by default', async () => {
    await refreshContests({ adapter: adapterReturning([rec(1), rec(2)]), now: NOW });
    let lastStats;
    for (let i = 1; i <= 4; i++) lastStats = await refreshContests({ adapter: adapterReturning([rec(1)]), now: new Date(NOW.getTime() + i * 1800000) });
    const c = await Contest.findOne({ externalId: '2' });
    expect(c.stale).toBe(true);
    expect(c.status).toBe('scheduled');
    expect(lastStats.markedStale).toBe(0); // already stale on miss #3; miss #4 must not recount it
  });
  test('listing filters by platform/status/search', async () => {
    await refreshContests({ adapter: adapterReturning([rec(1), rec(2, { resourceHost: 'leetcode.com', title: 'Weekly 500' })]), now: NOW });
    const r = await listContests({ status: 'upcoming', platform: 'leetcode', page: 1, limit: 20, sort: 'startTime', q: 'weekly' }, null, NOW);
    expect(r.items.map((c) => c.title)).toEqual(['Weekly 500']);
    expect(r.items[0].status).toBe('upcoming');
  });
});

describe('calendar sync', () => {
  const fakeCalendar = () => {
    const events = new Map();
    const err = (kind) => Object.assign(new CalendarError(kind, kind), {});
    return {
      events,
      insert: jest.fn(async ({ requestBody }) => { if (events.has(requestBody.id)) throw err('conflict'); events.set(requestBody.id, requestBody); }),
      update: jest.fn(async ({ eventId, requestBody }) => { if (!events.has(eventId)) throw err('not_found'); events.set(eventId, { ...requestBody, id: eventId }); }),
      remove: jest.fn(async ({ eventId }) => { if (!events.delete(eventId)) throw err('not_found'); }),
    };
  };
  const setup = async (userOver = {}) => {
    await refreshContests({ adapter: adapterReturning([rec(1)]), now: NOW });
    const contest = await Contest.findOne();
    const user = await User.create({ googleId: 'g1', email: 'a@b.co', name: 'A', calendar: { connected: true, encryptedRefreshToken: encrypt('rt') }, ...userOver });
    return { contest, user };
  };

  test('creates once; a second sync returns the existing event (no duplicate)', async () => {
    const { contest, user } = await setup();
    const cal = fakeCalendar();
    expect((await syncContestForUser({ user, contest, calendar: cal })).action).toBe('created');
    expect((await syncContestForUser({ user, contest, calendar: cal })).action).toBe('unchanged');
    expect(cal.insert).toHaveBeenCalledTimes(1);
    expect(await CalendarEvent.countDocuments()).toBe(1);
  });
  test('contest change updates the same event', async () => {
    const { contest, user } = await setup();
    const cal = fakeCalendar();
    await syncContestForUser({ user, contest, calendar: cal });
    await refreshContests({ adapter: adapterReturning([rec(1, { start: '2026-12-12T15:35:00', end: '2026-12-12T17:35:00' })]), now: NOW });
    const changed = await Contest.findOne();
    expect((await syncContestForUser({ user, contest: changed, calendar: cal })).action).toBe('updated');
    expect([...cal.events.values()][0].start.dateTime).toBe('2026-12-12T15:35:00.000Z');
    expect(cal.events.size).toBe(1);
  });
  test('recovers when Google succeeded but the DB write was lost (no second event)', async () => {
    const { contest, user } = await setup();
    const cal = fakeCalendar();
    await syncContestForUser({ user, contest, calendar: cal });
    await CalendarEvent.updateMany({}, { $set: { status: 'pending', syncedHash: null } }); // simulate lost update
    const r = await syncContestForUser({ user, contest, calendar: cal });
    expect(r.action).toBe('restored');
    expect(cal.events.size).toBe(1);
  });
  test('revoked authorization flags the user and returns a recoverable error', async () => {
    const { contest, user } = await setup();
    const cal = { insert: async () => { throw new CalendarError('auth', 'revoked', { status: 403, code: 'CALENDAR_REAUTH_REQUIRED' }); } };
    await expect(syncContestForUser({ user, contest, calendar: cal })).rejects.toMatchObject({ code: 'CALENDAR_REAUTH_REQUIRED' });
    expect((await User.findById(user._id)).calendar.reauthRequired).toBe(true);
    expect((await CalendarEvent.findOne()).status).toBe('reauth_required');
  });
  test('removal deletes the event, keeps the mapping, and re-sync restores it', async () => {
    const { contest, user } = await setup();
    const cal = fakeCalendar();
    await syncContestForUser({ user, contest, calendar: cal });
    expect((await removeContestFromCalendar({ user, contestId: contest._id, calendar: cal })).removed).toBe(true);
    expect(cal.events.size).toBe(0);
    expect((await syncContestForUser({ user, contest, calendar: cal })).action).toBe('created');
    expect(await CalendarEvent.countDocuments()).toBe(1);
  });
  test('auto-sync only for followed platform + autoSync + connected users; cancellation marks the event', async () => {
    const { contest } = await setup({ autoSync: true, followedPlatforms: ['codeforces'] });
    await User.create({ googleId: 'g2', email: 'c@d.co', name: 'B', autoSync: false, calendar: { connected: true, encryptedRefreshToken: encrypt('rt') } });
    await User.create({ googleId: 'g3', email: 'e@f.co', name: 'C', autoSync: true, followedPlatforms: ['leetcode'], calendar: { connected: true, encryptedRefreshToken: encrypt('rt') } });
    const cal = fakeCalendar();
    const stats = await propagateContestChanges({ changedIds: [contest._id], now: NOW, calendarFactory: async () => cal });
    expect(stats).toMatchObject({ attempted: 1, created: 1 });

    await Contest.updateOne({ _id: contest._id }, { $set: { status: 'cancelled' } });
    await propagateContestChanges({ cancelledIds: [contest._id], now: NOW, calendarFactory: async () => cal });
    expect([...cal.events.values()][0].summary).toMatch(/^\[Cancelled\]/);
    expect((await CalendarEvent.findOne()).status).toBe('cancelled');
  });
  test('unique mapping index rejects duplicates', async () => {
    const { contest, user } = await setup();
    await CalendarEvent.create({ userId: user._id, contestId: contest._id, googleEventId: 'a' });
    await expect(CalendarEvent.create({ userId: user._id, contestId: contest._id, googleEventId: 'b' })).rejects.toMatchObject({ code: 11000 });
  });
  test('recoverPendingSyncs retires ended contests instead of leaving them pending forever', async () => {
    const { contest, user } = await setup();
    await CalendarEvent.create({ userId: user._id, contestId: contest._id, googleEventId: 'dsa1' });
    const afterEnd = new Date(Math.max(Date.now(), contest.endTime.getTime()) + 86400000);
    await recoverPendingSyncs({ now: afterEnd, olderThanMs: 0 });
    const row = await CalendarEvent.findOne();
    expect(row.status).toBe('error');
    expect(row.attempts).toBe(5);
  });
});

describe('job lock', () => {
  test('second runner is skipped while the first holds the lock', async () => {
    let inner;
    const outer = await withLock('x', 60000, async () => { inner = await withLock('x', 60000, async () => 'nested'); return 'outer'; });
    expect(outer.result).toBe('outer');
    expect(inner.skipped).toBe(true);
  });
});
