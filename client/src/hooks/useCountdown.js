import { useEffect, useState } from 'react';
import { now } from '../utils/clock.js';

export const computeRemaining = (targetIso, nowMs = now()) => new Date(targetIso).getTime() - nowMs;

// Remaining ms until targetIso. Derived from the absolute instant on every tick, never accumulated.
export function useCountdown(targetIso, enabled = true) {
  const [remaining, setRemaining] = useState(() => computeRemaining(targetIso));
  useEffect(() => {
    setRemaining(computeRemaining(targetIso));
    if (!enabled) return undefined;
    const id = setInterval(() => setRemaining(computeRemaining(targetIso)), 1000);
    return () => clearInterval(id);
  }, [targetIso, enabled]);
  return remaining;
}
