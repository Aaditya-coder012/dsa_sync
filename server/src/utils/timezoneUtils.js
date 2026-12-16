function isValidTimeZone(tz) {
  if (typeof tz !== 'string' || !tz) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

// Format an absolute instant for a given IANA zone. Offsets (and DST) are resolved by Intl, never added manually.
function formatInTimeZone(date, timeZone = 'UTC', options = {}) {
  const tz = isValidTimeZone(timeZone) ? timeZone : 'UTC';
  return new Intl.DateTimeFormat('en-US', {
    timeZone: tz, year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short', ...options,
  }).format(date);
}

module.exports = { isValidTimeZone, formatInTimeZone };
