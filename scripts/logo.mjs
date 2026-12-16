// Draws the Zagrosian logo and writes the SVGs in src/assets/brand/:
//
// - zagrosian-logo.svg: the logo as a picture, the white star in its green tile;
// - zagrosian-star.svg: the star on its own, filled with currentColor;
// - zagrosian-logo-lifted.svg: the star centred in the 1290-unit tile of the hero's glass block,
//   filled with currentColor.
//
// The mark is a four-pointed star. It is drawn in a box 660 wide and 952 high, centred on the origin
// with y pointing down, and it looks the same turned upside down: half of its outline is drawn and
// the other half is that half turned through 180 degrees.
//
// - A cross: an upright stem 210 wide that ends 476 above and below the centre, and two arms 210
//   deep that reach 330 to either side.
// - Two fins: from the end of the right arm the outline sweeps down to the foot of the stem along
//   an ellipse 350 across and 374 down, centred on (330, 480). The left arm sweeps up to the head of
//   the stem the same way.
// - Two notches: on its other side, each arm is cut back where it meets the stem. The cut runs
//   straight from the arm's edge, 118 out from the stem, to the stem's edge 18 past the centre line.
// - Every corner is soft: one curve that leaves both of its edges early, fuller than a circle's
//   arc. Nothing comes to a point.
//
// Usage: node scripts/logo.mjs, then node scripts/icons.mjs and node scripts/book-share.mjs
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const WIDTH = 660;
const HEIGHT = 952;
const FIN = [350, 374];

// Half of the outline, clockwise from the outer side of the right arm: lines (L), the fin's ellipse
// (A) and the soft corners (C, with their two handles).
const half = [
  ['M', [330, 21.2]],
  ['C', [330, 117.7], [306, 97.6], [230.7, 121.4]], // the arm's lower corner, into its fin
  ['A', [-7.2, 379.9]],
  ['C', [-17.4, 419], [-15.7, 476], [-61.9, 476]], // round the foot of the stem
  ['C', [-111.6, 476], [-105, 416.7], [-105, 381.3]],
  ['L', [-105, 21.1]],
  ['C', [-105, 6.9], [-103, -20.3], [-118.9, -3.6]], // the inner end of the left arm's notch
  ['L', [-212.1, 94]],
  ['C', [-218.1, 100.2], [-223, 105], [-231.7, 105]], // its outer end
  ['L', [-255.6, 105]],
  ['C', [-313.6, 105], [-330, 94.1], [-330, 30.6]], // the left arm's lower corner
  ['L', [-330, -21.2]], // where the other half begins
];

const n = (value) => String(Math.round(value * 100) / 100);

/** The star's path data, every point scaled by `scale` and moved by `offset`. */
function star(scale, [left, top]) {
  let d = '';
  for (const turn of [1, -1]) {
    // The second half starts where the first one ended.
    for (const [command, ...points] of turn === 1 ? half : half.slice(1)) {
      const xy = points.map(([x, y]) => `${n(left + turn * x * scale)} ${n(top + turn * y * scale)}`).join(' ');
      d += command === 'A' ? `A${n(FIN[0] * scale)} ${n(FIN[1] * scale)} 0 0 0 ${xy}` : command + xy;
    }
  }
  return `${d}Z`;
}

/** The tile's path data: a square `side` wide with its corners rounded at 23%, as the glass block's are. */
function tile(side) {
  const r = n(0.23 * side);
  const far = n(side - 0.23 * side);
  return `M${r} 0H${far}A${r} ${r} 0 0 1 ${side} ${r}V${far}A${r} ${r} 0 0 1 ${far} ${side}H${r}A${r} ${r} 0 0 1 0 ${far}V${r}A${r} ${r} 0 0 1 ${r} 0Z`;
}

const svg = (width, height, shapes) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}">${shapes}</svg>\n`;
const shape = (fill, d) => `<path fill="${fill}" d="${d}"/>`;

const brand = fileURLToPath(new URL('../src/assets/brand/', import.meta.url));
const TILE = 1290;
const centre = [TILE / 2, TILE / 2];
// The tile's green runs from the lighter one at its top to the deeper one at its foot, leaning 20
// degrees off upright: the sweep Logo.astro paints as linear-gradient(160deg, ...). Across a square,
// that line starts and ends a little outside the box.
const GREEN = ['#0f9d4f', '#006b32'];
const sweep = `<defs><linearGradient id="g" x1=".281" y1="-.102" x2=".719" y2="1.102"><stop stop-color="${GREEN[0]}"/><stop offset="1" stop-color="${GREEN[1]}"/></linearGradient></defs>`;
// In its tile the star keeps its own size, 74% of the tile's height, and is always white.
await writeFile(join(brand, 'zagrosian-logo.svg'), svg(TILE, TILE, sweep + shape('url(#g)', tile(TILE)) + shape('#fff', star(1, centre))));
await writeFile(join(brand, 'zagrosian-star.svg'), svg(WIDTH, HEIGHT, shape('currentColor', star(1, [WIDTH / 2, HEIGHT / 2]))));
// In the glass block: centred, 78% of its height.
await writeFile(join(brand, 'zagrosian-logo-lifted.svg'), svg(TILE, TILE, shape('currentColor', star((0.78 * TILE) / HEIGHT, centre))));
console.log('src/assets/brand/: zagrosian-logo.svg, zagrosian-star.svg, zagrosian-logo-lifted.svg');
