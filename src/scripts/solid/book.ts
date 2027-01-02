/**
 * A book's shape: a hard cover in one piece (front, rounded spine, back, with the groove where each
 * side hinges), and the block of pages in it, a little smaller all round. Its front is at z = 0, the
 * spine on the left, the middle of the front at 0; y points up. Measures are in CSS pixels.
 *
 * The jacket (jacket.ts) is one picture, wrapped round from the spine to the front.
 */
import type { Mesh } from './mesh';

/** In widths of a book. */
export const THICKNESS = 0.14;
const BOARD = 0.013;
const OVERHANG = 0.022;
/** How far the spine's curve reaches in from the edge, and where the groove beside it is. */
const CURVE = 0.045;
const GROOVE = { from: 0.05, to: 0.105, deep: 0.011 };
const CURVE_STEPS = 20;
const GROOVE_STEPS = 10;

/** The part of the jacket that is spine; the rest is the front. */
export const SPINE_SHARE = THICKNESS / (1 + THICKNESS);

const PART = { cover: 0, pages: 1, lining: 2 };

export function book(width: number, height: number): Mesh {
  const depth = THICKNESS * width;
  const board = BOARD * width;
  const left = -width / 2;
  const vertices: number[] = [];
  const indices: number[] = [];

  /** How far along the jacket a point of the front is. */
  const along = (x: number) => SPINE_SHARE + ((x - left) / width) * (1 - SPINE_SHARE);
  const quad = (corners: readonly (readonly [number, number, number])[], normal: readonly [number, number, number], part: number) => {
    const first = vertices.length / 9;
    for (const corner of corners) vertices.push(...corner, ...normal, 0, 0.5, part);
    indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
  };

  // The cover's outline seen from above, from the front's edge round the spine to the back's.
  const outline: { x: number; z: number; u: number }[] = [{ x: width / 2, z: 0, u: 1 }];
  const groove = (back: boolean) =>
    Array.from({ length: GROOVE_STEPS + 1 }, (_, step) => {
      const share = back ? step / GROOVE_STEPS : 1 - step / GROOVE_STEPS;
      const x = left + (GROOVE.from + (GROOVE.to - GROOVE.from) * share) * width;
      const dip = GROOVE.deep * width * (0.5 - 0.5 * Math.cos(share * 2 * Math.PI));
      return { x, z: back ? -depth + dip : -dip, u: back ? 0 : along(x) };
    });
  outline.push(...groove(false));
  for (let step = 0; step <= CURVE_STEPS; step++) {
    const turn = (step / CURVE_STEPS) * Math.PI;
    outline.push({
      x: left + CURVE * width * (1 - Math.sin(turn)),
      z: -depth / 2 + (depth / 2) * Math.cos(turn),
      u: along(left + CURVE * width) * (1 - step / CURVE_STEPS),
    });
  }
  outline.push(...groove(true), { x: width / 2, z: -depth, u: 0 });

  const top = height / 2;
  outline.forEach((point, index) => {
    const before = outline[Math.max(0, index - 1)];
    const after = outline[Math.min(outline.length - 1, index + 1)];
    const [dx, dz] = [after.x - before.x, after.z - before.z];
    const length = Math.hypot(dx, dz) || 1;
    // Outwards: to the front on the front, to the left on the spine.
    const [nx, nz] = [dz / length, -dx / length];
    vertices.push(point.x, top, point.z, nx, 0, nz, point.u, 0, PART.cover);
    vertices.push(point.x, -top, point.z, nx, 0, nz, point.u, 1, PART.cover);
    // The board's own thickness, along the top and the bottom.
    for (const y of [top, -top]) {
      const up = Math.sign(y);
      vertices.push(point.x, y, point.z, 0, up, 0, 0, 0.5, PART.cover);
      vertices.push(point.x - nx * board, y, point.z - nz * board, 0, up, 0, 0, 0.5, PART.cover);
    }
    if (index === 0) return;
    const [now, last] = [index * 6, (index - 1) * 6];
    for (const at of [0, 2, 4]) indices.push(last + at, last + at + 1, now + at, now + at, last + at + 1, now + at + 1);
  });

  const right = width / 2;
  const inner = left + CURVE * width + board;
  for (const [outside, inside] of [
    [0, -board],
    [-depth, -depth + board],
  ] as const) {
    // The boards' edge, and the side of each that faces the pages.
    quad(
      [
        [right, top, outside],
        [right, -top, outside],
        [right, -top, inside],
        [right, top, inside],
      ],
      [1, 0, 0],
      PART.cover,
    );
    quad(
      [
        [inner, top, inside],
        [inner, -top, inside],
        [right, -top, inside],
        [right, top, inside],
      ],
      [0, 0, outside === 0 ? -1 : 1],
      PART.lining,
    );
  }

  const edge = right - OVERHANG * width;
  const head = top - OVERHANG * width;
  const [near, far] = [-board, -depth + board];
  quad(
    [
      [edge, head, near],
      [edge, -head, near],
      [edge, -head, far],
      [edge, head, far],
    ],
    [1, 0, 0],
    PART.pages,
  );
  for (const y of [head, -head])
    quad(
      [
        [inner, y, near],
        [edge, y, near],
        [edge, y, far],
        [inner, y, far],
      ],
      [0, Math.sign(y), 0],
      PART.pages,
    );

  return { vertices: new Float32Array(vertices), indices: new Uint16Array(indices) };
}
