'use client';

import { useEffect, useRef } from 'react';
import { siteConfig } from '@/config';
import { usePrefersReducedMotion, whenBootDone } from '@/lib/motion';

const DAY_MS = 86_400_000;
const SCRAMBLE_MS = 900;
const SEGMENTS = ['y', 'd', 'h', 'm', 's', 'ms'] as const;
type Segment = (typeof SEGMENTS)[number];

const pad = (n: number, width = 2) => String(n).padStart(width, '0');
const randomDigits = (len: number) => Array.from({ length: len }, () => Math.floor(Math.random() * 10)).join('');

function ageParts(now: Date): Record<Segment, string> {
  const { year, month, day } = siteConfig.birthDate;

  let years = now.getFullYear() - year;
  const lastBirthday = new Date(now.getFullYear(), month - 1, day);
  if (now < lastBirthday) {
    years--;
    lastBirthday.setFullYear(now.getFullYear() - 1);
  }

  // Whole days via local midnights, so DST shifts don't skew the count.
  const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const days = Math.round((todayMidnight.getTime() - lastBirthday.getTime()) / DAY_MS);
  const t = now.getTime() - todayMidnight.getTime();

  return {
    y: String(years),
    d: pad(days, 3),
    h: pad(Math.floor(t / 3_600_000)),
    m: pad(Math.floor(t / 60_000) % 60),
    s: pad(Math.floor(t / 1000) % 60),
    ms: pad(t % 1000, 3),
  };
}

/**
 * Hacker-style live age: `T+25y 120d 14h03m27s.482▌`.
 * Digits decrypt left to right on first show, then tick every frame. Text is written straight to the
 * DOM so the card around it doesn't re-render at 60fps. Reduced motion: no scramble, no ms,
 * one update a second. Screen readers get a static "N years" instead of a ticking clock.
 */
export default function LiveAge() {
  const refs = useRef<Partial<Record<Segment, HTMLSpanElement | null>>>({});
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    let scrambleStart: number | null = null;

    const render = () => {
      const parts = ageParts(new Date());
      const progress = scrambleStart === null ? 1 : (performance.now() - scrambleStart) / SCRAMBLE_MS;
      SEGMENTS.forEach((seg, i) => {
        const el = refs.current[seg];
        if (!el) return;
        const locked = progress >= (i + 1) / SEGMENTS.length;
        el.textContent = locked ? parts[seg] : randomDigits(parts[seg].length);
      });
    };

    if (reducedMotion) {
      render();
      const id = setInterval(render, 1000);
      return () => clearInterval(id);
    }

    let frame = 0;
    const tick = () => {
      render();
      frame = requestAnimationFrame(tick);
    };
    const cancelBoot = whenBootDone(() => {
      scrambleStart = performance.now();
    });
    scrambleStart = performance.now(); // scramble until boot is done, then the decrypt restarts from there
    tick();

    return () => {
      cancelBoot();
      cancelAnimationFrame(frame);
    };
  }, [reducedMotion]);

  const num = (seg: Segment) => (
    <span ref={(el) => { refs.current[seg] = el; }} className="text-[var(--terminal-text)] glow-text" suppressHydrationWarning>
      --
    </span>
  );
  const unit = (u: string) => <span className="text-[var(--terminal-text-dim)]">{u}</span>;
  const years = ageParts(new Date()).y;

  return (
    <span className="font-mono tabular-nums whitespace-nowrap">
      <span className="sr-only" suppressHydrationWarning>{years} years</span>
      <span aria-hidden="true">
        {unit('T+')}{num('y')}{unit('y')} {num('d')}{unit('d')} {num('h')}{unit('h')}{num('m')}{unit('m')}{num('s')}{unit('s')}
        {!reducedMotion && (
          <>
            {unit('.')}
            <span ref={(el) => { refs.current.ms = el; }} className="text-primary opacity-80" suppressHydrationWarning>---</span>
          </>
        )}
        <span className="blinking-cursor text-primary" />
      </span>
    </span>
  );
}
