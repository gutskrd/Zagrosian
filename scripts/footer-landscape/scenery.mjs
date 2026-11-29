// The meadow and the clouds of the footer's landscape, as tiles that repeat seamlessly.
//
// Every profile is periodic over the tile's width, so a layer can be drawn two tiles wide and slid
// left by one tile, over and over, without a seam.
import { simplify, spline } from './geometry.mjs';

/** A small seeded random generator, so the drawing is the same every time. */
export function random(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const round = (n) => Math.round(n * 10) / 10;

/** Fine ruggedness: a few sine waves whose periods divide the tile. */
function rugged(rand, tile, amplitude) {
  const waves = [7, 11, 17, 29, 43].map((f, i) => ({ f, a: (amplitude / (i + 1.2)) * (0.6 + rand() * 0.8), phase: rand() * 2 * Math.PI }));
  return (x) => waves.reduce((sum, w) => sum + w.a * Math.sin((2 * Math.PI * w.f * x) / tile + w.phase), 0);
}

/**
 * The ground the horse runs on: nearly level, with tufts of grass along its edge, each a few thin
 * blades of different heights, leaning apart. None crosses the tile's edges.
 */
export function meadow({ seed, tile, base }) {
  const rand = random(seed);
  const swell = rugged(rand, tile, 1.4);
  const tufts = [];
  for (let x = 10; x < tile - 10; x += 5 + rand() * 13) {
    const tall = rand() < 0.12 ? 1.7 : 1;
    const blades = 2 + Math.floor(rand() * 3);
    tufts.push({
      x,
      blades: Array.from({ length: blades }, (_, i) => ({
        h: (2.5 + rand() * 4.5) * tall * (i === 1 ? 1.25 : 1),
        lean: (i - (blades - 1) / 2) * 0.35 + (rand() - 0.5) * 0.3,
      })),
    });
  }
  return { top: (x) => base + swell(x), tufts };
}

/**
 * A profile's shape over one tile, a little past each end so copies side by side overlap, closed
 * along `floor`.
 */
export function silhouette(top, tile, floor) {
  const points = [];
  for (let x = -4; x <= tile + 4; x += 2) points.push([x, top(x)]);
  return `${spline(simplify(points, 0.35)).replace(/^M/, `M-4 ${floor}L`)}L${tile + 4} ${floor}Z`;
}

/** Tufts of grass along a meadow's edge, over one tile: each a zigzag from blade tip to blade tip. */
export function grass({ top, tufts }) {
  let d = '';
  for (const { x, blades } of tufts) {
    const y = top(x) + 0.6;
    const width = blades.length * 1.3;
    const points = [[x - width / 2, y]];
    blades.forEach((b, i) => {
      const at = x - width / 2 + (i + 0.5) * (width / blades.length);
      points.push([at + b.lean * b.h, y - b.h], [at + (width / blades.length) * 0.5, y]);
    });
    d += `M${points.map(([px, py]) => `${round(px)} ${round(py)}`).join('L')}Z`;
  }
  return d;
}

/** Value noise that repeats across the tile: `cells` lattice cells across it, each `height` tall. */
function noise(rand, tile, cells, height) {
  const rows = 64;
  const values = Array.from({ length: rows * cells }, () => rand());
  const ease = (t) => t * t * (3 - 2 * t);
  return (x, y) => {
    const gx = (x / tile) * cells;
    const gy = y / height;
    const [i, j] = [Math.floor(gx), Math.floor(gy)];
    const [fx, fy] = [ease(gx - i), ease(gy - j)];
    const at = (a, b) => values[(((b % rows) + rows) % rows) * cells + (((a % cells) + cells) % cells)];
    return (at(i, j) * (1 - fx) + at(i + 1, j) * fx) * (1 - fy) + (at(i, j + 1) * (1 - fx) + at(i + 1, j + 1) * fx) * fy;
  };
}

/** Octaves of noise, finer and fainter, summed to 0..1. */
function fractal(rand, tile, octaves) {
  const layers = octaves.map(([cells, height, weight]) => ({ n: noise(rand, tile, cells, height), weight }));
  const total = layers.reduce((sum, l) => sum + l.weight, 0);
  return (x, y) => layers.reduce((sum, l) => sum + l.n(x, y) * l.weight, 0) / total;
}

const smoothstep = (a, b, t) => {
  const u = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return u * u * (3 - 2 * u);
};

/**
 * High, thin cloud over one tile: a few long wisps drawn out by the wind, soft at every edge, in
 * bands at the heights given (view units). Returns, at a point, its density (0 to 1) and how
 * brightly it is lit (0 to 1), brighter along its upper edge.
 */
export function wisps({ seed, tile, bands }) {
  const rand = random(seed);
  const streaks = fractal(rand, tile, [
    [6, 14, 1],
    [12, 7, 0.5],
    [24, 3.5, 0.3],
    [48, 1.8, 0.15],
  ]);
  const reach = noise(rand, tile, 5, 1000);
  const layers = bands.map(([y, thickness]) => ({ y, thickness, sway: noise(rand, tile, 4, 1000) }));
  return (x, y) => {
    let [density, light] = [0, 0];
    for (const band of layers) {
      const middle = band.y + (band.sway(x, 0) - 0.5) * band.thickness * 2;
      const across = (y - middle) / band.thickness;
      if (Math.abs(across) > 2.5) continue;
      const d = Math.exp(-across * across) * smoothstep(0.42, 0.78, streaks(x, y) * (0.7 + 0.6 * reach(x, 0)));
      if (d > density) [density, light] = [d, 0.7 + 0.3 * smoothstep(1, -1, across)];
    }
    return [density * 0.75, light];
  };
}

/**
 * A sea of fog filling the valleys, over one tile: a soft, slowly heaving surface about `top`
 * (view units), thinning into wisps above it and solid below. Returns, at a point, its density
 * and light, brightest just under its surface where the sky lights it.
 */
export function fogSea({ seed, tile, top }) {
  const rand = random(seed);
  const level = fractal(rand, tile, [
    [5, 1000, 1],
    [11, 1000, 0.5],
    [23, 1000, 0.25],
  ]);
  const billows = fractal(rand, tile, [
    [40, 12, 1],
    [80, 6, 0.5],
    [160, 3, 0.25],
  ]);
  return (x, y) => {
    const surface = top + (level(x, 0) - 0.5) * 34;
    const depth = (y - surface) / 18 + (billows(x, y) - 0.5) * 1.1;
    const density = smoothstep(-0.6, 0.5, depth);
    return [density, 0.8 + 0.2 * smoothstep(1.6, 0.2, depth)];
  };
}
