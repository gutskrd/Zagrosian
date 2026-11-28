// Vectors, rotations and the camera for the footer's tea scene.
//
// The world is in millimetres: x to the right, y up, z toward the viewer. The camera is
// orthographic and looks down at the table at the angle Hevalo's tea glass is drawn at, so
// everything in the scene shares the glass's perspective.

export const add = (a, b) => a.map((v, i) => v + b[i]);
export const sub = (a, b) => a.map((v, i) => v - b[i]);
export const scale = (a, s) => a.map((v) => v * s);
export const dot = (a, b) => a.reduce((sum, v, i) => sum + v * b[i], 0);
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const length = (a) => Math.hypot(...a);
export const unit = (a) => scale(a, 1 / length(a));
export const radians = (deg) => (deg * Math.PI) / 180;

/** Turns v about an axis by deg, right-handed. */
export function turn(v, axis, deg) {
  const k = unit(axis);
  const c = Math.cos(radians(deg));
  const s = Math.sin(radians(deg));
  return add(add(scale(v, c), scale(cross(k, v), s)), scale(k, dot(k, v) * (1 - c)));
}

/**
 * An orthonormal frame from a forward and a rough up direction: x forward, y up, z = x × y, or
 * its mirror image (a right hand drawn from the model of a left one).
 */
export function frame(forward, up, mirror = false) {
  const x = unit(forward);
  const z = unit(cross(x, up));
  const y = cross(z, x);
  return { x, y, z: mirror ? scale(z, -1) : z };
}

/** A point given in a frame, in the world. */
export const place = (f, origin, [a, b, c]) => add(origin, add(add(scale(f.x, a), scale(f.y, b)), scale(f.z, c)));
/** A direction given in a frame, in the world. */
export const orient = (f, [a, b, c]) => add(add(scale(f.x, a), scale(f.y, b)), scale(f.z, c));
/** A world point in a frame's coordinates. */
export function local(f, origin, p) {
  const d = sub(p, origin);
  return [dot(d, f.x), dot(d, f.y), dot(d, f.z)];
}

/**
 * Orthographic camera looking down at `elevation` degrees, `units` view units per mm, with the
 * world's origin at `origin` in the view.
 */
export function camera(elevation, units, origin) {
  const c = Math.cos(radians(elevation));
  const s = Math.sin(radians(elevation));
  return {
    units,
    cos: c,
    sin: s,
    /** Toward the camera: a surface faces it when its normal points this way. */
    toward: [0, s, c],
    project: ([x, y, z]) => [origin[0] + units * x, origin[1] + units * (z * s - y * c)],
    /** Nearness to the camera, for drawing back to front. */
    depth: ([, y, z]) => z * c + y * s,
  };
}

/** Turns a view point about a centre by deg (clockwise on screen). */
export function rotate2([x, y], [cx, cy], deg) {
  const c = Math.cos(radians(deg));
  const s = Math.sin(radians(deg));
  return [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c];
}

const round = (n) => Math.round(n * 10) / 10;
export const xy = ([x, y]) => `${round(x)} ${round(y)}`;

/** An open polyline. */
export const polyline = (points) => `M${points.map(xy).join('L')}`;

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
