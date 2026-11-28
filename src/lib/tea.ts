/**
 * Build-time geometry for the footer's tea scene (FooterTea.astro): the two hands of the logo,
 * posed as in Michelangelo's Creation of Adam, palms down, reaching for Hevalo's tea glass between
 * them. The backs of the hands carry deq, the traditional Kurdish hand tattoos.
 *
 * The hands are the logo's own (scripts/footer-hands.mjs cuts them out of its outline), turned and
 * scaled here. Their fingertips and the webs between the fingers are found along the outline; the
 * nails, knuckle creases, tattoos and a ring are placed from them. The steam is drawn here too.
 */
import logoHands from '../assets/brand/logo-hands.json';

type Point = [number, number];

/** The scene's viewBox; it is cropped to its middle on narrow screens. */
export const VIEW = { width: 1600, height: 580 } as const;

/** Pose of each hand: rotation about the wrist (degrees), scale, and the wrist in logo units. */
const LEFT = { wrist: [436, 572] as Point, deg: 20, scale: 0.42 };
const RIGHT = { wrist: [866, 771] as Point, deg: 25, scale: 0.42 };

/**
 * Hevalo's tea glass (hevalo-tea-384.webp): its square image box in view units. In the image's own
 * 512 pixels the saucer spans x 36–474, and the tea's surface is centred at (248, 136).
 */
const CUP = { x: 712, y: 124, size: 176 };
const fromCup = (x: number, y: number): Point => [CUP.x + (x / 512) * CUP.size, CUP.y + (y / 512) * CUP.size];
/** Each hand's leading fingertip, a little short of the glass: the gap of the Creation of Adam. */
const LEFT_LEAD: Point = [fromCup(36, 0)[0] - 34, CUP.y + 100];
const RIGHT_LEAD: Point = [fromCup(474, 0)[0] + 34, CUP.y + 64];

/** Forearms: drawn this far back from the cut, and faded out over this stretch from the wrist. */
const ARM = 420;
const FADE: [number, number] = [70, 300];

const round = (n: number) => Math.round(n * 10) / 10;
const lerp = (a: Point, b: Point, t: number): Point => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

function transform(wrist: Point, deg: number, scale: number, at: Point) {
  const cos = Math.cos((deg * Math.PI) / 180);
  const sin = Math.sin((deg * Math.PI) / 180);
  return ([x, y]: Point): Point => {
    const dx = (x - wrist[0]) * scale;
    const dy = (y - wrist[1]) * scale;
    return [at[0] + dx * cos - dy * sin, at[1] + dx * sin + dy * cos];
  };
}

/**
 * Fingertips and webs along an evenly sampled outline: the local maxima and minima of the distance
 * from the wrist, in order along the outline.
 */
function landmarks(outline: Point[], wrist: Point) {
  const n = outline.length;
  const distance = outline.map(([x, y]) => Math.hypot(x - wrist[0], y - wrist[1]));
  const span = Math.round(n / 30);
  const extreme = (i: number, sign: number) => {
    for (let k = -span; k <= span; k++) {
      const j = i + k;
      if (k !== 0 && j >= 0 && j < n && sign * (distance[i] - distance[j]) < 0) return false;
    }
    return true;
  };
  const tips: number[] = [];
  const webs: number[] = [];
  for (let i = span; i < n - span; i++) {
    if (extreme(i, 1)) tips.push(i);
    else if (extreme(i, -1)) webs.push(i);
  }
  return { tips, webs };
}

function pose(points: Point[], { wrist, deg, scale }: { wrist: Point; deg: number; scale: number }, landmark: number, target: Point) {
  const probe = transform(wrist, deg, scale, [0, 0])(points[landmark]);
  const place = transform(wrist, deg, scale, [target[0] - probe[0], target[1] - probe[1]]);
  return { place, outline: points.map(place), wristAt: place(wrist) };
}

/** The line along the forearm over which it fades out, from the wrist outward. */
function fade(wrist: Point, tip: Point) {
  const length = Math.hypot(wrist[0] - tip[0], wrist[1] - tip[1]);
  const [ux, uy] = [(wrist[0] - tip[0]) / length, (wrist[1] - tip[1]) / length];
  return {
    x1: round(wrist[0] + ux * FADE[0]),
    y1: round(wrist[1] + uy * FADE[0]),
    x2: round(wrist[0] + ux * FADE[1]),
    y2: round(wrist[1] + uy * FADE[1]),
  };
}

/** The hand with its forearm drawn on from the cut, back along the hand's axis. */
function withArm(outline: Point[], wrist: Point, tip: Point) {
  const length = Math.hypot(wrist[0] - tip[0], wrist[1] - tip[1]);
  const ux = (wrist[0] - tip[0]) / length;
  const uy = (wrist[1] - tip[1]) / length;
  const back = ([x, y]: Point, k: number): Point => [x + ux * ARM * k, y + uy * ARM * k];
  const a = outline[0];
  const b = outline[outline.length - 1];
  // Dropping a few points at each cut lets the curve round the join.
  return [back(a, 1), back(a, 0.06), ...outline.slice(8, -8), back(b, 0.06), back(b, 1)];
}

/** Ramer–Douglas–Peucker on an open polyline. */
function simplify(points: Point[], tolerance: number): Point[] {
  if (points.length < 3) return points;
  const [ax, ay] = points[0];
  const [bx, by] = points[points.length - 1];
  const length = Math.hypot(bx - ax, by - ay) || 1;
  let farthest = 0;
  let distance = 0;
  for (let k = 1; k < points.length - 1; k++) {
    const d = Math.abs((bx - ax) * (ay - points[k][1]) - (ax - points[k][0]) * (by - ay)) / length;
    if (d > distance) [farthest, distance] = [k, d];
  }
  if (distance <= tolerance) return [points[0], points[points.length - 1]];
  return [...simplify(points.slice(0, farthest + 1), tolerance).slice(0, -1), ...simplify(points.slice(farthest), tolerance)];
}

/** Simplifies a closed outline, split at the point farthest from its start. */
function simplifyLoop(loop: Point[], tolerance: number): Point[] {
  const distance = (k: number) => Math.hypot(loop[k][0] - loop[0][0], loop[k][1] - loop[0][1]);
  const farthest = loop.reduce((best, _, k) => (distance(k) > distance(best) ? k : best), 0);
  const first = simplify(loop.slice(0, farthest + 1), tolerance);
  const second = simplify([...loop.slice(farthest), loop[0]], tolerance);
  return [...first.slice(0, -1), ...second.slice(0, -1)];
}

/** A smooth path through the points (Catmull–Rom as cubic Béziers). */
function curve(points: Point[], closed: boolean) {
  const p = closed ? simplifyLoop(points, 0.3) : simplify(points, 0.3);
  const n = p.length;
  const at = (i: number) => p[closed ? (i + n) % n : Math.min(Math.max(i, 0), n - 1)];
  let d = `M${round(p[0][0])} ${round(p[0][1])}`;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${round(c1[0])} ${round(c1[1])} ${round(c2[0])} ${round(c2[1])} ${round(p2[0])} ${round(p2[1])}`;
  }
  return closed ? `${d}Z` : d;
}

interface Finger {
  tip: Point;
  /** The middle of the finger where it leaves the hand. */
  base: Point;
  width: number;
}

const distance = (a: Point, b: Point) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const unit = (from: Point, to: Point): Point => [(to[0] - from[0]) / distance(from, to), (to[1] - from[1]) / distance(from, to)];

/**
 * The fingers, index to little, from their tips and the three webs between them, then the thumb.
 * Outer fingers take their base from the neighbouring web, mirrored.
 */
function fingers(tips: Point[], webs: Point[], thumbTip: Point, thumbWeb: Point, wrist: Point): Finger[] {
  const [a, b, c] = webs;
  return [
    { tip: tips[0], base: lerp(a, b, -0.5), width: distance(a, b) },
    { tip: tips[1], base: lerp(a, b, 0.5), width: distance(a, b) },
    { tip: tips[2], base: lerp(b, c, 0.5), width: distance(b, c) },
    { tip: tips[3], base: lerp(c, b, -0.5), width: distance(b, c) * 0.85 },
    { tip: thumbTip, base: lerp(thumbWeb, wrist, 0.35), width: distance(a, b) * 1.15 },
  ];
}

/** A point along a finger, `across` its width from the middle (positive to its left). */
function onFinger({ tip, base }: Finger, t: number, across = 0): Point {
  const [ux, uy] = unit(base, tip);
  const [x, y] = lerp(base, tip, t);
  return [x + uy * across, y - ux * across];
}

/** An ellipse turned along the direction `u`, as a path. */
function ellipse([cx, cy]: Point, u: Point, along: number, across: number) {
  const point = (a: number, b: number) => `${round(cx + u[0] * a - u[1] * b)} ${round(cy + u[1] * a + u[0] * b)}`;
  const k = 0.5523;
  return (
    `M${point(along, 0)}C${point(along, across * k)} ${point(along * k, across)} ${point(0, across)}` +
    `C${point(-along * k, across)} ${point(-along, across * k)} ${point(-along, 0)}` +
    `C${point(-along, -across * k)} ${point(-along * k, -across)} ${point(0, -across)}` +
    `C${point(along * k, -across)} ${point(along, -across * k)} ${point(along, 0)}Z`
  );
}

/** A short arc across a finger at t, bowed toward the hand. */
function crease(finger: Finger, t: number, reach: number) {
  const a = onFinger(finger, t, finger.width * reach);
  const b = onFinger(finger, t, -finger.width * reach);
  const m = onFinger(finger, t - 0.035, 0);
  return `M${round(a[0])} ${round(a[1])}Q${round(m[0])} ${round(m[1])} ${round(b[0])} ${round(b[1])}`;
}

const cross = ([x, y]: Point, u: Point, s: number) =>
  `M${round(x - u[0] * s)} ${round(y - u[1] * s)}L${round(x + u[0] * s)} ${round(y + u[1] * s)}` +
  `M${round(x + u[1] * s)} ${round(y - u[0] * s)}L${round(x - u[1] * s)} ${round(y + u[0] * s)}`;

/**
 * The detail on the back of a hand: nails and knuckle creases, and deq after the patterns women of
 * the older generation wear: a cross ringed by dots on each finger, a tree from the wrist toward the
 * middle finger, and a band across the wrist.
 */
function art(hand: Finger[], wrist: Point, axis: Point, ring: boolean) {
  let nails = '';
  let creases = '';
  let lines = '';
  const dots: Point[] = [];
  hand.forEach((finger, i) => {
    const length = distance(finger.base, finger.tip);
    const u = unit(finger.base, finger.tip);
    const thumb = i === 4;
    nails += ellipse(onFinger(finger, 1 - (0.13 * length + 1.5) / length), u, 0.1 * length, finger.width * 0.25);
    creases += crease(finger, thumb ? 0.55 : 0.56, 0.26) + crease(finger, thumb ? 0.6 : 0.6, 0.2);
    if (!thumb) creases += crease(finger, 0.8, 0.18);
    // A cross ringed by four dots, and a smaller cross further along.
    const at = onFinger(finger, thumb ? 0.36 : 0.3);
    lines += cross(at, [(u[0] - u[1]) / Math.SQRT2, (u[1] + u[0]) / Math.SQRT2], finger.width * 0.2);
    if (!thumb) {
      for (const [a, b] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ])
        dots.push(onFinger(finger, 0.3 + a * 0.09, b * finger.width * 0.27));
      lines += cross(onFinger(finger, 0.66), u, finger.width * 0.12);
    }
  });
  // A tree up the back of the hand: a trunk with three pairs of branches, each ending in a dot.
  const middle = hand[1].base;
  const trunk = [lerp(wrist, middle, 0.12), lerp(wrist, middle, 0.8)];
  const [ux, uy] = unit(trunk[0], trunk[1]);
  lines += `M${round(trunk[0][0])} ${round(trunk[0][1])}L${round(trunk[1][0])} ${round(trunk[1][1])}`;
  [0.3, 0.55, 0.8].forEach((t, k) => {
    const [cx, cy] = lerp(trunk[0], trunk[1], t);
    const w = 9 - k * 1.5;
    for (const side of [1, -1]) {
      const end: Point = [cx + (uy * side - ux * 0.6) * w, cy + (-ux * side - uy * 0.6) * w];
      lines += `M${round(cx)} ${round(cy)}L${round(end[0])} ${round(end[1])}`;
      dots.push([end[0] + (uy * side - ux * 0.3) * 3.4, end[1] + (-ux * side - uy * 0.3) * 3.4]);
    }
  });
  dots.push(lerp(trunk[0], trunk[1], 1.08));
  // A band across the wrist: a zigzag between two rows of dots.
  const [px, py] = [-axis[1], axis[0]];
  const band = (offset: number, k: number): Point => [wrist[0] - axis[0] * offset + px * k, wrist[1] - axis[1] * offset + py * k];
  lines += Array.from({ length: 9 }, (_, i) => band(18 + (i % 2) * 6, (i - 4) * 6.5))
    .map(([x, y], i) => `${i ? 'L' : 'M'}${round(x)} ${round(y)}`)
    .join('');
  for (let i = -4; i <= 4; i += 2) dots.push(band(10, i * 6.5), band(32, i * 6.5));
  // A gold ring at the base of the ring finger.
  let band2 = '';
  if (ring) {
    const finger = hand[2];
    const u = unit(finger.base, finger.tip);
    band2 = ellipse(onFinger(finger, 0.13), u, 3.2, finger.width * 0.46);
  }
  return { nails, creases, deq: { lines, dots: dots.map(([x, y]): Point => [round(x), round(y)]) }, ring: band2 };
}

/** Light across the back of the hand: a line through the wrist, square to the hand. */
function shade(wrist: Point, axis: Point) {
  const [px, py] = [-axis[1], axis[0]];
  return { x1: round(wrist[0] - px * 60), y1: round(wrist[1] - py * 60), x2: round(wrist[0] + px * 60), y2: round(wrist[1] + py * 60) };
}

/**
 * A wisp of steam: a ribbon along a gently swaying line, tapering to nothing at both ends. Base,
 * height, width and sway are in the tea glass's image pixels.
 */
function wisp([bx, by]: Point, height: number, width: number, sway: number, phase: number) {
  const k = CUP.size / 512;
  const steps = 24;
  const line = Array.from({ length: steps + 1 }, (_, i): Point => {
    const t = i / steps;
    return [bx + sway * k * Math.sin(Math.PI * (1.7 * t + phase)) * (0.35 + 0.65 * t), by - height * k * t];
  });
  const side = (sign: number) =>
    line.map(([x, y], i): Point => {
      const t = i / steps;
      const [px, py] = line[Math.max(i - 1, 0)];
      const [nx, ny] = line[Math.min(i + 1, steps)];
      const length = Math.hypot(nx - px, ny - py) || 1;
      const half = ((width * k) / 2) * Math.sin(Math.PI * t) ** 0.7 * (1 - 0.35 * t);
      return [x + (sign * (ny - py) * half) / length, y - (sign * (nx - px) * half) / length];
    });
  return curve([...side(1), ...side(-1).reverse()], true);
}

function build() {
  const upper = logoHands.upper as Point[];
  const lower = logoHands.lower as Point[];
  // Along the outline: the upper hand runs thumb, index … little; the lower hand little … thumb.
  const up = landmarks(upper, LEFT.wrist);
  const low = landmarks(lower, RIGHT.wrist);

  /** Poses a hand so that its leading fingertip (furthest toward the glass) lands on `target`. */
  const reach = (points: Point[], spec: typeof LEFT, tips: number[], leads: (a: Point, b: Point) => boolean, target: Point) => {
    const probe = pose(points, spec, tips[0], [0, 0]);
    const lead = tips.map((i) => probe.outline[i]).reduce((a, b) => (leads(b, a) ? b : a));
    return pose(points, spec, tips[0], [target[0] - lead[0], target[1] - lead[1]]);
  };
  const left = reach(upper, LEFT, up.tips.slice(1), (a, b) => a[0] > b[0], LEFT_LEAD);
  const right = reach(lower, RIGHT, low.tips.slice(0, 4), (a, b) => a[0] < b[0], RIGHT_LEAD);

  const at = (hand: { outline: Point[] }) => (i: number) => hand.outline[i];
  const [lp, rp] = [at(left), at(right)];
  const leftFingers = fingers(up.tips.slice(1).map(lp), up.webs.slice(1).map(lp), lp(up.tips[0]), lp(up.webs[0]), left.wristAt);
  const rightFingers = fingers(
    [3, 2, 1, 0].map((i) => rp(low.tips[i])),
    [2, 1, 0].map((i) => rp(low.webs[i])),
    rp(low.tips[4]),
    rp(low.webs[3]),
    right.wristAt,
  );
  const leftAxis = unit(left.wristAt, leftFingers[1].tip);
  const rightAxis = unit(right.wristAt, rightFingers[1].tip);

  return {
    left: {
      outline: curve(withArm(left.outline, left.wristAt, leftFingers[1].tip), true),
      fade: fade(left.wristAt, leftFingers[1].tip),
      shade: shade(left.wristAt, leftAxis),
      ...art(leftFingers, left.wristAt, leftAxis, true),
    },
    right: {
      outline: curve(withArm(right.outline, right.wristAt, rightFingers[1].tip), true),
      fade: fade(right.wristAt, rightFingers[1].tip),
      shade: shade(right.wristAt, rightAxis),
      ...art(rightFingers, right.wristAt, rightAxis, false),
    },
    cup: CUP,
    steam: [wisp(fromCup(220, 140), 150, 24, 10, 0), wisp(fromCup(252, 134), 190, 30, 12, 0.6), wisp(fromCup(284, 140), 130, 21, 9, 1.1)],
  };
}

export const tea = build();
