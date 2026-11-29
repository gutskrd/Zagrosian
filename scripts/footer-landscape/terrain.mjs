// The real Zagros for the footer's landscape: a 360-degree panorama of the mountains round a
// viewpoint, from open elevation data, as layers by distance with their light and shade.
//
// Elevation comes from the Terrarium tiles of the AWS Open Data terrain dataset (NASA's SRTM in
// this region, public domain), cached under node_modules/.cache. For each layer, rays are marched
// out from the viewpoint through its band of distance, and every patch of ground seen is lit by a
// low sun from its slope. The light is cut into three tones, shadow, ground and light, and each
// tone's regions are traced into shapes. A full circle round the viewpoint is one tile, so the
// layers repeat seamlessly.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { tiled } from './outline.mjs';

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

/**
 * The panorama, one image per band of distance: for each pixel the light on the ground seen there
 * (0 to 1), MIST below a band's nearest ground, or SKY; and, in `snow`, where that ground is above
 * the snow line. Columns run round from north, clockwise; rows run down from `top` to `bottom`
 * degrees of elevation.
 */
export const SKY = -1;
export const MIST = -2;
export function panorama(height, { lat, lon, eye, bands, columns, rows, top, bottom, sun, snowline = Infinity }) {
  const earth = 6371000;
  const viewer = height(lat, lon) + eye;
  const cosLat = Math.cos((lat * Math.PI) / 180);
  const at = (north, eastward) => height(lat + north / 111320, lon + eastward / (111320 * cosLat));
  const row = (degrees) => ((top - degrees) / (top - bottom)) * rows;
  const [az, el] = [(sun.azimuth * Math.PI) / 180, (sun.elevation * Math.PI) / 180];
  const light = [Math.sin(az) * Math.cos(el), Math.cos(az) * Math.cos(el), Math.sin(el)];
  return bands.map(([near, far]) => {
    const image = new Float32Array(columns * rows).fill(SKY);
    const snow = new Uint8Array(columns * rows);
    for (let x = 0; x < columns; x++) {
      const bearing = (x / columns) * 2 * Math.PI;
      const [east, north] = [Math.sin(bearing), Math.cos(bearing)];
      let highest = null;
      for (let r = near; r <= far; r += Math.max(6, r * 0.0012)) {
        const ground = at(r * north, r * east);
        // The earth's curve, less what the air bends the light back.
        const angle = (Math.atan2(ground - viewer - ((r * r) / (2 * earth)) * 0.87, r) * 180) / Math.PI;
        const y = Math.max(0, Math.floor(row(angle)));
        if (highest === null) {
          // Below the band's nearest ground, mist down to the bottom.
          highest = Math.min(rows, Math.ceil(row(angle)));
          for (let yy = highest; yy < rows; yy++) image[yy * columns + x] = MIST;
          continue;
        }
        if (y >= highest) continue;
        const d = Math.max(30, r * 0.0012);
        const slopeEast = (at(r * north, r * east + d) - at(r * north, r * east - d)) / (2 * d);
        const slopeNorth = (at(r * north + d, r * east) - at(r * north - d, r * east)) / (2 * d);
        const lit = Math.max(0, (-slopeEast * light[0] - slopeNorth * light[1] + light[2]) / Math.hypot(slopeEast, slopeNorth, 1));
        for (let yy = y; yy < highest; yy++) {
          image[yy * columns + x] = lit;
          snow[yy * columns + x] = ground > snowline ? 1 : 0;
        }
        highest = y;
      }
    }
    return { image, snow };
  });
}

/** A Gaussian blur, wrapping round horizontally (the panorama is a full circle). */
function blur(values, columns, rows, sigma) {
  const radius = Math.ceil(sigma * 3);
  const weights = Array.from({ length: 2 * radius + 1 }, (_, i) => Math.exp(-((i - radius) ** 2) / (2 * sigma * sigma)));
  const total = weights.reduce((a, b) => a + b, 0);
  const across = new Float32Array(values.length);
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < columns; x++) {
      let sum = 0;
      for (let k = -radius; k <= radius; k++) sum += values[y * columns + ((x + k + columns) % columns)] * weights[k + radius];
      across[y * columns + x] = sum / total;
    }
  }
  const out = new Float32Array(values.length);
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < columns; x++) {
      let sum = 0;
      for (let k = -radius; k <= radius; k++) sum += across[Math.max(0, Math.min(rows - 1, y + k)) * columns + x] * weights[k + radius];
      out[y * columns + x] = sum / total;
    }
  }
  return out;
}

/**
 * A band's shapes in view units: where there is ground (or mist below it), where it is in shade,
 * where in full sun, the crests in full sun (a thin bright edge along the skyline), and the snow, in
 * sun and in shade. Light and shade are smoothed into broad shapes and the smallest dropped, as a
 * painter would simplify them. The image spans one tile across in square pixels, its top row at
 * `y0`; the shapes run a little past each end, so copies side by side overlap.
 */
export function shapes({ image, snow }, { columns, rows, tile, y0, shadow = 0.3, light = 0.25, crest = 4 }) {
  const lit = [];
  for (const v of image) if (v >= 0) lit.push(v);
  lit.sort((a, b) => a - b);
  // Thresholds from the band's own light, so every band has its share of shadow and light.
  const [dark, bright] = [lit[Math.floor(lit.length * shadow)] ?? 0.3, lit[Math.floor(lit.length * (1 - light))] ?? 0.7];
  const ground = blur(
    Float32Array.from(image, (v) => (v === SKY ? 0 : 1)),
    columns,
    rows,
    0.8,
  );
  const tone = blur(
    Float32Array.from(image, (v) => (v >= 0 ? v : (dark + bright) / 2)),
    columns,
    rows,
    2.6,
  );
  // The top `crest` rows of the ground under open sky, where it is in full sun.
  const ridge = new Float32Array(columns * rows);
  for (let x = 0; x < columns; x++) {
    let depth = 0;
    for (let y = 0; y < rows; y++) {
      const i = y * columns + x;
      depth = image[i] === SKY ? 0 : depth + 1;
      if (depth > 0 && depth <= crest && image[i] >= 0 && tone[i] > bright) ridge[i] = 1;
    }
  }
  const crests = blur(ridge, columns, rows, 0.7);
  const snowfield = blur(Float32Array.from(snow), columns, rows, 1.2);
  const trace = (value, smallest) => tiled((x, y) => value(y * columns + x), { columns, rows, y0, step: tile / columns, smallest });
  return {
    ground: trace((i) => 0.5 - ground[i], 0),
    shade: trace((i) => (image[i] < 0 ? 1 : tone[i] - dark), 30),
    sunlit: trace((i) => (image[i] < 0 ? 1 : bright - tone[i]), 30),
    crest: trace((i) => 0.35 - crests[i], 8),
    // Snow on the peaks: in the sun, and where the slope turns away from it.
    snow: trace((i) => Math.max(0.5 - snowfield[i], dark - tone[i]), 12),
    snowShade: trace((i) => Math.max(0.5 - snowfield[i], tone[i] - dark), 12),
  };
}
