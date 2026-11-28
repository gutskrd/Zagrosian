// A hand for the footer's tea scene: bones with thickness, posed in 3D and drawn through the
// scene's camera, with deq on its back.
//
// The hand's own frame is in millimetres: x from the wrist toward the knuckles, y out of the back of
// the hand, z toward the thumb. Proportions are an adult woman's.
import { add, cross, dot, length, local, orient, place, scale, spline, sub, turn, unit } from './geometry.mjs';
import { outline, simplify } from './outline.mjs';

/** Each finger's knuckle, the lengths of its three bones and its thickness at each joint. */
const FINGERS = {
  index: { base: [84, 1, 19], bones: [41, 24, 20], radii: [7.9, 7.1, 6.2, 5.3] },
  middle: { base: [88, 1, 3], bones: [45, 28, 21], radii: [8.1, 7.3, 6.4, 5.5] },
  ring: { base: [84, 0, -12], bones: [42, 27, 21], radii: [7.6, 6.9, 6.0, 5.2] },
  little: { base: [76, -1, -25], bones: [33, 20, 18], radii: [6.7, 6.0, 5.4, 4.7] },
};
/** Where each bone of the palm leaves the wrist. */
const WRIST = { index: [4, 1, 11], middle: [2, 2, 3], ring: [3, 1, -6], little: [5, 0, -13] };
const THUMB = { base: [18, -12, 24], bones: [42, 29, 23], radii: [10, 8.6, 7.6, 6.5] };

/**
 * A finger's joints: `spread` turns it about the back of the hand's normal, `flex` bends its three
 * joints toward the palm (degrees).
 */
function finger(spec, { spread = 0, flex = [0, 0, 0] }) {
  const forward = turn([1, 0, 0], [0, 1, 0], spread);
  const side = turn([0, 0, 1], [0, 1, 0], spread);
  const joints = [spec.base];
  const dirs = [];
  const ups = [];
  let bend = 0;
  for (let i = 0; i < 3; i++) {
    bend += flex[i];
    dirs.push(turn(forward, side, -bend));
    ups.push(turn([0, 1, 0], side, -bend));
    joints.push(add(joints[i], scale(dirs[i], spec.bones[i])));
  }
  return { joints, dirs, ups, radii: spec.radii };
}

/**
 * The thumb, bent from its base so its tip reaches `target` (hand frame): its bones keep their
 * lengths and curl in the plane of its first bone and the target.
 */
function thumb(first, target) {
  const { base, bones, radii } = THUMB;
  const d0 = unit(first);
  const plane = unit(cross(d0, sub(target, base)));
  let best = null;
  for (let a = -40; a <= 60; a += 0.5) {
    for (let b = 0; b <= 70; b += 0.5) {
      const d1 = turn(d0, plane, a);
      const d2 = turn(d0, plane, a + b);
      const tip = add(add(add(base, scale(d0, bones[0])), scale(d1, bones[1])), scale(d2, bones[2]));
      const miss = length(sub(tip, target)) + Math.abs(a) * 0.02;
      if (!best || miss < best.miss) best = { miss, dirs: [d0, d1, d2] };
    }
  }
  // The nail faces away from the palm, toward the back of the hand and the thumb's side.
  let nail = unit(cross(best.dirs[2], plane));
  if (dot(nail, [0, 0.6, 0.8]) < 0) nail = scale(nail, -1);
  const joints = [base];
  best.dirs.forEach((d, i) => joints.push(add(joints[i], scale(d, bones[i]))));
  return { joints, dirs: best.dirs, ups: [nail, nail, nail], radii };
}

/** The surface of a bone: a along it from its base joint, b round it from its back (mm). */
function boneSurface(f, i) {
  const [a0, a1] = [f.joints[i], f.joints[i + 1]];
  const [dir, up] = [f.dirs[i], f.ups[i]];
  const side = unit(cross(dir, up));
  const span = length(sub(a1, a0));
  return (a, b) => {
    const t = Math.max(0, Math.min(1, a / span));
    const r = f.radii[i] + (f.radii[i + 1] - f.radii[i]) * t;
    const normal = add(scale(up, Math.cos(b / r)), scale(side, Math.sin(b / r)));
    return { p: add(add(a0, scale(dir, a)), scale(normal, r)), normal };
  };
}

/** The back of the hand: x from the wrist to the knuckles, z across it toward the thumb. */
const backSurface = (x, z) => ({ p: [x, 12.5 - 0.02 * x - 0.0045 * z * z, z], normal: unit([0.02, 1, 0.009 * z]) });

/** The forearm near the wrist: x along it (negative, toward the elbow), b round it from its back. */
function armSurface(x, b) {
  const r = 15.5 + Math.max(0, -x - 4) * 0.023;
  const normal = [0, Math.cos(b / r), Math.sin(b / r)];
  return { p: [x, r * normal[1], r * normal[2] + 1], normal };
}

/**
 * Poses a hand and draws it. `pose` gives its frame in the world (`forward`, `up`, `mirror`), its
 * fingers' `spread` and `flex`, the direction of the thumb's first bone, and where it holds:
 * `anchor` (a point in the hand frame) goes to `at` (world), and the thumb's tip to `thumbTip`.
 */
export function hand(cam, pose) {
  const f0 = pose.frame;
  const fingers = Object.fromEntries(Object.entries(FINGERS).map(([name, spec]) => [name, finger(spec, pose.fingers[name])]));
  const origin = sub(pose.at, place(f0, [0, 0, 0], pose.anchor(fingers)));
  const thumbBones = thumb(pose.thumbFirst, local(f0, origin, pose.thumbTip));

  const world = (p) => place(f0, origin, p);
  const view = (p) => cam.project(world(p));
  const units = (r) => r * cam.units;
  const facing = (normal) => dot(unit(orient(f0, normal)), cam.toward);
  const capsule = (a, ra, b, rb) => ({ kind: 'capsule', a: view(a), ra: units(ra), b: view(b), rb: units(rb) });
  const bones = (f, from = 0, to = 3) => {
    const out = [];
    for (let i = from; i < to; i++) {
      const end = i === 2 ? add(f.joints[3], scale(f.dirs[2], -f.radii[3] * 0.9)) : f.joints[i + 1];
      out.push(capsule(f.joints[i], f.radii[i], end, f.radii[i + 1]));
    }
    return out;
  };

  // The back of the hand and the forearm: the bones of the palm, the knuckles, the end of the ulna,
  // the ball of the thumb, blended into one.
  const palm = [];
  for (const [name, f] of Object.entries(fingers)) {
    palm.push(capsule(WRIST[name], 10, f.joints[0], f.radii[0] + 0.6));
    palm.push({
      kind: 'circle',
      c: view(add(add(f.joints[0], scale(f.ups[0], f.radii[0] * 0.28)), scale(f.dirs[0], -1))),
      r: units(f.radii[0] * 0.98),
    });
  }
  palm.push({ kind: 'circle', c: view([1, 4, -11]), r: units(9.5) });
  palm.push(capsule([-240, 3, 0], 21, [-3, 0, 0], 15.5));
  palm.push(capsule([-3, 0, 0], 15.5, [8, 0, 0], 15));
  palm.push(capsule(thumbBones.joints[0], thumbBones.radii[0] + 1.5, thumbBones.joints[1], thumbBones.radii[1] + 0.4));
  palm.push(capsule([10, -4, 6], 12, thumbBones.joints[1], thumbBones.radii[1] * 0.8));

  const pieces = [{ name: 'palm', depth: cam.depth(world([40, 0, 0])), shapes: palm, blend: units(6) }];
  for (const [name, f] of Object.entries(fingers)) {
    const depth = cam.depth(world(f.joints[2]));
    if (pose.split?.includes(name)) {
      // Curled round something: its first bone in front of it, the rest behind.
      pieces.push({ name: `${name}-near`, depth: depth + 100, shapes: bones(f, 0, 1), blend: 0, finger: name, near: true });
      pieces.push({ name, depth, shapes: bones(f, 1), blend: units(2.2), finger: name, far: true });
    } else pieces.push({ name, depth, shapes: bones(f), blend: units(2.2), finger: name });
  }
  pieces.push({
    name: 'thumb',
    depth: cam.depth(world(thumbBones.joints[2])),
    shapes: bones(thumbBones, 1),
    blend: units(2.2),
    finger: 'thumb',
  });
  for (const piece of pieces) Object.assign(piece, outline(piece.shapes, { blend: piece.blend }));

  const all = { ...fingers, thumb: thumbBones };
  /** Lines drawn on a surface, broken where it turns away from the camera. */
  const drawOn = (surface, lines, step = 0.7, least = 0.1) => {
    const runs = [];
    for (const line of lines) {
      let run = [];
      for (let i = 0; i < line.length - 1; i++) {
        const [[a0, b0], [a1, b1]] = [line[i], line[i + 1]];
        const n = Math.max(1, Math.ceil(Math.hypot(a1 - a0, b1 - b0) / step));
        for (let k = i === 0 ? 0 : 1; k <= n; k++) {
          const { p, normal } = surface(a0 + ((a1 - a0) * k) / n, b0 + ((b1 - b0) * k) / n);
          if (facing(normal) < least) {
            if (run.length > 1) runs.push(run);
            run = [];
          } else run.push(view(p));
        }
      }
      if (run.length > 1) runs.push(run);
    }
    return runs
      .map(
        (run) =>
          `M${simplify(run, 0.12)
            .map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`)
            .join('L')}`,
      )
      .join('');
  };
  const dotsOn = (surface, dots) => {
    let d = '';
    for (const [a, b, size = 1] of dots) {
      const { p, normal } = surface(a, b);
      if (facing(normal) < 0.15) continue;
      const [x, y] = view(p);
      const r = units(1.05 * size);
      d += `M${(x - r).toFixed(1)} ${y.toFixed(1)}a${r.toFixed(2)} ${r.toFixed(2)} 0 1 0 ${(2 * r).toFixed(2)} 0a${r.toFixed(2)} ${r.toFixed(2)} 0 1 0 ${(-2 * r).toFixed(2)} 0`;
    }
    return d;
  };
  /** A band round a bone or the forearm, from a to a + width, on its visible side. */
  const band = (surface, a, width, reach) => {
    const front = [];
    for (let b = -reach; b <= reach; b += 0.5) {
      const { p, normal } = surface(a, b);
      if (facing(normal) > 0.02) front.push([b, view(p)]);
    }
    if (front.length < 4) return '';
    const back = front.map(([b]) => view(surface(a + width, b).p)).reverse();
    const ring = [
      ...simplify(
        front.map(([, q]) => q),
        0.1,
      ),
      ...simplify(back, 0.1),
    ];
    return `M${ring.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}Z`;
  };

  // Deq, creases, nails, a ring and a bangle, by piece.
  const marks = Object.fromEntries(pieces.map((p) => [p.name, { creases: '', deq: '', dots: '', nail: '', ring: '', bangle: '' }]));
  const into = (name, key, d) => {
    if (marks[name]) marks[name][key] += d;
  };
  for (const [name, f] of Object.entries(all)) {
    const far = pose.split?.includes(name) ? name : name;
    const near = pose.split?.includes(name) ? `${name}-near` : name;
    const middle = boneSurface(f, 1);
    const end = boneSurface(f, 2);
    const w1 = f.radii[1] * 0.75;
    const w2 = f.radii[2] * 0.6;
    const arc = (a, w) => [
      [a, -w],
      [a + 0.7, 0],
      [a, w],
    ];
    into(far, 'creases', drawOn(middle, [arc(0.6, w1), arc(2.8, w1 * 0.8)], 0.6, 0.15));
    into(far, 'creases', drawOn(end, [arc(0.8, w2)], 0.6, 0.15));
    const motif = pose.deq.fingers[name];
    if (motif) {
      const first = boneSurface(f, name === 'thumb' ? 1 : 0);
      const span = length(sub(f.joints[name === 'thumb' ? 2 : 1], f.joints[name === 'thumb' ? 1 : 0]));
      const a = span * (motif.at ?? 0.55);
      into(near, 'deq', drawOn(first, motif.lines(a), 0.5));
      into(near, 'dots', dotsOn(first, motif.dots(a)));
      if (motif.middle) {
        into(far, 'deq', drawOn(middle, motif.middle.lines ?? [], 0.5));
        into(far, 'dots', dotsOn(middle, motif.middle.dots ?? []));
      }
    }
    // The nail, henna-stained, on the back of the end bone where it faces the camera.
    const [dir, up] = [f.dirs[2], f.ups[2]];
    if (facing(up) > 0.12) {
      const side = unit(cross(dir, up));
      const r = f.radii[3];
      const long = name === 'thumb' ? 11 : 9.6;
      const centre = add(add(f.joints[3], scale(dir, -r * 0.9 - long * 0.45)), scale(up, r * 0.92));
      const outlinePoints = [];
      for (let i = 0; i < 14; i++) {
        const t = (2 * Math.PI * i) / 14;
        const along = Math.cos(t) * long * 0.5;
        const across = Math.sin(t) * r * 0.72;
        const curve = -((Math.abs(across) / r) ** 2) * r * 0.35;
        outlinePoints.push(view(add(add(add(centre, scale(dir, along * (along > 0 ? 1.15 : 1))), scale(side, across)), scale(up, curve))));
      }
      into(name, 'nail', spline(outlinePoints, true));
    }
  }
  if (pose.ring) {
    const f = fingers.ring;
    into(pose.split?.includes('ring') ? 'ring-near' : 'ring', 'ring', band(boneSurface(f, 0), pose.ring, 2.6, f.radii[0] * 1.6));
  }
  into('palm', 'deq', drawOn(backSurface, pose.deq.back.lines, 0.7));
  into('palm', 'dots', dotsOn(backSurface, pose.deq.back.dots));
  into('palm', 'deq', drawOn(armSurface, pose.deq.wrist.lines, 0.7));
  into('palm', 'dots', dotsOn(armSurface, pose.deq.wrist.dots));
  if (pose.bangle) into('palm', 'bangle', band(armSurface, pose.bangle, 4.5, 26));

  pieces.sort((a, b) => a.depth - b.depth);
  // The forearm fades out from the wrist toward the elbow.
  const fade = { from: view([-20, 0, 0]), to: view([-150, 0, 0]) };
  return { pieces, marks, fade, world, view, fingers, thumb: thumbBones };
}
