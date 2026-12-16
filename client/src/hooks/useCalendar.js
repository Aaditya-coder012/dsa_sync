import { useCallback, useState } from 'react';
import { calendarConnectUrl, removeEvent, syncContest } from '../services/calendarService.js';
import { useAuth } from './useAuth.js';

export function useCalendar() {
  const { user, refresh } = useAuth();
  const connected = Boolean(user?.calendar?.connected && !user.calendar.reauthRequired);
  const needsReconnect = Boolean(user?.calendar?.connected && user.calendar.reauthRequired);
  const [busy, setBusy] = useState(false);

  const connect = useCallback(() => window.location.assign(calendarConnectUrl()), []);

  const run = useCallback(async (fn) => {
    setBusy(true);
    try { return await fn(); }
    catch (err) {
      if (err.code === 'CALENDAR_REAUTH_REQUIRED' || err.code === 'CALENDAR_NOT_CONNECTED') await refresh();
      throw err;
    } finally { setBusy(false); }
  }, [refresh]);

  return {
    connected, needsReconnect, busy, connect,
    sync: (contestId) => run(() => syncContest(contestId)),
    remove: (contestId) => run(() => removeEvent(contestId)),
  };
}
