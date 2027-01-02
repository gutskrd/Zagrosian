/** A shape to draw, in triangles. */
export interface Mesh {
  /**
   * Per vertex: where it is (x, y, z), which way it faces (x, y, z), and what is on it: where in the
   * picture (x and y, from 0 to 1, from the top left) and which part of the thing it is.
   */
  vertices: Float32Array;
  indices: Uint16Array;
}
