// Draws the Zagrosian logo as it is shown: the star pressed into a seal of red wax. It writes, in
// src/assets/brand/:
//
// - zagrosian-seal.webp: the seal and its soft shadow on nothing, for the homepage hero;
// - zagrosian-seal-small.webp: the seal cut bolder (a larger star that stands higher, and no fine
//   detail), which is what still reads at the size of the header mark;
// - zagrosian-wax.webp: the same wax before the stamp comes down, a smooth drop, for the moment on
//   the homepage when the seal is pressed (Stamp.astro).
//
// The seal is modelled as heights and lit from the upper left, with a weaker light from the lower
// right:
//
// - a blob of wax, its outline a circle bent by a few slow waves, with a rounded edge and a faint
//   swell across it, so it is not a perfect moulding;
// - the disc the stamp pressed into it, with a lip squeezed up around it and a thin ridge ring just
//   inside;
// - the star (src/assets/brand/zagrosian-star.svg, drawn by scripts/logo.mjs) standing up from the
//   disc's floor, and a fine stipple on the floor around it.
//
// Nothing is random at run time: the same seal is drawn every time.
//
// Usage: node scripts/seal.mjs (after node scripts/logo.mjs), then node scripts/icons.mjs and
// node scripts/book-share.mjs
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = fileURLToPath(new URL('..', import.meta.url));
const brand = join(root, 'src/assets/brand');

/**
 * The picture's size, the seal's centre in it, the mean radius of the wax, the farthest its edge
 * reaches from the centre and the radius of the pressed disc, all in pixels.
 */
export const SEAL = { width: 1100, height: 1120, centre: [540, 520], radius: 412, reach: 0, disc: 304 };

// The wax, and the tint of the lights' reflections in it.
const WAX = [122, 22, 32];
const GLOSS = [255, 205, 200];
const { width: W, height: H } = SEAL;
const [CX, CY] = SEAL.centre;
const N = W * H;
// The seal was first drawn on a larger sheet and approved there. Its swells and stipple are kept
// where they fell on that sheet, this far from the picture's corner.
const SHEET = [200, 403];

const waves = [
  [2, 0.034, 0.6],
  [3, 0.03, 2.1],
  [4, 0.02, 4.0],
  [5, 0.014, 1.2],
  [7, 0.008, 3.3],
];
/** The wax's edge, as a distance from the centre in the direction `angle`. */
const edge = (angle) => SEAL.radius * (1 + waves.reduce((sum, [count, size, phase]) => sum + size * Math.cos(count * angle + phase), 0));
for (let step = 0; step < 3600; step++) SEAL.reach = Math.max(SEAL.reach, edge((step / 3600) * 2 * Math.PI));

const smooth = (from, to, x) => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};
const unit = (vector) => {
  const length = Math.hypot(...vector);
  return vector.map((part) => part / length);
};
const clampX = (x) => Math.min(W - 1, Math.max(0, x));
const clampY = (y) => Math.min(H - 1, Math.max(0, y));

/** A box blur of radius `r`; a few passes in a row come close to a soft, round blur. */
function blur(source, r) {
  const across = new Float32Array(N);
  const result = new Float32Array(N);
  const n = 2 * r + 1;
  for (let y = 0; y < H; y++) {
    let sum = 0;
    for (let x = -r; x <= r; x++) sum += source[y * W + clampX(x)];
    for (let x = 0; x < W; x++) {
      across[y * W + x] = sum / n;
      sum += source[y * W + clampX(x + r + 1)] - source[y * W + clampX(x - r)];
    }
  }
  for (let x = 0; x < W; x++) {
    let sum = 0;
    for (let y = -r; y <= r; y++) sum += across[clampY(y) * W + x];
    for (let y = 0; y < H; y++) {
      result[y * W + x] = sum / n;
      sum += across[clampY(y + r + 1) * W + x] - across[clampY(y - r) * W + x];
    }
  }
  return result;
}

/** The star's shape as a soft mask the size of the picture, `height` pixels high. */
async function starMask(d, height, softness) {
  const scale = height / 952;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="100%" height="100%"/><path fill="#fff" transform="translate(${CX + 0.416} ${CY - 0.056}) scale(${scale}) translate(-330 -476)" d="${d}"/></svg>`;
  return sharp(Buffer.from(svg)).blur(softness).greyscale().raw().toBuffer();
}

/**
 * Draws the seal and returns it as raw RGBA pixels, SEAL.width by SEAL.height.
 *
 * - `bold`: the cut for small sizes;
 * - `shadow`: whether the seal throws its soft shadow (down and to the right) on the nothing
 *   around it;
 * - `fresh`: the wax before it is stamped: a smaller, taller drop with nothing pressed into it.
 */
export async function drawSeal({ bold = false, shadow = true, fresh = false } = {}) {
  const d = (await readFile(join(brand, 'zagrosian-star.svg'), 'utf8')).match(/ d="([^"]+)"/)[1];
  const disc = bold ? 326 : SEAL.disc;
  const ring = bold ? 0 : 268;
  const raised = await starMask(d, bold ? 540 : 430, bold ? 11 : 5);
  const footprint = await starMask(d, bold ? 540 : 430, 2);

  // A fixed sequence of numbers, so the swells are the same on every run.
  let seed = 7;
  const next = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  const swells = Array.from({ length: 7 }, () => {
    const direction = next() * Math.PI * 2;
    const frequency = (2 * Math.PI) / (230 + next() * 380);
    return [Math.cos(direction) * frequency, Math.sin(direction) * frequency, next() * 6.28, 0.5 + next()];
  });
  const swell = (x, y) => swells.reduce((sum, [fx, fy, phase, size]) => sum + size * Math.sin(fx * x + fy * y + phase), 0);

  // Heights in pixels, and how far inside the wax each pixel is (0 to 1 across its edge).
  const height = new Float32Array(N);
  const inside = new Float32Array(N);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const dx = x - CX - 0.416;
      const dy = y - CY + 0.056;
      const out = Math.hypot(dx, dy);
      // Unpressed, the drop has not spread yet: it is four fifths as wide.
      const reach = edge(Math.atan2(dy, dx)) * (fresh ? 0.8 : 1);
      const depth = reach - out;
      if (depth <= 0) continue;
      const i = y * W + x;
      const sx = x + SHEET[0];
      const sy = y + SHEET[1];
      inside[i] = Math.min(1, depth / 2);
      if (fresh) {
        // A drop: its edge rounds over 110 pixels, and it domes gently to the middle.
        height[i] =
          58 * (depth >= 110 ? 1 : Math.sqrt(1 - (1 - depth / 110) ** 2)) +
          46 * (1 - (out / reach) ** 2) +
          2.4 * swell(sx, sy) * smooth(0, 60, depth);
        continue;
      }
      // The blob's rounded edge is a quarter circle 66 wide.
      let z = 62 * (depth >= 66 ? 1 : Math.sqrt(1 - (1 - depth / 66) ** 2));
      // The lip squeezed up around the stamp, and the swell across the wax.
      z += 9 * Math.exp(-(((out - (disc + 26)) / 22) ** 2)) + 1.5 * swell(sx, sy) * smooth(0, 40, depth);
      // The wall down to the pressed floor.
      const pressed = 1 - smooth(disc - 9, disc + 7, out);
      z = z * (1 - pressed) + 30 * pressed;
      if (out < disc) {
        if (ring) z += 8 * Math.exp(-(((out - ring) / 5.5) ** 2));
        z += (bold ? 30 : 11) * smooth(0.08, 0.92, raised[i] / 255);
        // The stipple covers the floor inside the ring, not the star. Too fine for the bold cut.
        if (!bold && out < ring - 10) z += 0.42 * (1 - footprint[i] / 255) * Math.cos((sx + sy) * 0.62) * Math.cos((sx - sy) * 0.62);
      }
      height[i] = z;
    }
  }

  // A blurred copy of the heights shows where the hollows are: they gather shade.
  const level = blur(blur(height, 9), 9);
  const cast = shadow ? blur(blur(blur(inside, 26), 26), 26) : null;
  const contact = shadow ? blur(blur(inside, 7), 7) : null;

  const key = unit([-0.5, -0.62, 0.6]);
  const fill = unit([0.62, 0.5, 0.6]);
  // Halfway between each light and the viewer, for the gloss.
  const keyGloss = unit([key[0], key[1], key[2] + 1]);
  const fillGloss = unit([fill[0], fill[1], fill[2] + 1]);

  const data = Buffer.alloc(N * 4);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const wax = inside[i];
      const colour = [0, 0, 0];
      if (wax > 0) {
        const normal = unit([
          -(height[y * W + clampX(x + 1)] - height[y * W + clampX(x - 1)]) / 2,
          -(height[clampY(y + 1) * W + x] - height[clampY(y - 1) * W + x]) / 2,
          1,
        ]);
        const facing = (light) => Math.max(0, normal[0] * light[0] + normal[1] * light[1] + normal[2] * light[2]);
        const hollow = Math.max(0, Math.min(1, (level[i] - height[i]) / 9));
        const shade = (0.24 + 0.8 * facing(key) + 0.2 * facing(fill)) * (1 - 0.42 * hollow);
        const gloss =
          0.24 * facing(keyGloss) ** 12 + 0.95 * facing(keyGloss) ** 80 + 0.12 * facing(fillGloss) ** 16 + 0.42 * facing(fillGloss) ** 100;
        for (let channel = 0; channel < 3; channel++) colour[channel] = Math.min(255, WAX[channel] * shade + GLOSS[channel] * gloss);
      }
      // The wax over its shadow: a wide soft one thrown down and to the right, and a tight one
      // where the wax meets the ground.
      const thrown = shadow
        ? Math.min(0.6, 0.42 * cast[clampY(y - 34) * W + clampX(x - 20)] + 0.3 * contact[clampY(y - 6) * W + clampX(x - 3)])
        : 0;
      const alpha = wax + (1 - wax) * thrown;
      if (alpha > 0) for (let channel = 0; channel < 3; channel++) data[i * 4 + channel] = Math.round((colour[channel] * wax) / alpha);
      data[i * 4 + 3] = Math.round(255 * alpha);
    }
  }
  return data;
}

/** The seal as an image to resize, crop or lay over a ground. */
export const sealImage = async (options) => sharp(await drawSeal(options), { raw: { width: W, height: H, channels: 4 } });

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await (await sealImage()).webp({ quality: 90, alphaQuality: 100, effort: 6 }).toFile(join(brand, 'zagrosian-seal.webp'));
  // The header shows it 54 CSS pixels wide; four times that keeps it sharp on dense screens.
  const small = await (await sealImage({ bold: true })).png().toBuffer();
  await sharp(small).resize(216).webp({ quality: 92, alphaQuality: 100, effort: 6 }).toFile(join(brand, 'zagrosian-seal-small.webp'));
  // The drop is smooth and shown small, so a third of the size is enough.
  const drop = await (await sealImage({ fresh: true })).png().toBuffer();
  await sharp(drop).resize(400).webp({ quality: 88, alphaQuality: 100, effort: 6 }).toFile(join(brand, 'zagrosian-wax.webp'));
  console.log('src/assets/brand/: zagrosian-seal.webp, zagrosian-seal-small.webp, zagrosian-wax.webp');
}
