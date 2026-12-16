const { normalizeRecord, normalizePlatform } = require('../../src/services/contest/contestNormalizationService');
const { validateContest } = require('../../src/validators/contestValidator');
const { classifyRecords } = require('../../src/services/contest/contestRefreshService');
const { buildFilter, resolvePlatforms } = require('../../src/services/contest/contestService');
const { deriveStatus } = require('../../src/constants/contestStatus');
const page = require('../fixtures/clistPage.json');
const ClistAdapter = require('../../src/adapters/clist/ClistAdapter');

const raw = (i) => ClistAdapter.extractRecord(page.objects[i]);

describe('normalization', () => {
  test('platform mapping from hosts', () => {
    expect(normalizePlatform('codeforces.com')).toBe('codeforces');
    expect(normalizePlatform('www.codechef.com')).toBe('codechef');
    expect(normalizePlatform('https://leetcode.com/contest')).toBe('leetcode');
    expect(normalizePlatform('atcoder.jp')).toBeNull();
    expect(normalizePlatform('notcodeforces.com')).toBeNull();
  });
  test('canonical contest with derived duration', () => {
    const { contest } = normalizeRecord(raw(0));
    expect(contest).toMatchObject({ externalId: '1001', platform: 'codeforces', duration: 7200 });
    expect(contest.startTime.toISOString()).toBe('2026-12-12T14:35:00.000Z');
    expect(contest.contentHash).toHaveLength(64);
  });
  test('missing end time falls back to duration', () => {
    const { contest } = normalizeRecord(raw(2));
    expect(contest.endTime.toISOString()).toBe('2026-12-16T17:00:00.000Z');
    expect(contest.duration).toBe(9000);
  });
  test('unsupported platform is skipped, malformed is an error', () => {
    expect(normalizeRecord(raw(3))).toEqual({ skipped: true, reason: 'unsupported_platform' });
    expect(normalizeRecord(raw(4)).error).toMatch(/invalid start/);
  });
  test('hash changes when time changes, not when unrelated', () => {
    const a = normalizeRecord(raw(0)).contest;
    const moved = normalizeRecord({ ...raw(0), start: '2026-12-12T15:35:00', end: '2026-12-12T17:35:00' }).contest;
    expect(moved.contentHash).not.toBe(a.contentHash);
    expect(normalizeRecord({ ...raw(0), duration: 1 }).contest.contentHash).toBe(a.contentHash);
  });
});

describe('validation', () => {
  const good = () => normalizeRecord(raw(0)).contest;
  test('accepts valid', () => expect(validateContest(good()).valid).toBe(true));
  test.each([
    ['bad url', { url: 'not a url' }], ['non-http url', { url: 'javascript:alert(1)' }], ['empty title', { title: '' }],
    ['end before start', { endTime: new Date('2020-01-01') }], ['bad platform', { platform: 'x' }], ['no id', { externalId: '' }],
  ])('rejects %s', (_, patch) => expect(validateContest({ ...good(), ...patch }).valid).toBe(false));
  test('broken fixture record never reaches validation', () => expect(normalizeRecord(raw(4)).contest).toBeUndefined());
});

describe('change detection', () => {
  const inc = normalizeRecord(raw(0)).contest;
  const key = `${inc.platform}:${inc.externalId}`;
  test('new', () => expect(classifyRecords(new Map(), [inc]).toInsert).toHaveLength(1));
  test('unchanged', () => expect(classifyRecords(new Map([[key, { ...inc, status: 'scheduled' }]]), [inc]).unchanged).toHaveLength(1));
  test('changed time -> update', () => {
    const r = classifyRecords(new Map([[key, { ...inc, contentHash: 'old', status: 'scheduled' }]]), [inc]);
    expect(r.toUpdate).toHaveLength(1);
  });
  test('reappearing cancelled contest is restored', () => {
    expect(classifyRecords(new Map([[key, { ...inc, status: 'cancelled' }]]), [inc]).toUpdate).toHaveLength(1);
  });
});

describe('contest query building', () => {
  const now = new Date('2026-12-12T00:00:00Z');
  test('status filters', () => {
    expect(buildFilter({ status: 'upcoming' }, now).startTime.$gt).toEqual(now);
    expect(buildFilter({ status: 'cancelled' }, now).status).toBe('cancelled');
    expect(buildFilter({ status: 'all' }, now)).toEqual({});
  });
  test('date range merges with status', () => {
    const f = buildFilter({ status: 'upcoming', from: '2026-12-13T00:00:00Z', to: '2026-12-14T00:00:00Z' }, now);
    expect(f.startTime).toMatchObject({ $gt: now, $gte: new Date('2026-12-13T00:00:00Z'), $lt: new Date('2026-12-14T00:00:00Z') });
  });
  test('search is regex-escaped (no injection)', () => {
    expect(buildFilter({ status: 'all', q: 'a.*(b' }, now).title.$regex).toBe('a\\.\\*\\(b');
  });
  test('platform resolution', () => {
    expect(resolvePlatforms(undefined, null)).toBeNull();
    expect(resolvePlatforms(undefined, { followedPlatforms: ['leetcode'] })).toEqual(['leetcode']);
    expect(resolvePlatforms('all', { followedPlatforms: ['leetcode'] })).toBeNull();
    expect(resolvePlatforms('codeforces,codechef', null)).toEqual(['codeforces', 'codechef']);
  });
  test('derived status', () => {
    const c = { status: 'scheduled', startTime: new Date('2026-12-12T01:00:00Z'), endTime: new Date('2026-12-12T03:00:00Z') };
    expect(deriveStatus(c, new Date('2026-12-12T00:00:00Z'))).toBe('upcoming');
    expect(deriveStatus(c, new Date('2026-12-12T02:00:00Z'))).toBe('live');
    expect(deriveStatus(c, new Date('2026-12-12T04:00:00Z'))).toBe('completed');
    expect(deriveStatus({ ...c, status: 'cancelled' }, now)).toBe('cancelled');
  });
});
