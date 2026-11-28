// Prepares Hevalo's tea glass (from the hevalo.app shop) for the footer's tea scene, where a hand
// holds it by the rim and tea is poured into it. Writes the glass without its saucer or the steam
// drawn into it, full and empty, and the shape of its inside for the pour (hevalo-glass.json).
//
// Above the rim the steam is on a clear background and is simply erased. Inside the glass, the
// clear glass between the highlight under the rim and the tea is redrawn as clear glass, and wisps
// over the highlight or the tea take the colours on either side of them. The saucer is cut away
// along the glass's outline.
//
// Usage: node scripts/hevalo-tea.mjs (after `npm install`)
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const asset = (name) => fileURLToPath(new URL(`../src/assets/brand/${name}`, import.meta.url));
const SOURCE = asset('hevalo-tea-source.png');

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

// Where the steam crosses the back of the rim it hides the rim's line: those columns take the rim
// from the nearest clear columns either side, following its curve.
const dark = ([r, g, b, a]) => a > 150 && Math.max(r, g, b) < 90;
const ridge = (x) => Math.round(back(x));
const whole = (x) => [-2, -1, 0, 1, 2].some((d) => dark(get(x, ridge(x) + d)));
const rimSpan = [Math.ceil(RIM.cx - RIM.rx * 0.8), Math.floor(RIM.cx + RIM.rx * 0.8)];
for (let x = rimSpan[0]; x <= rimSpan[1]; x++) {
  if (whole(x)) continue;
  let l = x;
  let r = x;
  while (l > rimSpan[0] && !whole(l)) l--;
  while (r < rimSpan[1] && !whole(r)) r++;
  const t = (x - l) / (r - l);
  for (let d = -3; d <= 5; d++) {
    const a = get(l, ridge(l) + d);
    const b = get(r, ridge(r) + d);
    set(
      x,
      ridge(x) + d,
      a.map((v, c) => Math.round(v * (1 - t) + b[c] * t)),
    );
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

// Wisps over the tea, with their soft edges.
const wisp = new Uint8Array(width * height);
for (let y = 0; y < 175; y++) {
  for (let x = 0; x < width; x++) {
    // Where the wisps rose, between the walls, they also cross the meniscus and fade at the edges.
    const rose = Math.abs(x - RIM.cx) < RIM.rx * 0.6;
    if (!inside(x, y, 0.99) || y < surface[x] - (rose ? 4 : 0) || y >= surface[x] + 26) continue;
    const [r, , b] = get(x, y);
    if (!grey(get(x, y)) && !(rose && y > surface[x] + 3 && r - b < 118)) continue;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) wisp[(y + dy) * width + x + dx] = 1;
  }
}
for (let y = 0; y < 175; y++) fill(y, (x, row) => wisp[row * width + x] && inside(x, row, 0.99));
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

// The glass's outline, row by row: the outer edges of its line (a dark brown, unlike the darkest
// tea). Above the widest part of the rim, the rim's ellipse.
const line = ([r, g, b, a]) => a > 150 && Math.abs(r - 59) + Math.abs(g - 33) + Math.abs(b - 25) < 45;
const TOP = RIM.cy - RIM.ry - 3;
/** Where the outline is clear of the rim's ellipse. */
const SIDES = RIM.cy + 12;
const rows = [];
for (let y = SIDES, left = RIM.cx - RIM.rx - 8, right = RIM.cx + RIM.rx + 8; y < height; y++) {
  let l = -1;
  let r = -1;
  for (let x = left - 12; x <= right + 12; x++) {
    if (!line(get(x, y))) continue;
    if (l < 0) l = x;
    r = x;
  }
  if (l < 0 || r - l < 40) break;
  rows.push([y, l - 1, r + 2]);
  [left, right] = [l, r];
}
const BOTTOM = rows.at(-1)[0] + 2;
const span = (y) => {
  if (y >= SIDES) return rows[Math.min(y - SIDES, rows.length - 1)].slice(1);
  const t = 1 - ((y + 0.5 - RIM.cy) / (RIM.ry + 3)) ** 2;
  const half = t > 0 ? (RIM.rx + 3) * Math.sqrt(t) : -1;
  return [RIM.cx - half, RIM.cx + half];
};

// Cut along the outline, with a soft edge.
const cut = Buffer.from(data);
for (let y = 0; y < height; y++) {
  const [l, r] = y >= TOP && y <= BOTTOM ? span(y) : [0, -1];
  for (let x = 0; x < width; x++) {
    const inside = Math.max(0, Math.min(1, x + 1 - l, r - x));
    cut[at(x, y) + 3] = Math.round(cut[at(x, y) + 3] * inside);
  }
}

// Empty, it is clear glass: the outline and its highlights stay, the tea goes, and the walls
// keep a faint sheen. The thick base stays as it is, but grey.
const empty = Buffer.from(cut);
const shapeSurface = surface[RIM.cx];
const BASE = BOTTOM - 22;
const WALL = 9;
for (let y = Math.ceil(RIM.cy + RIM.ry * 0.2); y < BOTTOM; y++) {
  const [l, r] = span(y);
  for (let x = Math.ceil(l); x <= r; x++) {
    const i = at(x, y);
    const pixel = Array.from(empty.subarray(i, i + 4));
    if (line(pixel) || pixel[3] === 0) continue;
    const [red, green, blue] = pixel;
    if (y >= BASE) {
      if (red - blue > 50) empty.set([187, 174, 165], i);
      continue;
    }
    const light = y > shapeSurface + 24 && Math.min(red, green, blue) > 200;
    const wall = Math.min(x - l, r - x) < WALL;
    empty.set(light ? [255, 255, 255, 190] : wall ? [255, 255, 255, 60] : CLEAR, i);
  }
}

// The images are cropped to the glass, with the same box.
const box = { left: RIM.cx - RIM.rx - 10, top: TOP - 3, width: 2 * RIM.rx + 20, height: BOTTOM - TOP + 6 };
for (const [name, pixels] of [
  ['hevalo-glass.webp', cut],
  ['hevalo-glass-empty.webp', empty],
]) {
  await sharp(pixels, { raw: { width, height, channels: 4 } })
    .extract(box)
    .webp({ quality: 90, alphaQuality: 100, effort: 6 })
    .toFile(asset(name));
  console.log(`Wrote ${name}`);
}

// The inside of the glass, in the cropped image's pixels: its rim, where the tea is, and its width
// down the glass, for the surface of the tea as it rises.
const inner = [];
for (let y = Math.ceil(RIM.cy + RIM.ry); y < BASE; y += 8) {
  const [l, r] = span(y);
  inner.push([y - box.top, Math.round((r - l) / 2 - 4)]);
}
const shape = {
  width: box.width,
  height: box.height,
  rim: { cx: RIM.cx - box.left, cy: RIM.cy - box.top, rx: RIM.rx, ry: RIM.ry },
  surface: surface[RIM.cx] - box.top,
  base: BASE - box.top,
  inner,
};
writeFileSync(asset('hevalo-glass.json'), `${JSON.stringify(shape)}\n`);
console.log('Wrote hevalo-glass.json');
