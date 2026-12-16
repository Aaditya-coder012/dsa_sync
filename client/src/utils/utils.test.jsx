import { describe, expect, test, vi, afterEach } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { renderHook, act } from '@testing-library/react';
import { render, screen } from '@testing-library/react';
import { dayRangeInZone, tzOffsetMs, isValidTimeZone } from './timezone.js';
import { formatCountdown, formatDuration, formatDateTime } from './dateFormatter.js';
import { canSync, isOnCalendar } from './contestHelpers.js';
import { computeRemaining, useCountdown } from '../hooks/useCountdown.js';
import { AuthContext } from '../context/AuthContext.jsx';
import SyncStatus from '../components/contest/SyncStatus.jsx';
import ContestCountdown from '../components/contest/ContestCountdown.jsx';
import ContestCard from '../components/contest/ContestCard.jsx';
import SettingsPage from '../pages/SettingsPage.jsx';

afterEach(() => vi.useRealTimers());

describe('timezone handling', () => {
  test('Kathmandu is UTC+5:45 and has no DST', () => expect(tzOffsetMs(new Date('2026-12-12T00:00:00Z'), 'Asia/Kathmandu') / 60000).toBe(345));
  test('a local day maps to the right UTC range', () => {
    expect(dayRangeInZone('2026-12-12', 'Asia/Kathmandu')).toEqual({ from: '2026-12-11T18:15:00.000Z', to: '2026-12-12T18:15:00.000Z' });
  });
  test('DST days are 23h / 25h long in New York', () => {
    const h = (a, b) => (Date.parse(b.to) - Date.parse(a.from)) / 3600000;
    const spring = dayRangeInZone('2026-03-08', 'America/New_York');
    const fall = dayRangeInZone('2026-11-01', 'America/New_York');
    expect((Date.parse(spring.to) - Date.parse(spring.from)) / 3600000).toBe(23);
    expect((Date.parse(fall.to) - Date.parse(fall.from)) / 3600000).toBe(25);
    expect(h(spring, spring)).toBe(23);
  });
  test('same instant, different display', () => {
    const iso = '2026-12-12T14:35:00.000Z';
    expect(formatDateTime(iso, 'UTC')).toContain('2:35 PM');
    expect(formatDateTime(iso, 'Asia/Kolkata')).toContain('8:05 PM');
    expect(formatDateTime(iso, 'America/Los_Angeles')).toContain('6:35 AM');
  });
  test('validates zone names', () => { expect(isValidTimeZone('Asia/Kathmandu')).toBe(true); expect(isValidTimeZone('Nope/Zone')).toBe(false); });
});

describe('formatting', () => {
  test('durations', () => { expect(formatDuration(7200)).toBe('2h'); expect(formatDuration(5400)).toBe('1h 30m'); expect(formatDuration(90000)).toBe('1d 1h'); expect(formatDuration(0)).toBe('0m'); });
  test('countdown', () => {
    expect(formatCountdown((5 * 3600 + 32 * 60) * 1000)).toBe('5h 32m');
    expect(formatCountdown(3 * 86400000 + 4 * 3600000)).toBe('3d 4h');
    expect(formatCountdown(45000)).toBe('45s');
    expect(formatCountdown(-5)).toBe('0s');
  });
  test('helpers', () => {
    expect(canSync({ status: 'upcoming' })).toBe(true);
    expect(canSync({ status: 'completed' })).toBe(false);
    expect(isOnCalendar({ status: 'synced' })).toBe(true);
    expect(isOnCalendar(null)).toBe(false);
  });
});

describe('countdown', () => {
  test('is derived from the absolute instant on every tick', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-12T12:00:00Z'));
    const { result } = renderHook(() => useCountdown('2026-12-12T12:00:10Z'));
    expect(result.current).toBe(10000);
    act(() => { vi.advanceTimersByTime(4000); });
    expect(result.current).toBe(6000);
    expect(computeRemaining('2026-12-12T12:00:10Z', Date.parse('2026-12-12T12:00:20Z'))).toBe(-10000);
  });
  test('renders for upcoming, hidden for completed', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-12T12:00:00Z'));
    const { rerender, container } = render(<ContestCountdown contest={{ status: 'upcoming', startTime: '2026-12-12T17:32:00Z', endTime: '2026-12-12T19:32:00Z' }} />);
    expect(screen.getByText('5h 32m')).toBeInTheDocument();
    rerender(<ContestCountdown contest={{ status: 'completed', startTime: '2026-12-12T01:00:00Z', endTime: '2026-12-12T02:00:00Z' }} />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe('SyncStatus', () => {
  test.each([[null, 'Not on your calendar'], [{ status: 'synced' }, 'On your calendar'], [{ status: 'error' }, 'Sync failed. Try again.'], [{ status: 'reauth_required' }, 'Reconnect Google Calendar']])('%j', (state, text) => {
    render(<SyncStatus state={state} />);
    expect(screen.getByText(text)).toBeInTheDocument();
  });
});

describe('UI state regression checks', () => {
  test('SettingsPage retains calendar callback notice after clearing query params', () => {
    const authValue = {
      user: { id: 'u1', name: 'Test', email: 't@e.co', followedPlatforms: ['codeforces'], autoSync: false, calendar: { connected: true, reauthRequired: false } },
      status: 'authenticated', setUser: vi.fn(), refresh: vi.fn(), login: vi.fn(), logout: vi.fn(),
    };
    render(
      <AuthContext.Provider value={authValue}>
        <MemoryRouter initialEntries={['/settings?calendar=connected']}>
          <Routes><Route path="/settings" element={<SettingsPage />} /></Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    );
    expect(screen.getByText('Google Calendar connected.')).toBeInTheDocument();
  });

  test('ContestCard updates syncState when contest prop refreshes', () => {
    const authValue = {
      user: { id: 'u1', name: 'Test', email: 't@e.co', followedPlatforms: ['codeforces'], autoSync: false, calendar: { connected: true, reauthRequired: false } },
      status: 'authenticated', setUser: vi.fn(), refresh: vi.fn(), login: vi.fn(), logout: vi.fn(),
    };
    const base = { id: 'c1', platform: 'codeforces', platformName: 'Codeforces', title: 'Round 1', url: 'https://codeforces.com/1', startTime: '2026-12-20T14:35:00Z', endTime: '2026-12-20T16:35:00Z', duration: 7200, status: 'upcoming', syncState: null };
    const { rerender } = render(<AuthContext.Provider value={authValue}><MemoryRouter><ul><ContestCard contest={base} /></ul></MemoryRouter></AuthContext.Provider>);
    expect(screen.getByText('Not on your calendar')).toBeInTheDocument();
    rerender(<AuthContext.Provider value={authValue}><MemoryRouter><ul><ContestCard contest={{ ...base, syncState: { status: 'synced' } }} /></ul></MemoryRouter></AuthContext.Provider>);
    expect(screen.getByText('On your calendar')).toBeInTheDocument();
  });
});
