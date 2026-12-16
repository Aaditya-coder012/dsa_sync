import { PLATFORMS, STATUS_OPTIONS } from '../../constants/platforms.js';
import { useTimezone } from '../../hooks/useTimezone.js';
import { formatTimeZoneName } from '../../utils/dateFormatter.js';
import ContestSearch from './ContestSearch.jsx';

const CHIPS = [{ value: 'followed', label: 'Followed' }, { value: 'all', label: 'All' }, ...PLATFORMS.map((p) => ({ value: p.id, label: p.name }))];

export default function ContestFilters({ filters, onChange }) {
  const [tz] = useTimezone();
  const set = (patch) => onChange({ ...filters, ...patch, page: 1 });
  return (
    <section aria-label="Filters" className="space-y-4">
      <div role="group" aria-label="Platform" className="flex flex-wrap gap-2">
        {CHIPS.map((c) => (
          <button key={c.value} type="button" aria-pressed={filters.platform === c.value} onClick={() => set({ platform: c.value })}
            className={`rounded-full border px-3.5 py-1.5 text-sm font-semibold ${filters.platform === c.value ? 'border-pine bg-pine text-white' : 'border-line bg-surface hover:border-ink/40'}`}>
            {c.label}
          </button>
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <ContestSearch value={filters.q} onChange={(q) => set({ q })} />
        <div>
          <label htmlFor="status-filter" className="mb-1 block text-sm font-semibold">Status</label>
          <select id="status-filter" value={filters.status} onChange={(e) => set({ status: e.target.value })} className="w-full rounded-md border border-line bg-surface px-3 py-2">
            {STATUS_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="date-filter" className="mb-1 block text-sm font-semibold">Day ({formatTimeZoneName(tz)})</label>
          <div className="flex gap-2">
            <input id="date-filter" type="date" value={filters.date} onChange={(e) => set({ date: e.target.value })} className="w-full rounded-md border border-line bg-surface px-3 py-2" />
            {filters.date && <button type="button" onClick={() => set({ date: '' })} className="rounded-md px-2 text-sm font-semibold text-pine-dark hover:underline">Clear</button>}
          </div>
        </div>
      </div>
    </section>
  );
}
