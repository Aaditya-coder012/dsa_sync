const ISO_LIKE = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?([zZ]|[+-]\d{2}:?\d{2})?$/;
const HAS_ZONE = /([zZ]|[+-]\d{2}:?\d{2})$/;

// clist returns UTC timestamps without a zone suffix. A missing zone is interpreted as UTC, never as local time.
function parseUtcTimestamp(value) {
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  if (typeof value !== 'string') return null;
  let s = value.trim();
  if (!ISO_LIKE.test(s)) return null;
  s = s.replace(' ', 'T');
  if (!HAS_ZONE.test(s)) s += 'Z';
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
}

const secondsBetween = (start, end) => Math.round((end.getTime() - start.getTime()) / 1000);
const addSeconds = (date, seconds) => new Date(date.getTime() + seconds * 1000);
const isValidRange = (start, end) => start instanceof Date && end instanceof Date && end > start;
const toClistTimestamp = (date) => date.toISOString().slice(0, 19); // YYYY-MM-DDTHH:mm:ss (UTC)

module.exports = { parseUtcTimestamp, secondsBetween, addSeconds, isValidRange, toClistTimestamp };
