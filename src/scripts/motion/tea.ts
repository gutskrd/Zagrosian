import { isBelowFold, prefersReducedMotion } from './utils';

/**
 * The footer's tea scene (FooterTea.astro): the first time it comes into view, the glass is set
 * down on the open hand and the tattoos ink in. Already on screen when the page loads, it is simply
 * there.
 */
export function initTea() {
  const scene = document.querySelector<HTMLElement>('[data-tea]');
  if (!scene || !('IntersectionObserver' in window) || prefersReducedMotion() || !isBelowFold(scene)) return;

  scene.dataset.state = 'waiting';
  const observer = new IntersectionObserver(
    ([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      scene.dataset.state = 'served';
    },
    { threshold: 0.5 },
  );
  observer.observe(scene);
}
