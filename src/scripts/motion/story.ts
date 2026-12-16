/**
 * Scroll-driven homepage story (Story.astro) and the way into it from the hero (Hero.astro), where
 * a letter lies closed by the logo, the wax seal (Letter.astro, Stamp.astro, SealLogo.astro).
 *
 * As the hero scrolls away the letter is opened, fixed to the screen:
 *
 * - the seal is torn off the flap and falls out of the screen. It does not come back;
 * - the flap swings up on the envelope's top edge;
 * - a blank sheet of paper slides up out of the envelope and keeps coming, its lower end never
 *   leaving the pocket, while the view closes in on it: the envelope grows past the edges of the
 *   screen until the sheet is all there is, in the page's colour. It has become the page.
 *
 * The opening ends as the story's values reach the foot of the screen. From there the page just
 * scrolls on: the values come up it to their place, where the stage is pinned:
 *
 * 1. The values are read one at a time, each at full strength in its turn, then all together.
 * 2. The values exit, and on the same page the glass sun (GlassSun.astro) rises and settles while
 *    the motto reveals word by word. They stay as they are when the stage unpins: the page keeps
 *    its own colours throughout, and nothing is laid over it.
 *
 * Every frame is a pure function of scroll position, so scrolling back reverses it. Layout is
 * measured on load and resize only; per-frame updates set transforms, opacity and custom properties
 * through the CSSOM (CSP-safe).
 *
 * Rendering: everything animates with compositor-only transforms. The letter and the seal are laid
 * out once, at the size they have in the hero, and the sun once at its largest; they are only
 * translated and scaled afterwards. Nothing reflows during the sequence, so there is no layout
 * shift. The sun keeps `will-change` and is re-rasterized (`redraw`) only when its on-screen scale
 * crosses a sqrt(2) step (`rung`), so its texture stays within 1.41x of its display size.
 *
 * theme-init.js reserves space for the story (`data-story`) before first paint when motion is
 * allowed; this module activates it. Without JS or with reduced motion, the story is a static
 * section and the letter stays in the hero, sealed.
 */

import { clamp, mix, smoothstep } from '../utils/math';

/** Geometric interpolation, so each scroll step scales by the same factor. */
const zoom = (from: number, to: number, t: number) => from * (to / from) ** t;

/**
 * Index of `size` on a ladder of sqrt(2) steps around `base`. A layer is re-rasterized only when it
 * moves to another rung, so it is never scaled more than 1.41x from its raster size.
 */
const rung = (base: number, size: number) => Math.round(2 * Math.log2(size / base));

/*
 * The letter's timeline, as fractions of the scroll from the hero to the moment the story's values
 * reach the foot of the screen.
 */
/** The seal is torn off the flap and falls out of the screen. */
const TEAR = [0.03, 0.36];
/** The flap swings open. */
const SWING = [0.14, 0.44];
/** The sheet slides out, at first by this much of the envelope's height. */
const DRAW = [0.36, 0.68];
const DRAWN = 0.5;
/** The view closes in on the sheet, which keeps coming, until it covers the screen: the page. */
const GROW = [0.54, 1];
/** The sheet in its envelope, as fractions of the envelope's width and height (Letter.astro). */
const SHEET = { left: 0.05, top: 0.07, width: 0.9, height: 0.86 };
/**
 * The lowest point of the pocket's opening, likewise: its edge runs there in a V from the
 * envelope's upper corners (scripts/letter.mjs).
 */
const MOUTH = 318 / 676;
/** The seal comes toward the viewer as it is torn off, by this much of its size. */
const NEARER = 0.16;
/**
 * The envelope and the shadow under it, in its own heights; and how much of that may lie below the
 * foot of the screen where the opening starts. That much comes up into view as it is opened.
 */
const DEEP = 1.06;
const SUNK = 1 / 3;

/* The story's timeline, as fractions of the pinned scroll range. */
/** From each of these on one value is read, it alone at full strength; and how long a turn takes. */
const READ = [0.05, 0.17, 0.28];
const TURN = 0.05;
/** All three values at full strength together, then exiting. */
const STATEMENT = 0.4;
const LIFT = [0.48, 0.56];
/** Sun rises to center, then settles above the motto. */
const SUN = [0.5, 0.68, 0.8];
/** Motto reveals word by word, then its translation. The rest of the range holds them still. */
const WORDS = [0.72, 0.85];
const TRANSLATION = [0.82, 0.89];

/** Element offset from layout only (ignores transforms). */
const place = (element: HTMLElement) => {
  let x = 0;
  let y = 0;
  for (let node: HTMLElement | null = element; node; node = node.offsetParent as HTMLElement | null) {
    x += node.offsetLeft;
    y += node.offsetTop;
  }
  return { x, y, width: element.offsetWidth, height: element.offsetHeight };
};

export function initStory() {
  const root = document.documentElement;
  const story = document.querySelector<HTMLElement>('[data-story-section]');
  const stage = story?.firstElementChild;
  const from = document.querySelector<HTMLElement>('[data-journey-from]');
  const logo = from?.querySelector<HTMLElement>('.stamp');
  const sealed = from?.querySelector<HTMLElement>('.letter');
  const layer = document.querySelector<HTMLElement>('[data-journey-layer]');
  const desk = layer?.querySelector<HTMLElement>('[data-journey-letter]');
  const art = layer?.querySelector<HTMLElement>('.journey__art');
  const tilt = art?.firstElementChild;
  if (
    !root.dataset.story ||
    !story ||
    !(stage instanceof HTMLElement) ||
    !from ||
    !logo ||
    !sealed ||
    !layer ||
    !desk ||
    !art ||
    !(tilt instanceof HTMLElement)
  ) {
    return;
  }

  const find = (selector: string) => story.querySelector<HTMLElement>(selector);
  const heading = find('.story__values');
  const values = [...story.querySelectorAll<HTMLElement>('[data-story-value] > span')];
  // The motto's own sun stays unseen in the layout: it marks where the glass sun settles.
  const sun = find('[data-story-sun]');
  const scene = find('[data-story-scene]');
  const sunrise = find('[data-story-sunrise]');
  // The rotating sun body and the specular band across its face.
  const sunBody = sunrise?.querySelector<HTMLElement>('.glass-sun__body');
  const band = sunrise?.querySelector<SVGElement>('.glass-sun__band');
  const glow = find('[data-story-glow]');
  const words = [...story.querySelectorAll<HTMLElement>('[data-story-word]')];
  const translation = find('[data-story-translation]');
  const progress = find('[data-story-progress]');
  if (!heading || !sun || !scene || !sunrise || !sunBody || !band || !glow || !progress) return;

  // The copy that is torn off is decorative; the original keeps the accessible label.
  const copy = logo.cloneNode(true) as HTMLElement;
  const named = copy.querySelector('[role="img"]');
  named?.removeAttribute('role');
  named?.removeAttribute('aria-label');
  tilt.append(copy);

  // The copy of the letter that is opened, and its parts.
  const envelope = sealed.cloneNode(true) as HTMLElement;
  const part = (name: string) => envelope.querySelector<HTMLElement>(`[data-letter-${name}]`);
  const flap = part('flap');
  const flapOpen = part('flap-open');
  const sheet = part('sheet');
  const page = part('page');
  if (!flap || !flapOpen || !sheet || !page) return;
  desk.append(envelope);

  // Measurements: viewport, the seal's and the letter's places in the hero, the story's start and
  // pinned length, and the sun's target on the stage. The stage fills the large viewport even when
  // mobile browser chrome collapses; its content stays within the small viewport (`view`).
  let width = 0;
  let stageHeight = 0;
  let view = 0;
  // Perspectives as authored in CSS, read before this module overrides them.
  const perspective = parseFloat(getComputedStyle(art).perspective) || 1280;
  const sunPerspective = parseFloat(getComputedStyle(sunrise).perspective) || 960;
  let start = { x: 0, y: 0, size: 1 };
  /** The letter in the hero: its corner on the page and its size. */
  let letter = { x: 0, y: 0, width: 1, height: 1 };
  /** Scroll offset from which the letter is opened; up to there it scrolls with the hero. */
  let openFrom = 0;
  /** Scroll offset at which the story's values reach the foot of the screen; the letter is open by then. */
  let arrive = 1;
  let storyTop = 0;
  let pinned = 1;
  let sunAt = { x: 0, y: 0, size: 1 };
  let headerHeight = 0;
  let large = 1;
  /**
   * The close of the letter's opening: the scale at which its sheet covers the screen, where the
   * envelope's corner then is, and how far the sheet has come out of it by then.
   */
  let close = { scale: 2, x: 0, y: 0, reach: 1 };
  // Layout key from the last measure, to detect resizes that change it.
  let measuredAs = '';

  const measure = () => {
    width = root.clientWidth;
    const seal = place(logo);
    letter = place(sealed);
    const top = place(stage);
    const lines = place(heading);
    const disc = place(sun);
    stageHeight = stage.offsetHeight;
    view = stage.clientHeight - parseFloat(getComputedStyle(stage).paddingBottom);
    start = { x: seal.x + seal.width / 2, y: seal.y + seal.width / 2, size: seal.width };
    headerHeight = document.querySelector<HTMLElement>('[data-site-header]')?.offsetHeight ?? 0;
    // The letter is opened from where the hero reaches the top, below the header. On a screen too
    // short to show the letter there, as a phone held sideways is, the page first scrolls it up
    // like the rest of the hero, until no more than a third of it is left below the foot of the
    // screen: opened from the top, it would come up faster than the text above it, and into it.
    const heroTop = Math.max(0, place(from.closest<HTMLElement>('.hero') ?? from).y - headerHeight);
    openFrom = Math.max(heroTop, letter.y + (DEEP - SUNK) * letter.height - view);
    storyTop = place(story).y;
    pinned = Math.max(1, story.offsetHeight - stageHeight);
    // The values come into view from below as the stage scrolls up to where it is pinned. The
    // opening of the letter always has at least half a screen of scrolling.
    arrive = Math.max(openFrom + view / 2, storyTop + lines.y - top.y - view);
    sunAt = { x: disc.x - top.x + disc.width / 2, y: disc.y - top.y + disc.height / 2, size: disc.width };
    // Sun size at its largest, while rising.
    large = Math.min(width, view) * 0.44;
    // The opening closes with the sheet a tenth wider than the screen, the pocket's edge and the
    // shadow it throws just below the foot of the screen at either side, and the sheet's top edge
    // above the screen: nothing but paper is left in view.
    const sheetWidth = SHEET.width * letter.width;
    const near = Math.max(1.2, (1.1 * width) / sheetWidth);
    const side = SHEET.left * letter.width + (sheetWidth - width / near) / 2;
    const lip = MOUTH * letter.height * ((2 * side) / letter.width) - 0.03 * letter.height;
    const low = stageHeight - near * lip;
    close = { scale: near, x: -near * side, y: low, reach: SHEET.top * letter.height + (low + 0.06 * stageHeight) / near };
    // Mobile browser chrome collapsing or expanding resizes the window without changing these
    // values (the stage is sized for it), so keep the current rasters instead of redrawing as the
    // user changes scroll direction.
    const as = [
      width,
      stageHeight,
      view,
      openFrom,
      arrive,
      storyTop,
      pinned,
      start.x,
      start.y,
      start.size,
      letter.x,
      letter.y,
      letter.width,
      close.reach,
      sunAt.x,
      sunAt.y,
      sunAt.size,
    ]
      .map((value) => value.toFixed(1))
      .join();
    if (as === measuredAs) return;
    measuredAs = as;
    written.clear();
    // Lay the sun out once, at its largest; afterwards it is only translated and scaled. The same
    // goes for the seal, at the size it is nearest the viewer, and for the letter, at the size it
    // has in the hero, with a sheet as long as it will show and a little longer, so that its end
    // stays well inside the envelope.
    style(sunrise, 'width', `${large.toFixed(2)}px`, 'sun-w');
    style(art, 'width', `${(start.size * (1 + NEARER)).toFixed(2)}px`, 'art-w');
    style(art, 'height', `${(start.size * (1 + NEARER)).toFixed(2)}px`, 'art-h');
    style(desk, 'width', `${letter.width.toFixed(2)}px`, 'letter-w');
    const longest = Math.max(close.reach, DRAWN * letter.height);
    style(sheet, 'height', `${((SHEET.height + 0.1) * letter.height + longest).toFixed(2)}px`, 'sheet-h');
    drawn.clear();
  };

  const written = new Map<string, string>();
  const style = (element: HTMLElement | SVGElement, name: string, value: string, key = name) => {
    if (written.get(key) === value) return;
    written.set(key, value);
    element.style.setProperty(name, value);
  };

  // The stamper presses the seal once, as the page arrives (Stamp.astro). A seal that is being torn
  // off is no longer being pressed: if the visitor scrolls on before the stamping is over, it ends
  // there and then, for good. The wax is the pressed seal at once, as it is never shown half there;
  // the stamper and its shadow, if they are in sight, fade where they are rather than vanish.
  let stamped = false;
  const endStamping = () => {
    if (stamped) return;
    stamped = true;
    const tools = [...art.querySelectorAll<HTMLElement>('.stamp__tool')].map((tool) => ({ tool, was: getComputedStyle(tool) }));
    const fades = tools
      .filter(({ was }) => was.visibility === 'visible' && Number(was.opacity) > 0)
      .map(({ tool, was }) => ({ tool, opacity: was.opacity, transform: was.transform }));
    layer.setAttribute('data-stamped', '');
    for (const { tool, opacity, transform } of fades) {
      // Shown by `inherit`, as in Stamp.astro, so that they go unseen with the seal if it is hidden.
      tool.animate(
        [
          { visibility: 'inherit', opacity, transform },
          { visibility: 'inherit', opacity: 0, transform },
        ],
        { duration: 220, easing: 'ease-out' },
      );
    }
  };

  // Last rung each layer was rasterized at. On a rung change (or first sight), `will-change` is
  // dropped for one frame so the compositor re-rasterizes at the current size, then restored for
  // the motion.
  const drawn = new Map<HTMLElement, number>();
  const redraw = (element: HTMLElement, at: number) => {
    if (drawn.get(element) === at) return;
    drawn.set(element, at);
    element.style.willChange = 'auto';
    requestAnimationFrame(() => element.style.removeProperty('will-change'));
  };

  const render = () => {
    const scroll = Math.max(0, window.scrollY);
    const q = (scroll - storyTop) / pinned;
    const middleX = width / 2;
    const middleY = view / 2;

    // --- Letter ---
    // It lies where the hero shows it and is opened as the hero scrolls away. Until the opening
    // starts, it scrolls up with the hero.
    const way = clamp((scroll - openFrom) / Math.max(1, arrive - openFrom));
    const tear = clamp((way - TEAR[0]) / (TEAR[1] - TEAR[0]));
    const swung = smoothstep(SWING[0], SWING[1], way);
    const pulled = smoothstep(DRAW[0], DRAW[1], way);
    const grown = smoothstep(GROW[0], GROW[1], way);

    const rise = DRAWN * letter.height;
    // Where the envelope reaches below the screen, as it does under the text on a phone, it first
    // comes up into view. It moves down as it opens if the sheet would otherwise slide up under
    // the header, as far as the screen has room below it.
    const hidden = Math.max(0, letter.y - Math.min(scroll, openFrom) + DEEP * letter.height - view);
    const letterTop = letter.y - Math.min(scroll, openFrom) - hidden * smoothstep(0, SWING[0] + 0.1, way);
    const needed = headerHeight + 16 + rise - SHEET.top * letter.height - letterTop;
    const room = view - 12 - letter.height - letterTop;
    const letterX = letter.x;
    const letterY = letterTop + swung * clamp(needed, 0, Math.max(0, room));
    // Open, the sheet covers the screen in the page's colour, so the letter can go unseen.
    const open = way < 1;
    layer.toggleAttribute('data-hidden', !open);
    if (open) {
      // The view closes in: the letter grows about the one point of it that the close leaves where
      // it is, so the envelope leaves by the foot of the screen and takes the sheet's end with it.
      const scale = zoom(1, close.scale, grown);
      const still = (1 - scale) / (close.scale - 1);
      style(
        desk,
        'transform',
        `translate3d(${(letterX + (letterX - close.x) * still).toFixed(2)}px, ${(letterY + (letterY - close.y) * still).toFixed(2)}px, 0) scale(${scale.toFixed(4)})`,
        'letter-t',
      );
      // The flap turns on the envelope's top edge: its outside shows until it stands on its edge,
      // its inside from there on.
      const angle = swung * 180;
      const depth = (letter.width * 2.4).toFixed(0);
      style(flap, 'visibility', angle < 90 ? '' : 'hidden', 'flap-v');
      style(flapOpen, 'visibility', angle < 90 ? '' : 'visible', 'flap-open-v');
      style(flap, 'transform', `perspective(${depth}px) rotateX(${Math.min(angle, 90).toFixed(2)}deg)`, 'flap-t');
      style(flapOpen, 'transform', `perspective(${depth}px) rotateX(${(Math.max(angle, 90) - 180).toFixed(2)}deg)`, 'flap-open-t');
      // The sheet slides up out of the envelope and keeps coming as the view closes in, until its
      // top edge has left the screen. It takes the page's colour on the way.
      const out = mix(pulled * rise, Math.max(close.reach, rise), grown);
      style(sheet, 'transform', `translate3d(0, ${(-out).toFixed(2)}px, 0)`, 'sheet-t');
      style(page, 'opacity', smoothstep(GROW[0] + 0.08, GROW[1] - 0.06, way).toFixed(3), 'page-o');
    } else {
      // The opened flap is shown by name, which would show through the hidden letter around it.
      style(flapOpen, 'visibility', '', 'flap-open-v');
    }

    // --- Seal ---
    // Torn off, it comes away from the flap toward the viewer, its lower edge first, then falls
    // out by the foot of the screen, turning as it goes. It is not shown again.
    if (tear > 0) endStamping();
    const lifted = smoothstep(0, 0.3, tear);
    const fallen = clamp((tear - 0.12) / 0.88) ** 2;
    const size = start.size * (1 + NEARER * lifted);
    const box = start.size * (1 + NEARER);
    const x = letterX + start.x - letter.x + 0.12 * letter.width * fallen;
    const y = mix(letterY + start.y - letter.y - 0.05 * letter.height * lifted, stageHeight + size, fallen);
    style(art, 'visibility', tear < 1 ? '' : 'hidden', 'art-v');
    if (tear < 1) {
      style(art, 'perspective', `${((perspective * box) / size).toFixed(1)}px`, 'art-p');
      style(
        art,
        'transform',
        `translate3d(${(x - box / 2).toFixed(2)}px, ${(y - box / 2).toFixed(2)}px, 0) scale(${(size / box).toFixed(4)})`,
        'art-t',
      );
      // These are the angles SealLogo.astro turns the seal by.
      style(layer, '--tilt', `${(lifted * 18).toFixed(2)}deg`);
      style(layer, '--turn', `${(fallen * 20).toFixed(2)}deg`);
      style(layer, '--spin', `${(-6 * lifted - 38 * fallen).toFixed(2)}deg`);
      style(layer, '--lean', (1 - lifted).toFixed(3));
    }

    // --- Values ---
    // They come up the page with the scroll. Pinned, each is read in its turn: the others are
    // dimmed while it is, until all three stand together and exit.
    const read = READ.map((at) => smoothstep(at, at + TURN, q));
    const together = smoothstep(STATEMENT, STATEMENT + 0.03, q);
    values.forEach((value, index) => {
      const early = index > 0 ? read[0] * (1 - read[index]) : 0;
      const late = index < READ.length - 1 ? read[index + 1] : 0;
      style(value, 'opacity', mix(1, 0.26, Math.max(early, late) * (1 - together)).toFixed(3), `value-o${index}`);
    });
    const lift = smoothstep(LIFT[0], LIFT[1], q);
    style(heading, 'transform', `translate3d(0, ${(-lift * 6).toFixed(2)}vh, 0)`, 'heading-t');
    style(heading, 'opacity', (1 - lift).toFixed(3), 'heading-o');

    // --- Sun and motto, on the page itself ---
    // Their layer lies over the values, so it lets the pointer through until they have gone.
    style(scene, 'pointer-events', lift < 1 ? '' : 'auto', 'scene-pe');

    // The glass sun rises from below, large and turned well away, to center, turning to face the
    // viewer as it comes, then settles above the motto, spinning with the scroll. It never turns
    // as far as edge-on, where a sheet of glass is two hairlines and the sun would be gone for a
    // moment. Settled, it is drawn once more at exactly its size, so that it stands sharp while
    // the motto is read.
    const up = smoothstep(SUN[0], SUN[1], q);
    const settle = smoothstep(SUN[1], SUN[2], q);
    const sunSize = zoom(large, sunAt.size, settle);
    const sunBox = large;
    // Until it rises it waits below the foot of the stage, and is not drawn at all.
    style(sunrise, 'visibility', up > 0 ? '' : 'hidden', 'sun-v');
    if (up > 0) redraw(sunrise, settle < 1 ? rung(large, sunSize) : Infinity);
    const sunX = mix(middleX, sunAt.x, settle);
    const sunY = mix(mix(stageHeight + large / 2, middleY, up), sunAt.y, settle);
    const spin = q * 160;
    const tumble = 1 - settle;
    style(sunrise, 'perspective', `${((sunPerspective * sunBox) / sunSize).toFixed(1)}px`, 'sun-p');
    style(
      sunrise,
      'transform',
      `translate3d(${(sunX - sunAt.x).toFixed(2)}px, ${(sunY - sunAt.y).toFixed(2)}px, 0) scale(${(sunSize / sunBox).toFixed(4)})`,
      'sun-t',
    );
    // Set directly on the moving elements rather than as inherited custom properties: the sun's
    // vector layers would inherit them and repaint every frame.
    style(
      sunBody,
      'transform',
      `rotateX(${(tumble * mix(54, 14, up)).toFixed(2)}deg) rotateY(${(tumble * mix(-74, -24, up)).toFixed(2)}deg) rotateZ(${spin.toFixed(2)}deg)`,
      'sun-pose',
    );
    // Specular glint sweeps across the face as the sun settles: the strip is 3x the sun's width and
    // travels 2x that width (400 of the sun's 200 units), from just past one edge to the other.
    style(band, 'transform', `translateX(${(mix(1.1, -0.1, smoothstep(SUN[0], SUN[2], q)) * -400).toFixed(2)}px)`, 'sun-glint');

    // Soft back light, strongest as the sun reaches center.
    const light = up * (1 - 0.6 * settle);
    style(
      glow,
      'transform',
      `translate3d(${(sunX - sunAt.x).toFixed(2)}px, ${(sunY - sunAt.y).toFixed(2)}px, 0) scale(${((sunSize / sunAt.size) * 0.9).toFixed(3)})`,
      'glow-t',
    );
    style(glow, 'opacity', light.toFixed(3), 'glow-o');

    words.forEach((word, index) => {
      const at = mix(WORDS[0], WORDS[1] - 0.04, index / Math.max(1, words.length - 1));
      const rise = smoothstep(at, at + 0.04, q);
      style(word, 'transform', `translate3d(0, ${((1 - rise) * 130).toFixed(2)}%, 0)`, `word${index}`);
    });
    if (translation) {
      const rise = smoothstep(TRANSLATION[0], TRANSLATION[1], q);
      style(translation, 'transform', `translate3d(0, ${((1 - rise) * 0.75).toFixed(3)}rem, 0)`, 'translation-t');
      style(translation, 'opacity', rise.toFixed(3), 'translation-o');
    }

    // --- Progress bar ---
    const bar = progress.parentElement as HTMLElement;
    style(progress, 'transform', `scaleX(${clamp(q).toFixed(4)})`, 'progress');
    style(bar, 'opacity', q > 0 && q < 1 ? '1' : '0', 'progress-o');
  };

  let queued = false;
  const request = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      render();
    });
  };

  measure();
  root.dataset.story = 'on';
  // Activating the story changes the stage layout: measure again.
  measure();
  render();

  // Re-measure when fonts load or the viewport resizes.
  new ResizeObserver(() => {
    measure();
    request();
  }).observe(document.body);
  window.addEventListener('scroll', request, { passive: true });
  window.addEventListener(
    'resize',
    () => {
      measure();
      request();
    },
    { passive: true },
  );
}
