/**
 * Scroll-linked feedback on the legal pages (no dependencies): the reading progress bar and the
 * current entry in the contents. Nothing on the site animates in on scroll for its own sake.
 *
 * - Effects share one requestAnimationFrame loop: each frame reads layout for every effect first,
 *   then writes, and effects only run while their element is near the viewport.
 * - Only transform is animated.
 *
 * CSP: no HTML is generated and no style attributes are written. Styles are set through the CSSOM
 * (`element.style`), which the Content-Security-Policy allows, and no Trusted Types sinks are used.
 *
 * Accessibility: both are functional feedback rather than decoration, so they also run with reduced
 * motion. Without JS everything is visible and static.
 */

import { clamp } from '../utils/math';
import { prefersReducedMotion } from './utils';

/**
 * Whether the browser supports CSS scroll-driven animations (`animation-timeline`), which run off
 * the main thread. Where supported, the reading progress is left to CSS.
 */
const cssScrollTimelines = () => typeof CSS !== 'undefined' && CSS.supports('animation-timeline: view()');

// --- Scroll-linked effects ---

interface ScrollEffect {
  /** Element whose visibility toggles the effect. */
  target: Element;
  /** Reads layout. Called for every active effect before any `render`. */
  measure(viewportHeight: number): void;
  /** Writes styles. */
  render(): void;
}

function runScrollEffects(effects: ScrollEffect[]) {
  if (effects.length === 0) return;

  const byTarget = new Map(effects.map((effect) => [effect.target, effect]));
  const active = new Set<ScrollEffect>();
  let queued = false;
  let measured = false;

  const measure = () => {
    // Use the layout viewport height (`clientHeight`), which stays fixed as mobile browser chrome
    // collapses; `innerHeight` follows the chrome and would make effects jump on every scroll
    // reversal.
    const viewportHeight = document.documentElement.clientHeight;
    for (const effect of active) effect.measure(viewportHeight);
  };

  const frame = () => {
    queued = false;
    if (!measured) measure();
    measured = false;
    for (const effect of active) effect.render();
  };

  const request = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(frame);
  };

  // Read layout directly in the scroll handler: scroll events fire before this frame's rAF
  // callbacks write styles, so layout is still clean and reading it is
  // free. Reading after those writes would force a second layout.
  const onScroll = () => {
    measure();
    measured = true;
    request();
  };

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const effect = byTarget.get(entry.target);
        if (!effect) continue;
        if (entry.isIntersecting) active.add(effect);
        else active.delete(effect);
      }
      request();
    },
    { rootMargin: '25% 0px' },
  );

  for (const effect of effects) observer.observe(effect.target);
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', request, { passive: true });
}

// --- Legal pages: reading progress and the active table-of-contents entry ---
// Functional feedback rather than decoration, so these also run with reduced motion.

/** JS fallback for browsers without CSS scroll timelines (LegalLayout.astro). */
function readingProgress(track: HTMLElement, bar: HTMLElement): ScrollEffect {
  let progress = 0;
  return {
    target: track,
    measure() {
      const scrollable = document.documentElement.scrollHeight - window.innerHeight;
      progress = scrollable > 0 ? clamp(window.scrollY / scrollable) : 1;
    },
    render() {
      bar.style.transform = `scaleX(${progress.toFixed(4)})`;
    },
  };
}

function contentsTracker(content: HTMLElement, links: HTMLAnchorElement[]): ScrollEffect {
  const headings = links
    .map((link) => document.getElementById(decodeURIComponent(link.hash.slice(1))))
    .filter((heading): heading is HTMLElement => heading !== null);
  let current = -1;
  let rendered = -2;
  return {
    target: content,
    measure(viewportHeight) {
      const line = viewportHeight * 0.3;
      current = -1;
      headings.forEach((heading, index) => {
        if (heading.getBoundingClientRect().top <= line) current = index;
      });
    },
    render() {
      if (current === rendered) return;
      links.forEach((link, index) => {
        if (index === current) link.setAttribute('aria-current', 'true');
        else link.removeAttribute('aria-current');
      });
      rendered = current;
    },
  };
}

export function initMotion() {
  const effects: ScrollEffect[] = [];

  const track = document.querySelector<HTMLElement>('[data-reading-progress]');
  const bar = track?.firstElementChild;
  if (track && bar instanceof HTMLElement && (prefersReducedMotion() || !cssScrollTimelines())) {
    effects.push(readingProgress(track, bar));
  }

  const content = document.querySelector<HTMLElement>('[data-legal-content]');
  const contentsLinks = [...document.querySelectorAll<HTMLAnchorElement>('[data-toc] a')];
  if (content && contentsLinks.length > 0) effects.push(contentsTracker(content, contentsLinks));

  if ('IntersectionObserver' in window) runScrollEffects(effects);
}
