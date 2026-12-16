import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getPlatform } from '../../constants/platforms.js';
import { useTimezone } from '../../hooks/useTimezone.js';
import { formatDateTime, formatDuration, formatTimeZoneName } from '../../utils/dateFormatter.js';
import { STATUS_LABEL, STATUS_STYLE } from '../../utils/contestHelpers.js';
import CalendarButton from '../calendar/CalendarButton.jsx';
import Button from '../common/Button.jsx';
import ContestCountdown from './ContestCountdown.jsx';
import SyncStatus from './SyncStatus.jsx';

export default function ContestCard({ contest }) {
  const [tz] = useTimezone();
  const [syncState, setSyncState] = useState(contest.syncState);
  useEffect(() => { setSyncState(contest.syncState); }, [contest.syncState]);
  const platform = getPlatform(contest.platform);
  return (
    <li className="relative flex overflow-hidden rounded-lg border border-line bg-surface shadow-card">
      <span className={`w-1.5 shrink-0 ${platform?.stripe || 'bg-line'}`} aria-hidden="true" />
      <article className="flex min-w-0 flex-1 flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`text-sm font-bold ${platform?.text || ''}`}>{contest.platformName}</span>
            <span className={`rounded px-2 py-0.5 text-xs font-bold ${STATUS_STYLE[contest.status]}`}>{STATUS_LABEL[contest.status]}</span>
            {contest.stale && <span className="rounded bg-amber-soft px-2 py-0.5 text-xs font-semibold text-amber">May be outdated</span>}
          </div>
          <h3 className="text-lg font-bold leading-snug"><Link to={`/contests/${contest.id}`} className="hover:underline">{contest.title}</Link></h3>
          <p className="text-sm text-muted">{formatDateTime(contest.startTime, tz)} {formatTimeZoneName(tz, new Date(contest.startTime))} · Duration {formatDuration(contest.duration)}</p>
          <ContestCountdown contest={contest} />
          <SyncStatus state={syncState} />
        </div>
        <div className="flex shrink-0 items-start gap-2">
          <Button as="a" variant="secondary" size="sm" href={contest.url} target="_blank" rel="noopener noreferrer">View Contest</Button>
          <CalendarButton contest={contest} syncState={syncState} onChange={setSyncState} />
        </div>
      </article>
    </li>
  );
}
