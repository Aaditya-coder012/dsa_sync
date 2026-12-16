const cron = require('node-cron');
const env = require('../config/env');
const logger = require('../config/logger');
const { withLock } = require('./lock');
const { recoverPendingSyncs } = require('../services/calendar/calendarSyncService');

// Automatic sync itself runs right after each refresh (contestRefreshJob). This pass only RECOVERS
// pending/errored mappings (e.g. crash between the Google call and the DB write) via the same sync service.
let running = false;
async function runCalendarRecovery() {
  if (running) return;
  running = true;
  try { await withLock('calendar-recovery', 8 * 60 * 1000, () => recoverPendingSyncs()); }
  catch (err) { logger.error('Calendar recovery job crashed', { err }); }
  finally { running = false; }
}

const startCalendarSyncJob = () => cron.schedule(env.CALENDAR_RECOVERY_CRON, runCalendarRecovery);
module.exports = { startCalendarSyncJob, runCalendarRecovery };
