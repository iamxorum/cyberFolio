import type { PersonalBest } from '@/lib/strava';
import { formatDay, formatDuration, formatPace } from '@/lib/running-format';
import { STAGGER_STEP_MS, revealDelay } from '@/lib/motion';
import Reveal from '@/components/Reveal';
import { label, panel } from './styles';
import { useBestsUntilReady } from './useBestsUntilReady';

const EFFORT_LABELS: Record<PersonalBest['effort'], string> = {
  '5K': '5K',
  '10K': '10K',
  'Half-Marathon': 'HALF',
  Marathon: 'MARATHON',
};

function BestsList({ bests }: { bests: PersonalBest[] }) {
  return (
    <Reveal className="contents">
      <ul className="flex flex-col">
        {bests.map((pb, index) => (
          <li key={pb.effort} data-reveal style={revealDelay(300 + index * 70)} className="scroll-reveal flex flex-col gap-0.5 border-t border-[var(--terminal-border)] first:border-0 py-2 first:pt-0 last:pb-0">
            <div className="flex items-baseline justify-between gap-2 text-xs text-[var(--terminal-text-dim)]">
              <span className="tracking-widest">{EFFORT_LABELS[pb.effort]}</span>
              <span className="tabular-nums">{formatDay(pb.date)} {pb.date.slice(0, 4)}</span>
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-lg font-bold text-[var(--terminal-text)] tabular-nums leading-tight">{formatDuration(pb.timeSec)}</span>
              <span className="text-xs text-[var(--terminal-text-muted)] tabular-nums">{formatPace(pb.timeSec, pb.distanceKm)}</span>
            </div>
          </li>
        ))}
      </ul>
    </Reveal>
  );
}

// The panel itself stays mounted across the 4s polls (a remount replayed its entrance on every refresh, which
// flashed on phones). Only the list mounts late, so its rows get observed once the bests arrive.
export default function PersonalBests({ initial, className }: { initial: PersonalBest[] | null; className: string }) {
  const { bests, gaveUp } = useBestsUntilReady(initial);

  return (
    <Reveal draw delay={STAGGER_STEP_MS} className={`${panel} ${className} flex flex-col gap-3`}>
      <div className="flex items-baseline justify-between gap-2">
        <p className={label}>PERSONAL BESTS</p>
        <p className="text-xs text-[var(--terminal-text-dim)]">all time</p>
      </div>
      {bests === null ? (
        gaveUp ? (
          <p className="text-xs text-[var(--terminal-text-muted)]">Personal bests are unavailable right now.</p>
        ) : (
          <p className="text-xs text-[var(--terminal-text-muted)] animate-pulse">INDEXING_BEST_EFFORTS...</p>
        )
      ) : bests.length === 0 ? (
        <p className="text-xs text-[var(--terminal-text-muted)]">No best efforts recorded yet.</p>
      ) : (
        <BestsList bests={bests} />
      )}
    </Reveal>
  );
}
