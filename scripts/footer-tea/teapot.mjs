// A porcelain teapot for the footer's tea scene, in the style of Hevalo's tea glass and saucer:
// cream porcelain under a fine brown line, gold bands, and the saucer's coral petals.
//
// The body and the lid are solids of revolution (radius by height, mm, from the foot); the spout
// and the handle are tubes in the plane facing the viewer. Drawn through the scene's camera, with
// the centre of the foot at `foot` in the view.
import { radians, spline } from './geometry.mjs';
import { outline } from './outline.mjs';

const BODY = [
  [0, 33],
  [3, 34],
  [5, 33],
  [7, 40],
  [14, 50],
  [24, 57],
  [36, 60],
  [48, 58],
  [60, 52],
  [70, 44],
  [77, 37],
  [80, 35],
];
const LID = [
  [79, 37.5],
  [82, 37.5],
  [84, 35],
  [88, 30],
  [93, 22],
  [97, 13],
  [99, 7],
  [100, 5],
  [102, 6.5],
  [105, 7.5],
  [108, 6.5],
  [110.5, 3.5],
  [111.5, 0],
];
const SPOUT = {
  line: [
    [-44, 24],
    [-62, 30],
    [-80, 46],
    [-93, 66],
    [-100, 82],
    [-106, 92],
  ],
  radii: [13, 11, 8.6, 7, 6.2, 5.6],
};
const HANDLE = {
  line: [
    [44, 66],
    [62, 72],
    [80, 70],
    [92, 58],
    [94, 42],
    [86, 28],
    [70, 20],
    [52, 18],
  ],
  radius: 6.2,
};
/** Where the hand holds the handle (x, height), and the top of the handle, for the thumb. */
export const GRIP = [93, 46];
export const HANDLE_TOP = [70, 77];

/** Radius of a profile at height h, eased between its points. */
function radiusAt(profile, h) {
  if (h < profile[0][0] || h > profile.at(-1)[0]) return 0;
  for (let i = 0; i < profile.length - 1; i++) {
    const [[h0, r0], [h1, r1]] = [profile[i], profile[i + 1]];
    if (h <= h1) {
      const t = (h - h0) / (h1 - h0 || 1);
      return r0 + (r1 - r0) * (0.5 * t + 0.5 * t * t * (3 - 2 * t));
    }
  }
  return 0;
}

export function teapot({ units, elevation, foot }) {
  const c = Math.cos(radians(elevation));
  const s = Math.sin(radians(elevation));
  const view = (x, y) => [foot[0] + units * x, foot[1] + units * y];
  /** A point on a solid of revolution: angle round from the front, and height. */
  const on = (profile, theta, h) => {
    const r = radiusAt(profile, h);
    return view(r * Math.sin(theta), -h * c + r * Math.cos(theta) * s);
  };

  /** Outline of a solid of revolution: at each height on screen, the widest of its circles. */
  function revolve(profile) {
    const circles = [];
    for (let h = profile[0][0]; h <= profile.at(-1)[0]; h += 0.25) circles.push([h, radiusAt(profile, h)]);
    const top = Math.min(...circles.map(([h, r]) => -h * c - r * s));
    const bottom = Math.max(...circles.map(([h, r]) => -h * c + r * s));
    const right = [];
    for (let y = top; y <= bottom; y += 0.4) {
      let x = 0;
      for (const [h, r] of circles) {
        const dy = (y + h * c) / (r * s || 1e-6);
        if (Math.abs(dy) <= 1) x = Math.max(x, r * Math.sqrt(1 - dy * dy));
      }
      right.push([x, y]);
    }
    right.push([0, bottom]);
    const points = [
      [0, top],
      ...right,
      ...right
        .slice(0, -1)
        .reverse()
        .map(([x, y]) => [-x, y]),
    ].map(([x, y]) => view(x, y));
    return { kind: 'polygon', points };
  }

  /** The front half of the circle of a solid at height h. */
  const ring = (profile, h) => {
    const points = [];
    for (let k = 0; k <= 12; k++) points.push(on(profile, -Math.PI / 2 + (Math.PI * k) / 12, h));
    return spline(points);
  };

  /** A tube along a smooth line (x, height) in the plane facing the viewer, as capsules. */
  const tube = (line, radii) => {
    const shapes = [];
    let last = null;
    for (let i = 0; i < line.length - 1; i++) {
      const [p0, p1, p2, p3] = [line[Math.max(0, i - 1)], line[i], line[i + 1], line[Math.min(line.length - 1, i + 2)]];
      for (let k = i === 0 ? 0 : 1; k <= 8; k++) {
        const t = k / 8;
        const f = (a, b, cc, d) =>
          0.5 * (2 * b + (-a + cc) * t + (2 * a - 5 * b + 4 * cc - d) * t * t + (-a + 3 * b - 3 * cc + d) * t ** 3);
        const point = view(f(p0[0], p1[0], p2[0], p3[0]), -c * f(p0[1], p1[1], p2[1], p3[1]));
        const r = units * (radii[i] + (radii[i + 1] - radii[i]) * t);
        if (last) shapes.push({ kind: 'capsule', a: last.point, ra: last.r, b: point, rb: r });
        last = { point, r };
      }
    }
    return shapes;
  };

  const body = outline([revolve(BODY)], { shadow: [26, 6], light: [2.5, 1.5] });
  const lid = outline([revolve(LID)], { shadow: [14, 3], light: [2, 1.5] });
  const spout = outline(tube(SPOUT.line, SPOUT.radii), { shadow: [3, 3.5], light: [1.5, 2] });
  const handle = outline(
    tube(
      HANDLE.line,
      HANDLE.line.map(() => HANDLE.radius),
    ),
    { shadow: [2.5, 3], light: [1.5, 2] },
  );

  // The spout's opening, across its tip.
  const [tx, th] = SPOUT.line.at(-1);
  const [px, ph] = SPOUT.line.at(-2);
  const angle = (Math.atan2(-(th - ph) * c, tx - px) * 180) / Math.PI;
  const tip = view(tx, -th * c);

  // Coral petals round the belly, with gold sprigs between them, as on the saucer.
  const petals = [];
  const sprigs = [];
  for (let k = -3; k <= 3; k++) {
    const theta = (k * Math.PI) / 4.4;
    if (Math.cos(theta) < 0.2) continue;
    const edge = (sign) => Array.from({ length: 6 }, (_, i) => [((i / 6) * 2 - 1) * 0.2, sign * Math.sin((i / 6) * Math.PI) * 4.2]);
    const points = [...edge(1), [0.2, 0], ...edge(-1).reverse().slice(0, -1)].map(([along, across]) =>
      on(BODY, theta + along, 38 + across),
    );
    petals.push(spline(points, true));
    const g = theta + Math.PI / 8.8;
    if (Math.cos(g) > 0.25) {
      for (const [dh, dt, r] of [
        [0, 0, 1.4],
        [3.2, -0.045, 1.4],
        [3.2, 0.045, 1.4],
        [-3.6, 0, 1.1],
      ]) {
        const [x, y] = on(BODY, g + dt, 38 + dh);
        sprigs.push([x, y, r]);
      }
    }
  }

  return {
    body,
    lid,
    spout,
    handle,
    opening: { at: tip, rx: units * 5.2, ry: units * 2.6, angle: 90 - angle },
    bands: [ring(BODY, 6.5), ring(BODY, 70), ring(LID, 81.5), ring(LID, 101.5)].join(''),
    seam: ring(LID, 79.2),
    petals: petals.join(''),
    sprigs,
    highlight: spline([on(BODY, -0.95, 60), on(BODY, -1.05, 44), on(BODY, -1.0, 26)]),
    view,
    elevation: { c, s },
  };
}
