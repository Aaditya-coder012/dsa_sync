export const STATUS_LABEL = { upcoming: 'Upcoming', live: 'Live', completed: 'Completed', cancelled: 'Cancelled' };
export const STATUS_STYLE = {
  upcoming: 'bg-pine-soft text-pine-dark',
  live: 'bg-live text-white',
  completed: 'bg-line text-muted',
  cancelled: 'bg-amber-soft text-amber',
};
export const SYNC_LABEL = {
  none: 'Not on your calendar',
  pending: 'Syncing…',
  synced: 'On your calendar',
  cancelled: 'Marked cancelled on your calendar',
  error: 'Sync failed. Try again.',
  reauth_required: 'Reconnect Google Calendar',
  deleted: 'Not on your calendar',
};
export const normalizeSyncStatus = (state) => (state?.status ? state.status : 'none');
export const canSync = (contest) => contest.status === 'upcoming' || contest.status === 'live';
export const isOnCalendar = (state) => ['synced', 'cancelled'].includes(normalizeSyncStatus(state));
