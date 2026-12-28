/**
 * Carousels: Hevalo's phones in the hero and the posters of its legends. The slides stand in a ring;
 * this file only says where each one is (`data-pos`: 0 in front, -1 and 1 beside it, and so on), and
 * the component's CSS decides what that looks like and moves them.
 *
 * - The show turns by itself while it is on screen, at the pace of the current mark filling up (a CSS
 *   animation: when it ends, the next slide comes), so it also waits when the tab is in the
 *   background. It has a pause button, and stops for good once someone takes over: with a mark, a
 *   slide at the side, or a swipe.
 * - With reduced motion it doesn't turn by itself, and there is nothing to pause.
 * - Without JavaScript the slides stay where the markup puts them.
 */
import { clamp } from '../utils/math';
import { prefersReducedMotion } from './utils';

/** How far a finger has to move before it is a swipe, and how far (or fast) for it to turn the ring. */
const SWIPE_START = 8;
const SWIPE_TURN = 0.18;
const SWIPE_SPEED = 0.35;

function carousel(root: HTMLElement) {
  const track = root.querySelector<HTMLElement>('[data-carousel-track]');
  const slides = [...root.querySelectorAll<HTMLElement>('[data-carousel-slide]')];
  const marks = [...root.querySelectorAll<HTMLButtonElement>('[data-carousel-mark]')];
  const toggle = root.querySelector<HTMLButtonElement>('[data-carousel-toggle]');
  const count = slides.length;
  if (!track || !toggle || count < 3) return;

  let current = 0;
  /** The shortest way round the ring from the current slide to `index`. */
  const offset = (index: number) => {
    const steps = (((index - current) % count) + count) % count;
    return steps > count / 2 ? steps - count : steps;
  };

  const turnTo = (index: number) => {
    const steps = offset(index);
    if (steps === 0) return;
    current = (index + count) % count;
    slides.forEach((slide, at) => {
      const before = Number(slide.dataset.pos);
      const after = offset(at);
      // Round the back, from one end of the row to the other.
      slide.toggleAttribute('data-wrap', after !== before - steps);
      slide.dataset.pos = String(after);
      if (at === current) marks[at]?.setAttribute('aria-current', 'true');
      else marks[at]?.removeAttribute('aria-current');
    });
  };

  const show = (state: 'playing' | 'paused') => {
    root.dataset.carousel = state;
    toggle.setAttribute('aria-label', (state === 'playing' ? toggle.dataset.pause : toggle.dataset.play) ?? '');
  };

  /** Someone takes over: the show stops turning by itself. */
  const take = (index: number) => {
    if (root.dataset.carousel === 'playing') show('paused');
    turnTo(index);
  };

  marks.forEach((mark, index) => mark.addEventListener('click', () => take(index)));
  slides.forEach((slide, index) =>
    slide.addEventListener('click', () => {
      if (index !== current) take(index);
    }),
  );

  if (!prefersReducedMotion() && 'IntersectionObserver' in window) {
    toggle.hidden = false;
    show('playing');
    toggle.addEventListener('click', () => show(root.dataset.carousel === 'playing' ? 'paused' : 'playing'));
    root.addEventListener('animationend', (event) => {
      if (event.pseudoElement === '::after' && marks.includes(event.target as HTMLButtonElement)) turnTo(current + 1);
    });
    new IntersectionObserver(
      ([entry]) => {
        root.toggleAttribute('data-in-view', entry?.isIntersecting ?? false);
      },
      { threshold: 0.35 },
    ).observe(track);
  }

  // --- Swiping: the ring follows the finger, then settles ---
  let start: { id: number; x: number; y: number; time: number; step: number } | undefined;
  let dragged = 0;

  const release = () => {
    start = undefined;
    dragged = 0;
    root.removeAttribute('data-dragging');
    track.style.removeProperty('--drag');
  };

  track.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse' || !event.isPrimary) return;
    const front = slides[current]?.getBoundingClientRect();
    const next = slides[(current + 1) % count]?.getBoundingClientRect();
    if (!front || !next) return;
    // From one slide's middle to the next one's; negative in right-to-left pages.
    const step = next.left + next.width / 2 - (front.left + front.width / 2);
    if (step !== 0) start = { id: event.pointerId, x: event.clientX, y: event.clientY, time: event.timeStamp, step };
  });

  track.addEventListener('pointermove', (event) => {
    if (!start || event.pointerId !== start.id) return;
    const x = event.clientX - start.x;
    if (!root.hasAttribute('data-dragging')) {
      if (Math.abs(x) < SWIPE_START || Math.abs(x) < Math.abs(event.clientY - start.y)) return;
      root.setAttribute('data-dragging', '');
      track.setPointerCapture(event.pointerId);
    }
    // The three phones have none waiting beyond the ones at the sides: they give half a turn.
    const reach = count > 3 ? 1 : 0.5;
    dragged = clamp(x / start.step, -reach, reach);
    track.style.setProperty('--drag', dragged.toFixed(4));
  });

  track.addEventListener('pointerup', (event) => {
    if (!start || event.pointerId !== start.id) return;
    const speed = dragged / Math.max(event.timeStamp - start.time, 1);
    const turn = Math.abs(dragged) > SWIPE_TURN || Math.abs(speed) * 1000 > SWIPE_SPEED ? -Math.sign(dragged) : 0;
    const swiped = root.hasAttribute('data-dragging');
    release();
    if (swiped && turn !== 0) take(current + turn);
  });

  track.addEventListener('pointercancel', release);
}

export function initCarousels() {
  for (const root of document.querySelectorAll<HTMLElement>('[data-carousel]')) carousel(root);
}
