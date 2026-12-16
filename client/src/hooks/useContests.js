import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchContests } from '../services/contestService.js';
import { setServerTime } from '../utils/clock.js';

export function useContests(params) {
  const [state, setState] = useState({ contests: [], meta: null, loading: true, error: null });
  const key = JSON.stringify(params);
  const [tick, setTick] = useState(0);
  const ctrl = useRef(null);

  useEffect(() => {
    ctrl.current?.abort();
    const c = new AbortController();
    ctrl.current = c;
    setState((s) => ({ ...s, loading: true, error: null }));
    fetchContests(JSON.parse(key), c.signal)
      .then(({ data, meta }) => {
        if (meta?.serverTime) setServerTime(meta.serverTime);
        setState({ contests: data.contests, meta, loading: false, error: null });
      })
      .catch((error) => { if (error.name !== 'AbortError') setState((s) => ({ ...s, loading: false, error })); });
    return () => c.abort();
  }, [key, tick]);

  const refetch = useCallback(() => setTick((t) => t + 1), []);
  return { ...state, refetch };
}
