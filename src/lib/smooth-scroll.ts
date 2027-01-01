import type Lenis from 'lenis';

/** Keeps #anchor jumps clear of the sticky header and the About quick-nav bar. */
export const ANCHOR_OFFSET = -128;

let active: Lenis | null = null;

/** Called by SmoothScroll, which owns the instance. */
export function setActiveLenis(lenis: Lenis | null) {
  active = lenis;
}

/** Scrolls to an element through Lenis when it runs, natively otherwise. Safe to call right after the page changed height. */
export function scrollToElement(el: HTMLElement) {
  if (!active) {
    el.scrollIntoView();
    return;
  }
  // Lenis measures the page on a delay, and until then it would stop at the old bottom.
  active.resize();
  active.scrollTo(el, { offset: ANCHOR_OFFSET });
}
