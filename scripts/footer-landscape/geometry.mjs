// Path data for the footer's landscape: smooth curves through points, and short path strings.

const round = (n) => Math.round(n * 10) / 10;
export const xy = ([x, y]) => `${round(x)} ${round(y)}`;

/** A smooth path through points: Catmull-Rom splines as cubic Béziers. */
export function spline(points, closed = false) {
  const n = points.length;
  const at = (i) => (closed ? points[(i + n) % n] : points[Math.max(0, Math.min(n - 1, i))]);
  let d = `M${xy(points[0])}`;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${xy(c1)} ${xy(c2)} ${xy(p2)}`;
  }
  return closed ? `${d}Z` : d;
}

/**
 * Shortens path data: relative commands, `decimals` places, no leading zeros. Offsets are taken
 * between rounded points, so rounding never adds up along a path.
 */
export function compact(d, decimals = 1) {
  const tokens = d.match(/[a-zA-Z]|-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/g) ?? [];
  const arity = { M: 2, L: 2, C: 6, A: 7, Z: 0 };
  const places = 10 ** decimals;
  const number = (v) => String(Math.round(v * places) / places).replace(/^(-?)0\./, '$1.');
  const join = (values) =>
    values.reduce((s, v) => s + (s && !v.startsWith('-') && !(v.startsWith('.') && /\.\d*$/.test(s)) ? ' ' : '') + v, '');
  const r = (v) => Math.round(v * places) / places;
  let out = '';
  let [x, y, sx, sy] = [0, 0, 0, 0];
  let i = 0;
  let last = '';
  while (i < tokens.length) {
    const token = tokens[i++];
    const upper = token.toUpperCase();
    const relative = token !== upper;
    const n = arity[upper];
    if (upper === 'Z') {
      out += 'z';
      [x, y] = [sx, sy];
      last = 'z';
      continue;
    }
    do {
      const v = tokens.slice(i, i + n).map(Number);
      i += n;
      if (upper === 'A') {
        const [ex, ey] = relative ? [x + v[5], y + v[6]] : [v[5], v[6]];
        const [nx, ny] = [r(ex), r(ey)];
        out += (last === 'a' ? ' ' : 'a') + join([...v.slice(0, 5).map(number), number(nx - x), number(ny - y)]);
        [x, y, last] = [nx, ny, 'a'];
        continue;
      }
      const points = [];
      for (let k = 0; k < n; k += 2) points.push(relative ? [x + v[k], y + v[k + 1]] : [v[k], v[k + 1]]);
      const rounded = points.map(([px, py]) => [r(px), r(py)]);
      const command = upper === 'M' ? 'm' : upper === 'L' ? 'l' : 'c';
      const values = rounded.flatMap(([px, py]) => [number(px - x), number(py - y)]);
      out += (last === command && command !== 'm' ? (values[0].startsWith('-') ? '' : ' ') : command) + join(values);
      [x, y] = rounded.at(-1);
      if (upper === 'M') [sx, sy] = [x, y];
      last = upper === 'M' ? 'l' : command;
    } while (i < tokens.length && !/[a-zA-Z]/.test(tokens[i]));
  }
  return out;
}

/** Simplifies an open polyline (Ramer–Douglas–Peucker): drops points within `tolerance` of the line. */
export function simplify(points, tolerance) {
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
  return [...simplify(points.slice(0, index + 1), tolerance).slice(0, -1), ...simplify(points.slice(index), tolerance)];
}
