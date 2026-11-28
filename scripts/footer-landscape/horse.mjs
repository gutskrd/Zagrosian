// A galloping horse, in silhouette, for the footer's landscape: one outline per frame of the cycle.
//
// The horse is drawn side on, facing right, in units of a hundredth of its height at the withers,
// y down from the ground. Its body is a few blended shapes; its legs follow the hooves, which are
// planted and swept back along the ground while they bear weight, then lifted, folded and carried
// forward. A transverse gallop leading with the right leg: left hind, right hind, left fore, right
// fore, then all four gathered under the body in the air.
import { outline } from './outline.mjs';

/** Share of the cycle each hoof is on the ground. */
const STANCE = 0.3;
/** When each hoof lands, as a fraction of the cycle. */
const LANDS = { hindLeft: 0.0, hindRight: 0.08, foreLeft: 0.3, foreRight: 0.4 };

/** Each leg's top joint (elbow, stifle), bones to the fetlock, thickness, and hoof travel. */
const FORE = { top: [30, -62], bones: [33, 21], radii: [6, 3.6, 2.6], reach: [-20, 24], lift: 32, bend: 1 };
const HIND = { top: [-30, -66], bones: [36, 24], radii: [8.2, 3.8, 2.8], reach: [-30, 14], lift: 24, bend: -1 };
const PASTERN = 7;

/** How far the ground moves under the horse in one cycle, so planted hooves don't slide. */
export const STRIDE = (FORE.reach[1] - FORE.reach[0]) / STANCE;

const tau = 2 * Math.PI;
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);
const turn = ([x, y], deg) => {
  const a = (deg * Math.PI) / 180;
  return [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
};
const cubic = (p0, p1, p2, p3, t) => {
  const u = 1 - t;
  return [0, 1].map((k) => u * u * u * p0[k] + 3 * u * u * t * p1[k] + 3 * u * t * t * p2[k] + t * t * t * p3[k]);
};

/** The hoof on or over the ground, and the pastern's angle from straight down (forward positive). */
function hoof(leg, lands, p) {
  const s = (((p - lands) % 1) + 1) % 1;
  const [back, front] = leg.reach.map((r) => leg.top[0] + r);
  if (s < STANCE) {
    const t = s / STANCE;
    return { at: [lerp(front, back, t), 0], pastern: lerp(30, 52, t) };
  }
  const t = ease((s - STANCE) / (1 - STANCE));
  const fore = leg === FORE;
  // Lifted and folded: the foreleg tucks its hoof up behind its knee, the hind leg less so.
  const at = cubic([back, 0], [back - (fore ? 14 : 6), -leg.lift], [front + (fore ? 16 : 6), -leg.lift * 0.85], [front, 0], t);
  const flick = Math.sin(Math.PI * Math.min(1, t * 1.3));
  return { at, pastern: lerp(52, 30, t) - (fore ? 110 : 75) * flick };
}

/** Two bones from `top` toward `end`, the joint on the side `bend` (+1 front, -1 back). */
function twoBones(top, end, [a, b], bend) {
  const dx = end[0] - top[0];
  const dy = end[1] - top[1];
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
  // The body rises highest in the air and sinks as the forelegs take the weight; it rocks forward
  // onto the forelegs and back onto the hind legs, and the head nods against it.
  const centre = [-5, -84];
  const lift = -3.5 * Math.cos(tau * (p - 0.86));
  const pitch = 4 * Math.cos(tau * (p - 0.12));
  const nod = 5 * Math.cos(tau * (p - 0.5));
  const body = ([x, y]) => {
    const [rx, ry] = turn([x - centre[0], y - centre[1]], -pitch);
    return [centre[0] + rx, centre[1] + ry + lift];
  };
  const head = ([x, y]) => body(turn([x - 40, y + 98], nod).map((v, i) => v + [40, -98][i]));

  const out = [];
  const capsule = (a, ra, b, rb) => out.push({ kind: 'capsule', a, ra, b, rb });
  const circle = (c, r) => out.push({ kind: 'circle', c, r });
  const ellipse = (c, rx, ry, deg, at = body) =>
    out.push({
      kind: 'polygon',
      points: Array.from({ length: 40 }, (_, i) => {
        const [x, y] = turn([rx * Math.cos((tau * i) / 40), ry * Math.sin((tau * i) / 40)], deg);
        return at([c[0] + x, c[1] + y]);
      }),
    });

  // Chest, sloping shoulder, withers, barrel, hindquarters and thigh.
  circle(body([40, -80]), 18);
  ellipse([28, -86], 15, 22, -24);
  circle(body([18, -95]), 12);
  ellipse([-5, -84], 40, 20, -2);
  circle(body([-36, -89]), 18);
  circle(body([-49, -86]), 12.5);
  ellipse([-37, -74], 13, 20, 16);

  // Neck, arched along its crest, and the head: broad at the cheek, narrowing to the muzzle.
  const crest = [
    [32, -95, 18.5],
    [49, -111, 13.5],
    [63, -122, 10.2],
    [72, -129, 8.4],
  ];
  for (let i = 0; i < crest.length - 1; i++) capsule(head(crest[i]), crest[i][2], head(crest[i + 1]), crest[i + 1][2]);
  capsule(head([44, -86]), 14, head([70, -114]), 10);
  circle(head([78, -116]), 11.8);
  capsule(head([75, -127]), 8.4, head([98, -100]), 6.4);
  capsule(head([81, -111]), 9.4, head([99, -95]), 6.3);
  circle(head([100.5, -97]), 6.8);
  // Ears, pricked and laid back a little.
  capsule(head([72, -130]), 2.8, head([66, -143]), 0.6);
  capsule(head([75, -129]), 2.6, head([71, -142]), 0.6);

  // Mane: a mass along the crest, its locks streaming back in a travelling wave.
  for (let i = 0; i < crest.length - 1; i++) {
    const [a, b] = [crest[i], crest[i + 1]];
    capsule(head([a[0] - 2, a[1] - a[2] + 2]), 4, head([b[0] - 2, b[1] - b[2] + 2]), 3);
  }
  for (let k = 0; k < 5; k++) {
    const t = k / 4;
    const root = head([lerp(70, 34, t), lerp(-134, -108, t)]);
    let point = root;
    for (let j = 1; j <= 3; j++) {
      const wave = Math.sin(tau * (p * 2 - t * 0.7 - j * 0.2)) * 2.4 * j;
      const next = [root[0] - 8 * j - 3 * t, root[1] - 1.5 * j + j * j * 0.8 + wave];
      capsule(point, 4.2 - j * 1.1, next, 3.4 - j * 1.1);
      point = next;
    }
  }

  // Tail: from the dock, full and flowing back in a travelling wave, fraying at the end.
  const dock = body([-52, -97]);
  let previous = dock;
  for (let k = 1; k <= 7; k++) {
    const t = k / 7;
    const wave = Math.sin(tau * (p - t * 0.8)) * (1.5 + 7 * t);
    // Lifted from the dock, then falling away in an arc.
    const point = [dock[0] - 50 * t, dock[1] - 12 * t + 30 * t * t + wave];
    capsule(previous, 9 - 5.4 * (t - 1 / 7), point, 9 - 5.4 * t);
    if (k >= 3) {
      const spread = (k - 5) * 4;
      capsule(point, 2.4, [point[0] - 12, point[1] + spread + wave * 0.5], 0.6);
    }
    previous = point;
  }

  // Legs.
  for (const [leg, lands] of [
    [FORE, LANDS.foreLeft],
    [FORE, LANDS.foreRight],
    [HIND, LANDS.hindLeft],
    [HIND, LANDS.hindRight],
  ]) {
    const top = body(leg.top);
    const { at, pastern } = hoof(leg, lands, p);
    const down = [Math.sin((pastern * Math.PI) / 180), Math.cos((pastern * Math.PI) / 180)];
    const side = [down[1], -down[0]];
    const [joint, fetlock] = twoBones(top, [at[0] - down[0] * (PASTERN + 4), at[1] - down[1] * (PASTERN + 4)], leg.bones, leg.bend);
    const coronet = [fetlock[0] + down[0] * PASTERN, fetlock[1] + down[1] * PASTERN];
    const [r0, r1, r2] = leg.radii;
    // Where the leg leaves the body: the forearm's muscle, the gaskin under the thigh.
    if (leg === HIND) capsule(body([-38, -78]), 12, top, r0 + 2);
    else capsule(body([32, -72]), 9.5, top, r0 + 1);
    capsule(top, r0, joint, r1);
    // Knee in front, hock behind.
    circle([joint[0] + leg.bend * 0.8, joint[1]], r1 + 0.9);
    capsule(joint, r1 - 0.6, fetlock, r2);
    circle(fetlock, r2 + 1);
    capsule(fetlock, r2 - 0.2, coronet, 2.6);
    // Hoof: a wedge, wider at the ground.
    const sole = [coronet[0] + down[0] * 4.2, coronet[1] + down[1] * 4.2];
    out.push({
      kind: 'polygon',
      points: [
        [coronet[0] - side[0] * 2.9, coronet[1] - side[1] * 2.9],
        [coronet[0] + side[0] * 2.9, coronet[1] + side[1] * 2.9],
        [sole[0] + side[0] * 4.2, sole[1] + side[1] * 4.2],
        [sole[0] - side[0] * 3.6, sole[1] - side[1] * 3.6],
      ],
    });
  }
  return out;
}

/**
 * Outlines of `frames` evenly spaced phases of the gallop, at `scale` view units per horse unit,
 * starting `from` a phase where the legs reach out front and back (the still frame, with reduced
 * motion).
 */
export function gallop(frames, scale, from = 0.33) {
  return Array.from({ length: frames }, (_, i) => {
    const scaled = shapes((from + i / frames) % 1).map((s) => {
      const at = ([x, y]) => [x * scale, y * scale];
      if (s.kind === 'capsule') return { ...s, a: at(s.a), b: at(s.b), ra: s.ra * scale, rb: s.rb * scale };
      if (s.kind === 'circle') return { ...s, c: at(s.c), r: s.r * scale };
      return { ...s, points: s.points.map(at) };
    });
    return outline(scaled, { blend: 3.2 * scale, tolerance: 0.5, shading: false }).d;
  });
}
