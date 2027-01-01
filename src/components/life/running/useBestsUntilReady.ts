import { useEffect, useState } from 'react';
import type { PersonalBest } from '@/lib/strava';

const BESTS_POLL_MS = 4000;
const BESTS_MAX_POLLS = 15;

/** Polls the small bests endpoint (not a full page refresh) until the bests are indexed or it gives up. */
export function useBestsUntilReady(initial: PersonalBest[] | null) {
  const [polled, setPolled] = useState<PersonalBest[] | null>(null);
  const [gaveUp, setGaveUp] = useState(false);
  const pending = initial === null && polled === null;

  useEffect(() => {
    if (!pending) return;
    let polls = 0;
    const controller = new AbortController();
    const timer = setInterval(async () => {
      if (++polls > BESTS_MAX_POLLS) {
        clearInterval(timer);
        setGaveUp(true);
        return;
      }
      try {
        const res = await fetch('/api/running-bests', { signal: controller.signal, cache: 'no-store' });
        const body: { bests: PersonalBest[] | null } = await res.json();
        if (body.bests) setPolled(body.bests);
      } catch {
        // Offline or aborted: the next tick tries again.
      }
    }, BESTS_POLL_MS);
    return () => {
      clearInterval(timer);
      controller.abort();
    };
  }, [pending]);

  return { bests: initial ?? polled, gaveUp };
}
