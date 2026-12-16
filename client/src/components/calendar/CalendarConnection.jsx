import { useCalendar } from '../../hooks/useCalendar.js';
import Button from '../common/Button.jsx';

export default function CalendarConnection() {
  const { connected, needsReconnect, connect } = useCalendar();
  const title = needsReconnect ? 'Google Calendar needs to be reconnected' : connected ? 'Google Calendar is connected' : 'Google Calendar is not connected';
  const body = needsReconnect
    ? 'Access expired or was revoked in your Google account. Reconnect to keep your events up to date.'
    : connected
      ? 'DSA Sync can add and update contest events, each with a reminder one hour before the start.'
      : 'Connect your calendar to add contests with one click and keep them current.';
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h3 className="font-bold">{title}</h3>
        <p className="mt-0.5 max-w-prose text-sm text-muted">{body}</p>
      </div>
      <Button variant={connected && !needsReconnect ? 'secondary' : 'primary'} onClick={connect}>
        {needsReconnect ? 'Reconnect' : connected ? 'Reauthorize' : 'Connect Google Calendar'}
      </Button>
    </div>
  );
}
