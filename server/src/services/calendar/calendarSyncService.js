const logger = require('../../config/logger');
const User = require('../../models/User');
const Contest = require('../../models/Contest');
const CalendarEvent = require('../../models/CalendarEvent');
const { SYNC_STATUS } = require('../../constants/syncStatus');
const { STORED_STATUS } = require('../../constants/contestStatus');
const { AppError } = require('../../utils/errors');
const { buildEventBody } = require('./calendarEventService');
const { createCalendarClient, deterministicEventId, CalendarError } = require('./calendarService');

const MAX_ATTEMPTS = 5;
const CONCURRENCY = 5;

function assertCalendarReady(user) {
  if (!user.calendar?.connected) throw new AppError(403, 'CALENDAR_NOT_CONNECTED', 'Connect Google Calendar first.');
  if (user.calendar.reauthRequired) throw new AppError(403, 'CALENDAR_REAUTH_REQUIRED', 'Google Calendar access expired. Please reconnect your calendar.');
}

async function upsertPendingMapping({ userId, contestId, eventId, calendarId }) {
  const run = () =>
    CalendarEvent.findOneAndUpdate(
      { userId, contestId },
      { $set: { status: SYNC_STATUS.PENDING }, $setOnInsert: { googleEventId: eventId, calendarId } },
      { upsert: true, new: true }
    );
  try { return await run(); } catch (err) {
    if (err?.code === 11000) return run(); // lost a creation race: the unique index protects us; re-read
    throw err;
  }
}

async function pushEvent(cal, { calendarId, eventId, body, preferUpdate }) {
  if (preferUpdate) {
    try { await cal.update({ calendarId, eventId, requestBody: body }); return 'updated'; } catch (e) {
      if (e.kind !== 'not_found') throw e; // user deleted it in Google: recreate
      await cal.insert({ calendarId, requestBody: { ...body, id: eventId } });
      return 'created';
    }
  }
  try { await cal.insert({ calendarId, requestBody: { ...body, id: eventId } }); return 'created'; } catch (e) {
    if (e.kind !== 'conflict') throw e;
    // Event id already exists: either a previous attempt created it, or we deleted it earlier. Update/restore, never duplicate.
    await cal.update({ calendarId, eventId, requestBody: body });
    return 'restored';
  }
}

async function recordFailure(user, mapping, err) {
  mapping.attempts += 1;
  mapping.lastError = String(err.message || 'sync failed').slice(0, 300);
  if (err.kind === 'auth') {
    mapping.status = SYNC_STATUS.REAUTH_REQUIRED;
    await User.updateOne({ _id: user._id }, { $set: { 'calendar.reauthRequired': true } });
    user.calendar.reauthRequired = true;
  } else {
    mapping.status = SYNC_STATUS.ERROR;
  }
  await mapping.save().catch((e) => logger.error('Failed to persist sync failure', { err: e }));
}

/**
 * THE single business path for creating/updating a user's calendar event.
 * Used by manual sync, automatic sync and recovery. Idempotent.
 * Returns { action: 'created'|'updated'|'restored'|'unchanged', mapping }.
 */
async function syncContestForUser({ user, contest, calendar }) {
  assertCalendarReady(user);
  const desiredHash = `${contest.contentHash}:${contest.status}`;
  const existing = await CalendarEvent.findOne({ userId: user._id, contestId: contest._id });

  if (existing && [SYNC_STATUS.SYNCED, SYNC_STATUS.CANCELLED].includes(existing.status) && existing.syncedHash === desiredHash) {
    return { action: 'unchanged', mapping: existing }; // duplicate sync -> return existing event
  }

  const calendarId = user.calendar.calendarId || 'primary';
  const eventId = existing?.googleEventId || deterministicEventId(user._id, contest._id);
  const preferUpdate = Boolean(existing && [SYNC_STATUS.SYNCED, SYNC_STATUS.CANCELLED].includes(existing.status));
  const mapping = await upsertPendingMapping({ userId: user._id, contestId: contest._id, eventId, calendarId });

  try {
    const cal = calendar || (await createCalendarClient(user));
    const action = await pushEvent(cal, { calendarId: mapping.calendarId, eventId: mapping.googleEventId, body: buildEventBody(contest), preferUpdate });
    mapping.status = contest.status === STORED_STATUS.CANCELLED ? SYNC_STATUS.CANCELLED : SYNC_STATUS.SYNCED;
    mapping.syncedAt = new Date();
    mapping.syncedHash = desiredHash;
    mapping.lastError = null;
    mapping.attempts = 0;
    await mapping.save();
    return { action, mapping };
  } catch (err) {
    await recordFailure(user, mapping, err);
    if (err instanceof CalendarError || err instanceof AppError) throw err;
    throw new AppError(502, 'CALENDAR_SYNC_FAILED', 'Could not sync this contest to Google Calendar.');
  }
}

async function removeContestFromCalendar({ user, contestId, calendar }) {
  const mapping = await CalendarEvent.findOne({ userId: user._id, contestId });
  if (!mapping || mapping.status === SYNC_STATUS.DELETED) return { removed: false };
  assertCalendarReady(user);
  try {
    const cal = calendar || (await createCalendarClient(user));
    await cal.remove({ calendarId: mapping.calendarId, eventId: mapping.googleEventId });
  } catch (err) {
    if (err.kind !== 'not_found') {
      if (err.kind === 'auth') await User.updateOne({ _id: user._id }, { $set: { 'calendar.reauthRequired': true } });
      throw err instanceof AppError ? err : new AppError(502, 'CALENDAR_SYNC_FAILED', 'Could not remove the Google Calendar event.');
    }
  }
  mapping.status = SYNC_STATUS.DELETED; // keep the row: unique mapping + deterministic id allow a clean re-sync later
  mapping.syncedHash = null;
  mapping.lastError = null;
  await mapping.save();
  return { removed: true };
}

async function runLimited(items, worker, limit = CONCURRENCY) {
  const queue = [...items];
  await Promise.all(Array.from({ length: Math.min(limit, queue.length) }, async () => {
    while (queue.length) await worker(queue.shift());
  }));
}

// Automatic synchronization (FR-09/FR-11): called after a refresh with new/changed/cancelled contests.
async function propagateContestChanges({ changedIds = [], cancelledIds = [], now = new Date(), calendarFactory } = {}) {
  const stats = { contests: 0, attempted: 0, created: 0, updated: 0, unchanged: 0, failed: 0 };
  const cancelledSet = new Set(cancelledIds.map(String));
  const ids = [...new Set([...changedIds, ...cancelledIds].map(String))];

  for (const id of ids) {
    const contest = await Contest.findById(id);
    if (!contest || contest.endTime <= now) continue;
    stats.contests++;

    const mappedUsers = await CalendarEvent.distinct('userId', { contestId: contest._id, status: { $ne: SYNC_STATUS.DELETED } });
    let userIds = mappedUsers.map(String);
    if (!cancelledSet.has(id) && contest.status !== STORED_STATUS.CANCELLED) {
      const eligible = await User.distinct('_id', {
        autoSync: true, 'calendar.connected': true, 'calendar.reauthRequired': { $ne: true }, followedPlatforms: contest.platform,
      });
      userIds = [...new Set([...userIds, ...eligible.map(String)])];
    }
    if (!userIds.length) continue;

    const users = await User.find({ _id: { $in: userIds }, 'calendar.connected': true, 'calendar.reauthRequired': { $ne: true } }).select('+calendar.encryptedRefreshToken');
    await runLimited(users, async (user) => {
      stats.attempted++;
      try {
        const calendar = calendarFactory ? await calendarFactory(user) : undefined;
        const { action } = await syncContestForUser({ user, contest, calendar });
        if (action === 'created' || action === 'restored') stats.created++;
        else if (action === 'updated') stats.updated++;
        else stats.unchanged++;
      } catch (err) {
        stats.failed++; // failures are isolated per user and logged independently
        logger.warn('Auto-sync failed for user', { userId: String(user._id), contestId: id, code: err.code, kind: err.kind });
      }
    });
  }
  logger.info('Calendar propagation finished', { stats });
  return stats;
}

// Recovery: retries PENDING (crash between Google and DB) and ERROR mappings a bounded number of times.
async function recoverPendingSyncs({ now = new Date(), olderThanMs = 5 * 60 * 1000, limit = 100, calendarFactory } = {}) {
  const rows = await CalendarEvent.find({
    status: { $in: [SYNC_STATUS.PENDING, SYNC_STATUS.ERROR] }, attempts: { $lt: MAX_ATTEMPTS }, updatedAt: { $lt: new Date(now - olderThanMs) },
  }).sort({ updatedAt: 1 }).limit(limit);
  const stats = { scanned: rows.length, recovered: 0, failed: 0 };

  await runLimited(rows, async (row) => {
    try {
      const [user, contest] = await Promise.all([
        User.findById(row.userId).select('+calendar.encryptedRefreshToken'),
        Contest.findById(row.contestId),
      ]);
      if (!user || !contest || !user.calendar?.connected) {
        row.status = SYNC_STATUS.ERROR;
        row.attempts = MAX_ATTEMPTS;
        row.lastError = !user ? 'User not found' : !contest ? 'Contest not found' : 'Google Calendar disconnected';
        await row.save();
        return;
      }
      if (user.calendar.reauthRequired) {
        row.status = SYNC_STATUS.REAUTH_REQUIRED;
        row.lastError = 'Google Calendar authorization expired';
        await row.save();
        return;
      }
      if (contest.endTime <= now) {
        row.status = SYNC_STATUS.ERROR;
        row.attempts = MAX_ATTEMPTS;
        row.lastError = 'Contest ended before sync completed';
        await row.save();
        return;
      }
      const calendar = calendarFactory ? await calendarFactory(user) : undefined;
      await syncContestForUser({ user, contest, calendar });
      stats.recovered++;
    } catch (err) {
      stats.failed++;
    }
  });
  logger.info('Calendar recovery finished', { stats });
  return stats;
}

module.exports = { syncContestForUser, removeContestFromCalendar, propagateContestChanges, recoverPendingSyncs, assertCalendarReady };
