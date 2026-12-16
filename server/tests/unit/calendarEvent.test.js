const { buildEventBody } = require('../../src/services/calendar/calendarEventService');
const { toCalendarError } = require('../../src/services/calendar/calendarService');

const contest = { _id: 'abc', platform: 'codeforces', title: 'Round 1', url: 'https://codeforces.com/contests/1', startTime: new Date('2026-12-12T14:35:00Z'), endTime: new Date('2026-12-12T16:35:00Z'), status: 'scheduled' };

describe('calendar event body', () => {
  test('contains title, platform, url, exact UTC instants and a one-hour reminder', () => {
    const b = buildEventBody(contest);
    expect(b.summary).toBe('Codeforces: Round 1');
    expect(b.description).toContain('https://codeforces.com/contests/1');
    expect(b.description).toContain('DSA Sync');
    expect(b.start).toEqual({ dateTime: '2026-12-12T14:35:00.000Z', timeZone: 'UTC' });
    expect(b.end.dateTime).toBe('2026-12-12T16:35:00.000Z');
    expect(b.reminders).toEqual({ useDefault: false, overrides: [{ method: 'popup', minutes: 60 }] });
    expect(b.status).toBe('confirmed');
  });
  test('cancelled contests are clearly marked but kept', () => {
    const b = buildEventBody({ ...contest, status: 'cancelled' });
    expect(b.summary).toMatch(/^\[Cancelled\]/);
    expect(b.description).toMatch(/CANCELLED/);
  });
});

describe('google error classification', () => {
  test.each([
    [{ message: 'invalid_grant' }, 'auth'], [{ code: 401 }, 'auth'], [{ code: 404 }, 'not_found'], [{ code: 410 }, 'not_found'],
    [{ code: 409 }, 'conflict'], [{ code: 429 }, 'rate_limit'], [{ code: 503 }, 'transient'], [{ code: 400 }, 'other'],
  ])('%j -> %s', (err, kind) => expect(toCalendarError(err).kind).toBe(kind));
  test('auth errors tell the user to reconnect', () => {
    const e = toCalendarError({ response: { data: { error: 'invalid_grant' } } });
    expect(e.code).toBe('CALENDAR_REAUTH_REQUIRED');
    expect(e.status).toBe(403);
  });
});
