import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { fetchContest } from '../services/contestService.js';
import { useCalendar } from '../hooks/useCalendar.js';
import { useTimezone } from '../hooks/useTimezone.js';
import { formatDuration, formatFullDateTime, formatTimeZoneName } from '../utils/dateFormatter.js';
import { STATUS_LABEL, STATUS_STYLE, isOnCalendar } from '../utils/contestHelpers.js';
import { setServerTime } from '../utils/clock.js';
import { getPlatform } from '../constants/platforms.js';
import Button from '../components/common/Button.jsx';
import Spinner from '../components/common/Spinner.jsx';
import ErrorState from '../components/common/ErrorState.jsx';
import ContestCountdown from '../components/contest/ContestCountdown.jsx';
import SyncStatus from '../components/contest/SyncStatus.jsx';
import CalendarButton from '../components/calendar/CalendarButton.jsx';

export default function ContestDetailsPage() {
  const { id } = useParams();
  const [tz] = useTimezone();
  const { remove, busy } = useCalendar();
  const [state, setState] = useState({ contest: null, loading: true, error: null });
  const [syncState, setSyncState] = useState(null);
  const [note, setNote] = useState('');

  const load = useCallback(() => {
    setState({ contest: null, loading: true, error: null });
    fetchContest(id).then(({ data, meta }) => {
      if (meta?.serverTime) setServerTime(meta.serverTime);
      setSyncState(data.contest.syncState);
      setState({ contest: data.contest, loading: false, error: null });
    }).catch((error) => setState({ contest: null, loading: false, error }));
  }, [id]);
  useEffect(load, [load]);

  const { contest, loading, error } = state;
  if (loading) return <div className="py-16 text-center"><Spinner label="Loading contest" /></div>;
  if (error) return <ErrorState title={error.status === 404 ? 'Contest not found' : 'Could not load this contest'} message={error.message} onRetry={error.status === 404 ? undefined : load} />;

  const platform = getPlatform(contest.platform);
  const onRemove = async () => {
    try { await remove(contest.id); setSyncState({ status: 'deleted' }); setNote('Removed from your calendar.'); }
    catch (e) { setNote(e.message); }
  };
  const rows = [
    ['Starts', `${formatFullDateTime(contest.startTime, tz)} (${formatTimeZoneName(tz, new Date(contest.startTime))})`],
    ['Ends', formatFullDateTime(contest.endTime, tz)],
    ['Duration', formatDuration(contest.duration)],
    ['Reminder', isOnCalendar(syncState) ? '1 hour before the start, on your calendar' : 'Added when you put this contest on your calendar (1 hour before)'],
  ];

  return (
    <article className="space-y-6">
      <Link to="/dashboard" className="text-sm font-semibold text-pine-dark hover:underline">Back to contests</Link>
      <header className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className={`text-sm font-bold ${platform?.text || ''}`}>{contest.platformName}</span>
          <span className={`rounded px-2 py-0.5 text-xs font-bold ${STATUS_STYLE[contest.status]}`}>{STATUS_LABEL[contest.status]}</span>
        </div>
        <h1 className="text-3xl font-extrabold tracking-tight">{contest.title}</h1>
        <ContestCountdown contest={contest} large />
      </header>

      {contest.status === 'cancelled' && <p role="status" className="rounded-md bg-amber-soft px-4 py-3 text-amber">This contest was cancelled. Any calendar event is marked as cancelled.</p>}
      {contest.stale && <p role="status" className="rounded-md bg-amber-soft px-4 py-3 text-sm text-amber">This contest was not found in the latest source updates. Check the contest page for the current schedule.</p>}

      <dl className="divide-y divide-line rounded-lg border border-line bg-surface">
        {rows.map(([k, v]) => (
          <div key={k} className="grid gap-1 px-4 py-3 sm:grid-cols-[8rem_1fr]">
            <dt className="font-semibold text-muted">{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
        <div className="grid gap-1 px-4 py-3 sm:grid-cols-[8rem_1fr]">
          <dt className="font-semibold text-muted">Calendar</dt>
          <dd><SyncStatus state={syncState} /></dd>
        </div>
      </dl>

      <div className="flex flex-wrap items-start gap-3">
        <Button as="a" variant="secondary" href={contest.url} target="_blank" rel="noopener noreferrer">View Contest</Button>
        <CalendarButton contest={contest} syncState={syncState} onChange={setSyncState} size="md" />
        {isOnCalendar(syncState) && <Button variant="danger" disabled={busy} onClick={onRemove}>Remove from calendar</Button>}
      </div>
      <p role="status" className="text-sm text-muted">{note}</p>
    </article>
  );
}
