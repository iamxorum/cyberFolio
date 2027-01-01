import { use } from 'react';
import type { RunningData } from '@/lib/strava';
import type { GamingData } from '@/lib/steam';
import { formatKm } from '@/lib/running-format';

/** Stands in for a summary while its feed loads. A span, because it sits inside a paragraph. */
export function SummarySkeleton() {
  return <span aria-hidden="true" className="inline-block h-3 w-40 animate-pulse rounded bg-[var(--terminal-surface-alt)] align-middle" />;
}

export function RunningSummary({ running }: { running: Promise<RunningData | null> }) {
  const data = use(running);
  if (!data) return 'feed offline';
  return `${formatKm(data.weeks.thisKm)} km this week · ${data.weekStreak}-week streak`;
}

export function GamingSummary({ gaming }: { gaming: Promise<GamingData | null> }) {
  const data = use(gaming);
  if (!data) return 'feed offline';
  if (data.nowPlaying) return `playing ${data.nowPlaying}`;
  const latest = data.recent[0];
  if (latest) return `${latest.name} · ${latest.recentHours.toLocaleString('en-US', { maximumFractionDigits: 1 })}h in the last 2 weeks`;
  return `${data.gameCount.toLocaleString('en-US')} games · ${Math.round(data.totalHours).toLocaleString('en-US')}h played`;
}
