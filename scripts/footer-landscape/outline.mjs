// Outlines for the footer's landscape, traced from sampled fields.
//
// A field is sampled on a grid, negative inside a shape; its outlines are traced with marching
// squares, simplified, and drawn as smooth curves through what is left.
import { spline } from './geometry.mjs';

/** Closed loops where a sampled field crosses zero (negative inside). */
function trace(field, nx, ny, x0, y0, step) {
  const at = (i, j) => (i <= 0 || j <= 0 || i >= nx || j >= ny ? 1 : field[j * (nx + 1) + i]);
  const points = new Map();
  const links = new Map();
  const vertical = (nx + 1) * (ny + 1);
  const cut = (key, ax, ay, bx, by, fa, fb) => {
    if (!points.has(key)) {
      const t = fa / (fa - fb);
      points.set(key, [x0 + (ax + (bx - ax) * t) * step, y0 + (ay + (by - ay) * t) * step]);
    }
    return key;
  };
  const link = (a, b) => {
    (links.get(a) ?? links.set(a, []).get(a)).push(b);
    (links.get(b) ?? links.set(b, []).get(b)).push(a);
  };
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const a = -at(i, j);
      const b = -at(i + 1, j);
      const c = -at(i + 1, j + 1);
      const d = -at(i, j + 1);
      const found = [];
      if (a >= 0 !== b >= 0) found.push(cut(j * (nx + 1) + i, i, j, i + 1, j, a, b));
      if (b >= 0 !== c >= 0) found.push(cut(vertical + j * (nx + 1) + i + 1, i + 1, j, i + 1, j + 1, b, c));
      if (c >= 0 !== d >= 0) found.push(cut((j + 1) * (nx + 1) + i, i + 1, j + 1, i, j + 1, c, d));
      if (d >= 0 !== a >= 0) found.push(cut(vertical + j * (nx + 1) + i, i, j + 1, i, j, d, a));
      if (found.length === 2) link(found[0], found[1]);
      else if (found.length === 4) {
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
  const loops = [];
  const seen = new Set();
  for (const start of links.keys()) {
    if (seen.has(start)) continue;
    const loop = [];
    let previous = start;
    let current = start;
    do {
      seen.add(current);
      loop.push(points.get(current));
      const [p, q] = links.get(current);
      [previous, current] = [current, p === previous ? q : p];
    } while (current !== start && current !== undefined);
    loops.push(loop);
  }
  return loops;
}

/** Ramer–Douglas–Peucker on an open polyline. */
function reduce(points, tolerance) {
  if (points.length < 3) return points;
  const [ax, ay] = points[0];
  const [bx, by] = points.at(-1);
  const span = Math.hypot(bx - ax, by - ay) || 1;
  let index = 0;
  let worst = 0;
  for (let k = 1; k < points.length - 1; k++) {
    const [px, py] = points[k];
    const d = Math.abs((bx - ax) * (ay - py) - (ax - px) * (by - ay)) / span;
    if (d > worst) [worst, index] = [d, k];
  }
  if (worst <= tolerance) return [points[0], points.at(-1)];
  return [...reduce(points.slice(0, index + 1), tolerance).slice(0, -1), ...reduce(points.slice(index), tolerance)];
}

/** Simplifies a closed loop, split at the point farthest from its start. */
function reduceLoop(loop, tolerance) {
  const [x0, y0] = loop[0];
  let far = 0;
  loop.forEach(([x, y], k) => {
    if (Math.hypot(x - x0, y - y0) > Math.hypot(loop[far][0] - x0, loop[far][1] - y0)) far = k;
  });
  const a = reduce(loop.slice(0, far + 1), tolerance);
  const b = reduce([...loop.slice(far), loop[0]], tolerance);
  return [...a.slice(0, -1), ...b.slice(0, -1)];
}

const paths = (loops, tolerance, minimum = 8) =>
  loops
    .filter((loop) => loop.length > minimum)
    .map((loop) => spline(reduceLoop(loop, tolerance), true))
    .join('');

/** Simplifies an open polyline (view points). */
export const simplify = (points, tolerance) => reduce(points, tolerance);

/**
 * Smooth outlines of the regions where a sampled field is negative: `field` holds (nx + 1) by
 * (ny + 1) values, `step` apart from (x0, y0). Loops enclosing less than `smallest` square units
 * are dropped.
 */
export function contours(field, { nx, ny, x0 = 0, y0 = 0, step = 1, tolerance = 0.4, smallest = 0 }) {
  const area = (loop) =>
    Math.abs(loop.reduce((sum, [x, y], i) => sum + x * loop[(i + 1) % loop.length][1] - loop[(i + 1) % loop.length][0] * y, 0)) / 2;
  return paths(
    trace(field, nx, ny, x0, y0, step).filter((loop) => area(loop) >= smallest),
    tolerance,
    4,
  );
}

/**
 * Contours of a field that repeats across a tile: `value(column, row)` on a grid of `columns` by
 * `rows` points `step` apart, from (0, y0). They run a little past each end of the tile, so copies
 * side by side overlap.
 */
export function tiled(value, { columns, rows, y0 = 0, step = 1, tolerance = 0.35, smallest = 0 }) {
  const pad = 8;
  const nx = columns + 2 * pad - 1;
  const ny = rows - 1;
  const field = new Float64Array((nx + 1) * (ny + 1));
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) field[j * (nx + 1) + i] = value((i - pad + columns) % columns, j);
  return contours(field, { nx, ny, x0: -pad * step, y0, step, tolerance, smallest });
}
