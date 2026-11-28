/**
 * Build-time generator for the footer's relief (FooterLandscape.astro): the Zagros as a terraced
 * model, like a topographic model cut from stacked boards. Seeded, so every build draws the same
 * range.
 *
 * A heightfield of a few massifs, drawn out along the range's northwest–southeast grain and
 * roughened with ridged noise, is cut into boards, one per level, by marching squares. The boards
 * are seen obliquely from the south: depth runs up the view and each board is lifted by its height.
 * A board's sides are its front-facing edges swept down by one level; those turned toward the late
 * sun, on the right, are lit.
 */

/** Width and height of the viewBox; the footer scales it uniformly with the page. */
export const VIEW = { width: 1600, height: 470 } as const;

export interface Board {
  /** The board's top face. */
  top: string;
  /** Its sides facing the viewer, in shade and in sunlight. */
  shade: string;
  lit: string;
}

type Point = [number, number];

const SEED = 29;

/** The model, in world units: wider than the view, so its cut ends stay out of sight. */
const MARGIN = 100;
const WIDTH = VIEW.width + 2 * MARGIN;
const DEPTH = 700;
const COLUMNS = 300;
const ROWS = 120;
const LEVELS = 18;

/** The view: the front edge's line, the view height the full depth spans, and the tallest summit. */
const GROUND = 600;
const FORESHORTENING = 360;
const RELIEF = 280;
const STEP = RELIEF / (LEVELS + 1);

/** Massifs: center (world units), height, and spread along and across the grain. */
const MASSIFS = [
  { x: 980, z: 400, height: 1, along: 260, across: 140 },
  { x: 760, z: 470, height: 0.75, along: 150, across: 100 },
  { x: 420, z: 500, height: 0.55, along: 260, across: 90 },
  { x: 1400, z: 450, height: 0.5, along: 250, across: 90 },
  { x: 900, z: 640, height: 0.35, along: 900, across: 70 },
  { x: 700, z: 200, height: 0.2, along: 400, across: 60 },
];

/** Northwest to southeast: from back left to front right. */
const GRAIN = Math.atan2(-0.5, 1);

/** Share of the height that ridged noise roughens. */
const ROUGHNESS = 0.38;

/** Hashes a lattice point to 0..1. */
function hash(i: number, j: number, seed: number) {
  let h = (i * 374761393 + j * 668265263 + seed * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

const smootherstep = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

/** 2D value noise in 0..1. */
function noise(x: number, y: number, seed: number) {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const sx = smootherstep(x - i);
  const sy = smootherstep(y - j);
  const a = hash(i, j, seed);
  const b = hash(i + 1, j, seed);
  const c = hash(i, j + 1, seed);
  const d = hash(i + 1, j + 1, seed);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

/** Two octaves of ridged noise: sharp crests between rounded hollows. */
function ridged(x: number, y: number) {
  let sum = 0;
  let total = 0;
  for (let octave = 0, amplitude = 1, frequency = 1; octave < 2; octave++, amplitude /= 2, frequency *= 2.03) {
    const n = 1 - Math.abs(2 * noise(x * frequency, y * frequency, SEED + octave * 17) - 1);
    sum += n * n * amplitude;
    total += amplitude;
  }
  return sum / total;
}

function smoothstep(from: number, to: number, x: number) {
  const t = Math.min(Math.max((x - from) / (to - from), 0), 1);
  return t * t * (3 - 2 * t);
}

/** Heights in 0..1 on a grid of columns across and rows from front to back. */
function heightfield() {
  const cos = Math.cos(GRAIN);
  const sin = Math.sin(GRAIN);
  const rows: Float64Array[] = [];
  let peak = 0;
  for (let row = 0; row <= ROWS; row++) {
    const heights = new Float64Array(COLUMNS + 1);
    rows.push(heights);
    // The border stays at 0, so every outline closes.
    if (row === 0 || row === ROWS) continue;
    for (let column = 1; column < COLUMNS; column++) {
      const x0 = (column / COLUMNS) * WIDTH;
      const z0 = (row / ROWS) * DEPTH;
      // A slightly warped domain, so the valleys wind.
      const x = x0 + 70 * (2 * noise(x0 / 320, z0 / 320, SEED + 101) - 1);
      const z = z0 + 70 * (2 * noise(x0 / 320, z0 / 320, SEED + 202) - 1);
      let h = 0;
      for (const massif of MASSIFS) {
        const dx = x - massif.x;
        const dz = z - massif.z;
        const along = dx * cos + dz * sin;
        const across = dz * cos - dx * sin;
        h += massif.height * Math.exp(-(along ** 2) / (2 * massif.along ** 2) - across ** 2 / (2 * massif.across ** 2));
      }
      h *= 1 - ROUGHNESS + 2 * ROUGHNESS * ridged(x / 200, z / 200);
      // Down to the plain at the front and back.
      h *= smoothstep(0, 60, z0) * smoothstep(0, 80, DEPTH - z0);
      heights[column] = h;
      peak = Math.max(peak, h);
    }
  }
  // Normalized, and steeper toward the summits.
  for (const heights of rows) heights.forEach((h, column) => (heights[column] = (h / peak) ** 1.4));
  return rows;
}

/** Bilinear height between grid points. */
function sample(field: Float64Array[], x: number, y: number) {
  const i = Math.min(Math.max(Math.floor(x), 0), COLUMNS - 1);
  const j = Math.min(Math.max(Math.floor(y), 0), ROWS - 1);
  const tx = x - i;
  const ty = y - j;
  const [a, b, c, d] = [field[j][i], field[j][i + 1], field[j + 1][i], field[j + 1][i + 1]];
  return a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty;
}

/**
 * Marching squares: closed outlines of the ground at or above `level`, in grid coordinates, each
 * running with the ground on its left.
 */
function outlines(field: Float64Array[], level: number): Point[][] {
  const points = new Map<number, Point>();
  const links = new Map<number, number[]>();
  // Crossings are keyed by the grid edge they lie on, so neighboring cells share them.
  const vertical = (COLUMNS + 1) * (ROWS + 1);
  const crossing = (key: number, x0: number, y0: number, x1: number, y1: number, f0: number, f1: number) => {
    if (!points.has(key)) {
      const t = f0 / (f0 - f1);
      points.set(key, [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t]);
    }
    return key;
  };
  const link = (a: number, b: number) => {
    links.set(a, [...(links.get(a) ?? []), b]);
    links.set(b, [...(links.get(b) ?? []), a]);
  };
  for (let j = 0; j < ROWS; j++) {
    for (let i = 0; i < COLUMNS; i++) {
      const a = field[j][i] - level;
      const b = field[j][i + 1] - level;
      const c = field[j + 1][i + 1] - level;
      const d = field[j + 1][i] - level;
      // Around the cell: bottom, right, top, left.
      const found: number[] = [];
      if (a >= 0 !== b >= 0) found.push(crossing(j * (COLUMNS + 1) + i, i, j, i + 1, j, a, b));
      if (b >= 0 !== c >= 0) found.push(crossing(vertical + j * (COLUMNS + 1) + i + 1, i + 1, j, i + 1, j + 1, b, c));
      if (c >= 0 !== d >= 0) found.push(crossing((j + 1) * (COLUMNS + 1) + i, i + 1, j + 1, i, j + 1, c, d));
      if (d >= 0 !== a >= 0) found.push(crossing(vertical + j * (COLUMNS + 1) + i, i, j + 1, i, j, d, a));
      if (found.length === 2) {
        link(found[0], found[1]);
      } else if (found.length === 4) {
        // A saddle: the center decides which corners connect.
        if ((a + b + c + d) / 4 >= 0 === a >= 0) {
          link(found[0], found[1]);
          link(found[2], found[3]);
        } else {
          link(found[3], found[0]);
          link(found[1], found[2]);
        }
      }
    }
  }

  const loops: Point[][] = [];
  const visited = new Set<number>();
  for (const start of links.keys()) {
    if (visited.has(start)) continue;
    const loop: Point[] = [];
    let previous = start;
    let current = start;
    do {
      visited.add(current);
      loop.push(points.get(current)!);
      const [p, q] = links.get(current)!;
      [previous, current] = [current, p === previous ? q : p];
    } while (current !== start);
    // Keep the ground on the left: probe beside the longest edge.
    let longest = 0;
    let length = 0;
    loop.forEach(([x0, y0], k) => {
      const [x1, y1] = loop[(k + 1) % loop.length];
      if (Math.hypot(x1 - x0, y1 - y0) > length) [longest, length] = [k, Math.hypot(x1 - x0, y1 - y0)];
    });
    const [x0, y0] = loop[longest];
    const [x1, y1] = loop[(longest + 1) % loop.length];
    const probe = sample(field, (x0 + x1) / 2 - ((y1 - y0) / length) * 0.3, (y0 + y1) / 2 + ((x1 - x0) / length) * 0.3);
    loops.push(probe >= level ? loop : loop.reverse());
  }
  return loops;
}

/** Clips a closed outline to the view, plus a little bleed (Sutherland–Hodgman). */
function clip(loop: Point[]): Point[] {
  const edges: [(p: Point) => boolean, (a: Point, b: Point) => number][] = [
    [([x]) => x >= -4, (a, b) => (-4 - a[0]) / (b[0] - a[0])],
    [([x]) => x <= VIEW.width + 4, (a, b) => (VIEW.width + 4 - a[0]) / (b[0] - a[0])],
    [([, y]) => y <= VIEW.height + 4, (a, b) => (VIEW.height + 4 - a[1]) / (b[1] - a[1])],
  ];
  return edges.reduce<Point[]>((points, [inside, at]) => {
    const kept: Point[] = [];
    points.forEach((a, k) => {
      const b = points[(k + 1) % points.length];
      if (inside(a)) kept.push(a);
      if (inside(a) !== inside(b)) {
        const t = at(a, b);
        kept.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      }
    });
    return kept;
  }, loop);
}

/** Ramer–Douglas–Peucker on an open polyline. */
function simplifyLine(points: Point[], tolerance: number): Point[] {
  if (points.length < 3) return points;
  const [ax, ay] = points[0];
  const [bx, by] = points[points.length - 1];
  const length = Math.hypot(bx - ax, by - ay) || 1;
  let farthest = 0;
  let distance = 0;
  for (let k = 1; k < points.length - 1; k++) {
    const [px, py] = points[k];
    const d = Math.abs((bx - ax) * (ay - py) - (ax - px) * (by - ay)) / length;
    if (d > distance) [farthest, distance] = [k, d];
  }
  if (distance <= tolerance) return [points[0], points[points.length - 1]];
  return [...simplifyLine(points.slice(0, farthest + 1), tolerance).slice(0, -1), ...simplifyLine(points.slice(farthest), tolerance)];
}

/** Simplifies a closed outline, split at the point farthest from its start. */
function simplify(loop: Point[], tolerance: number): Point[] {
  let farthest = 0;
  loop.forEach(([x, y], k) => {
    const [fx, fy] = loop[farthest];
    if (Math.hypot(x - loop[0][0], y - loop[0][1]) > Math.hypot(fx - loop[0][0], fy - loop[0][1])) farthest = k;
  });
  const first = simplifyLine(loop.slice(0, farthest + 1), tolerance);
  const second = simplifyLine([...loop.slice(farthest), loop[0]], tolerance);
  return [...first.slice(0, -1), ...second.slice(0, -1)];
}

function area(loop: Point[]) {
  return loop.reduce((sum, [x0, y0], k) => {
    const [x1, y1] = loop[(k + 1) % loop.length];
    return sum + (x0 * y1 - x1 * y0) / 2;
  }, 0);
}

/**
 * The sides of a board: runs of edges facing the viewer, each swept down by one level. In view
 * coordinates the ground lies right of each edge, so an edge faces the viewer where it runs to the
 * right, and the sun where its outward normal points right.
 */
function sides(loops: Point[][]) {
  const shade: Point[][] = [];
  const lit: Point[][] = [];
  for (const loop of loops) {
    const n = loop.length;
    // 0: hidden, 1: in shade, 2: in sunlight.
    const facing = (k: number) => {
      const [x0, y0] = loop[k];
      const [x1, y1] = loop[(k + 1) % n];
      if (x1 <= x0) return 0;
      return (y0 - y1) / Math.hypot(x1 - x0, y1 - y0) > 0.35 ? 2 : 1;
    };
    const sweep = (run: Point[], kind: number) =>
      (kind === 2 ? lit : shade).push([...run, ...run.map(([x, y]): Point => [x, y + STEP]).reverse()]);
    // Start where the facing changes, so no run wraps around the start.
    const start = loop.findIndex((_, k) => facing(k) !== facing((k + n - 1) % n));
    if (start < 0) {
      if (facing(0)) sweep([...loop, loop[0]], facing(0));
      continue;
    }
    let run: Point[] = [];
    let kind = 0;
    for (let s = 0; s <= n; s++) {
      const k = (start + s) % n;
      const f = s === n ? -1 : facing(k);
      if (run.length && f !== kind) {
        sweep(run, kind);
        run = [];
      }
      if (f > 0) {
        if (!run.length) [run, kind] = [[loop[k]], f];
        run.push(loop[(k + 1) % n]);
      }
    }
  }
  return { shade, lit };
}

/** Closed subpaths in whole view units: an absolute move, then relative lines. */
function path(loops: Point[][]) {
  return loops
    .map((loop) => {
      const [x0, y0] = loop[0].map(Math.round);
      let [px, py] = [x0, y0];
      const steps: number[] = [];
      for (const point of loop.slice(1)) {
        const [x, y] = point.map(Math.round);
        if (x === px && y === py) continue;
        steps.push(x - px, y - py);
        [px, py] = [x, y];
      }
      // Negative numbers need no separator.
      const numbers = steps.map((value, k) => (k > 0 && value >= 0 ? ` ${value}` : `${value}`)).join('');
      return `M${x0} ${y0}l${numbers}Z`;
    })
    .join('');
}

function relief() {
  const field = heightfield();
  let summit: Point = [VIEW.width / 2, VIEW.height];
  const boards = Array.from({ length: LEVELS }, (_, index): Board => {
    const level = (index + 1) / (LEVELS + 1);
    const loops = outlines(field, level)
      // Grid to view: across, then up the view with depth and height.
      .map((loop) => loop.map(([i, j]): Point => [-MARGIN + (i / COLUMNS) * WIDTH, GROUND - (j / ROWS) * FORESHORTENING - level * RELIEF]))
      .map(clip)
      .filter((loop) => loop.length > 3)
      .map((loop) => simplify(loop, 1.1))
      // Too small to read as a board: a speck, or a lone post on a summit.
      .filter((loop) => loop.length > 3 && Math.abs(area(loop)) > 500);
    for (const point of loops.flat()) if (point[1] < summit[1]) summit = point;
    const { shade, lit } = sides(loops);
    return { top: path(loops), shade: path(shade), lit: path(lit) };
  });
  return { boards, summit: summit.map(Math.round) as Point };
}

/** The boards, low to high, and the range's highest point in view coordinates. */
export const { boards, summit } = relief();
