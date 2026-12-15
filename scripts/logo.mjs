// Draws the Zagrosian logo from its construction and writes the SVGs in src/assets/brand/:
// zagrosian-logo-dark.svg and zagrosian-logo-light.svg (the same mark, filled with currentColor),
// and zagrosian-logo-lifted.svg (the mark centred in the 1290-unit tile of the hero's glass block).
//
// The mark is a four-pointed star cut into a Z. It is drawn on a height of 1000, centred on the
// origin with y pointing down, and it looks the same turned upside down: half of it is constructed
// and the other half is that half turned through 180 degrees.
//
// - The top and bottom points sit on the vertical axis, 500 from the centre; the side points 412
//   out, 27.5 off the horizontal axis.
// - The curved sides are arcs of a circle of radius 680 from the top point to the right one (and
//   from the bottom to the left), bulging inward.
// - The diagonal of the Z runs at 13 degrees from the left point to the inner corner of the top cut.
// - Each cut turns at a right angle: its inner edge runs at 56 degrees for 135, its outer edge on
//   to the barb for 111. The barb's long edge runs straight back to the top point.
// - The points are sharp; the four corners inside the cuts are rounded with a radius of 22.
//
// Usage: node scripts/logo.mjs, then node scripts/icons.mjs
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const TIP = 500;
const SIDE = 412;
const SIDE_DROP = 27.5;
const ARC = 680;
const DIAGONAL = 13;
const DIAGONAL_RUN = 485;
const INNER_ANGLE = 56;
const INNER = 135;
const OUTER = 111;
const ROUND = 22;

const rad = (degrees) => (degrees * Math.PI) / 180;
const add = ([x, y], [u, v], k = 1) => [x + u * k, y + v * k];
const sub = ([x, y], [u, v]) => [x - u, y - v];
const unit = ([x, y]) => [x / Math.hypot(x, y), y / Math.hypot(x, y)];
const turn = ([x, y]) => [-x, -y];

// Half of the outline, in path order: top point, barb, cut corner, inner corner, left point.
const top = [0, -TIP];
const left = [-SIDE, SIDE_DROP];
const inner = [left[0] + DIAGONAL_RUN, left[1] - DIAGONAL_RUN * Math.tan(rad(DIAGONAL))];
const corner = add(inner, [Math.cos(rad(INNER_ANGLE)), Math.sin(rad(INNER_ANGLE))], -INNER);
const barb = add(corner, [Math.cos(rad(INNER_ANGLE - 90)), Math.sin(rad(INNER_ANGLE - 90))], -OUTER);
const half = [top, barb, corner, inner, left];
const points = [...half, ...half.map(turn)];
const rounded = new Set([2, 3, 7, 8]); // the corners inside the cuts
const arcAfter = new Set([4, 9]); // left point to bottom, right point to top

/** Path data, every point scaled by `scale` and moved by `offset`. */
function outline(scale, offset) {
  const at = (point) => add(offset, point, scale);
  const n = (value) => String(Math.round(value * 100) / 100);
  const xy = ([x, y]) => `${n(x)} ${n(y)}`;
  // Where each corner is entered and left: a rounded corner starts and ends on its two edges.
  const ends = points.map((point, i) => {
    if (!rounded.has(i)) return { in: point, out: point };
    const toPrevious = unit(sub(points[(i + 9) % 10], point));
    const toNext = unit(sub(points[(i + 1) % 10], point));
    const angle = Math.acos(toPrevious[0] * toNext[0] + toPrevious[1] * toNext[1]);
    const reach = ROUND / Math.tan(angle / 2);
    const enter = add(point, toPrevious, reach);
    const leave = add(point, toNext, reach);
    const cross = (point[0] - enter[0]) * (leave[1] - point[1]) - (point[1] - enter[1]) * (leave[0] - point[0]);
    return { in: enter, out: leave, sweep: cross > 0 ? 1 : 0 };
  });
  let d = `M${xy(at(ends[0].out))}`;
  for (let i = 1; i <= points.length; i++) {
    const corner = ends[i % points.length];
    d += arcAfter.has(i - 1) ? `A${n(ARC * scale)} ${n(ARC * scale)} 0 0 1 ${xy(at(corner.in))}` : `L${xy(at(corner.in))}`;
    if (corner.sweep !== undefined) d += `A${n(ROUND * scale)} ${n(ROUND * scale)} 0 0 ${corner.sweep} ${xy(at(corner.out))}`;
  }
  return `${d}Z`;
}

const svg = (width, height, d) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}"><path fill="currentColor" d="${d}"/></svg>\n`;

const brand = fileURLToPath(new URL('../src/assets/brand/', import.meta.url));
const mark = svg(2 * SIDE, 2 * TIP, outline(1, [SIDE, TIP]));
await writeFile(join(brand, 'zagrosian-logo-dark.svg'), mark);
// A solid mark: white on black needs no thinning (there is no keyline to close up).
await writeFile(join(brand, 'zagrosian-logo-light.svg'), mark);
// In the glass block: centred in the 1290 tile, 78% of its height.
const TILE = 1290;
await writeFile(join(brand, 'zagrosian-logo-lifted.svg'), svg(TILE, TILE, outline((0.78 * TILE) / (2 * TIP), [TILE / 2, TILE / 2])));
console.log('src/assets/brand/: zagrosian-logo-dark.svg, zagrosian-logo-light.svg, zagrosian-logo-lifted.svg');
