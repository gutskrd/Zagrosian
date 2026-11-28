// A galloping horse, in silhouette, for the footer's landscape: one outline per frame of the cycle.
//
// The horse is drawn side on, facing right, in units of a hundredth of its height at the withers,
// y down from the ground. Its body and its neck and head are drawn outlines, which pitch, rise and
// nod with the stride. Its legs are bones with the thickness of a horse's legs, posed from where
// the hooves are: each hoof is planted and swept back along the ground while it bears weight, then
// lifted, folded and carried forward to land again. The mane and tail stream back in the wind. A
// transverse gallop on the right lead: left hind, right hind, left fore, right fore, then a moment
// in the air with all four gathered under the body.
import { outline } from './outline.mjs';

/** How far the ground moves under the horse in one cycle. */
export const STRIDE = 220;

const tau = 2 * Math.PI;
const lerp = (a, b, t) => a + (b - a) * t;
const add = ([ax, ay], [bx, by]) => [ax + bx, ay + by];
const scale = ([x, y], k) => [x * k, y * k];
const rotate = ([x, y], [cx, cy], deg) => {
  const a = (deg * Math.PI) / 180;
  const [dx, dy] = [x - cx, y - cy];
  return [cx + dx * Math.cos(a) - dy * Math.sin(a), cy + dx * Math.sin(a) + dy * Math.cos(a)];
};

/** A closed or open Catmull-Rom curve through points, sampled `per` times between each pair. */
function curve(points, { closed = false, per = 6 } = {}) {
  const n = points.length;
  const at = (i) => (closed ? points[(i + n) % n] : points[Math.max(0, Math.min(n - 1, i))]);
  const out = [];
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let k = 0; k < per; k++) {
      const t = k / per;
      const [t2, t3] = [t * t, t * t * t];
      out.push(
        [0, 1].map(
          (c) =>
            0.5 *
            (2 * p1[c] +
              (-p0[c] + p2[c]) * t +
              (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t2 +
              (-p0[c] + 3 * p1[c] - 3 * p2[c] + p3[c]) * t3),
        ),
      );
    }
  }
  if (!closed) out.push(points[n - 1]);
  return out;
}

/** A value that runs smoothly round the cycle through keys of [phase, value]. */
function loop(keys) {
  return (p) => {
    const n = keys.length;
    let i = keys.findIndex(([q], k) => p >= q && p < (keys[k + 1]?.[0] ?? 1 + keys[0][0]));
    if (i < 0) i = n - 1;
    const at = (k) => {
      const [q, v] = keys[((k % n) + n) % n];
      return [q + Math.floor(k / n), v];
    };
    const [[q1, v1], [q2, v2]] = [at(i), at(i + 1)];
    const [, v0] = at(i - 1);
    const [, v3] = at(i + 2);
    const t = ((((p - q1) % 1) + 1) % 1) / (q2 - q1);
    return 0.5 * (2 * v1 + (-v0 + v2) * t + (2 * v0 - 5 * v1 + 4 * v2 - v3) * t * t + (-v0 + 3 * v1 - 3 * v2 + v3) * t * t * t);
  };
}

/** A strip along a line of points, `widths` wide at each, as a polygon. */
function strip(points, widths) {
  const left = [];
  const right = [];
  points.forEach((p, i) => {
    const a = points[Math.max(0, i - 1)];
    const b = points[Math.min(points.length - 1, i + 1)];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const normal = [-(b[1] - a[1]) / length, (b[0] - a[0]) / length];
    left.push(add(p, scale(normal, widths[i] / 2)));
    right.push(add(p, scale(normal, -widths[i] / 2)));
  });
  return [...left, ...right.reverse()];
}

/** A line of points with widths, smoothed, as a polygon tapering along it. */
function limb(points, widths, per = 4) {
  const line = curve(points, { per });
  const w = curve(
    widths.map((v, i) => [i, v]),
    { per },
  ).map(([, v]) => v);
  return strip(line, w);
}

// The body without legs, neck or head: withers, back, croup, buttock, thigh, the flank tucked up
// behind a deep chest, girth, brisket, point of shoulder.
const TORSO = [
  [24, -101],
  [12, -97],
  [-4, -94],
  [-20, -95],
  [-34, -98],
  [-46, -97],
  [-55, -92],
  [-60, -83],
  [-59, -72],
  [-53, -62],
  [-42, -60],
  [-32, -66],
  [-20, -68],
  [-6, -62],
  [8, -56],
  [22, -53],
  [34, -55],
  [44, -59],
  [52, -66],
  [55, -77],
  [51, -89],
  [40, -99],
];
// The neck, arched along its crest, and the head: forehead, face, muzzle, chin, jaw, throat.
const NECK = [
  [16, -102],
  [30, -109],
  [44, -118],
  [56, -127],
  [66, -134],
  [73, -138],
  [80, -136],
  [86, -128],
  [91, -119],
  [95, -111],
  [96.5, -106],
  [94, -102],
  [88.5, -101.5],
  [83, -105],
  [77, -110],
  [71, -112.5],
  [66, -112],
  [61, -106],
  [56, -97],
  [53, -87],
  [38, -86],
  [26, -98],
];
/** The body pitches about its middle, and the neck and head nod about the nape. */
const CENTRE = [-4, -80];
const NAPE = [40, -96];
/** The mane's locks, from the poll back: where on the crest (0 to 1), how long, how far the wind
    lifts them off the line of the crest (degrees), how thick at the root. */
const MANE = [
  [0.02, 26, 56, 4.6],
  [0.14, 34, 48, 5.6],
  [0.28, 40, 41, 6],
  [0.44, 42, 35, 6],
  [0.6, 39, 30, 5.6],
  [0.76, 33, 26, 4.8],
  [0.9, 26, 22, 4],
];
/** The tail's locks: how far above or below the middle they fall (-1 to 1), and how long. */
const TAIL = [
  [-1, 56],
  [-0.4, 72],
  [0.2, 64],
  [0.7, 70],
  [1, 52],
];

// The legs: where each joins the body (it follows the hoof a little, as the shoulder and thigh
// swing), the length of its two long bones (forearm and cannon, gaskin and cannon), and its
// thickness from the body down to the coronet.
const FORE = { top: [32, -57], root: [36, -68], neutral: 8, bones: [30, 21], bend: 1, widths: [14, 11, 8, 6.8, 4.8, 6, 4.5, 5.4] };
const HIND = { top: [-45, -63], root: [-48, -72], neutral: -8, bones: [32, 25], bend: -1, widths: [19, 15, 10, 7.6, 5.2, 6.2, 4.7, 5.6] };
const PASTERN = 9;
/** Each hoof's turn on the ground: when it lands, for how long, and where (x, before the sweep). */
const LEGS = [
  { leg: HIND, lands: 0, stance: 0.25, at: -6 },
  { leg: HIND, lands: 0.11, stance: 0.25, at: -6 },
  { leg: FORE, lands: 0.38, stance: 0.24, at: 64 },
  { leg: FORE, lands: 0.48, stance: 0.24, at: 64 },
];

// The body rises highest in the air and sinks as the forelegs take the weight; it rocks back onto
// the hind legs and forward onto the forelegs; the head nods against it.
const LIFT = loop([
  [0, -1],
  [0.2, 1],
  [0.55, 3.5],
  [0.75, 0],
  [0.88, -3.5],
]);
const PITCH = loop([
  [0, 3],
  [0.15, 6],
  [0.35, 2],
  [0.55, -5],
  [0.72, -2],
  [0.88, 1],
]);
const NOD = loop([
  [0, 4],
  [0.2, 6],
  [0.45, -2],
  [0.6, -6],
  [0.8, -2],
]);

/** Where a hoof's fetlock is, and its pastern's angle from straight down (forward positive). */
function fetlock({ leg, lands, stance, at }, p) {
  const s = (((p - lands) % 1) + 1) % 1;
  const sweep = STRIDE * stance;
  // On the ground: the toe planted, the fetlock sinking under the weight, the heel lifting last.
  const planted = (t) => {
    const toe = at - sweep * t;
    const angle = t < 0.75 ? lerp(30, 55, Math.sin((Math.PI * t) / 1.5)) : lerp(55, -5, (t - 0.75) / 0.25);
    const coronet = [toe - 3.5, -4.5];
    const a = (angle * Math.PI) / 180;
    return { at: [coronet[0] - PASTERN * Math.sin(a), coronet[1] - PASTERN * Math.cos(a)], angle };
  };
  if (s < stance) return planted(s / stance);
  // In the air: lifted, folded and carried forward to land.
  const u = (s - stance) / (1 - stance);
  const [from, to] = [planted(1), planted(0)];
  const fore = leg === FORE;
  const path = fore
    ? [from.at, [from.at[0] - 2, -22], [from.at[0] + 9, -35], [from.at[0] + 28, -40], [to.at[0] + 2, -32], [to.at[0] + 8, -20], to.at]
    : [from.at, [from.at[0] - 4, -24], [from.at[0] + 10, -34], [from.at[0] + 34, -31], [to.at[0] - 2, -20], to.at];
  const angles = fore ? [-5, -75, -125, -85, -20, 15, 30] : [-5, -45, -75, -40, 5, 30];
  const knots = path.map((_, i) => i / (path.length - 1));
  const k = Math.min(knots.length - 2, Math.floor(u * (knots.length - 1)));
  const t = (u - knots[k]) / (knots[k + 1] - knots[k]);
  const points = curve(path, { per: 32 });
  const position = points[Math.min(points.length - 1, Math.round(u * (points.length - 1)))];
  return { at: position, angle: lerp(angles[k], angles[k + 1], t * t * (3 - 2 * t)) };
}

/** Two bones from `top` toward `end`, the joint on the side `bend` (+1 front, -1 back). */
function bones(top, end, [a, b], bend) {
  const [dx, dy] = [end[0] - top[0], end[1] - top[1]];
  const full = Math.hypot(dx, dy);
  const d = Math.min(full, a + b - 0.01);
  const angle = Math.atan2(dy, dx);
  const inner = Math.acos(Math.max(-1, Math.min(1, (a * a + d * d - b * b) / (2 * a * d))));
  const joint = angle - bend * inner;
  return [
    [top[0] + a * Math.cos(joint), top[1] + a * Math.sin(joint)],
    [top[0] + (dx / full) * d, top[1] + (dy / full) * d],
  ];
}

/** The shapes of the horse at phase p, in horse units. */
function shapes(p) {
  const lift = LIFT(p);
  const pitch = PITCH(p);
  const nod = NOD(p);
  const body = (point) => add(rotate(point, CENTRE, -pitch), [0, lift]);
  const head = (point) => body(rotate(point, NAPE, -nod));
  const out = [];
  const polygon = (points) => out.push({ kind: 'polygon', points });
  const capsule = (a, ra, b, rb) => out.push({ kind: 'capsule', a, ra, b, rb });

  polygon(curve(TORSO, { closed: true, per: 5 }).map(body));
  polygon(curve(NECK, { closed: true, per: 5 }).map(head));
  // Ears, pricked a little back.
  capsule(head([72, -137.5]), 2.2, head([69, -148.5]), 0.5);
  capsule(head([75.5, -137.5]), 2, head([74, -149]), 0.5);

  // The mane: a few locks along the crest, streaming back along it and lifted off it by the wind,
  // their ends curling up, a wave running down them.
  const poll = head([72, -137]);
  const withers = head([20, -103]);
  const slope = Math.atan2(withers[1] - poll[1], withers[0] - poll[0]);
  for (const [t, length, wind, thick] of MANE) {
    const root = add(add(poll, scale([withers[0] - poll[0], withers[1] - poll[1]], t)), [0, 3.5]);
    const angle = slope + (wind * Math.PI) / 180;
    const along = [Math.cos(angle), Math.sin(angle)];
    const up = [along[1], -along[0]];
    const points = [root];
    for (let j = 1; j <= 8; j++) {
      const s = j / 8;
      const wave = Math.sin(tau * (p * 2 - s * 0.8 - t * 0.9)) * 2.6 * s * s;
      points.push(add(root, add(scale(along, length * s), scale(up, 7 * s * s + wave))));
    }
    for (let j = 0; j < points.length - 1; j++)
      capsule(points[j], thick * (1 - j / 8) ** 1.3 + 0.35, points[j + 1], thick * (1 - (j + 1) / 8) ** 1.3 + 0.35);
  }

  // The tail: lifted from the dock, then flowing back in a mass that parts into locks at its end.
  const dock = body([-56, -93]);
  const base = body([-66, -97]);
  capsule(dock, 5, base, 5);
  for (const [spread, length] of TAIL) {
    const points = [base];
    for (let j = 1; j <= 9; j++) {
      const s = j / 9;
      const wave = Math.sin(tau * (p - s * 0.8 - spread * 0.22)) * (1 + 6 * s);
      points.push([base[0] - length * s, base[1] - 10 * s + 16 * s * s + spread * 6 * s ** 2 + wave]);
    }
    for (let j = 0; j < points.length - 1; j++)
      capsule(points[j], 5.6 * (1 - j / 9) ** 0.6 + 0.4, points[j + 1], 5.6 * (1 - (j + 1) / 9) ** 0.6 + 0.4);
  }

  // The legs, each from where it joins the body to the hoof.
  for (const turn of LEGS) {
    const { leg } = turn;
    const { at, angle } = fetlock(turn, p);
    const top = body([leg.top[0] + 0.28 * (at[0] - leg.top[0] - leg.neutral), leg.top[1]]);
    const [joint, end] = bones(top, at, leg.bones, leg.bend);
    const a = (angle * Math.PI) / 180;
    const down = [Math.sin(a), Math.cos(a)];
    const coronet = add(end, scale(down, PASTERN));
    const pastern = add(end, scale(down, PASTERN / 2));
    // Where the leg leaves the body: the forearm's muscle, the gaskin under the thigh.
    const root = body(leg.root);
    const upper = add(top, scale([joint[0] - top[0], joint[1] - top[1]], 0.45));
    const lower = add(joint, scale([end[0] - joint[0], end[1] - joint[1]], 0.5));
    polygon(limb([root, top, upper, joint, lower, end, pastern, coronet], leg.widths));
    // The knee in front, the point of the hock behind.
    out.push({ kind: 'circle', c: add(joint, [leg.bend * 0.8, 0]), r: leg.widths[3] / 2 + 0.4 });
    // The hoof: a wedge, its sole flat on the ground while it is planted.
    const side = [down[1], -down[0]];
    const grounded = Math.max(0, Math.min(1, (coronet[1] + 9) / 4));
    const flat = (q) => [q[0], lerp(q[1], 0, grounded)];
    const point = (along, across) => add(coronet, add(scale(down, along), scale(side, across)));
    polygon([point(0, -3), point(-0.5, 3), flat(point(5.5, 4)), flat(point(5, -3.2)), point(2.6, -3.8)]);
  }
  return out;
}

/**
 * Outlines of `frames` evenly spaced phases of the gallop, at `size` view units per horse unit,
 * starting `from` a phase where the legs reach out front and back (the still frame, with reduced
 * motion). Each frame is drawn as the horse is halfway through the time it is shown, so a planted
 * hoof is never more than half a frame's travel off the moving ground.
 */
export function gallop(frames, size, from = 0.33) {
  return Array.from({ length: frames }, (_, i) => {
    const scaled = shapes((from + (i + 0.5) / frames) % 1).map((s) => {
      const at = ([x, y]) => [x * size, y * size];
      if (s.kind === 'capsule') return { ...s, a: at(s.a), b: at(s.b), ra: s.ra * size, rb: s.rb * size };
      if (s.kind === 'circle') return { ...s, c: at(s.c), r: s.r * size };
      return { ...s, points: s.points.map(at) };
    });
    return outline(scaled, { blend: 3 * size, step: 0.25, tolerance: 0.4, shading: false }).d;
  });
}
