import { isBelowFold, prefersReducedMotion } from './utils';

/** Longest the pour can take (FooterTea.astro), in case its end event never comes. */
const POUR_MS = 4200;

/**
 * The footer's tea scene (FooterTea.astro): the first time the wordmark is fully in view, by which
 * time the hands have come together, the teapot pours and the glass fills. Already on screen when
 * the page loads, or with reduced motion, the glass is simply full.
 */
export function initTea() {
  const scene = document.querySelector<HTMLElement>('[data-tea]');
  const stage = scene?.parentElement;
  if (!scene || !stage || !('IntersectionObserver' in window) || prefersReducedMotion() || !isBelowFold(scene)) return;
  const pour = [...scene.querySelectorAll<SVGAnimationElement>('.tea__pour')];
  if (!pour.length || pour.some((animation) => typeof animation.beginElement !== 'function')) return;

  scene.dataset.state = 'waiting';
  const served = () => {
    scene.dataset.state = 'served';
  };
  const observer = new IntersectionObserver(
    ([entry]) => {
      if (entry.intersectionRatio < 0.98) return;
      observer.disconnect();
      for (const animation of pour) animation.beginElement();
      scene.dataset.state = 'pouring';
      pour[0].addEventListener('endEvent', served, { once: true });
      window.setTimeout(served, POUR_MS);
    },
    { threshold: 0.98 },
  );
  observer.observe(stage);
}
