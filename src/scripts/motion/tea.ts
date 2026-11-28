import { isBelowFold, prefersReducedMotion } from './utils';

/**
 * The footer's tea scene (FooterTea.astro): the glass fills with tea the first time the scene comes
 * into view. Already on screen when the page loads, it is simply full.
 */
export function initTea() {
  const scene = document.querySelector<HTMLElement>('[data-tea]');
  if (!scene || !('IntersectionObserver' in window) || prefersReducedMotion() || !isBelowFold(scene)) return;

  scene.dataset.state = 'waiting';
  const observer = new IntersectionObserver(
    ([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      scene.dataset.state = 'poured';
    },
    { threshold: 0.5 },
  );
  observer.observe(scene);
}
