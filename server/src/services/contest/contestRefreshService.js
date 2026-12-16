const env = require('../../config/env');
const logger = require('../../config/logger');
const Contest = require('../../models/Contest');
const JobState = require('../../models/JobState');
const { STORED_STATUS } = require('../../constants/contestStatus');
const { getAdapter } = require('../../adapters');
const { normalizeRecord } = require('./contestNormalizationService');
const { validateContest } = require('../../validators/contestValidator');

const JOB_NAME = 'contest-refresh';
const keyOf = (c) => `${c.platform}:${c.externalId}`;

// Pure: decide what to insert / update / leave alone. Unit-tested without a database.
function classifyRecords(existingByKey, incoming) {
  const toInsert = [];
  const toUpdate = [];
  const unchanged = [];
  for (const c of incoming) {
    const existing = existingByKey.get(keyOf(c));
    if (!existing) toInsert.push(c);
    else if (existing.contentHash !== c.contentHash || existing.status === STORED_STATUS.CANCELLED) toUpdate.push({ existing, incoming: c });
    else unchanged.push(existing);
  }
  return { toInsert, toUpdate, unchanged };
}

async function recordRefresh(stats) {
  const now = new Date();
  const set = { lastAttemptAt: now, lastError: stats.error, lastStats: stats };
  if (stats.ok) set.lastSuccessAt = now;
  await JobState.updateOne({ _id: JOB_NAME }, { $set: set }, { upsert: true }).catch((err) => logger.error('Failed to record refresh state', { err }));
}

async function reconcileMissing({ now, window, stats }) {
  // Contests we expected in this window but did not see. This is evidence ONLY because the fetch was complete.
  const missing = await Contest.find({
    status: STORED_STATUS.SCHEDULED,
    endTime: { $gt: now },
    startTime: { $lt: window.startBefore },
    lastSeenAt: { $lt: now },
  }).select('_id missedRefreshCount startTime stale');

  const cancelledIds = [];
  const ops = [];
  for (const c of missing) {
    const missed = c.missedRefreshCount + 1;
    const set = { stale: missed >= env.STALE_AFTER_MISSED_REFRESHES };
    const autoCancel = env.STALE_AUTO_CANCEL && missed >= env.AUTO_CANCEL_AFTER_MISSED_REFRESHES && c.startTime.getTime() > now.getTime() + 3600000;
    if (autoCancel) {
      Object.assign(set, { status: STORED_STATUS.CANCELLED, cancelledAt: now, lastUpdated: now });
      cancelledIds.push(c._id);
    }
    if (set.stale && !c.stale) stats.markedStale++;
    ops.push({ updateOne: { filter: { _id: c._id }, update: { $set: set, $inc: { missedRefreshCount: 1 } } } });
  }
  if (ops.length) await Contest.bulkWrite(ops, { ordered: false });
  stats.autoCancelled = cancelledIds.length;
  return cancelledIds;
}

/**
 * Full refresh pipeline. NEVER deletes contests and never throws for source problems:
 * a failed/partial fetch keeps last-known-good data untouched.
 * onChanges({newIds, changedIds, cancelledIds}) lets the caller trigger calendar sync without a circular import.
 */
async function refreshContests({ adapter = getAdapter(), now = new Date(), onChanges } = {}) {
  const started = Date.now();
  const stats = { ok: false, complete: false, fetched: 0, rejected: 0, skipped: 0, duplicates: 0, inserted: 0, updated: 0, unchanged: 0, markedStale: 0, autoCancelled: 0, durationMs: 0, error: null };

  let result;
  try {
    result = await adapter.fetchContests({ endAfter: now });
  } catch (err) {
    stats.error = err.message;
    stats.durationMs = Date.now() - started;
    logger.error('Contest source failure; keeping last-known-good data', { err, source: adapter.name });
    await recordRefresh(stats);
    return stats;
  }

  stats.fetched = result.records.length;
  stats.rejected = result.rejected;
  stats.complete = result.complete;

  const valid = [];
  const seen = new Set();
  for (const raw of result.records) {
    const n = normalizeRecord(raw);
    if (n.skipped) { stats.skipped++; continue; }
    if (n.error) { stats.rejected++; logger.warn('Rejected malformed contest record', { sourceId: raw.sourceId, reason: n.error }); continue; }
    const v = validateContest(n.contest);
    if (!v.valid) { stats.rejected++; logger.warn('Contest failed validation', { sourceId: raw.sourceId, errors: v.errors }); continue; }
    const k = keyOf(v.value);
    if (seen.has(k)) { stats.duplicates++; continue; }
    seen.add(k);
    valid.push(v.value);
  }

  const touchedKeys = [];
  let cancelledIds = [];
  try {
    const existing = valid.length
      ? await Contest.find({ $or: valid.map((c) => ({ platform: c.platform, externalId: c.externalId })) })
      : [];
    const existingByKey = new Map(existing.map((c) => [keyOf(c), c]));
    const { toInsert, toUpdate, unchanged } = classifyRecords(existingByKey, valid);

    const ops = [];
    for (const c of toInsert) {
      const { externalId, platform, ...rest } = c;
      ops.push({ updateOne: { filter: { platform, externalId }, update: { $setOnInsert: { ...rest, status: STORED_STATUS.SCHEDULED, lastUpdated: now, lastSeenAt: now, missedRefreshCount: 0, stale: false } }, upsert: true } });
      touchedKeys.push({ platform, externalId });
    }
    for (const { existing: e, incoming: c } of toUpdate) {
      ops.push({ updateOne: { filter: { _id: e._id }, update: { $set: { title: c.title, url: c.url, startTime: c.startTime, endTime: c.endTime, duration: c.duration, contentHash: c.contentHash, status: STORED_STATUS.SCHEDULED, lastUpdated: now, lastSeenAt: now, missedRefreshCount: 0, stale: false }, $unset: { cancelledAt: '' } } } });
      touchedKeys.push({ platform: c.platform, externalId: c.externalId });
    }
    if (unchanged.length) {
      ops.push({ updateMany: { filter: { _id: { $in: unchanged.map((u) => u._id) } }, update: { $set: { lastSeenAt: now, missedRefreshCount: 0, stale: false } } } });
    }
    if (ops.length) await Contest.bulkWrite(ops, { ordered: false });

    stats.inserted = toInsert.length;
    stats.updated = toUpdate.length;
    stats.unchanged = unchanged.length;

    // Never infer removals from an incomplete fetch, or from an empty one (likely a source problem).
    if (result.complete && valid.length > 0) cancelledIds = await reconcileMissing({ now, window: result.window, stats });
    stats.ok = true;
  } catch (err) {
    stats.error = `persistence failure: ${err.message}`;
    logger.error('Contest persistence failed', { err });
  }

  stats.durationMs = Date.now() - started;
  await recordRefresh(stats);
  logger.info('Contest refresh finished', { stats });

  if (stats.ok && onChanges && (touchedKeys.length || cancelledIds.length)) {
    try {
      const touched = touchedKeys.length
        ? await Contest.find({ $or: touchedKeys }).select('_id')
        : [];
      await onChanges({ changedIds: touched.map((c) => c._id), cancelledIds });
    } catch (err) {
      logger.error('Change propagation failed (contest data is unaffected)', { err });
    }
  }
  return stats;
}

// For explicit cancellation evidence (never called for a merely missing contest).
async function markContestCancelled(contestId, now = new Date()) {
  return Contest.findOneAndUpdate(
    { _id: contestId, status: { $ne: STORED_STATUS.CANCELLED } },
    { $set: { status: STORED_STATUS.CANCELLED, cancelledAt: now, lastUpdated: now } },
    { new: true }
  );
}

module.exports = { refreshContests, classifyRecords, markContestCancelled, JOB_NAME };
