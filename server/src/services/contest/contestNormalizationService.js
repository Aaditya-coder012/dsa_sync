const { PLATFORMS } = require('../../constants/platforms');
const { parseUtcTimestamp, secondsBetween, addSeconds } = require('../../utils/dateUtils');
const { sha256 } = require('../../utils/crypto');

function normalizePlatform(host) {
  if (!host) return null;
  const h = String(host).toLowerCase().trim().replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0];
  return PLATFORMS.find((p) => h === p.host || h.endsWith(`.${p.host}`))?.id ?? null;
}

const computeContentHash = (c) =>
  sha256(JSON.stringify([c.platform, c.title, c.url, c.startTime.toISOString(), c.endTime.toISOString()]));

/**
 * Raw source record -> canonical contest.
 * Returns { contest } | { skipped: true, reason } (unsupported platform) | { error } (malformed).
 */
function normalizeRecord(raw) {
  if (!raw || typeof raw !== 'object') return { error: 'record is not an object' };
  const platform = normalizePlatform(raw.resourceHost);
  if (!platform) return { skipped: true, reason: 'unsupported_platform' };

  const startTime = parseUtcTimestamp(raw.start);
  if (!startTime) return { error: `invalid start time: ${JSON.stringify(raw.start)}` };

  let endTime = parseUtcTimestamp(raw.end);
  const rawDuration = Number(raw.duration);
  if (!endTime) {
    if (Number.isFinite(rawDuration) && rawDuration > 0) endTime = addSeconds(startTime, rawDuration);
    else return { error: 'missing end time and duration' };
  }
  // Duration is always derived from the two instants (source duration is only a fallback).
  const duration = secondsBetween(startTime, endTime);

  const contest = {
    externalId: String(raw.sourceId ?? '').trim(),
    platform,
    title: typeof raw.title === 'string' ? raw.title.trim().replace(/\s+/g, ' ') : '',
    url: typeof raw.url === 'string' ? raw.url.trim() : '',
    startTime,
    endTime,
    duration,
  };
  contest.contentHash = computeContentHash(contest);
  return { contest };
}

module.exports = { normalizePlatform, normalizeRecord, computeContentHash };
