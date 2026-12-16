// Draws the stamper that presses the seal on the homepage (Stamp.astro): a brass die on a turned
// walnut handle, seen from above with the handle leaning up and to the right, as a hand holds it.
// It writes, in src/assets/letter/:
//
// - stamper.webp: the stamper on nothing;
// - stamper-shadow.webp: the soft shadow it throws on what it stands on.
//
// The stamper is a solid turned round one axis: brass cylinders for the die, its step, its neck and
// the ferrule, and for the handle a slim stem that swells into a grip and a knob. Each pixel looks
// straight down until it meets the solid, and the point it meets is lit from the upper left, as the
// seal is. The brass mirrors a bright sky and a dark horizon; the wood has streaks that run along
// the handle under a clear varnish.
//
// One unit is the radius of the disc the die presses into the wax. The die's foot centre stands at
// STAMPER.foot in the pictures.
//
// Usage: node scripts/stamper.mjs (it takes about half a minute)
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const out = fileURLToPath(new URL('../src/assets/letter/', import.meta.url));

/**
 * Pixels to a unit, the pictures' size in units, and where the die's foot centre is in them, in
 * units from the upper left corner.
 */
export const STAMPER = { unit: 110, width: 7.2, height: 6.2, foot: [1.45, 4.15] };

// Every pixel is drawn from four samples.
const FINE = 2;
const SCALE = STAMPER.unit * FINE;
const WIDTH = Math.round(STAMPER.width * SCALE);
const HEIGHT = Math.round(STAMPER.height * SCALE);

const unit = (vector) => {
  const length = Math.hypot(...vector);
  return vector.map((part) => part / length);
};
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// The axis leans 42 degrees off upright, toward the upper right. x runs right, y down and z up
// toward the viewer.
const LEAN = (42 * Math.PI) / 180;
const TURN = (-52 * Math.PI) / 180;
const AXIS = [Math.sin(LEAN) * Math.cos(TURN), Math.sin(LEAN) * Math.sin(TURN), Math.cos(LEAN)];
// Two directions square to the axis, to measure angles round it for the grain.
const ACROSS = unit(cross(AXIS, [0, 0, 1]));
const ALONG = cross(AXIS, ACROSS);
// The die is a little wider than the disc it presses. Its foot is lifted so that its lowest rim
// just touches the ground.
const DIE = 1.1;
const FOOT = [0, 0, DIE * Math.sin(LEAN)];
// Nothing reaches higher than this.
const TOP = 5.2;

const KEY = unit([-0.5, -0.62, 0.6]);
const FILL = unit([0.62, 0.5, 0.6]);
// The shadow is thrown by a higher light, so that it stays near the stamper.
const SUN = unit([-0.3, -0.46, 0.84]);

/** The smaller of two distances, blended over `k` so that two shapes flow into each other. */
const blend = (a, b, k) => {
  const h = Math.max(0, Math.min(1, 0.5 + (0.5 * (b - a)) / k));
  return b + (a - b) * h - k * h * (1 - h);
};
/** Distance to a cylinder round the axis from `from` to `to`, its edges rounded over `soft`. */
const cylinder = (along, away, from, to, radius, soft) => {
  const side = away - (radius - soft);
  const end = Math.abs(along - (from + to) / 2) - ((to - from) / 2 - soft);
  return Math.min(Math.max(side, end), 0) + Math.hypot(Math.max(side, 0), Math.max(end, 0)) - soft;
};
/** Distance, near enough, to an egg round the axis centred at `centre`. */
const egg = (along, away, centre, long, wide) => {
  const k0 = Math.hypot((along - centre) / long, away / wide);
  const k1 = Math.hypot((along - centre) / (long * long), away / (wide * wide));
  return k1 === 0 ? -Math.min(long, wide) : (k0 * (k0 - 1)) / k1;
};

/** A point's height along the axis, its distance from the axis and the way from the axis to it. */
function round(x, y, z) {
  const from = [x - FOOT[0], y - FOOT[1], z - FOOT[2]];
  const along = dot(from, AXIS);
  const off = [from[0] - along * AXIS[0], from[1] - along * AXIS[1], from[2] - along * AXIS[2]];
  return [along, Math.hypot(...off), off];
}

/** Distances from a point to the brass and to the wood. */
function parts(along, away) {
  let brass = cylinder(along, away, 0, 0.4, DIE, 0.05);
  brass = Math.min(brass, cylinder(along, away, 0.36, 0.56, 0.84, 0.05));
  brass = blend(brass, cylinder(along, away, 0.5, 1.2, 0.44, 0.04), 0.12);
  brass = Math.min(brass, cylinder(along, away, 1.12, 1.34, 0.56, 0.07));
  let wood = cylinder(along, away, 1.3, 4.5, 0.3, 0.12);
  wood = blend(wood, egg(along, away, 2.05, 0.8, 0.56), 0.45);
  wood = blend(wood, egg(along, away, 4.35, 0.5, 0.5), 0.5);
  return [brass, wood];
}

const distance = (x, y, z) => {
  const [along, away] = round(x, y, z);
  return Math.min(...parts(along, away));
};

/** The colour of the solid's surface at a point on it. */
function surface(x, y, z) {
  const e = 0.004;
  const normal = unit([
    distance(x + e, y, z) - distance(x - e, y, z),
    distance(x, y + e, z) - distance(x, y - e, z),
    distance(x, y, z + e) - distance(x, y, z - e),
  ]);
  const [along, away, off] = round(x, y, z);
  const [brass, wood] = parts(along, away);
  // Hollows gather shade: how little room there is above the surface.
  let crowded = 0;
  for (let step = 1; step <= 4; step++) {
    const reach = step * 0.07;
    crowded += Math.max(0, reach - distance(x + normal[0] * reach, y + normal[1] * reach, z + normal[2] * reach)) / reach / 4;
  }
  const open = 1 - 0.75 * crowded;
  const facing = (light) => Math.max(0, dot(normal, light));
  // Halfway between a light and the viewer, for the gloss.
  const half = (light) => unit([light[0], light[1], light[2] + 1]);

  if (brass < wood) {
    // Where a ray from the viewer bounces to: what the brass mirrors there.
    const bounce = [2 * normal[2] * normal[0], 2 * normal[2] * normal[1], 2 * normal[2] * normal[2] - 1];
    const up = bounce[2];
    const window = Math.max(0, dot(bounce, unit([-0.6, -0.7, 0])));
    let mirrored =
      0.44 + 0.52 * Math.max(0, up) ** 0.7 + 0.6 * window ** 3 * (1 - Math.abs(up)) - 0.3 * Math.exp(-(((up + 0.1) / 0.16) ** 2));
    mirrored += 0.9 * Math.max(0, dot(bounce, KEY)) ** 30 + 0.35 * Math.max(0, dot(bounce, FILL)) ** 24;
    const lit = 0.35 + 0.65 * facing(KEY) + 0.2 * facing(FILL);
    const glint = 0.55 * Math.max(0, dot(bounce, KEY)) ** 90;
    return [222, 174, 86].map((part, channel) =>
      Math.min(255, (part * (0.42 * lit + 0.68 * mirrored) + [255, 244, 214][channel] * glint) * open),
    );
  }

  const angle = Math.atan2(dot(off, ALONG), dot(off, ACROSS));
  const grain =
    0.5 +
    0.16 * Math.sin(angle * 5 + along * 1.9 + 2.4 * Math.sin(along * 1.7)) +
    0.12 * Math.sin(angle * 13 + along * 0.9 + 1.7 + 1.5 * Math.sin(along * 3.1)) +
    0.08 * Math.sin(angle * 29 - along * 2.6);
  const lit = 0.3 + 0.75 * facing(KEY) + 0.22 * facing(FILL);
  const gloss = 0.5 * facing(half(KEY)) ** 50 + 0.12 * facing(half(KEY)) ** 8 + 0.2 * facing(half(FILL)) ** 60;
  return [112, 60, 32].map((part, channel) =>
    Math.min(255, ((part * (0.74 + 0.42 * grain) + [8, 3, 0][channel]) * lit + [255, 236, 214][channel] * gloss) * open),
  );
}

const solid = Buffer.alloc(WIDTH * HEIGHT * 4);
const shadow = Buffer.alloc(WIDTH * HEIGHT * 4);
for (let row = 0; row < HEIGHT; row++) {
  for (let column = 0; column < WIDTH; column++) {
    const x = (column + 0.5) / SCALE - STAMPER.foot[0];
    const y = (row + 0.5) / SCALE - STAMPER.foot[1];
    const i = (row * WIDTH + column) * 4;

    // Straight down from above, in steps no longer than the room there is, until the solid or the
    // ground. The egg's distance is only near enough, so the steps are kept short.
    let z = TOP;
    for (let step = 0; step < 220 && z > 0; step++) {
      const room = distance(x, y, z);
      if (room < 0.0015) {
        const colour = surface(x, y, z);
        for (let channel = 0; channel < 3; channel++) solid[i + channel] = Math.round(colour[channel]);
        solid[i + 3] = 255;
        break;
      }
      z -= room * 0.55;
    }

    // From the ground toward the light: a ray that meets the solid is in full shadow, and one that
    // passes near it is in half shadow, the more so the nearer it passes.
    let light = 1;
    let travelled = 0.02;
    for (let step = 0; step < 110 && light > 0 && SUN[2] * travelled < TOP; step++) {
      const room = distance(x + SUN[0] * travelled, y + SUN[1] * travelled, SUN[2] * travelled);
      light = room < 0.001 ? 0 : Math.min(light, (4.5 * room) / travelled);
      travelled += Math.max(0.02, room * 0.55);
    }
    // The shadow thins out toward the picture's edges, so that it ends nowhere in a straight line.
    const inward = Math.min(column, row, WIDTH - 1 - column, HEIGHT - 1 - row) / (0.6 * SCALE);
    const dark = (1 - light) * Math.min(1, inward);
    shadow[i + 3] = Math.round(255 * 0.28 * dark * dark * (3 - 2 * dark));
  }
}

await mkdir(out, { recursive: true });
for (const [name, pixels] of [
  ['stamper', solid],
  ['stamper-shadow', shadow],
]) {
  await sharp(pixels, { raw: { width: WIDTH, height: HEIGHT, channels: 4 } })
    .resize(Math.round(WIDTH / FINE), Math.round(HEIGHT / FINE), { kernel: 'lanczos3' })
    .webp({ quality: 88, alphaQuality: 100, effort: 6 })
    .toFile(join(out, `${name}.webp`));
}
console.log('src/assets/letter/: stamper.webp, stamper-shadow.webp');
