// Prepares Hevalo's tea glass (from the hevalo.app shop) for the footer's tea scene: removes the
// steam drawn into it, so the footer can animate its own, and writes a WebP for the page.
//
// Above the rim the steam is on a clear background and is simply erased. Inside the glass, the
// clear glass between the highlight under the rim and the tea is redrawn as clear glass, and wisps
// over the highlight or the tea take the colours on either side of them.
//
// Usage: node scripts/hevalo-tea.mjs (after `npm install`)
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const SOURCE = fileURLToPath(new URL('../src/assets/brand/hevalo-tea-source.png', import.meta.url));
const OUT = fileURLToPath(new URL('../src/assets/brand/hevalo-tea-384.webp', import.meta.url));

/** The rim, an ellipse in source pixels (the source is 512 × 512). */
const RIM = { cx: 248, cy: 108, rx: 129, ry: 51 };
/** The clear glass's colour, as drawn. */
const CLEAR = [255, 255, 255, 20];

const { data, info } = await sharp(SOURCE).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const { width, height } = info;
const at = (x, y) => (y * width + x) * 4;
const get = (x, y) => Array.from(data.subarray(at(x, y), at(x, y) + 4));
const set = (x, y, colour) => data.set(colour, at(x, y));

const back = (x) => {
  const t = (x - RIM.cx) / RIM.rx;
  return Math.abs(t) >= 1 ? Infinity : RIM.cy - RIM.ry * Math.sqrt(1 - t * t);
};
const inside = (x, y, scale = 0.94) => ((x - RIM.cx) / RIM.rx) ** 2 + ((y - RIM.cy) / RIM.ry) ** 2 < scale;
const grey = ([r, g, b, a]) => a > 0 && Math.max(r, g, b) - Math.min(r, g, b) < 40 && Math.min(r, g, b) > 120;
const orange = ([r, , b, a]) => a > 240 && r > 150 && r - b > 90;

/** Replaces each run of pixels in row y that pass `test` with a blend of the pixels either side. */
function fill(y, test) {
  for (let x = 0; x < width;) {
    if (!test(x, y)) {
      x++;
      continue;
    }
    let end = x;
    while (end < width && test(end, y)) end++;
    const left = get(Math.max(x - 2, 0), y);
    const right = get(Math.min(end + 1, width - 1), y);
    for (let k = x; k < end; k++) {
      const t = (k - x + 1) / (end - x + 1);
      set(
        k,
        y,
        left.map((v, c) => Math.round(v * (1 - t) + right[c] * t)),
      );
    }
    x = end;
  }
}

// Above the rim there is nothing but steam.
for (let y = 0; y < 220; y++) {
  for (let x = 0; x < width; x++) if (y < back(x) - 3 || (back(x) === Infinity && y < 115)) data[at(x, y) + 3] = 0;
}

// The tea's surface: the first orange pixel down each column; where a wisp hides it, the lowest
// edge nearby (the surface curves slowly).
const found = Array.from({ length: width }, (_, x) => {
  if (!inside(x, RIM.cy)) return 200;
  for (let y = Math.ceil(back(x)); y < 200; y++) if (orange(get(x, y)) && orange(get(x, Math.min(y + 2, height - 1)))) return y;
  return 200;
});
const surface = found.map((_, x) => Math.min(...found.slice(Math.max(0, x - 22), x + 23)));

for (let y = 0; y < 175; y++) fill(y, (x, row) => inside(x, row, 0.99) && row >= surface[x] && row < surface[x] + 26 && grey(get(x, row)));
for (let x = 0; x < width; x++) {
  for (let y = Math.ceil(back(x) + 14); y < surface[x] - 1; y++) if (inside(x, y)) set(x, y, CLEAR);
}
for (let y = 0; y < 170; y++) {
  fill(
    y,
    (x, row) =>
      inside(x, row) && row >= back(x) - 1 && row < back(x) + 15 && grey(get(x, row)) && Math.max(...get(x, row).slice(0, 3)) < 244,
  );
}

await sharp(data, { raw: { width, height, channels: 4 } })
  .resize(384, 384, { kernel: 'lanczos3' })
  .webp({ quality: 88, alphaQuality: 100, effort: 6 })
  .toFile(OUT);
console.log(`Wrote ${OUT}`);
