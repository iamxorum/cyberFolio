import type { ReactNode } from 'react';
import Reveal from '@/components/Reveal';

/** A titled group of running panels that share one time span. */
export default function RunGroup({ command, title, children }: { command: string; title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 sm:gap-4">
      <Reveal className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-xs sm:text-sm">
        <h3 className="font-bold text-[var(--terminal-text)]">{title}</h3>
        <span aria-hidden="true" className="text-[var(--terminal-text-dim)]"><span className="text-primary">$</span> strava {command}</span>
      </Reveal>
      {children}
    </div>
  );
}
