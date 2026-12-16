const env = require('../../config/env');
const Contest = require('../../models/Contest');
const CalendarEvent = require('../../models/CalendarEvent');
const JobState = require('../../models/JobState');
const { STORED_STATUS, deriveStatus } = require('../../constants/contestStatus');
const { PLATFORM_IDS, getPlatform } = require('../../constants/platforms');
const { notFound } = require('../../utils/errors');
const { JOB_NAME } = require('./contestRefreshService');

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function resolvePlatforms(param, user) {
  const value = param || (user ? 'followed' : 'all');
  if (value === 'all') return null;
  if (value === 'followed') return user?.followedPlatforms?.length ? user.followedPlatforms : user ? [] : null;
  return value.split(',').filter((p) => PLATFORM_IDS.includes(p));
}

function buildFilter({ platforms, status, from, to, q }, now) {
  const filter = {};
  if (platforms) filter.platform = { $in: platforms };
  switch (status) {
    case 'upcoming': Object.assign(filter, { status: STORED_STATUS.SCHEDULED, startTime: { $gt: now } }); break;
    case 'live': Object.assign(filter, { status: STORED_STATUS.SCHEDULED, startTime: { $lte: now }, endTime: { $gt: now } }); break;
    case 'completed': Object.assign(filter, { status: STORED_STATUS.SCHEDULED, endTime: { $lte: now } }); break;
    case 'cancelled': filter.status = STORED_STATUS.CANCELLED; break;
    case 'active': Object.assign(filter, { status: STORED_STATUS.SCHEDULED, endTime: { $gt: now } }); break;
    default: break; // 'all'
  }
  if (from || to) {
    // A date filter narrows startTime; combine with any existing startTime condition.
    const range = { ...(filter.startTime || {}) };
    if (from) range.$gte = new Date(from);
    if (to) range.$lt = new Date(to);
    filter.startTime = range;
  }
  if (q) filter.title = { $regex: escapeRegex(q), $options: 'i' };
  return filter;
}

function serializeContest(c, now = new Date(), sync = null) {
  const platform = getPlatform(c.platform);
  return {
    id: String(c._id),
    externalId: c.externalId,
    platform: c.platform,
    platformName: platform?.name || c.platform,
    title: c.title,
    url: c.url,
    startTime: c.startTime.toISOString(),
    endTime: c.endTime.toISOString(),
    duration: c.duration,
    status: deriveStatus(c, now),
    stale: Boolean(c.stale),
    lastUpdated: c.lastUpdated?.toISOString() ?? null,
    syncState: sync ? { status: sync.status, syncedAt: sync.syncedAt?.toISOString() ?? null } : null,
  };
}

async function getSourceHealth(now = new Date()) {
  const s = await JobState.findById(JOB_NAME).lean();
  const lastSuccessAt = s?.lastSuccessAt ?? null;
  const ageMin = lastSuccessAt ? (now - lastSuccessAt) / 60000 : Infinity;
  return {
    lastSuccessAt: lastSuccessAt?.toISOString() ?? null,
    lastAttemptAt: s?.lastAttemptAt?.toISOString() ?? null,
    lastError: s?.lastError ?? null,
    stale: ageMin > env.STALE_AFTER_MINUTES,
  };
}

async function syncStatesFor(userId, contestIds) {
  if (!userId || !contestIds.length) return new Map();
  const rows = await CalendarEvent.find({ userId, contestId: { $in: contestIds } }).select('contestId status syncedAt').lean();
  return new Map(rows.map((r) => [String(r.contestId), r]));
}

async function listContests(params, user = null, now = new Date()) {
  const { page, limit, sort } = params;
  const platforms = resolvePlatforms(params.platform, user);
  const filter = buildFilter({ platforms, status: params.status, from: params.from, to: params.to, q: params.q }, now);
  if (platforms && platforms.length === 0) return { items: [], total: 0, page, limit, sourceHealth: await getSourceHealth(now) };

  const dir = sort === '-startTime' ? -1 : 1;
  const [rows, total, sourceHealth] = await Promise.all([
    Contest.find(filter).sort({ startTime: dir, _id: dir }).skip((page - 1) * limit).limit(limit).lean(),
    Contest.countDocuments(filter),
    getSourceHealth(now),
  ]);
  const states = await syncStatesFor(user?._id, rows.map((r) => r._id));
  return { items: rows.map((r) => serializeContest(r, now, states.get(String(r._id)))), total, page, limit, sourceHealth };
}

async function getContest(id, user = null, now = new Date()) {
  const c = await Contest.findById(id).lean();
  if (!c) throw notFound('Contest not found');
  const states = await syncStatesFor(user?._id, [c._id]);
  return { contest: serializeContest(c, now, states.get(String(c._id))), sourceHealth: await getSourceHealth(now) };
}

module.exports = { listContests, getContest, serializeContest, buildFilter, resolvePlatforms, getSourceHealth };
