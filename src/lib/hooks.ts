import { useEffect, useState } from 'react';
import { usePlanner } from '../context/PlannerContext';
import { getZonedParts, type ZonedParts } from './dates';

/** Reactive wall-clock in the user's configured timezone, refreshed every 30 seconds. */
export function useZonedNow(): ZonedParts & { now: Date } {
  const { state } = usePlanner();
  const timezone = state.settings.timezone;
  const [tick, setTick] = useState(() => new Date());

  useEffect(() => {
    const refresh = () => setTick(new Date());
    const timer = window.setInterval(refresh, 30_000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  return { ...getZonedParts(tick, timezone), now: tick };
}
