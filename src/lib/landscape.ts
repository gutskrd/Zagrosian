/**
 * Build-time generator for the footer's mountain range (FooterLandscape.astro): layered ridgelines
 * after the Zagros, whose long folded ridges run in parallel bands. Seeded, so every build draws
 * the same range.
 *
 * Each ridge is fractal value noise over a few broad folds; nearer ridges are rougher, with sharper
 * crests, as detail fades with distance.
 */

/** Width and height of each ridge's viewBox; the footer scales it uniformly with the page. */
export const VIEW = { width: 1600, height: 470 } as const;

interface RidgeSpec {
  seed: number;
  /** Lowest crest line, in viewBox units from the top. */
  base: number;
  /** Height of the tallest folds above `base`. */
  amplitude: number;
  /** Broad folds across the width. */
  folds: number;
  /** Share of each finer octave; higher is rougher. */
  roughness: number;
  /** Sharpens crests into peaks (0 to 1). */
  sharpness: number;
  /** Points along the ridgeline. */
  points: number;
}

/** Mulberry32: a small, fast, seeded PRNG. */
function random(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 1D value noise with smootherstep interpolation, in 0..1. */
function valueNoise(seed: number, size: number) {
  const next = random(seed);
  const lattice = Array.from({ length: size + 2 }, next);
  return (x: number) => {
    const i = Math.floor(x);
    const t = x - i;
    const s = t * t * t * (t * (t * 6 - 15) + 10);
    return lattice[i % lattice.length] * (1 - s) + lattice[(i + 1) % lattice.length] * s;
  };
}

function ridgeline({ seed, base, amplitude, folds, roughness, sharpness, points }: RidgeSpec): number[] {
  const octaves = 6;
  const noises = Array.from({ length: octaves }, (_, octave) => valueNoise(seed * 31 + octave, folds * 2 ** octave + 2));
  const heights: number[] = [];
  for (let index = 0; index <= points; index++) {
    const u = index / points;
    let value = 0;
    let weight = 1;
    let total = 0;
    for (let octave = 0; octave < octaves; octave++) {
      let n = noises[octave](u * folds * 2 ** octave);
      // Ridged noise: folds meet in creases and rise to crests.
      n = (1 - sharpness) * n + sharpness * (1 - Math.abs(2 * n - 1));
      value += n * weight;
      total += weight;
      weight *= roughness;
    }
    heights.push(value / total);
  }
  // Normalize so each range spans its full amplitude.
  const low = Math.min(...heights);
  const high = Math.max(...heights);
  return heights.map((h) => base - ((h - low) / (high - low)) * amplitude);
}

/** Closed SVG path of a ridge, filled down to the bottom of the viewBox. */
function ridgePath(spec: RidgeSpec): string {
  const ys = ridgeline(spec);
  const step = VIEW.width / spec.points;
  let d = `M0 ${VIEW.height}V${Math.round(ys[0])}`;
  let previous = Math.round(ys[0]);
  ys.slice(1).forEach((y, index) => {
    const rounded = Math.round(y);
    const dx = Math.round((index + 1) * step) - Math.round(index * step);
    d += `l${dx} ${rounded - previous}`;
    previous = rounded;
  });
  return `${d}V${VIEW.height}Z`;
}

/** Far to near. */
export const ridges = [
  { seed: 7, base: 300, amplitude: 270, folds: 3, roughness: 0.42, sharpness: 0.5, points: 160 },
  { seed: 19, base: 330, amplitude: 190, folds: 4, roughness: 0.46, sharpness: 0.45, points: 190 },
  { seed: 43, base: 380, amplitude: 150, folds: 5, roughness: 0.5, sharpness: 0.5, points: 230 },
  { seed: 88, base: 430, amplitude: 110, folds: 7, roughness: 0.55, sharpness: 0.55, points: 270 },
].map((spec) => ridgePath(spec));
