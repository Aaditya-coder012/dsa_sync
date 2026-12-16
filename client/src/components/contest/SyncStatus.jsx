import { SYNC_LABEL, normalizeSyncStatus } from '../../utils/contestHelpers.js';

const DOT = { none: 'bg-line', deleted: 'bg-line', pending: 'bg-amber', synced: 'bg-pine', cancelled: 'bg-amber', error: 'bg-live', reauth_required: 'bg-live' };

export default function SyncStatus({ state }) {
  const s = normalizeSyncStatus(state);
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-muted">
      <span className={`h-2 w-2 rounded-full ${DOT[s]}`} aria-hidden="true" />
      {SYNC_LABEL[s]}
    </span>
  );
}
