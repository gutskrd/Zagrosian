/**
 * Scenes: small pictures of what Hevalo does (HevaloInside.astro) that play once, when they come
 * into view: the garden grows, the pigeon lands, a word is guessed. The markup is the scene as it
 * ends, which is what people see without JavaScript or with reduced motion. Otherwise a scene waits
 * at its beginning (`data-scene="waiting"`) and plays when most of it is on screen; the CSS holds
 * what happens.
 */
import { prefersReducedMotion } from './utils';

export function initScenes() {
  const scenes = document.querySelectorAll<HTMLElement>('[data-scene]');
  if (scenes.length === 0 || prefersReducedMotion() || !('IntersectionObserver' in window)) return;

  const observer = new IntersectionObserver(
    (entries) => {
      for (const { isIntersecting, target } of entries) {
        if (!isIntersecting) continue;
        observer.unobserve(target);
        (target as HTMLElement).dataset.scene = 'playing';
      }
    },
    { threshold: 0.55 },
  );
  for (const scene of scenes) {
    scene.dataset.scene = 'waiting';
    observer.observe(scene);
  }
}
