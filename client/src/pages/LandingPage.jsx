import { useMemo } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth.js';
import Button from '../components/common/Button.jsx';
import ContestCountdown from '../components/contest/ContestCountdown.jsx';

// Illustrative only: a fixed example card (never real contest data) with a live countdown.
const EXAMPLE_START_MS = () => Date.now() + (5 * 60 + 32) * 60000;

const STEPS = [
  { title: 'Pick your platforms', text: 'Follow Codeforces, LeetCode and CodeChef. Everything else stays out of your way.' },
  { title: 'See what is next', text: 'One list in your own timezone, with a countdown and the contest link.' },
  { title: 'Stay on your calendar', text: 'Add a contest in one click, or let DSA Sync add them for you. Each event reminds you an hour before. If a contest moves, your event moves with it.' },
];

export default function LandingPage() {
  const { user, status, login } = useAuth();
  const example = useMemo(() => {
    const start = EXAMPLE_START_MS();
    return { status: 'upcoming', startTime: new Date(start).toISOString(), endTime: new Date(start + 7200000).toISOString() };
  }, []);
  if (status === 'authenticated' && user) return <Navigate to="/dashboard" replace />;
  return (
    <div className="space-y-20">
      <section className="grid items-center gap-10 md:grid-cols-[1.2fr_1fr]">
        <div>
          <h1 className="text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl">Every coding contest, already on your calendar.</h1>
          <p className="mt-5 max-w-prose text-lg text-muted">DSA Sync gathers upcoming contests from Codeforces, LeetCode and CodeChef, and adds the ones you care about to Google Calendar with a reminder.</p>
          <div className="mt-8 flex flex-wrap items-center gap-4">
            <Button onClick={() => login('/dashboard')} className="px-6 py-3 text-base">Sign in with Google</Button>
            <span className="text-sm text-muted">We only ask for calendar access when you connect it.</span>
          </div>
        </div>
        <div aria-label="Example contest card" className="rotate-1 rounded-lg border border-line bg-surface p-5 shadow-card">
          <p className="text-xs font-semibold text-muted">Example</p>
          <p className="mt-2 text-sm font-bold text-cf">Codeforces</p>
          <p className="text-xl font-bold">Codeforces Round (Div. 2)</p>
          <p className="mt-1 text-sm text-muted">Duration 2h</p>
          <div className="mt-4"><ContestCountdown contest={example} large /></div>
          <p className="mt-3 inline-flex items-center gap-1.5 text-xs text-muted"><span className="h-2 w-2 rounded-full bg-pine" /> On your calendar, reminder 1 hour before</p>
        </div>
      </section>

      <section aria-labelledby="how">
        <h2 id="how" className="text-2xl font-extrabold tracking-tight">How it works</h2>
        <ol className="mt-6 grid gap-6 md:grid-cols-3">
          {STEPS.map((s) => (
            <li key={s.title} className="border-t-2 border-ink pt-4">
              <h3 className="text-lg font-bold">{s.title}</h3>
              <p className="mt-1.5 text-muted">{s.text}</p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
