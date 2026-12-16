import { useSyncExternalStore } from 'react';
import { getTimeZone, setTimeZone, subscribeTimeZone } from '../utils/timezone.js';

export function useTimezone() {
  const tz = useSyncExternalStore(subscribeTimeZone, getTimeZone, getTimeZone);
  return [tz, setTimeZone];
}
