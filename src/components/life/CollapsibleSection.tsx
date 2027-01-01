'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useUltrawide } from '@/hooks/useUltrawide';
import { scrollToElement } from '@/lib/smooth-scroll';
import TypedText from '@/components/TypedText';

// Just past the .accordion-body transition in globals.css.
const OPENED_MS = 300;

interface CollapsibleSectionProps {
  id: string;
  title: string;
  icon: string;
  /** One line shown in the bar, open or closed, so a closed section still says something. */
  summary?: ReactNode;
  defaultOpen?: boolean;
  children: ReactNode;
}

/**
 * A titled bar that expands its section. The content mounts on first open, so its entrance animations play then,
 * and stays mounted afterwards, so closing it never stops a playing track.
 * On ultrawide screens the sections sit side by side with room to spare, so there they are always open.
 */
export default function CollapsibleSection({ id, title, icon, summary, defaultOpen = false, children }: CollapsibleSectionProps) {
  const ultrawide = useUltrawide();
  const [expanded, setExpanded] = useState(defaultOpen);
  const [mounted, setMounted] = useState(defaultOpen);
  const open = expanded || ultrawide;
  const sectionRef = useRef<HTMLElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const bodyId = `${id}-content`;

  // A link to the section opens it. Clicks are watched too: a second click on the same #link fires no hashchange.
  useEffect(() => {
    let settle = 0;
    const show = () => {
      if (bodyRef.current?.dataset.open === 'true') return;
      // The browser scrolls while the section is still closed and can hit the end of the page, so aim again once it is open.
      window.clearTimeout(settle);
      settle = window.setTimeout(() => sectionRef.current && scrollToElement(sectionRef.current), OPENED_MS);
      setExpanded(true);
      setMounted(true);
    };
    const onHash = () => {
      if (window.location.hash === `#${id}`) show();
    };
    const onClick = (event: MouseEvent) => {
      if (event.target instanceof Element && event.target.closest(`a[href$="#${id}"]`)) show();
    };
    const arrival = requestAnimationFrame(onHash);
    window.addEventListener('hashchange', onHash);
    document.addEventListener('click', onClick);
    return () => {
      cancelAnimationFrame(arrival);
      window.clearTimeout(settle);
      window.removeEventListener('hashchange', onHash);
      document.removeEventListener('click', onClick);
    };
  }, [id]);

  const toggle = () => {
    setExpanded(!expanded);
    setMounted(true);
  };

  const heading = (
    <>
      <span aria-hidden="true" className="material-symbols-outlined text-primary text-lg sm:text-xl">{icon}</span>
      <TypedText text={title} />
    </>
  );

  return (
    <section ref={sectionRef} id={id} className="font-mono scroll-mt-20">
      <div className="relative flex flex-wrap items-center gap-x-4 gap-y-1 rounded border border-[var(--terminal-border)] bg-[var(--terminal-surface)] px-4 py-3 sm:px-5 transition-colors focus-within:border-primary hover:border-primary/50">
        <h2 className="text-base sm:text-lg font-bold text-[var(--terminal-text)]">
          {ultrawide ? (
            <span className="flex items-center gap-2">{heading}</span>
          ) : (
            // The ::after stretches the click target over the whole bar.
            <button type="button" onClick={toggle} aria-expanded={open} aria-controls={bodyId} className="flex items-center gap-2 text-left after:absolute after:inset-0">
              {heading}
            </button>
          )}
        </h2>
        {summary && <p className="order-last w-full min-w-0 truncate text-xs text-[var(--terminal-text-muted)] tabular-nums sm:order-none sm:w-auto sm:flex-1 sm:text-right">{summary}</p>}
        {!ultrawide && (
          <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={`ml-auto shrink-0 text-primary transition-transform duration-[250ms] sm:ml-0 ${open ? 'rotate-90' : ''}`}>
            <path d="m6 3 5 5-5 5" />
          </svg>
        )}
      </div>
      <div ref={bodyRef} id={bodyId} className="accordion-body" data-open={open}>
        <div className="min-h-0 overflow-hidden">
          <div className="pt-4">{(mounted || ultrawide) && children}</div>
        </div>
      </div>
    </section>
  );
}
