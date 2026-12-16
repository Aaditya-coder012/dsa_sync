import { useState } from 'react';
import { useCalendar } from '../../hooks/useCalendar.js';
import { canSync, isOnCalendar, normalizeSyncStatus } from '../../utils/contestHelpers.js';
import Button from '../common/Button.jsx';

export default function CalendarButton({ contest, syncState, onChange, size = 'sm' }) {
  const { connected, needsReconnect, busy, connect, sync } = useCalendar();
  const [message, setMessage] = useState('');
  if (!canSync(contest)) return null;

  const status = normalizeSyncStatus(syncState);
  const label = busy ? 'Syncing…'
    : !connected ? (needsReconnect ? 'Reconnect calendar' : 'Connect calendar')
    : status === 'error' ? 'Retry sync'
    : isOnCalendar(syncState) ? 'Update calendar' : 'Add to Calendar';

  const onClick = async () => {
    setMessage('');
    if (!connected) return connect();
    try {
      const res = await sync(contest.id);
      onChange?.({ status: res.sync.status, syncedAt: res.sync.syncedAt });
      setMessage(res.action === 'unchanged' ? 'Already up to date' : 'Calendar updated');
    } catch (err) {
      if (err.code === 'CALENDAR_REAUTH_REQUIRED') onChange?.({ status: 'reauth_required' });
      else onChange?.({ status: 'error' });
      setMessage(err.message);
    }
  };

  return (
    <span className="inline-flex flex-col items-start gap-1">
      <Button size={size} variant={isOnCalendar(syncState) ? 'secondary' : 'primary'} onClick={onClick} disabled={busy}>{label}</Button>
      <span role="status" className="text-xs text-muted">{message}</span>
    </span>
  );
}
