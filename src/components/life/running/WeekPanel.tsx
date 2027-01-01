import type { WeekStats } from '@/lib/running-stats';
import { formatDay, formatKm } from '@/lib/running-format';
import Reveal from '@/components/Reveal';
import { label, panel } from './styles';

export default function WeekPanel({ weeks, weekStreak, className }: { weeks: WeekStats; weekStreak: number; className: string }) {
  const hasAvg = weeks.avgWeeks >= 2 && weeks.avgKm > 0;
  const delta = weeks.thisKm - weeks.avgKm;
  const fill = hasAvg ? Math.min(100, (weeks.thisKm / weeks.avgKm) * 100) : 0;
  const stats: [string, string][] = [
    ['LAST WEEK', `${formatKm(weeks.lastKm)} km`],
    [hasAvg ? `${weeks.avgWeeks}-WK AVG` : 'AVG WEEK', hasAvg ? `${formatKm(weeks.avgKm)} km` : '--'],
    ['RUNS / WEEK', hasAvg ? formatKm(weeks.avgRuns) : '--'],
    ['STREAK', `${weekStreak} ${weekStreak === 1 ? 'week' : 'weeks'}`],
  ];

  return (
    <Reveal draw className={`${panel} ${className} flex flex-col justify-between gap-5`}>
      <div className="flex flex-col gap-3">
        <div className="flex items-baseline justify-between gap-2">
          <p className={label}>THIS WEEK</p>
          <p className="text-xs text-[var(--terminal-text-dim)] tabular-nums">{formatDay(weeks.start)} - {formatDay(weeks.end)}</p>
        </div>
        <div className="flex flex-wrap items-end gap-x-5 gap-y-2">
          <p className="text-4xl sm:text-5xl font-bold text-[var(--terminal-text)] leading-none tabular-nums">
            {formatKm(weeks.thisKm)}
            <span className="text-lg sm:text-xl text-[var(--terminal-text-muted)] font-normal ml-2">km</span>
          </p>
          <p className="text-xs sm:text-sm text-[var(--terminal-text-muted)] tabular-nums pb-0.5">
            {weeks.thisRuns} {weeks.thisRuns === 1 ? 'run' : 'runs'}
            {/* The week is still in progress, so falling short of the average is distance left, not a deficit. */}
            {hasAvg && (
              <span className={`ml-3 ${delta >= 0 ? 'text-primary' : ''}`}>
                {delta >= 0 ? `▲ ${formatKm(delta)} km above average` : `${formatKm(-delta)} km to average`}
              </span>
            )}
          </p>
        </div>
        {hasAvg && (
          <div className="h-1.5 rounded-full bg-[var(--terminal-border)] overflow-hidden" aria-hidden="true">
            <div className="h-full rounded-full bg-primary" style={{ width: `${fill}%` }} />
          </div>
        )}
      </div>

      <dl className="grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-4 border-t border-[var(--terminal-border)] pt-4">
        {stats.map(([title, value]) => (
          <div key={title} className="flex flex-col gap-1">
            <dt className={label}>{title}</dt>
            <dd className="text-[var(--terminal-text)] text-base sm:text-lg tabular-nums whitespace-nowrap">{value}</dd>
          </div>
        ))}
      </dl>
    </Reveal>
  );
}
