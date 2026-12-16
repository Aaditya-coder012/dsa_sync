const { parseUtcTimestamp, secondsBetween, toClistTimestamp } = require('../../src/utils/dateUtils');
const { formatInTimeZone, isValidTimeZone } = require('../../src/utils/timezoneUtils');
const { withRetry } = require('../../src/utils/retry');
const { createCipherBox } = require('../../src/utils/crypto');
const { deterministicEventId } = require('../../src/services/calendar/calendarService');
const { safeReturnPath } = require('../../src/services/auth/authService');

describe('dateUtils', () => {
  test('zone-less clist timestamps are UTC', () => {
    expect(parseUtcTimestamp('2026-12-12T14:35:00').toISOString()).toBe('2026-12-12T14:35:00.000Z');
  });
  test('explicit offsets are honoured', () => {
    expect(parseUtcTimestamp('2026-12-12T20:20:00+05:45').toISOString()).toBe('2026-12-12T14:35:00.000Z');
  });
  test('invalid input -> null', () => {
    for (const v of ['garbage', '', null, undefined, 12, '2026-13-45T00:00:00', '2026-12-12']) expect(parseUtcTimestamp(v)).toBeNull();
  });
  test('duration and clist format', () => {
    const a = new Date('2026-01-01T00:00:00Z'); const b = new Date('2026-01-01T02:30:00Z');
    expect(secondsBetween(a, b)).toBe(9000);
    expect(toClistTimestamp(b)).toBe('2026-01-01T02:30:00');
  });
});

describe('timezones (instant is preserved, display changes)', () => {
  const instant = new Date('2026-12-12T14:35:00Z');
  test('Asia/Kathmandu is +05:45', () => expect(formatInTimeZone(instant, 'Asia/Kathmandu', { timeZoneName: undefined, hour12: false })).toContain('20:20'));
  test('America/New_York in winter is UTC-5', () => expect(formatInTimeZone(instant, 'America/New_York', { hour12: false })).toContain('9:35'));
  test('DST: 2026-07-01T14:35Z is 10:35 in New York (UTC-4)', () => expect(formatInTimeZone(new Date('2026-07-01T14:35:00Z'), 'America/New_York', { hour12: false })).toContain('10:35'));
  test('DST day length: spring-forward day is 23h in New York', () => {
    const start = new Date('2026-03-08T05:00:00Z'); // local midnight (EST)
    const next = new Date('2026-03-09T04:00:00Z'); // local midnight (EDT)
    expect(secondsBetween(start, next) / 3600).toBe(23);
  });
  test('invalid zone falls back to UTC', () => {
    expect(isValidTimeZone('Mars/Base')).toBe(false);
    expect(formatInTimeZone(instant, 'Mars/Base')).toContain('UTC');
  });
});

describe('retry', () => {
  const sleep = async () => {};
  test('retries transient errors then succeeds', async () => {
    let n = 0;
    await expect(withRetry(async () => { if (++n < 3) throw new Error('x'); return 'ok'; }, { retries: 3, sleep })).resolves.toBe('ok');
    expect(n).toBe(3);
  });
  test('is bounded', async () => {
    let n = 0;
    await expect(withRetry(async () => { n++; throw new Error('x'); }, { retries: 2, sleep })).rejects.toThrow('x');
    expect(n).toBe(3);
  });
  test('does not retry when shouldRetry says no', async () => {
    let n = 0;
    await expect(withRetry(async () => { n++; throw new Error('x'); }, { retries: 5, sleep, shouldRetry: () => false })).rejects.toThrow();
    expect(n).toBe(1);
  });
});

describe('crypto + ids + redirects', () => {
  const box = createCipherBox('11'.repeat(32));
  test('encrypt/decrypt round trip, random IV, tamper detection', () => {
    const a = box.encrypt('refresh-token'); const b = box.encrypt('refresh-token');
    expect(a).not.toBe(b);
    expect(box.decrypt(a)).toBe('refresh-token');
    const parts = a.split(':'); parts[3] = Buffer.from('tampered').toString('base64');
    expect(() => box.decrypt(parts.join(':'))).toThrow();
  });
  test('deterministic google event id is stable and valid base32hex', () => {
    const id = deterministicEventId('u1', 'c1');
    expect(id).toBe(deterministicEventId('u1', 'c1'));
    expect(id).not.toBe(deterministicEventId('u1', 'c2'));
    expect(id).toMatch(/^[a-v0-9]{5,1024}$/);
  });
  test('safeReturnPath blocks open redirects', () => {
    expect(safeReturnPath('/contests/1')).toBe('/contests/1');
    for (const bad of ['https://evil.com', '//evil.com', '/\\evil', 'javascript:alert(1)', null, '/a://b']) expect(safeReturnPath(bad)).toBe('/dashboard');
  });
});
