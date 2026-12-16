import { useCountdown } from '../../hooks/useCountdown.js';
import { formatCountdown } from '../../utils/dateFormatter.js';

export default function ContestCountdown({ contest, large = false }) {
  const active = contest.status === 'upcoming' || contest.status === 'live';
  const target = contest.status === 'live' ? contest.endTime : contest.startTime;
  const remaining = useCountdown(target, active);
  if (!active) return null;
  const label = contest.status === 'live' ? 'Ends in' : 'Starts in';
  return (
    <p className={`tabular ${large ? 'text-3xl font-extrabold tracking-tight' : 'text-base font-bold'} ${contest.status === 'live' ? 'text-live' : 'text-pine-dark'}`}>
      <span className="mr-1.5 text-sm font-medium text-muted">{label}</span>
      <time aria-live="off">{formatCountdown(remaining)}</time>
    </p>
  );
}
