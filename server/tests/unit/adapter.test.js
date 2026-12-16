const ClistAdapter = require('../../src/adapters/clist/ClistAdapter');
const { SourceError } = require('../../src/adapters/ContestSourceAdapter');
const page = require('../fixtures/clistPage.json');

const sleep = async () => {};
const jsonRes = (body, status = 200, headers = {}) => ({ ok: status >= 200 && status < 300, status, headers: { get: (k) => headers[k.toLowerCase()] }, json: async () => body });
const make = (fetchImpl, extra = {}) => new ClistAdapter({ username: 'u', apiKey: 'k', fetchImpl, sleep, pageSize: 100, retries: 2, ...extra });

describe('ClistAdapter', () => {
  test('parses a valid page, drops duplicates and unusable records', async () => {
    const adapter = make(async () => jsonRes(page));
    const out = await adapter.fetchContests({ endAfter: new Date('2026-12-10T00:00:00Z') });
    expect(out.complete).toBe(true);
    expect(out.records.map((r) => r.sourceId)).toEqual(['1001', '1002', '1003', '1004', '1005']);
    expect(out.rejected).toBe(2); // non-object + missing id
    expect(out.records[0]).toMatchObject({ resourceHost: 'codeforces.com', title: 'Codeforces Round 999 (Div. 2)', duration: 7200 });
  });

  test('sends credentials in the header (not the URL) and a UTC window', async () => {
    const spy = jest.fn(async () => jsonRes({ objects: [] }));
    await make(spy).fetchContests({ endAfter: new Date('2026-12-10T00:00:00Z') });
    const [url, init] = spy.mock.calls[0];
    expect(init.headers.Authorization).toBe('ApiKey u:k');
    expect(url).not.toContain('api_key');
    expect(url).toContain('end__gt=2026-12-10T00%3A00%3A00');
  });

  test('paginates until a short page', async () => {
    const full = Array.from({ length: 2 }, (_, i) => ({ id: i + 1, event: 'e', href: 'https://codeforces.com/x', resource: { name: 'codeforces.com' }, start: '2026-12-12T00:00:00', end: '2026-12-12T01:00:00' }));
    const calls = [];
    const adapter = make(async (url) => { const off = Number(new URL(url).searchParams.get('offset')); calls.push(off); return jsonRes({ objects: off === 0 ? full : [{ ...full[0], id: 3 }] }); }, { pageSize: 2 });
    const out = await adapter.fetchContests();
    expect(calls).toEqual([0, 2]);
    expect(out.records).toHaveLength(3);
    expect(out.complete).toBe(true);
  });

  test('marks results incomplete when maxPages is hit', async () => {
    const rec = (id) => ({ id, event: 'e', href: 'https://codeforces.com/x', resource: { name: 'codeforces.com' }, start: '2026-12-12T00:00:00', end: '2026-12-12T01:00:00' });
    let id = 0;
    const adapter = make(async () => jsonRes({ objects: [rec(++id), rec(++id)] }), { pageSize: 2, maxPages: 2 });
    expect((await adapter.fetchContests()).complete).toBe(false);
  });

  test('retries 5xx/429 then succeeds; honours bounded retries', async () => {
    let n = 0;
    const adapter = make(async () => (++n < 3 ? jsonRes({}, n === 1 ? 503 : 429, { 'retry-after': '1' }) : jsonRes({ objects: [] })));
    await expect(adapter.fetchContests()).resolves.toMatchObject({ complete: true });
    expect(n).toBe(3);
    const failing = make(async () => jsonRes({}, 500));
    await expect(failing.fetchContests()).rejects.toBeInstanceOf(SourceError);
  });

  test('does not retry auth failures', async () => {
    const spy = jest.fn(async () => jsonRes({}, 401));
    await expect(make(spy).fetchContests()).rejects.toMatchObject({ status: 401, retryable: false });
    expect(spy).toHaveBeenCalledTimes(1);
  });

  test('network failure and unexpected shape are SourceErrors', async () => {
    await expect(make(async () => { throw new Error('boom'); }, { retries: 0 }).fetchContests()).rejects.toBeInstanceOf(SourceError);
    await expect(make(async () => jsonRes({ nope: true })).fetchContests()).rejects.toThrow(/unexpected shape/);
  });

  test('missing credentials are reported, not fabricated', async () => {
    await expect(new ClistAdapter({ username: '', apiKey: '', fetchImpl: jest.fn() }).fetchContests()).rejects.toThrow(/credentials/);
  });

  test('meta.total_count: null does not stop pagination early', async () => {
    const rec = (id) => ({ id, event: 'e', href: 'https://codeforces.com/x', resource: { name: 'codeforces.com' }, start: '2026-12-12T00:00:00', end: '2026-12-12T01:00:00' });
    const calls = [];
    const adapter = make(async (url) => {
      const off = Number(new URL(url).searchParams.get('offset'));
      calls.push(off);
      return jsonRes({ meta: { total_count: null }, objects: off === 0 ? [rec(1), rec(2)] : [rec(3)] });
    }, { pageSize: 2 });
    const out = await adapter.fetchContests();
    expect(calls).toEqual([0, 2]);
    expect(out.records).toHaveLength(3);
  });

  test('extractRecord falls back to host when resource is a relative URI', () => {
    const rec = ClistAdapter.extractRecord({ id: 9, event: 'R', href: 'https://codeforces.com/9', resource: '/api/v4/resource/1/', host: 'codeforces.com', start: '2026-12-12T00:00:00', end: '2026-12-12T01:00:00' });
    expect(rec.resourceHost).toBe('codeforces.com');
  });
});
