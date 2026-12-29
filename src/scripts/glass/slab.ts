/**
 * The one shape the glass scenes are made of: a slab with round corners and rounded edges, as a phone
 * or a block of glass is. Its middle is at 0, its front at z = 0 and its back at z = -depth; y points
 * up. Measures are in CSS pixels.
 */
export interface SlabShape {
  width: number;
  height: number;
  /** Of the corners, seen from the front. */
  radius: number;
  depth: number;
  /** Of the edges, front and back. */
  edge: number;
}

export interface Mesh {
  /** Per vertex: x, y, z and the normal's x, y, z. */
  vertices: Float32Array;
  indices: Uint16Array;
}

const CORNER_STEPS = 14;
const EDGE_STEPS = 6;

/** How far each ring of vertices lies in from the outline, how deep, and which way it faces. */
function profile({ depth, edge }: SlabShape) {
  const rings: { inset: number; z: number; out: number; forward: number }[] = [];
  for (let step = 0; step <= EDGE_STEPS; step++) {
    const angle = (step / EDGE_STEPS) * (Math.PI / 2);
    const [out, forward] = [Math.sin(angle), Math.cos(angle)];
    rings.push({ inset: edge * (1 - out), z: -edge * (1 - forward), out, forward });
  }
  const back = rings.map(({ inset, z, out, forward }) => ({ inset, z: -depth - z, out, forward: -forward })).reverse();
  return [...rings, ...back];
}

export function slab(shape: SlabShape): Mesh {
  const { width, height, radius } = shape;
  const rings = profile(shape);
  const around = 4 * (CORNER_STEPS + 1);
  const vertices: number[] = [];
  const indices: number[] = [];

  for (const { inset, z, out, forward } of rings) {
    for (let corner = 0; corner < 4; corner++) {
      const x = (width / 2 - radius) * (corner === 0 || corner === 3 ? 1 : -1);
      const y = (height / 2 - radius) * (corner < 2 ? 1 : -1);
      for (let step = 0; step <= CORNER_STEPS; step++) {
        const angle = (corner + step / CORNER_STEPS) * (Math.PI / 2);
        const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
        vertices.push(x + cos * (radius - inset), y + sin * (radius - inset), z, cos * out, sin * out, forward);
      }
    }
  }
  for (let ring = 0; ring < rings.length - 1; ring++) {
    for (let at = 0; at < around; at++) {
      const [a, b] = [ring * around + at, ring * around + ((at + 1) % around)];
      indices.push(a, a + around, b, b, a + around, b + around);
    }
  }
  // The front, flat, from its middle to the first ring.
  const middle = vertices.length / 6;
  vertices.push(0, 0, 0, 0, 0, 1);
  for (let at = 0; at < around; at++) indices.push(middle, at, (at + 1) % around);

  return { vertices: new Float32Array(vertices), indices: new Uint16Array(indices) };
}
