// Mountains, hills and ground for the footer's landscape, as tiles that repeat seamlessly.
//
// Every profile is periodic over the tile's width, so a layer can be drawn two tiles wide and slid
// left by one tile, over and over, without a seam. Mountains are peaks joined at their valleys; the
// late sun is on the right, so each peak's left face is in shadow, split from its lit face by a line
// that runs down from the summit.
import { spline } from './geometry.mjs';
import { simplify } from './outline.mjs';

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

/** Creased ridgelines: folded sine waves, sharp along their crests, whose periods divide the tile. */
function ridged(rand, tile, amplitude, frequencies) {
  const waves = frequencies.map((f, i) => ({ f, a: amplitude / (i + 1) ** 0.8, phase: rand() * Math.PI }));
  return (x) => waves.reduce((sum, w) => sum + w.a * (Math.abs(Math.sin((Math.PI * w.f * x) / tile + w.phase)) - 0.6), 0);
}

/**
 * A mountain range on a base line at `base`: a few great peaks, `major` of them, with lesser ones on
 * their flanks, `minor`, each steeper on one side than the other, and creased along their ridges.
 * Returns its profile (top y at each x) and its peaks.
 */
export function range({ seed, tile, base, major, minor, roughness = 2, crease = 10, sharp = 1.3 }) {
  const rand = random(seed);
  const peak = (x, [h0, h1], [w0, w1]) => {
    const w = w0 + rand() * (w1 - w0);
    const skew = 0.65 + rand() * 0.7;
    return { x, h: h0 + rand() * (h1 - h0), left: w * skew, right: w / skew, lean: 0.12 + rand() * 0.3 };
  };
  const peaks = [];
  for (let i = 0; i < major.count; i++) peaks.push(peak(((i + 0.25 + rand() * 0.5) / major.count) * tile, major.height, major.width));
  for (let i = 0; i < minor.count; i++) peaks.push(peak(rand() * tile, minor.height, minor.width));
  const detail = rugged(rand, tile, roughness);
  const creases = ridged(rand, tile, crease, [5, 9, 14, 23]);
  const wrap = (dx) => ((((dx + tile / 2) % tile) + tile) % tile) - tile / 2;
  const tallest = Math.max(...peaks.map((p) => p.h));
  const top = (x) => {
    let lift = 0;
    for (const p of peaks) {
      const dx = wrap(x - p.x);
      const u = Math.abs(dx) / (dx < 0 ? p.left : p.right);
      if (u < 1) lift = Math.max(lift, p.h * (1 - u ** sharp) ** 2);
    }
    const scale = 0.25 + lift / tallest;
    return base - lift - creases(x) * scale + detail(x) * scale;
  };
  // Shadows fall on the left of the peaks that rise clear of their neighbours.
  const shaded = peaks.filter((p) => base - top(p.x) > p.h * 0.85);
  return { top, peaks: shaded.map((p) => ({ ...p, w: p.left })), wrap };
}

/** Rolling hills: smooth periodic swells, with clumps of trees along their crests. */
export function hills({ seed, tile, base, swell, trees }) {
  const rand = random(seed);
  const waves = [2, 3, 5, 8].map((f, i) => ({ f, a: swell / (i + 1) ** 0.9, phase: rand() * 2 * Math.PI }));
  const ground = (x) => base - waves.reduce((sum, w) => sum + w.a * (0.5 + 0.5 * Math.sin((2 * Math.PI * w.f * x) / tile + w.phase)), 0);
  // Tree clumps: rounded crowns that lift the skyline here and there.
  const clumps = [];
  for (let i = 0; i < trees; i++) {
    const x = rand() * tile;
    const n = 2 + Math.floor(rand() * 4);
    for (let k = 0; k < n; k++) clumps.push({ x: x + k * (7 + rand() * 6), r: 6 + rand() * 7 });
  }
  const wrap = (dx) => ((((dx + tile / 2) % tile) + tile) % tile) - tile / 2;
  const top = (x) => {
    let y = ground(x);
    for (const c of clumps) {
      const dx = wrap(x - c.x);
      if (Math.abs(dx) < c.r) y = Math.min(y, ground(c.x) - c.r * 0.6 - Math.sqrt(c.r * c.r - dx * dx));
    }
    return y;
  };
  return { top };
}

/** The ground the horse runs on: nearly level, with tufts of grass along its edge. */
export function meadow({ seed, tile, base }) {
  const rand = random(seed);
  const swell = rugged(rand, tile, 1.4);
  const tufts = Array.from({ length: Math.round(tile / 13) }, (_, i) => ({
    x: i * 13 + rand() * 9,
    h: 2 + rand() * 6,
    w: 1.6 + rand() * 1.8,
  }));
  return {
    top: (x) => base + swell(x),
    tufts,
  };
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

/**
 * The shadowed face of each peak in a range, over one tile and a little past it: from the valley on
 * its left up its slope to the summit, then down the line that splits shadow from light.
 */
export function shadows({ top, peaks }, tile, floor) {
  let d = '';
  for (const copy of [-1, 0, 1]) {
    for (const p of peaks) {
      const cx = p.x + copy * tile;
      const left = cx - p.w * 0.95;
      if (cx + p.w < -4 || left > tile + 4) continue;
      const summit = top(cx);
      const slope = [];
      for (let x = left; x <= cx; x += 3) slope.push([x, top(x)]);
      slope.push([cx, summit]);
      // The split runs down and a little toward the light, bending as it goes.
      const split = [];
      for (let k = 1; k <= 6; k++) {
        const y = summit + ((floor - summit) * k) / 6;
        split.push([cx + (y - summit) * p.lean + Math.sin(k * 1.7 + p.x) * 3, y]);
      }
      const points = [[left, floor], ...simplify(slope, 0.4), ...split];
      d += `M${points.map(([x, y]) => `${round(x)} ${round(y)}`).join('L')}Z`;
    }
  }
  return d;
}

/** Tufts of grass along a meadow's edge, over one tile. */
export function grass({ top, tufts }) {
  let d = '';
  for (const t of tufts) {
    const y = top(t.x) + 0.5;
    d += `M${round(t.x - t.w)} ${round(y)}L${round(t.x - t.w * 0.2)} ${round(y - t.h)}L${round(t.x + t.w * 0.3)} ${round(y)}L${round(t.x + t.w * 0.9)} ${round(y - t.h * 0.7)}L${round(t.x + t.w * 1.4)} ${round(y)}Z`;
  }
  return d;
}

/** Shapes for a soft cumulus cloud: overlapping puffs above a flat base. */
export function cloud(rand, cx, cy, size) {
  const shapes = [];
  const n = 4 + Math.floor(rand() * 3);
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const r = size * (0.3 + 0.32 * Math.sin(Math.PI * t) + rand() * 0.12);
    shapes.push({ kind: 'circle', c: [cx + (t - 0.5) * size * 2.2, cy - r * 0.5], r });
  }
  const [x0, x1, y0, y1] = [cx - size * 1.35, cx + size * 1.35, cy - size * 0.25, cy + size * 0.06];
  shapes.push({
    kind: 'polygon',
    points: [
      [x0, y0],
      [x1, y0],
      [x1, y1],
      [x0, y1],
    ],
  });
  return shapes;
}
