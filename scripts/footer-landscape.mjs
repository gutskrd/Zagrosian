// Draws the footer's landscape (FooterLandscape.astro) into src/assets/landscape/.
//
// A horse gallops through the Zagros at the end of the day. The mountains are real: the ranges
// round Rawanduz, in Kurdistan, seen from above the valley, in six layers by distance
// (scripts/footer-landscape/terrain.mjs), lit by a low sun from the west. A full circle round the
// viewpoint is one tile, so the page can slide each layer left by a tile forever, the nearer
// layers faster. Clouds drift above them, and the horse (scripts/footer-landscape/horse.mjs)
// gallops over a meadow that moves at the pace of its stride.
//
// The drawings are shapes only, used as CSS masks over colours the component sets for each theme.
// landscape.css carries what the stylesheet needs to place them: the mask files, where things
// are and how fast they move.
//
// Usage: node scripts/footer-landscape.mjs (after `npm install`; the first run downloads about 16
// MB of elevation tiles, and drawing takes about a minute)
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { compact } from './footer-landscape/geometry.mjs';
import { gallop, STRIDE } from './footer-landscape/horse.mjs';
import { tiled } from './footer-landscape/outline.mjs';
import { CLOUD, clouds, grass, meadow, silhouette } from './footer-landscape/scenery.mjs';
import { elevation, panorama, shapes, SKY } from './footer-landscape/terrain.mjs';

/** The scene's height in view units, and the width of one tile of every layer: a full circle. */
const HEIGHT = 660;
const TILE = 1600;
/** Where the horizon is (0 degrees of elevation), and view units per degree above it. */
const HORIZON = 300;
const DEGREE = 20;
/** The view: from 200 m above the valley at Rawanduz, the tile starting at bearing 300 (west-
    northwest); the sun low in the west-southwest. */
const VIEWPOINT = { lat: 36.61, lon: 44.53, eye: 200, bearing: 300 };
const SUN = { azimuth: 250, elevation: 18 };
/** The ranges, far to near: bands of distance (m), and how fast each passes, the meadow being 1. */
const RANGES = [
  { band: [45000, 85000], speed: 0.03 },
  { band: [28000, 45000], speed: 0.045 },
  { band: [16000, 28000], speed: 0.065 },
  { band: [9000, 16000], speed: 0.09 },
  { band: [5000, 9000], speed: 0.13 },
  { band: [2500, 5000], speed: 0.19 },
];
/** The clouds: wisps high up and heaps lower down, between these heights; they drift a little faster
    than the far range. */
const CLOUDS = { seed: 1, high: 96, low: 196, from: 50, to: 240, speed: 0.04 };
/** Elevations the panorama spans, in degrees, and its resolution: two pixels to a view unit. */
const ANGLES = [13.5, -4];
const COLUMNS = 2 * TILE;
/** Where the horse's hooves touch the meadow (x from the middle of the screen), its size, and the
    frames of its gallop: each in a cell of the strip, its hooves at `origin` in the cell. */
const GROUND = 300;
const HORSE = { x: 20, scale: 0.72, frames: 16, cell: [210, 118], origin: [125, 114] };
/** How long one stride takes, in seconds. */
const STRIDE_SECONDS = 0.66;

/** Where the scene fades out behind the letters (FooterLandscape.astro): nothing below shows. */
const FLOOR = 366;

const out = (name) => fileURLToPath(new URL(`../src/assets/landscape/${name}`, import.meta.url));
mkdirSync(out(''), { recursive: true });
const round = (n) => Math.round(n * 100) / 100;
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
const height = await elevation({ zoom: 11, south: 35.8, north: 37.45, west: 43.5, east: 46.0 });
const y0 = HORIZON - ANGLES[0] * DEGREE;
const rows = Math.round(((ANGLES[0] - ANGLES[1]) * DEGREE * COLUMNS) / TILE);
console.log('Drawing the panorama…');
const images = panorama(height, {
  ...VIEWPOINT,
  bands: RANGES.map((r) => r.band),
  columns: COLUMNS,
  rows,
  top: ANGLES[0],
  bottom: ANGLES[1],
  sun: SUN,
});
/** Each layer's highest point, and the band its box covers. */
const tops = {};
const boxes = {};
images.forEach((image, k) => {
  const name = `range-${k + 1}`;
  // The panorama starts at the viewpoint's bearing: turn the image so that bearing is at x 0.
  const turned = new Float32Array(image.length);
  const shift = Math.round((VIEWPOINT.bearing / 360) * COLUMNS);
  for (let y = 0; y < rows; y++) for (let x = 0; x < COLUMNS; x++) turned[y * COLUMNS + x] = image[y * COLUMNS + ((x + shift) % COLUMNS)];
  let top = rows;
  for (let i = 0; i < turned.length; i++) if (turned[i] !== SKY) top = Math.min(top, Math.floor(i / COLUMNS));
  tops[name] = y0 + (top * TILE) / COLUMNS;
  boxes[name] = [Math.floor(tops[name]) - 2, FLOOR];
  const layer = shapes(turned, { columns: COLUMNS, rows, tile: TILE, y0 });
  tile(name, layer.ground, boxes[name], 0);
  tile(`${name}-shade`, layer.shade, boxes[name], 0);
  tile(`${name}-sunlit`, layer.sunlit, boxes[name], 0);
});

// The meadow, nearly level, with tufts of grass along its edge.
const field = meadow({ seed: 53, tile: TILE, base: GROUND });
tops.meadow = GROUND - 8;
boxes.meadow = [GROUND - 16, FLOOR];
tile('meadow', silhouette(field.top, TILE, FLOOR + 4) + grass(field), boxes.meadow);

// Clouds drift behind the peaks, lit on their tops and shaded underneath.
const sky = clouds({ seed: CLOUDS.seed, tile: TILE, high: CLOUDS.high, low: CLOUDS.low });
let cloudTop = CLOUDS.to;
for (let y = CLOUDS.from; y < cloudTop; y++) for (let x = 0; x < TILE; x++) if (sky(x, y) > CLOUD) cloudTop = Math.min(cloudTop, y);
tops.clouds = cloudTop;
boxes.clouds = [cloudTop - 4, CLOUDS.to];
const cloud = (name, value) =>
  tile(
    name,
    tiled((x, y) => value(x, CLOUDS.from + y), { columns: TILE, rows: CLOUDS.to - CLOUDS.from, y0: CLOUDS.from, smallest: 4 }),
    boxes.clouds,
    0,
  );
cloud('clouds', (x, y) => CLOUD - sky(x, y));
cloud('clouds-sunlit', (x, y) => Math.max(CLOUD - sky(x, y), sky(x, y - 8) - CLOUD));
cloud('clouds-shade', (x, y) => Math.max(CLOUD - sky(x, y), sky(x, y + 6) - CLOUD));

console.log('Drawing the horse…');
const [cw, ch] = HORSE.cell;
const frames = gallop(HORSE.frames, HORSE.scale);
const strip = frames
  .map((d, i) => `<path transform="translate(${i * cw + HORSE.origin[0]} ${HORSE.origin[1]})" d="${compact(d)}"/>`)
  .join('');
const horse = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${HORSE.frames * cw} ${ch}" preserveAspectRatio="none">${strip}</svg>\n`;
writeFileSync(out('horse.svg'), horse);
sizes.horse = horse.length;

// What the stylesheet needs, in view units (the scene is HEIGHT tall). The sun sits over the far
// range, at its bearing, and moves with it.
const sun = (((SUN.azimuth - VIEWPOINT.bearing) / 360 + 1) % 1) * TILE;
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
const css = [
  `/* Generated by scripts/footer-landscape.mjs: the landscape's drawings, where its parts are (in
   units of a ${HEIGHT}th of its height) and how fast they move. */
.landscape {
  --scene-height: ${HEIGHT};
  --tile: ${TILE};
  --horizon: ${HORIZON};
  --sun-x: ${round(sun)};
  --sun-y: ${HORIZON - 7 * DEGREE};
  --horse-x: ${HORSE.x - HORSE.origin[0]};
  --horse-y: ${GROUND - HORSE.origin[1]};
  --horse-width: ${cw};
  --horse-height: ${ch};
  --horse-frames: ${HORSE.frames};
  --stride: ${STRIDE_SECONDS}s;
  /* A tile passes under the horse in this many strides. */
  --strides-per-tile: ${round(TILE / (STRIDE * HORSE.scale))};
}
`,
  `.landscape__drift--sun {
  --speed: ${RANGES[0].speed};
  --box-top: 0;
  --box-height: ${FLOOR};
}
`,
  layer('clouds', CLOUDS.speed, tops.clouds, [
    ['ground', 'clouds'],
    ['shade', 'clouds-shade'],
    ['sunlit', 'clouds-sunlit'],
  ]),
  ...RANGES.map(({ speed }, k) => {
    const name = `range-${k + 1}`;
    return layer(name, speed, tops[name], [
      ['ground', name],
      ['shade', `${name}-shade`],
      ['sunlit', `${name}-sunlit`],
    ]);
  }),
  layer('meadow', 1, tops.meadow, [['ground', 'meadow']]),
  `.landscape__gallop {
  -webkit-mask-image: url('./horse.svg');
  mask-image: url('./horse.svg');
}
`,
].join('\n');
writeFileSync(out('landscape.css'), css);
for (const [name, size] of Object.entries(sizes)) console.log(`${name}.svg ${(size / 1024).toFixed(1)} KB`);
