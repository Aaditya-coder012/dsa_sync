import Button from './Button.jsx';

export default function ErrorState({ title = 'Something went wrong', message, onRetry }) {
  return (
    <div role="alert" className="rounded-lg border border-live/30 bg-surface p-6">
      <h2 className="text-lg font-bold">{title}</h2>
      {message && <p className="mt-1 text-muted">{message}</p>}
      {onRetry && <Button variant="secondary" className="mt-4" onClick={onRetry}>Try again</Button>}
    </div>
  );
}
