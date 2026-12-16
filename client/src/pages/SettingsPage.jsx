import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth.js';
import { usePlatforms } from '../hooks/usePlatforms.js';
import { useTimezone } from '../hooks/useTimezone.js';
import { listTimeZones } from '../utils/timezone.js';
import PlatformSelector from '../components/platform/PlatformSelector.jsx';
import CalendarConnection from '../components/calendar/CalendarConnection.jsx';
import Button from '../components/common/Button.jsx';

const NOTICES = {
  connected: ['ok', 'Google Calendar connected.'],
  denied: ['bad', 'Calendar access was not granted. Connect again when you are ready.'],
  scope_missing: ['bad', 'Calendar permission was not included. Please allow access to calendar events.'],
  no_refresh_token: ['bad', 'Google did not return long-term access. Remove DSA Sync from your Google account permissions and connect again.'],
  invalid_state: ['bad', 'The connection request expired. Please try again.'],
  error: ['bad', 'We could not connect your calendar. Please try again.'],
};

export default function SettingsPage() {
  const { user, refresh } = useAuth();
  const { platforms, saving, save } = usePlatforms();
  const [tz, setTz] = useTimezone();
  const [params, setParams] = useSearchParams();
  const [selected, setSelected] = useState(user.followedPlatforms);
  const [autoSync, setAutoSync] = useState(user.autoSync);
  const [feedback, setFeedback] = useState(null);
  const zones = useMemo(() => listTimeZones(), []);

  const [notice] = useState(() => NOTICES[params.get('calendar')] || null);
  useEffect(() => { if (params.get('calendar')) { refresh(); setParams({}, { replace: true }); } }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const dirty = autoSync !== user.autoSync || [...selected].sort().join() !== [...user.followedPlatforms].sort().join();
  const onSave = async () => {
    setFeedback(null);
    try { await save({ platforms: selected, autoSync }); setFeedback({ ok: true, text: 'Settings saved.' }); }
    catch (e) { setFeedback({ ok: false, text: e.message }); }
  };

  return (
    <div className="space-y-8">
      <h1 className="text-3xl font-extrabold tracking-tight">Settings</h1>
      {notice && <p role="status" className={`rounded-md px-4 py-3 text-sm ${notice[0] === 'ok' ? 'bg-pine-soft text-pine-dark' : 'bg-amber-soft text-amber'}`}>{notice[1]}</p>}

      <section className="space-y-3" aria-labelledby="s-platforms">
        <h2 id="s-platforms" className="text-xl font-bold">Platforms you follow</h2>
        <p className="text-muted">Your dashboard and automatic calendar sync only include these.</p>
        <PlatformSelector platforms={platforms} selected={selected} onChange={setSelected} disabled={saving} />
      </section>

      <section className="space-y-3" aria-labelledby="s-auto">
        <h2 id="s-auto" className="text-xl font-bold">Automatic synchronization</h2>
        <label className="flex cursor-pointer items-start gap-3 rounded-md border border-line bg-surface p-4">
          <input type="checkbox" className="mt-1 h-4 w-4 accent-pine" checked={autoSync} onChange={(e) => setAutoSync(e.target.checked)} />
          <span>
            <span className="block font-semibold">Add new contests to my calendar automatically</span>
            <span className="text-sm text-muted">Applies to the platforms above. Requires a connected calendar.{!user.calendar.connected && autoSync ? ' Connect your calendar below for this to take effect.' : ''}</span>
          </span>
        </label>
      </section>

      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={onSave} disabled={!dirty || saving || selected.length === 0}>{saving ? 'Saving…' : 'Save changes'}</Button>
        {selected.length === 0 && <span className="text-sm text-live">Follow at least one platform.</span>}
        {feedback && <span role="status" className={`text-sm ${feedback.ok ? 'text-pine-dark' : 'text-live'}`}>{feedback.text}</span>}
      </div>

      <section className="space-y-3 border-t border-line pt-8" aria-labelledby="s-cal">
        <h2 id="s-cal" className="text-xl font-bold">Google Calendar</h2>
        <CalendarConnection />
      </section>

      <section className="space-y-3 border-t border-line pt-8" aria-labelledby="s-tz">
        <h2 id="s-tz" className="text-xl font-bold">Timezone</h2>
        <p className="text-muted">Times are shown in this timezone. Your calendar events keep the exact start time whatever you choose.</p>
        <label htmlFor="tz" className="sr-only">Timezone</label>
        <select id="tz" value={tz} onChange={(e) => setTz(e.target.value)} className="w-full max-w-sm rounded-md border border-line bg-surface px-3 py-2">
          {(zones.includes(tz) ? zones : [tz, ...zones]).map((z) => <option key={z} value={z}>{z}</option>)}
        </select>
      </section>
    </div>
  );
}
