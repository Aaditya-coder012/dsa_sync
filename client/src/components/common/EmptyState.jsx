export default function EmptyState({ title, message, action }) {
  return (
    <div className="rounded-lg border border-dashed border-line bg-surface/60 p-8 text-center">
      <h2 className="text-lg font-bold">{title}</h2>
      {message && <p className="mx-auto mt-1 max-w-md text-muted">{message}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
