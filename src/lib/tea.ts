/**
 * Build-time geometry for the footer's tea scene (FooterTea.astro): the two hands of the logo,
 * posed as in Michelangelo's Creation of Adam. The left hand offers Hevalo's tea glass on its saucer;
 * the right reaches for it. Both carry deq, the traditional Kurdish hand tattoos.
 *
 * The hands are the logo's own (scripts/footer-hands.mjs cuts them out of its outline), turned and
 * scaled here. Their fingertips and the webs between the fingers are found along the outline, and
 * the tattoos are placed from them. The steam is drawn here too, rising from the glass.
 */
import logoHands from '../assets/brand/logo-hands.json';

type Point = [number, number];

/** The scene's viewBox; it is cropped to its middle on narrow screens. */
export const VIEW = { width: 1600, height: 580 } as const;

/** Pose of each hand: rotation about the wrist (degrees), scale, and the wrist in logo units. */
const LEFT = { wrist: [436, 572] as Point, deg: 18, scale: 0.42 };
const RIGHT = { wrist: [866, 771] as Point, deg: 25, scale: 0.42 };

/**
 * Hevalo's tea glass (hevalo-tea-384.webp): its square image box in view units. In the image's own
 * 512 pixels the saucer spans x 36–474, and the tea's surface is centred at (248, 136).
 */
const CUP = { x: 628, y: 98, size: 192 };
const fromCup = (x: number, y: number): Point => [CUP.x + (x / 512) * CUP.size, CUP.y + (y / 512) * CUP.size];
/** The left hand's thumb–index web, so its fingers reach under the saucer. */
const LEFT_WEB: Point = [CUP.x - 96, CUP.y + 120];
/** The right hand's leading fingertip, just short of the saucer: the gap of the Creation of Adam. */
const RIGHT_LEAD: Point = [fromCup(474, 0)[0] + 46, CUP.y + 62];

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

/**
 * Deq on the back of a hand: a cross and a dot on each finger, a branch from the wrist toward the
 * middle finger with a dot either side, and a band of dots across the wrist.
 */
function deq(fingers: { tip: Point; base: Point }[], wrist: Point, axis: Point) {
  let lines = '';
  const dots: Point[] = [];
  const cross = ([x, y]: Point, s: number) => `M${round(x - s)} ${round(y)}h${round(2 * s)}M${round(x)} ${round(y - s)}v${round(2 * s)}`;
  for (const { tip, base } of fingers) {
    lines += cross(lerp(base, tip, 0.3), 2.6);
    dots.push(lerp(base, tip, 0.52));
  }
  const middle = fingers[1].base;
  const a = lerp(wrist, middle, 0.15);
  const b = lerp(wrist, middle, 0.85);
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [ux, uy] = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
  const [nx, ny] = [-uy, ux];
  lines += `M${round(a[0])} ${round(a[1])}L${round(b[0])} ${round(b[1])}`;
  for (let i = 1; i <= 3; i++) {
    const [cx, cy] = lerp(a, b, i / 4);
    const w = 4.6;
    lines += `M${round(cx + (nx - ux) * w)} ${round(cy + (ny - uy) * w)}L${round(cx)} ${round(cy)}L${round(cx - (nx + ux) * w)} ${round(cy - (ny + uy) * w)}`;
  }
  const [mx, my] = lerp(wrist, middle, 0.5);
  dots.push([mx + nx * 11, my + ny * 11], [mx - nx * 11, my - ny * 11]);
  const [px, py] = [-axis[1], axis[0]];
  for (let k = -2; k <= 2; k++) dots.push([wrist[0] - axis[0] * 20 + px * k * 8, wrist[1] - axis[1] * 20 + py * k * 8]);
  return { lines, dots: dots.map(([x, y]): Point => [round(x), round(y)]) };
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

  const left = pose(upper, LEFT, up.webs[0], LEFT_WEB);
  const lTip = (i: number) => left.outline[up.tips[i]];
  const lWeb = (i: number) => left.outline[up.webs[i]];

  // The right hand, placed by whichever fingertip leads.
  const probe = pose(lower, RIGHT, low.tips[3], [0, 0]);
  const lead = low.tips
    .slice(0, 4)
    .map((i) => probe.outline[i])
    .reduce((a, b) => (b[0] < a[0] ? b : a));
  const right = pose(lower, RIGHT, low.tips[3], [RIGHT_LEAD[0] - lead[0], RIGHT_LEAD[1] - lead[1]]);
  const rTip = (i: number) => right.outline[low.tips[i]];
  const rWeb = (i: number) => right.outline[low.webs[i]];

  const axis = (from: Point, to: Point): Point => {
    const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
    return [(to[0] - from[0]) / length, (to[1] - from[1]) / length];
  };
  const leftDeq = deq(
    [
      { tip: lTip(1), base: lerp(lWeb(0), lWeb(1), 0.5) },
      { tip: lTip(2), base: lerp(lWeb(1), lWeb(2), 0.5) },
      { tip: lTip(3), base: lerp(lWeb(2), lWeb(3), 0.5) },
      { tip: lTip(4), base: lWeb(3) },
    ],
    left.wristAt,
    axis(left.wristAt, lTip(2)),
  );
  const rightDeq = deq(
    [
      { tip: rTip(3), base: lerp(rWeb(2), rWeb(3), 0.5) },
      { tip: rTip(2), base: lerp(rWeb(1), rWeb(2), 0.5) },
      { tip: rTip(1), base: lerp(rWeb(0), rWeb(1), 0.5) },
      { tip: rTip(0), base: rWeb(0) },
    ],
    right.wristAt,
    axis(right.wristAt, rTip(2)),
  );

  return {
    left: { hand: curve(withArm(left.outline, left.wristAt, lTip(2)), true), fade: fade(left.wristAt, lTip(2)), deq: leftDeq },
    right: { hand: curve(withArm(right.outline, right.wristAt, rTip(2)), true), fade: fade(right.wristAt, rTip(2)), deq: rightDeq },
    cup: CUP,
    steam: [wisp(fromCup(222, 140), 150, 15, 9, 0), wisp(fromCup(252, 134), 190, 19, 11, 0.6), wisp(fromCup(282, 140), 130, 13, 8, 1.1)],
  };
}

export const tea = build();
