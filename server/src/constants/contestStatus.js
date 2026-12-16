// Only SCHEDULED/CANCELLED are persisted. upcoming/live/completed are derived from the UTC clock at read time.
const STORED_STATUS = Object.freeze({ SCHEDULED: 'scheduled', CANCELLED: 'cancelled' });
const CONTEST_STATUS = Object.freeze({
  UPCOMING: 'upcoming',
  LIVE: 'live',
  COMPLETED: 'completed',
  CANCELLED: 'cancelled',
});

function deriveStatus(contest, now = new Date()) {
  if (contest.status === STORED_STATUS.CANCELLED) return CONTEST_STATUS.CANCELLED;
  const t = now.getTime();
  if (t < new Date(contest.startTime).getTime()) return CONTEST_STATUS.UPCOMING;
  if (t < new Date(contest.endTime).getTime()) return CONTEST_STATUS.LIVE;
  return CONTEST_STATUS.COMPLETED;
}
module.exports = { STORED_STATUS, CONTEST_STATUS, deriveStatus };
