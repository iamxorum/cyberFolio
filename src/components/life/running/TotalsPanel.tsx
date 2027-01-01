import type { RunTotals, YearTotals } from '@/lib/running-stats';
import { formatHours, formatKm, formatPace } from '@/lib/running-format';
import { STAGGER_STEP_MS } from '@/lib/motion';
import Reveal from '@/components/Reveal';
import { label, panel } from './styles';

/** This year, last year and all time. Last year is left out when it has no runs. */
export default function TotalsPanel({
  thisYear,
  lastYear,
  allTime,
  className,
}: {
  thisYear: YearTotals;
  lastYear: YearTotals;
  allTime: RunTotals;
  className: string;
}) {
  const rows: [string, RunTotals][] = [
    [String(thisYear.year), thisYear],
    ...(lastYear.count > 0 ? [[String(lastYear.year), lastYear] as [string, RunTotals]] : []),
    ['ALL TIME', allTime],
  ];

  return (
    <Reveal draw delay={STAGGER_STEP_MS} className={`${panel} ${className} flex flex-col gap-3`}>
      <p className={label}>TOTALS</p>
      <dl className="flex-1 flex flex-col justify-between">
        {rows.map(([title, totals]) => (
          <div key={title} className="flex flex-col gap-0.5 border-t border-[var(--terminal-border)] first:border-0 py-2 first:pt-0 last:pb-0 tabular-nums">
            <div className="flex items-baseline justify-between gap-2">
              <dt className={label}>{title}</dt>
              <dd className="text-lg font-bold text-[var(--terminal-text)] leading-tight">
                {formatKm(totals.distanceKm, 0)}<span className="text-xs text-[var(--terminal-text-dim)] font-normal ml-1">km</span>
              </dd>
            </div>
            <dd className="text-xs text-[var(--terminal-text-muted)] text-right">
              {totals.count === 0
                ? 'no runs yet'
                : `${totals.count} ${totals.count === 1 ? 'run' : 'runs'} · ${formatHours(totals.movingTimeSec)} · ${formatPace(totals.movingTimeSec, totals.distanceKm)}`}
            </dd>
          </div>
        ))}
      </dl>
    </Reveal>
  );
}
