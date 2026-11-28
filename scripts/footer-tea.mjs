// Draws the footer's tea scene (FooterTea.astro) and writes it to src/assets/brand/tea-scene.json.
//
// One hand holds Hevalo's tea glass by its rim; the other holds a porcelain teapot by its handle
// and, the first time the scene is seen, pours. The backs of both hands carry deq.
//
// Everything is drawn through one camera that looks down at the angle the glass is drawn at (its
// rim's ellipse), at the glass's scale, so the hands and the teapot share its perspective. The
// hands are bones with thickness, posed in 3D (scripts/footer-tea/hand.mjs); their outlines and
// shading are traced from distance fields, so the page needs no filters or masks to draw them.
//
// Usage: node scripts/footer-tea.mjs (after `npm install`, and after scripts/hevalo-tea.mjs)
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { deq } from './footer-tea/deq.mjs';
import { add, camera, compact, frame, rotate2, scale, spline } from './footer-tea/geometry.mjs';
import { hand } from './footer-tea/hand.mjs';
import { GRIP, HANDLE_TOP, teapot } from './footer-tea/teapot.mjs';

const asset = (name) => fileURLToPath(new URL(`../src/assets/brand/${name}`, import.meta.url));
const glass = JSON.parse(readFileSync(asset('hevalo-glass.json'), 'utf8'));

/** The scene's viewBox; narrow screens see its middle. The wordmark's letters start at y 336. */
const VIEW = [1600, 660];
/** The camera looks down as the glass is drawn: its rim's ellipse is 51 by 129 pixels. */
const ELEVATION = (Math.asin(glass.rim.ry / glass.rim.rx) * 180) / Math.PI;
/** The glass's rim is 62 mm across; the scene is drawn at 1.6 view units per mm. */
const MM_PER_PIXEL = 62 / (2 * glass.rim.rx);
const UNITS = 1.6;
/** Where the glass's rim (the world's origin) and the teapot's foot are in the view. */
const RIM = [668, 200];
const FOOT = [930, 262];
/**
 * Pouring: the teapot turns this far about the middle of its body, the hand lifting the handle, and
 * moves so its spout is here.
 */
const TILT = 24;
const POUR_AT = [RIM[0] + 58, RIM[1] - 58];

const cam = camera(ELEVATION, UNITS, RIM);
const round = (n) => Math.round(n * 10) / 10;

// The glass, as an image placed so its rim is at the origin.
const pixel = UNITS * MM_PER_PIXEL;
const glassBox = {
  x: RIM[0] - glass.rim.cx * pixel,
  y: RIM[1] - glass.rim.cy * pixel,
  width: glass.width * pixel,
  height: glass.height * pixel,
};

// The teapot, standing in the world: its foot's height and its position from the view.
const pot = teapot({ units: UNITS, elevation: ELEVATION, foot: FOOT });
const potWorld = ([x, h], z = 0) => [(FOOT[0] - RIM[0]) / UNITS + x, (RIM[1] - FOOT[1]) / (UNITS * pot.elevation.c) + h, z];

// Left: a right hand lifts the glass by its rim from above, the thumb on the near side, the index
// and middle fingers over the far side.
const left = hand(cam, {
  frame: frame([1, -0.3, -0.15], [0, 0.8, 0.6]),
  fingers: {
    index: { spread: 2, flex: [22, 58, 30] },
    middle: { spread: -3, flex: [22, 60, 30] },
    ring: { spread: -6, flex: [55, 85, 45] },
    little: { spread: -10, flex: [60, 90, 45] },
  },
  anchor: (f) => scale(add(f.index.joints[3], f.middle.joints[3]), 0.5),
  at: [-12, -3, -28],
  thumbFirst: [0.6, -0.6, 0.5],
  thumbTip: [-30, -8, 20],
  deq,
  bangle: -27,
});

// Right: a left hand holds the teapot's handle, the fingers round it and the thumb on top.
const right = hand(cam, {
  frame: frame([-0.75, -0.55, 0.1], [0.4, 0.5, 0.75]),
  fingers: {
    index: { spread: 3, flex: [62, 92, 40] },
    middle: { spread: 0, flex: [66, 94, 40] },
    ring: { spread: -3, flex: [70, 96, 40] },
    little: { spread: -6, flex: [74, 98, 40] },
  },
  anchor: () => [76, -19, -2],
  at: potWorld(GRIP),
  thumbFirst: [0.7, -0.2, 0.7],
  thumbTip: potWorld(HANDLE_TOP, 4),
  split: ['index', 'middle', 'ring', 'little'],
  deq,
  ring: 5,
});

const piece = (h) => (p) => ({
  id: p.name,
  d: p.d,
  shadow: p.shadow,
  light: p.light,
  ...Object.fromEntries(Object.entries(h.marks[p.name]).filter(([, v]) => v)),
});
const fade = (h) => ({ x1: round(h.fade.from[0]), y1: round(h.fade.from[1]), x2: round(h.fade.to[0]), y2: round(h.fade.to[1]) });

// The pour: the spout's tip turned about the body, then moved to POUR_AT; the tea falls from it
// into the glass, where it disappears under the rising tea.
const pivot = cam.project(potWorld([0, 45]));
const turned = rotate2(pot.opening.at, pivot, -TILT);
const lift = [POUR_AT[0] - turned[0], POUR_AT[1] - turned[1]];
const bottom = glassBox.y + glass.base * pixel;
// It leaves the spout moving left and falls in an arc, straight by the time it reaches the rim, into
// the middle of the glass.
const into = RIM[0] + 20;
const stream = `M${round(POUR_AT[0])} ${round(POUR_AT[1])}C${round(POUR_AT[0] - 14)} ${round(POUR_AT[1] + 2)} ${round(into)} ${round(
  RIM[1] - 34,
)} ${round(into)} ${round(RIM[1])}L${round(into)} ${round(bottom)}`;

// Steam: wisps that rise from the tea's surface, sway and fade.
function wisp([bx, by], height, width, sway, phase) {
  const steps = 10;
  const line = Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    return [bx + sway * Math.sin(Math.PI * (1.7 * t + phase)) * (0.35 + 0.65 * t), by - height * t];
  });
  const side = (sign) =>
    line.map(([x, y], i) => {
      const t = i / steps;
      const [px, py] = line[Math.max(i - 1, 0)];
      const [nx, ny] = line[Math.min(i + 1, steps)];
      const span = Math.hypot(nx - px, ny - py) || 1;
      const half = (width / 2) * Math.sin(Math.PI * t) ** 0.7 * (1 - 0.35 * t);
      return [x + (sign * (ny - py) * half) / span, y - (sign * (nx - px) * half) / span];
    });
  return spline([...side(1), ...side(-1).reverse()], true);
}
const surface = (dx) => [RIM[0] + dx * pixel, glassBox.y + glass.surface * pixel + 4];

const scene = {
  view: VIEW,
  glass: {
    ...Object.fromEntries(Object.entries(glassBox).map(([k, v]) => [k, round(v)])),
    // The tea rises from the bottom of the glass to its surface, as fractions of the image.
    level: { from: round((glass.base / glass.height) * 100), to: round((glass.surface / glass.height) * 100) },
    inner: round(Math.max(...glass.inner.map(([, w]) => w)) * pixel),
  },
  left: { pieces: left.pieces.map(piece(left)), behind: left.pieces.filter((p) => p.depth < 0).map((p) => p.name), fade: fade(left) },
  right: {
    pieces: right.pieces.map(piece(right)),
    behind: right.pieces.filter((p) => p.name in right.fingers).map((p) => p.name),
    fade: fade(right),
  },
  teapot: {
    body: pot.body,
    lid: pot.lid,
    spout: pot.spout,
    handle: pot.handle,
    opening: {
      cx: round(pot.opening.at[0]),
      cy: round(pot.opening.at[1]),
      rx: round(pot.opening.rx),
      ry: round(pot.opening.ry),
      angle: round(pot.opening.angle),
    },
    bands: pot.bands,
    seam: pot.seam,
    petals: pot.petals,
    sprigs: pot.sprigs.map((p) => p.map(round)),
    highlight: pot.highlight,
  },
  pour: { pivot: pivot.map(round), tilt: TILT, lift: lift.map(round), stream },
  // Over the open side of the glass, clear of the fingers on its rim.
  steam: [wisp(surface(34), 58, 9, 4, 0), wisp(surface(66), 72, 11, 4.5, 0.6), wisp(surface(98), 50, 8, 3.5, 1.1)],
};

// Path data, shortened; the shading is soft enough for whole units.
const PATHS = new Set([
  'd',
  'shadow',
  'light',
  'deq',
  'creases',
  'dots',
  'nail',
  'ring',
  'bangle',
  'bands',
  'seam',
  'petals',
  'highlight',
  'stream',
]);
const SOFT = new Set(['shadow', 'light']);
const shorten = (value, key) => {
  if (typeof value === 'string') return PATHS.has(key) || key === 'steam' ? compact(value, SOFT.has(key) ? 0 : 1) : value;
  if (Array.isArray(value)) return value.map((v) => shorten(v, key));
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, shorten(v, k)]));
  return value;
};
const json = JSON.stringify(shorten(scene));
writeFileSync(asset('tea-scene.json'), `${json}\n`);
console.log(`Wrote tea-scene.json (${(json.length / 1024).toFixed(1)} KB)`);
