import { isBelowFold, prefersReducedMotion } from './utils';

/**
 * The footer's relief (FooterLandscape.astro) builds itself the first time it comes into view: its
 * boards are set down one by one, low to high. Already on screen when the page loads, it is simply
 * there.
 */
export function initLandscape() {
  const relief = document.querySelector<SVGSVGElement>('[data-relief]');
  if (!relief || !('IntersectionObserver' in window) || prefersReducedMotion() || !isBelowFold(relief)) return;

  relief.querySelectorAll<SVGGElement>(':scope > g').forEach((board, index) => (board.style.transitionDelay = `${index * 60}ms`));
  relief.dataset.state = 'waiting';

  const observer = new IntersectionObserver(
    ([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      relief.dataset.state = 'built';
    },
    { threshold: 0.4 },
  );
  observer.observe(relief);
}
