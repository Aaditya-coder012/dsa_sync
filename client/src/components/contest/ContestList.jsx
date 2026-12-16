import Spinner from '../common/Spinner.jsx';
import ErrorState from '../common/ErrorState.jsx';
import EmptyState from '../common/EmptyState.jsx';
import ContestCard from './ContestCard.jsx';

export default function ContestList({ contests, loading, error, onRetry, emptyAction }) {
  if (error && !contests.length) return <ErrorState title="Could not load contests" message={error.message} onRetry={onRetry} />;
  if (loading && !contests.length) return <div className="py-12 text-center"><Spinner label="Loading contests" /></div>;
  if (!contests.length) {
    return <EmptyState title="No contests match" message="Nothing is scheduled for these filters. Try another platform, status or day." action={emptyAction} />;
  }
  return (
    <div aria-busy={loading}>
      {error && <p role="alert" className="mb-3 text-sm text-live">Could not refresh: {error.message}</p>}
      <ul className={`space-y-3 transition-opacity ${loading ? 'opacity-60' : ''}`}>
        {contests.map((c) => <ContestCard key={c.id} contest={c} />)}
      </ul>
    </div>
  );
}
