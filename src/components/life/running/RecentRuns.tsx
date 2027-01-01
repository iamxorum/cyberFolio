import type { RecentRun } from '@/lib/strava';
import { formatDayShort, formatDuration, formatKm, formatPace } from '@/lib/running-format';
import { revealDelay } from '@/lib/motion';
import Reveal from '@/components/Reveal';
import RouteTrace from './RouteTrace';
import { label, panel } from './styles';

export default function RecentRuns({ runs, today, className }: { runs: RecentRun[]; today: string; className: string }) {
  return (
    <Reveal draw className={`${panel} ${className} flex flex-col gap-3 min-w-0`}>
      <p className={label}>RECENT RUNS</p>
      {runs.length === 0 ? (
        <p className="text-xs text-[var(--terminal-text-muted)]">No public runs yet.</p>
      ) : (
        <ul className="flex-1 grid grid-cols-2 sm:grid-cols-3 sm:grid-rows-2 gap-2 sm:gap-3">
          {runs.map((run, index) => (
            <li
              key={run.id}
              data-reveal
              style={revealDelay(300 + index * 70)}
              className="scroll-reveal flex flex-col gap-2 border border-[var(--terminal-border)] rounded p-3 hover:bg-[var(--terminal-hover-overlay)] transition-colors min-w-0"
            >
              <div className="flex-1 min-h-[7rem] w-full">
                <RouteTrace route={run.route} />
              </div>
              <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                <span className="text-base font-bold text-[var(--terminal-text)] tabular-nums">{formatKm(run.distanceKm, 2)}<span className="text-xs text-[var(--terminal-text-dim)] font-normal ml-0.5">km</span></span>
                <span className="text-xs text-[var(--terminal-text-dim)] whitespace-nowrap">{formatDayShort(run.date, today)}</span>
              </div>
              <p className="text-xs text-[var(--terminal-text-muted)] truncate" title={run.name}>{run.name}</p>
              <p className="text-xs text-[var(--terminal-text-dim)] tabular-nums">
                {formatPace(run.movingTimeSec, run.distanceKm)} · {formatDuration(run.movingTimeSec)}{run.elevationM >= 1 && <> · {Math.round(run.elevationM)} m</>}
              </p>
            </li>
          ))}
        </ul>
      )}
    </Reveal>
  );
}
