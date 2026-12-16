const env = require('../config/env');
const logger = require('../config/logger');
const { startContestRefreshJob } = require('./contestRefreshJob');
const { startCalendarSyncJob } = require('./calendarSyncJob');

function startJobs() {
  if (!env.ENABLE_JOBS) { logger.info('Background jobs disabled (ENABLE_JOBS=false)'); return () => {}; }
  const tasks = [startContestRefreshJob(), startCalendarSyncJob()];
  logger.info('Background jobs started', { refresh: env.REFRESH_CRON, recovery: env.CALENDAR_RECOVERY_CRON });
  return () => tasks.forEach((t) => t.stop());
}
module.exports = { startJobs };
