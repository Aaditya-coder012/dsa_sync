const cron = require('node-cron');
const env = require('../config/env');
const logger = require('../config/logger');
const { withLock } = require('./lock');
const { refreshContests, JOB_NAME } = require('../services/contest/contestRefreshService');
const { propagateContestChanges } = require('../services/calendar/calendarSyncService');

let running = false;

async function runContestRefresh() {
  if (running) return logger.warn('Contest refresh skipped: previous run still in progress');
  running = true;
  try {
    const out = await withLock(JOB_NAME, 10 * 60 * 1000, () =>
      refreshContests({ onChanges: ({ changedIds, cancelledIds }) => propagateContestChanges({ changedIds, cancelledIds }) })
    );
    if (out.skipped) logger.info('Contest refresh skipped: another instance holds the lock');
  } catch (err) {
    logger.error('Contest refresh job crashed', { err });
  } finally {
    running = false;
  }
}

function startContestRefreshJob({ runOnStart = true } = {}) {
  const task = cron.schedule(env.REFRESH_CRON, runContestRefresh);
  if (runOnStart) setImmediate(runContestRefresh);
  return task;
}

module.exports = { startContestRefreshJob, runContestRefresh };
