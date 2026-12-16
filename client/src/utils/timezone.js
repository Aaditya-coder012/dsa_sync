const KEY = 'dsa-sync.timezone';
const listeners = new Set();

export const browserTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
export function isValidTimeZone(tz) {
  try { new Intl.DateTimeFormat('en-US', { timeZone: tz }); return true; } catch { return false; }
}
export function getTimeZone() {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved && isValidTimeZone(saved)) return saved;
  } catch { /* storage unavailable */ }
  return browserTimeZone();
}
export function setTimeZone(tz) {
  if (!isValidTimeZone(tz)) return;
  try { localStorage.setItem(KEY, tz); } catch { /* ignore */ }
  listeners.forEach((l) => l());
}
export const subscribeTimeZone = (l) => { listeners.add(l); return () => listeners.delete(l); };
export const listTimeZones = () => (Intl.supportedValuesOf ? Intl.supportedValuesOf('timeZone') : [browserTimeZone(), 'UTC']);

// Offset of `tz` from UTC at an instant, resolved by Intl (handles DST). Never hand-added.
export function tzOffsetMs(date, tz) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })
      .formatToParts(date).filter((x) => x.type !== 'literal').map((x) => [x.type, Number(x.value)])
  );
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(date.getTime() / 1000) * 1000;
}

// 'YYYY-MM-DD' in a zone -> [from, to) as UTC ISO strings (a DST day can be 23h or 25h long).
export function dayRangeInZone(dateStr, tz) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const localMidnightUtc = (yy, mm, dd) => {
    const guess = Date.UTC(yy, mm - 1, dd);
    let utc = guess;
    for (let i = 0; i < 2; i++) utc = guess - tzOffsetMs(new Date(utc), tz);
    return utc;
  };
  const next = new Date(Date.UTC(y, m - 1, d + 1));
  return {
    from: new Date(localMidnightUtc(y, m, d)).toISOString(),
    to: new Date(localMidnightUtc(next.getUTCFullYear(), next.getUTCMonth() + 1, next.getUTCDate())).toISOString(),
  };
}
