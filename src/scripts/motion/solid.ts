/**
 * Fetches the 3D drawing (../solid) for the carousels marked `data-solid`, once the page is ready and
 * they are near: not with reduced motion, forced colours or data saving, nor without WebGL 2. The
 * page is complete without it.
 */
import { prefersReducedMotion } from './utils';

/** The page has loaded, and what moves in it at first has come to rest. */
async function settled(root: HTMLElement) {
  if (document.readyState !== 'complete') await new Promise((resolve) => window.addEventListener('load', resolve, { once: true }));
  const moving = root.getAnimations({ subtree: true }).filter(({ timeline, effect }) => {
    return timeline === document.timeline && effect?.getComputedTiming().endTime !== Infinity && !(effect as KeyframeEffect).pseudoElement;
  });
  await Promise.allSettled(moving.map(({ finished }) => finished));
}

export function initSolids() {
  const roots = document.querySelectorAll<HTMLElement>('[data-solid]');
  if (roots.length === 0 || prefersReducedMotion() || matchMedia('(forced-colors: active)').matches) return;
  if ((navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return;
  if (!('WebGL2RenderingContext' in window) || !('IntersectionObserver' in window)) return;

  const near = new IntersectionObserver(
    (entries) => {
      for (const { isIntersecting, target } of entries) {
        if (!isIntersecting) continue;
        near.unobserve(target);
        const root = target as HTMLElement;
        void settled(root)
          .then(() => import('../solid'))
          .then(({ startSolid }) => startSolid(root))
          // Not fetched (offline, say): the page stays as it is.
          .catch(() => undefined);
      }
    },
    { rootMargin: '80% 0px' },
  );
  for (const root of roots) near.observe(root);
}
