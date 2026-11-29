// Draws the footer's landscape (FooterLandscape.astro) into src/assets/landscape/.
//
// A horse gallops through the Zagros on a spring day. The mountains are real: the high ranges
// north and east of Choman, in Kurdistan, seen from above the valley and painted in tones from
// their elevation data in six layers by distance (scripts/footer-landscape/terrain.mjs), by day and
// again under a full moon, with a sea of fog in the valleys. The view repeats every tile, so the
// page can slide each layer left by a tile forever, the nearer layers faster. Thin cloud drifts
// above them, and the horse (scripts/footer-landscape/horse.mjs, from the animation in
// src/assets/landscape/horse.gif), its breath puffing ahead of it, gallops over a meadow that
// moves at the pace of its stride.
//
// The mountains and the clouds are pictures, one for each theme. The meadow, the horse and its
// breath are shapes only (grids of frames for the horse and its breath), used as CSS masks over
// colours the component sets for each theme. landscape.css carries what the stylesheet needs to place them: the files, where
// things are and how fast they move.
//
// Usage: node scripts/footer-landscape.mjs (after `npm install`; the first run downloads about 30
// MB of elevation tiles, and drawing takes a few minutes)
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { compact } from './footer-landscape/geometry.mjs';
import { gallop } from './footer-landscape/horse.mjs';
import { fogSea, grass, meadow, silhouette, wisps } from './footer-landscape/scenery.mjs';
import { paint, terrain, valleys } from './footer-landscape/terrain.mjs';

/** The scene's height in view units, and the width of one tile of every layer. */
const HEIGHT = 660;
const TILE = 1600;
/** Where the horizon is (0 degrees of elevation), and view units per degree above it. */
const HORIZON = 300;
const DEGREE = 20;
/** The view: from 400 m above the valley at Choman, north and east over the high Zagros to the
    border, a sector starting at bearing 8. The mountains are drawn twice as high for their width,
    as painters draw them, so a tile spans 160 degrees; within 18 degrees of its start, the ground
    is blended with its end, so the tile repeats. */
const VIEWPOINT = { lat: 36.637, lon: 44.889, eye: 400 };
const RELIEF = 2;
const SECTOR = { start: 8, span: (TILE * RELIEF) / DEGREE, overlap: 18 };
/** The sun, to the right of every column's view and up, in degrees; and the snow line (m): a clear
    day in spring, the high ground still under snow. */
const SUN = { right: 70, up: 26 };
const SNOWLINE = 2150;
/** The ranges, far to near: bands of distance (m), and how fast each passes, the meadow being 1. */
const RANGES = [
  { band: [45000, 85000], speed: 0.016 },
  { band: [26000, 45000], speed: 0.024 },
  { band: [15000, 26000], speed: 0.035 },
  { band: [8500, 15000], speed: 0.048 },
  { band: [4500, 8500], speed: 0.07 },
  { band: [1800, 4500], speed: 0.1 },
];
/** The ranges' palettes, in light from 0 to 1: tones, as a painter of mountains keeps them, from
    pale blue-grey far off to deep slate near, the light on each range setting it between its shade
    and its light, and the snow in tones of its own; by day, and under a full moon. Below each range
    is mist, the colour of the page. */
const TONES = {
  day: {
    common: { haze: [0.88, 0.91, 0.94], fog: 45000, fogMax: 0.45, mist: [0.965, 0.972, 0.98], sunGain: 1, skyGain: 0.35 },
    far: { shade: [0.6, 0.67, 0.77], lit: [0.84, 0.88, 0.93], snow: [0.985, 0.99, 1], snowShade: [0.83, 0.87, 0.93] },
    near: { shade: [0.1, 0.14, 0.15], lit: [0.3, 0.37, 0.38], snow: [0.88, 0.9, 0.93], snowShade: [0.64, 0.69, 0.75] },
  },
  night: {
    common: { haze: [0.16, 0.18, 0.24], fog: 45000, fogMax: 0.4, mist: [0.047, 0.047, 0.063], sunGain: 1, skyGain: 0.3 },
    far: { shade: [0.13, 0.15, 0.21], lit: [0.26, 0.29, 0.38], snow: [0.66, 0.7, 0.8], snowShade: [0.4, 0.43, 0.54] },
    near: { shade: [0.03, 0.035, 0.05], lit: [0.08, 0.09, 0.12], snow: [0.38, 0.41, 0.5], snowShade: [0.16, 0.18, 0.24] },
  },
};
/** A range's palette, `depth` from 0 (the farthest) to 1 (the nearest). */
const tones = (theme, depth) => {
  const { common, far, near } = TONES[theme];
  const t = depth ** 1.2;
  return { ...common, ...Object.fromEntries(Object.keys(far).map((key) => [key, far[key].map((v, i) => mixed(v, near[key][i], t))])) };
};
/** Pixels to a view unit in the pictures of the ranges, painted at twice that and scaled down. */
const DENSITY = 1.5;
const SUPERSAMPLE = 2;
/** The clouds: long, thin wisps high up, in bands at these heights and thicknesses (view units),
    drifting a little faster than the far range; and a sea of fog in the valleys about `top`, which
    the component puts in front of the far ranges and behind the near hills, drifting between their
    speeds. White by day, grey under the moon, lit from above. */
const CLOUDS = {
  seed: 5,
  bands: [
    [70, 7],
    [110, 5],
  ],
  from: 40,
  to: 140,
  speed: 0.022,
};
const SEA = { seed: 11, top: 262, from: 200, speed: 0.058 };
const CLOUD_TONES = {
  clouds: { day: { lit: [1, 1, 1], shade: [0.86, 0.9, 0.95] }, night: { lit: [0.3, 0.32, 0.4], shade: [0.14, 0.15, 0.2] } },
  sea: { day: { lit: [0.985, 0.99, 0.995], shade: [0.86, 0.9, 0.94] }, night: { lit: [0.22, 0.24, 0.31], shade: [0.1, 0.11, 0.15] } },
};
const MIST = { day: TONES.day.common.mist, night: TONES.night.common.mist };

/** Elevations the panorama spans, in degrees. */
const ANGLES = [13.5, -4];
/** Where the horse's hooves touch the meadow; where the horse is (x from the middle of the screen),
    its size (view units to a pixel of its animation), and the pose its gallop starts from: legs
    reaching out front and back, the still frame with reduced motion. */
const GROUND = 300;
const HORSE = { x: 20, scale: 0.46, first: 4 };

/** Where the scene fades out behind the letters (FooterLandscape.astro): nothing below shows. */
const FLOOR = 366;

const out = (name) => fileURLToPath(new URL(`../src/assets/landscape/${name}`, import.meta.url));
mkdirSync(out(''), { recursive: true });
const round = (n) => Math.round(n * 100) / 100;
const mixed = (a, b, t) => a + (b - a) * t;
const smoothstep = (e0, e1, x) => {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};
const sizes = {};

/**
 * A layer's tile, twice side by side, as an SVG for a mask: only the band from `top` to `bottom`,
 * which is all the layer's box covers. Coordinates to `decimals` places of a view unit.
 */
function tile(name, d, [top, bottom], decimals = 1) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 ${top} ${2 * TILE} ${bottom - top}" preserveAspectRatio="none"><path id="t" d="${compact(d, decimals)}"/><use href="#t" x="${TILE}"/></svg>\n`;
  writeFileSync(out(`${name}.svg`), svg);
  sizes[name] = svg.length;
}

console.log('Loading the terrain…');
const ground = await terrain(VIEWPOINT);
/** Each layer's highest point, and the band its box covers (view units). */
const tops = {};
const boxes = {};
// Painted SUPERSAMPLE times larger than they're saved, with a margin each side that runs on round,
// so the edges of a tile, scaled down, meet.
const perUnit = DENSITY * SUPERSAMPLE;
const margin = 8 * SUPERSAMPLE;
const columns = TILE * perUnit;
const rows = Math.round((ANGLES[0] - ANGLES[1]) * DEGREE * perUnit);
const y0 = HORIZON - ANGLES[0] * DEGREE;
// The layers part along the valleys nearest their bands' edges.
const cuts = valleys(ground, { ...SECTOR, columns, margin, cuts: RANGES.slice(1).map(({ band }) => band[1]) });
for (const [k, { band }] of RANGES.entries()) {
  const name = `range-${k + 1}`;
  console.log(`Painting ${name}…`);
  const { highest, images } = paint(ground, {
    near: k < cuts.length ? cuts[k] : band[0],
    far: k > 0 ? cuts[k - 1] : band[1],
    ...SECTOR,
    columns,
    margin,
    rows,
    top: ANGLES[0],
    scale: DEGREE * perUnit,
    eye: VIEWPOINT.eye,
    relief: RELIEF,
    sun: SUN,
    snowline: SNOWLINE,
    palettes: [tones('day', k / (RANGES.length - 1)), tones('night', k / (RANGES.length - 1))],
    fade: [(HORIZON - y0) * perUnit, (HORIZON + 12 - y0) * perUnit],
  });
  tops[name] = y0 + highest / perUnit;
  // Whole units, an even number of them, so the box scales down to whole pixels.
  const boxTop = Math.floor(tops[name]) - 2 - ((FLOOR - Math.floor(tops[name]) + 2) % 2);
  boxes[name] = [boxTop, FLOOR];
  const [from, to] = boxes[name].map((v) => Math.round((v - y0) * perUnit));
  for (const [theme, image] of [
    ['day', images[0]],
    ['night', images[1]],
  ]) {
    const width = columns + 2 * margin;
    const scaled = await sharp(image, { raw: { width, height: rows, channels: 4 } })
      .extract({ left: 0, top: from, width, height: to - from })
      .resize(width / SUPERSAMPLE, (to - from) / SUPERSAMPLE, { kernel: 'lanczos3' })
      .raw()
      .toBuffer();
    const file = `${name}-${theme}.webp`;
    const webp = await sharp(scaled, { raw: { width: width / SUPERSAMPLE, height: (to - from) / SUPERSAMPLE, channels: 4 } })
      .extract({ left: margin / SUPERSAMPLE, top: 0, width: columns / SUPERSAMPLE, height: (to - from) / SUPERSAMPLE })
      .webp({ quality: 80, alphaQuality: 90, effort: 6 })
      .toBuffer();
    writeFileSync(out(file), webp);
    sizes[file] = webp.length;
  }
}

// The meadow, nearly level, with tufts of grass along its edge.
const field = meadow({ seed: 53, tile: TILE, base: GROUND });
tops.meadow = GROUND - 8;
boxes.meadow = [GROUND - 16, FLOOR];
tile('meadow', silhouette(field.top, TILE, FLOOR + 4) + grass(field), boxes.meadow);

// Clouds, lit from above (scenery.mjs); below `fade`, into the mist.
async function clouds(name, field, [from, to], { fade = Infinity } = {}) {
  const [width, height] = [TILE * perUnit, (to - from) * perUnit];
  boxes[name] = [from, to];
  const samples = Array.from({ length: width * height }, (_, i) =>
    field(((i % width) + 0.5) / perUnit, from + (Math.floor(i / width) + 0.5) / perUnit),
  );
  for (const theme of ['day', 'night']) {
    const [{ lit, shade }, mist] = [CLOUD_TONES[name][theme], MIST[theme]];
    const image = Buffer.alloc(width * height * 4);
    samples.forEach(([density, light], i) => {
      if (density <= 0) return;
      const misty = fade < Infinity ? smoothstep(fade, fade + 40, from + (Math.floor(i / width) + 0.5) / perUnit) : 0;
      for (let ch = 0; ch < 3; ch++) image[i * 4 + ch] = Math.round(255 * mixed(mixed(shade[ch], lit[ch], light), mist[ch], misty));
      image[i * 4 + 3] = Math.round(255 * Math.min(1, Math.max(0, (density - 0.04) / 0.5)));
    });
    const file = `${name}-${theme}.webp`;
    const webp = await sharp(image, { raw: { width, height, channels: 4 } })
      .resize(width / SUPERSAMPLE, height / SUPERSAMPLE, { kernel: 'lanczos3' })
      .webp({ quality: 80, alphaQuality: 90, effort: 6 })
      .toBuffer();
    writeFileSync(out(file), webp);
    sizes[file] = webp.length;
  }
}
console.log('Painting the clouds…');
await clouds('clouds', wisps({ seed: CLOUDS.seed, tile: TILE, bands: CLOUDS.bands }), [CLOUDS.from, CLOUDS.to]);
await clouds('sea', fogSea({ seed: SEA.seed, tile: TILE, top: SEA.top }), [SEA.from, FLOOR], { fade: SEA.top + 30 });

console.log('Drawing the horse…');
const horse = await gallop(fileURLToPath(new URL('../src/assets/landscape/horse.gif', import.meta.url)), { first: HORSE.first });
writeFileSync(out('horse.webp'), horse.image);
sizes['horse.webp'] = horse.image.length;
writeFileSync(out('breath.webp'), horse.breath.image);
sizes['breath.webp'] = horse.breath.image.length;
const [hw, hh] = horse.size.map((v) => round(v * HORSE.scale));
const breath = horse.breath.box.map((v) => v * HORSE.scale);

// What the stylesheet needs, in view units (the scene is HEIGHT tall).
const masks = (layer, tones) =>
  tones
    .map(
      ([tone, file]) => `.landscape__drift--${layer} .landscape__${tone} {
  -webkit-mask-image: url('./${file}.svg');
  mask-image: url('./${file}.svg');
}
`,
    )
    .join('\n');
const layer = (name, speed, top, tones) => `.landscape__drift--${name} {
  --speed: ${speed};
  --top: ${round(top)};
  --box-top: ${boxes[name][0]};
  --box-height: ${boxes[name][1] - boxes[name][0]};
}

${masks(name, tones)}`;
const picture = (name, speed) => `.landscape__drift--${name} {
  --speed: ${speed};
  --box-top: ${boxes[name][0]};
  --box-height: ${boxes[name][1] - boxes[name][0]};
  background-image: url('./${name}-day.webp');
}

:root[data-theme='dark'] .landscape__drift--${name} {
  background-image: url('./${name}-night.webp');
}
`;
const css = [
  `/* Generated by scripts/footer-landscape.mjs: the landscape's drawings, where its parts are (in
   units of a ${HEIGHT}th of its height) and how fast they move. */
.landscape {
  --scene-height: ${HEIGHT};
  --tile: ${TILE};
  --horizon: ${HORIZON};
  --horse-x: ${round(HORSE.x - hw / 2)};
  --horse-y: ${round(GROUND - horse.ground * HORSE.scale)};
  --horse-width: ${hw};
  --horse-height: ${hh};
  --breath-x: ${round(HORSE.x - hw / 2 + breath[0])};
  --breath-y: ${round(GROUND - horse.ground * HORSE.scale + breath[1])};
  --breath-width: ${round(breath[2])};
  --breath-height: ${round(breath[3])};
  --horse-columns: ${horse.columns};
  --horse-rows: ${horse.rows};
  --stride: ${round(horse.frames * horse.seconds)}s;
  /* A tile passes under the horse in this many strides. */
  --strides-per-tile: ${round(TILE / (horse.stride * HORSE.scale))};
}
`,
  picture('clouds', CLOUDS.speed),
  ...RANGES.map(({ speed }, k) => picture(`range-${k + 1}`, speed)),
  picture('sea', SEA.speed),
  layer('meadow', 1, tops.meadow, [['ground', 'meadow']]),
  `.landscape__gallop {
  -webkit-mask-image: url('./horse.webp');
  mask-image: url('./horse.webp');
}

.landscape__puffs {
  -webkit-mask-image: url('./breath.webp');
  mask-image: url('./breath.webp');
}

/* The gallop: a frame of the grid at a time, once per stride. */
@keyframes landscape-gallop {
${Array.from({ length: horse.frames }, (_, f) => {
  const [x, y] = [((f % horse.columns) * 100) / horse.columns, (Math.floor(f / horse.columns) * 100) / horse.rows];
  return `  ${round((f * 100) / horse.frames)}% {\n    transform: translate(${-round(x)}%, ${-round(y)}%);\n  }`;
}).join('\n')}
}
`,
].join('\n');
writeFileSync(out('landscape.css'), css);
for (const [name, size] of Object.entries(sizes))
  console.log(`${name.includes('.') ? name : `${name}.svg`} ${(size / 1024).toFixed(1)} KB`);
