const { getPlatform } = require('../../constants/platforms');
const { STORED_STATUS } = require('../../constants/contestStatus');
const { formatInTimeZone } = require('../../utils/timezoneUtils');

const DEFAULT_REMINDER_MINUTES = 60; // FR-08: default one hour before

// Builds the Google Calendar event body from a canonical contest. Pure function.
function buildEventBody(contest, { reminderMinutes = DEFAULT_REMINDER_MINUTES } = {}) {
  const platformName = getPlatform(contest.platform)?.name || contest.platform;
  const cancelled = contest.status === STORED_STATUS.CANCELLED;
  const start = new Date(contest.startTime);
  const end = new Date(contest.endTime);
  const description = [
    cancelled ? 'THIS CONTEST HAS BEEN CANCELLED.' : null,
    `Platform: ${platformName}`,
    `Contest page: ${contest.url}`,
    `Starts: ${formatInTimeZone(start, 'UTC')}`,
    `Ends: ${formatInTimeZone(end, 'UTC')}`,
    '',
    'Added and kept up to date by DSA Sync.',
  ].filter((l) => l !== null).join('\n');

  return {
    summary: `${cancelled ? '[Cancelled] ' : ''}${platformName}: ${contest.title}`,
    description,
    source: { title: `${platformName} contest page`, url: contest.url },
    start: { dateTime: start.toISOString(), timeZone: 'UTC' }, // exact instant; Google renders it in the viewer's zone
    end: { dateTime: end.toISOString(), timeZone: 'UTC' },
    status: 'confirmed', // 'confirmed' also restores an event we previously deleted
    transparency: cancelled ? 'transparent' : 'opaque',
    reminders: { useDefault: false, overrides: [{ method: 'popup', minutes: reminderMinutes }] },
    extendedProperties: { private: { dsaSyncContestId: String(contest._id), dsaSync: '1' } },
  };
}

module.exports = { buildEventBody, DEFAULT_REMINDER_MINUTES };
