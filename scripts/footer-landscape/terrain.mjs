// The real Zagros for the footer's landscape: a sector of the mountains round a viewpoint, from
// open elevation data, painted as layers by distance.
//
// Elevation comes from the Terrarium tiles of the AWS Open Data terrain dataset (NASA's SRTM in
// this region, public domain), cached under node_modules/.cache: at 30 m near the viewpoint and
// 60 m beyond, with erosion-like relief added below the data's resolution. For each column of the
// panorama a ray is marched out through a layer's band of distance, and every pixel's patch of
// ground is lit by the sun (by its slope, the ridges between it and the sun, and the open sky),
// given its cover (spring grass, oak trees, limestone in beds, snow lying in the gullies) and seen
// through the haze.
//
// The sector repeats: the ground at its two ends is blended, and the sun is on the same side of
// every column, so a layer's right edge runs on into its left.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const CACHE = fileURLToPath(new URL('../../node_modules/.cache/zagros-terrain/', import.meta.url));

/** Elevation tiles covering a box, downloaded once, as a sampler by latitude and longitude. */
export async function elevation({ zoom, south, north, west, east }) {
  mkdirSync(CACHE, { recursive: true });
  const n = 2 ** zoom;
  const tx = (lon) => Math.floor(((lon + 180) / 360) * n);
  const ty = (lat) => {
    const s = Math.sin((lat * Math.PI) / 180);
    return Math.floor((0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n);
  };
  const [x0, x1, y0, y1] = [tx(west), tx(east), ty(north), ty(south)];
  const W = (x1 - x0 + 1) * 256;
  const H = (y1 - y0 + 1) * 256;
  const heights = new Float32Array(W * H);
  for (let x = x0; x <= x1; x++) {
    for (let y = y0; y <= y1; y++) {
      const file = `${CACHE}${zoom}-${x}-${y}.png`;
      if (!existsSync(file)) {
        const response = await fetch(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${zoom}/${x}/${y}.png`);
        if (!response.ok) throw new Error(`Elevation tile ${zoom}/${x}/${y}: HTTP ${response.status}`);
        writeFileSync(file, Buffer.from(await response.arrayBuffer()));
      }
      const { data } = await sharp(readFileSync(file)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
      for (let j = 0; j < 256; j++) {
        for (let i = 0; i < 256; i++) {
          const k = (j * 256 + i) * 3;
          heights[((y - y0) * 256 + j) * W + (x - x0) * 256 + i] = data[k] * 256 + data[k + 1] + data[k + 2] / 256 - 32768;
        }
      }
    }
  }
  return (lat, lon) => {
    const s = Math.sin((lat * Math.PI) / 180);
    const px = ((lon + 180) / 360) * n * 256 - x0 * 256 - 0.5;
    const py = (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n * 256 - y0 * 256 - 0.5;
    const i = Math.floor(px);
    const j = Math.floor(py);
    const [fx, fy] = [px - i, py - j];
    const at = (a, b) => heights[Math.max(0, Math.min(H - 1, b)) * W + Math.max(0, Math.min(W - 1, a))];
    return (at(i, j) * (1 - fx) + at(i + 1, j) * fx) * (1 - fy) + (at(i, j + 1) * (1 - fx) + at(i + 1, j + 1) * fx) * fy;
  };
}

// ---- helpers -------------------------------------------------------------------------------------

const RADIAN = Math.PI / 180;
const mix = (a, b, t) => a + (b - a) * t;
const smoothstep = (e0, e1, x) => {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};
const hash = (x, y) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
/** Value noise, and a few octaves of it, about 0.5 on average. */
function noise(x, y) {
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const [fx, fy] = [x - i, y - j];
  const [u, v] = [fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)];
  const [a, b, c, d] = [hash(i, j), hash(i + 1, j), hash(i, j + 1), hash(i + 1, j + 1)];
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const fbm = (x, y) => noise(x, y) * 0.5 + noise(x * 2.1 + 5.2, y * 2.1 + 1.3) * 0.3 + noise(x * 4.3 + 9.1, y * 4.3 + 3.7) * 0.2;

/** A square grid of heights on a plane round a point, `half` m each way, `step` m apart. */
async function grid({ lat, lon }, zoom, half, step) {
  const cosLat = Math.cos(lat * RADIAN);
  const reach = half / 111320 + 0.02;
  const height = await elevation({
    zoom,
    south: lat - reach,
    north: lat + reach,
    west: lon - reach / cosLat,
    east: lon + reach / cosLat,
  });
  const n = Math.round((2 * half) / step) + 1;
  const g = new Float32Array(n * n);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) g[j * n + i] = height(lat + (j * step - half) / 111320, lon + (i * step - half) / (111320 * cosLat));
  return { g, n, half, step };
}

/** A grid blurred twice with a box `r` cells each way: near enough Gaussian. */
function blurred({ g, n, half, step }, r) {
  const pass = (src, across) => {
    const out = new Float32Array(n * n);
    const at = across ? (line, k) => line * n + k : (line, k) => k * n + line;
    for (let line = 0; line < n; line++) {
      let sum = 0;
      for (let k = -r; k <= r; k++) sum += src[at(line, Math.max(0, Math.min(n - 1, k)))];
      for (let k = 0; k < n; k++) {
        out[at(line, k)] = sum / (2 * r + 1);
        sum += src[at(line, Math.min(n - 1, k + r + 1))] - src[at(line, Math.max(0, k - r))];
      }
    }
    return out;
  };
  let g2 = g;
  for (let k = 0; k < 2; k++) g2 = pass(pass(g2, true), false);
  return { g: g2, n, half, step };
}

/** Crests and gullies below the data's resolution: warped, ridged noise added to a grid's heights,
    rougher where the ground is steeper and far rougher high up, where it is bare rock. */
function roughen(ground, wavelengths) {
  const { g, n, half, step } = ground;
  const out = Float32Array.from(g);
  for (let j = 1; j < n - 1; j++)
    for (let i = 1; i < n - 1; i++) {
      const sx = (g[j * n + i + 1] - g[j * n + i - 1]) / (2 * step);
      const sy = (g[(j + 1) * n + i] - g[(j - 1) * n + i]) / (2 * step);
      const steep = Math.min(1, Math.hypot(sx, sy) / 0.6);
      const alpine = Math.min(1, Math.max(0, (g[j * n + i] - 1500) / 1000));
      const [e, north] = [i * step - half, j * step - half];
      const [x, y] = [e + (noise(e / 700 + 3, north / 700) - 0.5) * 500, north + (noise(e / 700, north / 700 + 9) - 0.5) * 500];
      let add = 0;
      for (const w of wavelengths) add += (0.4 - Math.abs(2 * noise(x / w + w, y / w - w) - 1)) * w * (0.05 + 0.07 * alpine);
      out[j * n + i] += add * (0.3 + 0.7 * steep);
    }
  return { g: out, n, half, step };
}

const sample = ({ g, n, half, step }, e, north) => {
  const [x, y] = [(e + half) / step, (north + half) / step];
  const i = Math.max(0, Math.min(n - 2, Math.floor(x)));
  const j = Math.max(0, Math.min(n - 2, Math.floor(y)));
  const [fx, fy] = [Math.max(0, Math.min(1, x - i)), Math.max(0, Math.min(1, y - j))];
  return (g[j * n + i] * (1 - fx) + g[j * n + i + 1] * fx) * (1 - fy) + (g[(j + 1) * n + i] * (1 - fx) + g[(j + 1) * n + i + 1] * fx) * fy;
};

// ---- the ground -----------------------------------------------------------------------------------

/** How far the fine data reaches from the viewpoint (m), and the coarse. */
const NEAR = 40000;
const FAR = 88000;

/**
 * The ground round a viewpoint, as functions of metres east and north of it: its height, and how
 * far it stands above the ground round it (positive on ridges, negative in hollows).
 */
export async function terrain(viewpoint) {
  const coarse = roughen(await grid(viewpoint, 11, FAR, 60), [960, 480, 240, 120]);
  // The finer tiles carry a faint striping from their encoding, which a light blur takes out.
  const fine = roughen(blurred(await grid(viewpoint, 12, NEAR, 30), 1), [640, 320, 160, 80]);
  const around = [blurred(coarse, 3), blurred(coarse, 12)];
  const aroundFine = blurred(fine, 4);
  const inside = (e, north) => Math.max(Math.abs(e), Math.abs(north));
  const height = (e, north) => {
    const c = sample(coarse, e, north);
    const r = inside(e, north);
    if (r > NEAR - 500) return c;
    return mix(sample(fine, e, north), c, smoothstep(NEAR - 4500, NEAR - 500, r));
  };
  const relief = (e, north) => {
    const h = height(e, north);
    let c = (h - sample(around[0], e, north)) / 150 + (h - sample(around[1], e, north)) / 900;
    if (inside(e, north) < NEAR - 500) c += (h - sample(aroundFine, e, north)) / 60;
    return c;
  };
  return { height, relief, eye: height(0, 0) };
}

// ---- the painting -----------------------------------------------------------------------------

/** What covers the ground at a point, each 0 to 1: green, olive or dry grass, oak trees, rock (in
    beds, warmer or greyer) and snow. `rise` is how far it stands above the ground round it. */
function cover(e, north, h, slope, distance, snowline, rise) {
  // Grass: green low down and in the hollows, drying to olive and brown higher up.
  const olive = smoothstep(0.3, 0.8, fbm(e / 1800 + 1.7, north / 1800 + 4.1));
  const dry = smoothstep(1300, 2100, h + (olive - 0.5) * 500 - Math.max(0, -rise) * 200);
  const tone = 0.88 + 0.24 * fbm(e / 400, north / 400);
  // Oak trees dotted over the lower slopes, thicker in places; far off, only their shade.
  const woods =
    smoothstep(0.38, 0.62, fbm(e / 700 + 3, north / 700 + 7)) * (1 - smoothstep(1650, 1900, h)) * (1 - smoothstep(30, 42, slope));
  let crowns = 0;
  if (woods > 0.02 && distance < 9000) {
    const cell = 14;
    const [ci, cj] = [Math.floor(e / cell), Math.floor(north / cell)];
    for (let dj = -1; dj <= 1; dj++)
      for (let di = -1; di <= 1; di++) {
        const [i, j] = [ci + di, cj + dj];
        if (hash(i, j) > woods * 0.9) continue;
        const [x, y] = [(i + 0.15 + 0.7 * hash(j + 7, i + 3)) * cell, (j + 0.15 + 0.7 * hash(i + 11, j + 5)) * cell];
        const r = 5 + 3 * hash(i + 2, j + 9);
        crowns = Math.max(crowns, 1 - smoothstep(r * 0.5, r, Math.hypot(e - x, north - y)));
      }
  }
  // Rock: the steep faces, and most of the ground high up, limestone in beds that follow the folds.
  const rock = Math.max(smoothstep(24, 38, slope + (fbm(e / 260, north / 260) - 0.5) * 22), smoothstep(1900, 2500, h) * 0.75);
  const bed = h + (fbm(e / 1500, north / 1500) - 0.5) * 320 + e * 0.04;
  const beds =
    smoothstep(0.3, 0.7, fbm(e / 120, bed / 22)) * 0.6 +
    0.4 * smoothstep(0.45, 0.55, (Math.sin(bed / 9) * 0.5 + 0.5) * fbm(e / 60, north / 60) * 1.6);
  const warm = smoothstep(0.35, 0.7, fbm(e / 900 + 11, north / 900 + 2));
  // Snow: above the snow line, reaching far down the gullies, blown off the ridges and sliding off
  // the sheerest faces.
  const lying = h + (fbm(e / 900, north / 900) - 0.5) * 60 + Math.min(700, Math.max(0, -rise) * 500) - Math.min(90, Math.max(0, rise) * 60);
  const snow = smoothstep(snowline - 140, snowline + 100, lying) * (1 - smoothstep(70, 84, slope + (fbm(e / 300, north / 300) - 0.5) * 8));
  return { olive, dry, tone, wood: distance < 9000 ? crowns : woods * 0.5, crowns: distance < 9000 ? crowns : 0, rock, beds, warm, snow };
}

/**
 * A palette's colour of a patch of ground, in tones, as a painter of mountains would keep them:
 * how much light it gives back (its cover, and the sun and sky on it) sets it between the layer's
 * shade and light, snow between its own shade and light, and the haze grows with distance.
 */
function colour(p, c, light, sky, distance) {
  // Grass gives back less than bare rock, woods less still; snow the most, in tones of its own.
  const albedo = mix(mix(mix(0.62, 0.55, c.dry) * c.tone, 0.42, c.wood), 0.72 * (0.92 + 0.12 * c.beds), c.rock);
  const ground = Math.min(1, albedo * (light * (1 - c.crowns * 0.3) + sky));
  const snow = Math.min(1, light + sky * 0.6);
  const haze = (1 - Math.exp(-distance / p.fog)) * p.fogMax;
  return [0, 1, 2].map((k) => mix(mix(mix(p.shade[k], p.lit[k], ground), mix(p.snowShade[k], p.snow[k], snow), c.snow), p.haze[k], haze));
}

/** The sector as a repeating function of bearing (degrees) and distance: within `overlap` degrees
    of its start, `fn` of the ground there is blended with `fn` of the ground at its end. */
function sector(fn, { start, span, overlap }) {
  const wrap = (a) => start + ((((a - start) % span) + span) % span);
  return (a, d) => {
    a = wrap(a);
    const at = (b) => fn(Math.sin(b * RADIAN) * d, Math.cos(b * RADIAN) * d);
    const u = a - start;
    return u >= overlap ? at(a) : mix(at(a + span), at(a), smoothstep(0, overlap, u));
  };
}

/**
 * Where the layers part in each column of the sector: for each distance in `cuts` (m), a line
 * across the sector, within a third of that distance either way, that keeps to the valley floors
 * and turns only gradually, crossing ridges at their lowest; so a mountain is never split between
 * two layers, its foot in one and its top in another. Found by dynamic programming, every few
 * columns, then smoothed.
 */
export function valleys(ground, { start, span, overlap, columns, margin, cuts }) {
  const height = sector(ground.height, { start, span, overlap });
  const width = columns + 2 * margin;
  const every = 4;
  const nodes = Math.ceil(width / every) + 1;
  const choices = 48;
  return cuts.map((cut) => {
    const at = (j) => cut * 0.7 * 2 ** (j / (choices - 1));
    // Lower ground is better, and so is staying near the band's own edge.
    const cost = (node, j) =>
      height(start + ((node * every - margin + 0.5) / columns) * span, at(j)) + 300 * Math.abs(Math.log(at(j) / cut));
    let total = Float64Array.from({ length: choices }, (_, j) => cost(0, j));
    const from = [];
    for (let node = 1; node < nodes; node++) {
      const next = new Float64Array(choices);
      const back = new Int8Array(choices);
      for (let j = 0; j < choices; j++) {
        let [best, move] = [Infinity, 0];
        for (let dj = -1; dj <= 1; dj++) {
          const v = total[j + dj] + 60 * Math.abs(dj);
          if (j + dj >= 0 && j + dj < choices && v < best) [best, move] = [v, dj];
        }
        next[j] = best + cost(node, j);
        back[j] = move;
      }
      from.push(back);
      total = next;
    }
    let j = total.indexOf(Math.min(...total));
    const path = new Float64Array(nodes);
    for (let node = nodes - 1; node >= 0; node--) {
      path[node] = at(j);
      if (node > 0) j += from[node - 1][j];
    }
    const line = Float32Array.from({ length: width }, (_, x) => {
      const node = Math.min(nodes - 2, Math.floor(x / every));
      return mix(path[node], path[node + 1], (x - node * every) / every);
    });
    const r = every * 3;
    return line.map((_, x) => {
      let sum = 0;
      for (let k = -r; k <= r; k++) sum += line[Math.max(0, Math.min(width - 1, x + k))];
      return sum / (2 * r + 1);
    });
  });
}

/**
 * One layer of the panorama: the ground between `near` and `far` m away (numbers, or one for each
 * column), over a sector of `span`
 * degrees from bearing `start`, `columns` pixels across (and `margin` more each side, running on
 * round), and from `top` degrees of elevation down, `rows` pixels at `scale` pixels a degree. Below
 * the band's nearest ground is mist. Returns the row of its highest point and, for each palette,
 * its pixels (RGBA), fading into the palette's mist from part way down to the horizon, at row
 * `fade[0]`, until row `fade[1]`.
 */
export function paint(
  ground,
  { near, far, start, span, columns, margin, rows, top, scale, eye, relief, sun, overlap, snowline, palettes, fade },
) {
  const viewer = ground.eye + eye;
  const earth = 6371000 / 0.87; // with the bending of light in the air
  const wrap = (a) => start + ((((a - start) % span) + span) % span);
  const height = sector(ground.height, { start, span, overlap });
  const standing = sector(ground.relief, { start, span, overlap });
  const [nearAt, farAt] = [near, far].map((v) => (typeof v === 'number' ? () => v : (x) => v[x]));
  // The layer's own ground: nearer than its near edge and beyond its far edge, a valley floor well
  // below the eye, so its mountains rise whole out of the valleys, as each range does behind the
  // one in front, and none is cut off.
  const floor = viewer - 400;
  const own = (x, a, d) => {
    const [n, f] = [nearAt(x), farAt(x)];
    return mix(floor, height(a, d), smoothstep(n * 0.9, n * 1.1, d) * (1 - smoothstep(f * 0.93, f * 1.07, d)));
  };
  const [sunUp, sunSide] = [sun.up * RADIAN, sun.right * RADIAN];
  const toSun = [Math.sin(sunSide) * Math.cos(sunUp), Math.cos(sunSide) * Math.cos(sunUp), Math.sin(sunUp)];
  const bearing = (x) => start + ((x - margin + 0.5) / columns) * span;
  const width = columns + 2 * margin;

  // Where each pixel's ray meets the ground: its distance, -1 for mist, 0 for sky.
  const distance = new Float32Array(width * rows);
  let highest = rows;
  for (let x = 0; x < width; x++) {
    const a = bearing(x);
    let horizon = rows;
    let last = null;
    for (let d = nearAt(x) * 0.85; d < farAt(x) * 1.08; d += Math.max(10, d * 0.0015)) {
      const angle = Math.atan2(own(x, a, d) - (d * d) / (2 * earth) - viewer, d) / RADIAN;
      const y = Math.max(0, Math.ceil((top - angle) * scale - 0.5));
      if (!last) {
        for (let yy = Math.min(rows, y); yy < rows; yy++) distance[yy * width + x] = -1;
        horizon = Math.min(rows, y);
      } else if (y < horizon) {
        // Each row meets the ground where it rises through the row's angle, between two samples.
        for (let yy = y; yy < horizon; yy++) {
          const t = Math.max(0, Math.min(1, (top - (yy + 0.5) / scale - last.angle) / (angle - last.angle || 1e-9)));
          distance[yy * width + x] = last.d + (d - last.d) * t;
        }
        horizon = y;
      }
      last = { d, angle: Math.max(angle, last ? last.angle : -90) };
    }
    highest = Math.min(highest, horizon);
  }

  // Each pixel's light and colours, in linear light; and the colour at the foot of each column.
  const linear = palettes.map(() => new Float32Array(width * rows * 3));
  const feet = palettes.map(() => new Float32Array(width * 3));
  const footRow = new Int32Array(width).fill(-1);
  for (let x = 0; x < width; x++) {
    const a = bearing(x);
    const [forward, right] = [
      [Math.sin(a * RADIAN), Math.cos(a * RADIAN)],
      [Math.cos(a * RADIAN), -Math.sin(a * RADIAN)],
    ];
    const sunward = [right[0] * toSun[0] + forward[0] * toSun[1], right[1] * toSun[0] + forward[1] * toSun[1]];
    const level = Math.hypot(...sunward);
    for (let y = 0; y < rows; y++) {
      const i = y * width + x;
      const d = distance[i];
      if (d === 0) continue;
      if (d < 0) continue;
      {
        // The slope as drawn (steepened like the heights), and fine bumps close by.
        const h = own(x, a, d);
        const step = Math.max(d < NEAR ? 30 : 60, d * 0.0012);
        const across = step / d / RADIAN;
        const [hr, hf] = [own(x, a + across, d) - own(x, a - across, d), own(x, a, d + step) - own(x, a, d - step)];
        let [nr, nf] = [(-hr / (2 * step)) * relief, (-hf / (2 * step)) * relief];
        const [e, north] = [forward[0] * d, forward[1] * d];
        if (d < 30000) {
          const fine = (1 - smoothstep(6000, 30000, d)) * 0.16;
          const bump = (u, v) => noise(u / 18, v / 18) * 0.5 + noise(u / 7, v / 7) * 0.3 + noise(u / 45, v / 45) * 0.8;
          const [gx, gy] = [bump(e + 2, north) - bump(e - 2, north), bump(e, north + 2) - bump(e, north - 2)];
          nr -= (gx * right[0] + gy * right[1]) * fine;
          nf -= (gx * forward[0] + gy * forward[1]) * fine;
        }
        const length = Math.hypot(nr, nf, 1);
        const lambert = Math.max(0, (nr * toSun[0] + nf * toSun[1] + toSun[2]) / length);
        // The ridges between it and the sun (the real ground's): the steepest rise toward it, against
        // the sun's height.
        let rise = -1;
        for (let t = 60; t < 10000; t *= 1.1) {
          const [pe, pn] = [e + (sunward[0] / level) * t, north + (sunward[1] / level) * t];
          rise = Math.max(rise, ((height(Math.atan2(pe, pn) / RADIAN, Math.hypot(pe, pn)) - h) * relief) / t);
        }
        const tan = Math.tan(sunUp);
        const light = lambert * (1 - smoothstep(tan - 0.06, tan + 0.04, rise));
        const above = standing(a, d);
        const open = Math.max(0.55, Math.min(1.1, 0.9 + above * 0.5));
        const sky = (0.55 + 0.45 / length) * open;
        const slope = Math.atan(Math.hypot(hr, hf) / (2 * step)) / RADIAN;
        // Cover, blended across the seam like the heights.
        let c = cover(e, north, h, slope, d, snowline, above);
        const u = wrap(a) - start;
        if (u < overlap) {
          const b = (wrap(a) + span) * RADIAN;
          const other = cover(Math.sin(b) * d, Math.cos(b) * d, h, slope, d, snowline, above);
          const w = smoothstep(0, overlap, u);
          c = Object.fromEntries(Object.keys(c).map((key) => [key, mix(other[key], c[key], w)]));
        }
        palettes.forEach((p, k) => {
          const rgb = colour(p, c, light * p.sunGain, sky * p.skyGain, d);
          linear[k].set(rgb, i * 3);
          feet[k].set(rgb, x * 3);
        });
        footRow[x] = y;
      }
    }
  }

  // Below its nearest ground, a layer goes on in the colour of its foot (evened out across the
  // columns), into the haze; and all of it fades into the mist toward the horizon.
  const reach = Math.round(columns / 160);
  const images = palettes.map((p, k) => {
    const image = Buffer.alloc(width * rows * 4);
    for (let x = 0; x < width; x++) {
      const foot = [0, 0, 0];
      let count = 0;
      for (let dx = -reach; dx <= reach; dx++) {
        const xx = (x + dx + width) % width;
        if (footRow[xx] < 0) continue;
        for (let ch = 0; ch < 3; ch++) foot[ch] += feet[k][xx * 3 + ch];
        count++;
      }
      for (let ch = 0; ch < 3; ch++) foot[ch] = count ? foot[ch] / count : p.haze[ch];
      for (let y = 0; y < rows; y++) {
        const i = y * width + x;
        const d = distance[i];
        if (d === 0) continue;
        const below = d < 0 ? smoothstep(0, scale * 1.5, y - Math.max(0, footRow[x])) : 0;
        const mist = smoothstep(highest + (fade[0] - highest) * 0.6, fade[1], y);
        for (let ch = 0; ch < 3; ch++) {
          const rgb = d < 0 ? mix(foot[ch], p.haze[ch], 0.35 + 0.65 * below) : linear[k][i * 3 + ch];
          const v = mix(rgb, p.mist[ch], mist);
          image[i * 4 + ch] = Math.max(0, Math.min(255, Math.round(255 * Math.max(0, v) ** (1 / 1.1))));
        }
        image[i * 4 + 3] = 255;
      }
    }
    return image;
  });
  return { highest, images };
}
