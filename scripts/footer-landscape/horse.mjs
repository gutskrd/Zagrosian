// The galloping horse of the footer's landscape, made from the animation in
// src/assets/landscape/horse.gif.
//
// The animation has nine poses, each shown twice. In between each pose and the next, four more
// are drawn, so the horse gallops at 60 frames a second: each pose is cut into its body, mane,
// tail and four legs; their bones move on smooth curves through the poses (Catmull-Rom splines,
// so nothing changes direction with a jolt at a pose); every part is warped to where its bones
// are in between (Beier and Neely's field morphing), from the pose before and the pose after; and
// the two are blended as distance fields, so outlines stay crisp. The horse's breath, puffing from
// its nostrils once a stride as in the animation, is drawn as smoke of its own. The legs' joints are marked in
// horse-legs.json. The body and head follow each pose's torso and head, found by matching their
// outlines against one pose.
//
// Before all that, each pose is cleaned: only what lies on or beside the silhouette is kept, which
// drops the breath at the nose and stray specks, and its hard edges are smoothed.
import { readFileSync } from 'node:fs';
import sharp from 'sharp';

/** How far the ground moves under the horse from one pose to the next, in the animation's pixels,
    measured from its planted hooves. */
const POSE_STRIDE = 77.5;

const LEGS = JSON.parse(readFileSync(new URL('./horse-legs.json', import.meta.url)));
const LEG_NAMES = ['HX', 'HY', 'FZ', 'FW'];
const PARTS = ['body', 'mane', 'tail', ...LEG_NAMES];
/** Pixels of the working image to one pixel of the animation. */
const R = 2;
/** The pose the others' torsos and heads are matched against, and, in its pixels (cropped to the
    horse), the outlines matched, the body's bones, and where the tail leaves it. */
const REFERENCE = 4;
const REGIONS = {
  torso: [
    [150, 85],
    [185, 76],
    [280, 70],
    [330, 92],
    [352, 120],
    [345, 150],
    [290, 152],
    [200, 150],
    [160, 140],
    [145, 110],
  ],
  head: [
    [372, 28],
    [412, 24],
    [443, 55],
    [443, 100],
    [405, 100],
    [380, 88],
    [362, 60],
  ],
};
const TORSO = {
  back: [
    [185, 82],
    [285, 76],
  ],
  belly: [
    [205, 148],
    [300, 150],
  ],
  chest: [
    [340, 105],
    [342, 148],
  ],
  rump: [
    [160, 88],
    [162, 135],
  ],
  withers: [290, 74],
  shoulder: [345, 110],
  dock: [160, 90],
};
const HEAD = {
  top: [
    [393, 33],
    [440, 76],
  ],
  jaw: [
    [395, 85],
    [437, 90],
  ],
  poll: [393, 33],
  throat: [388, 82],
};
/** How far round each part's bones to warp it, in pixels of the animation. */
const MARGIN = { body: 60, mane: 70, tail: 90, HX: 24, HY: 24, FZ: 24, FW: 24 };

// ---- geometry --------------------------------------------------------------------------------

/** A rigid motion: turned by `th` about `c`, then moved by (tx, ty). */
const move = (T, [x, y]) => {
  const [cs, sn] = [Math.cos(T.th), Math.sin(T.th)];
  return [T.c[0] + (x - T.c[0]) * cs - (y - T.c[1]) * sn + T.tx, T.c[1] + (x - T.c[0]) * sn + (y - T.c[1]) * cs + T.ty];
};
const STILL = { c: [0, 0], th: 0, tx: 0, ty: 0 };
/** A Catmull-Rom spline through four values, between the second (t = 0) and the third (t = 1). */
const curve = (p0, p1, p2, p3, t) =>
  0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t * t * t);
/** A rigid motion in between four, on a spline: about the same centre, turned and moved. */
const motionCurve = (ms, c, t) => ({
  c,
  th: curve(...ms.map((m) => m.th), t),
  tx: curve(...ms.map((m) => m.tx), t),
  ty: curve(...ms.map((m) => m.ty), t),
});
/** A chain of joints in between four poses of it, on splines: its root moved, each bone turned and
    stretched. */
function chainCurve(chains, t) {
  const out = [[0, 1].map((k) => curve(...chains.map((c) => c[0][k]), t))];
  for (let i = 1; i < chains[1].length; i++) {
    const angles = chains.map((c) => Math.atan2(c[i][1] - c[i - 1][1], c[i][0] - c[i - 1][0]));
    const turns = angles.map((a) => a + 2 * Math.PI * Math.round((angles[1] - a) / (2 * Math.PI)));
    const angle = curve(...turns, t);
    const length = curve(...chains.map((c) => Math.hypot(c[i][0] - c[i - 1][0], c[i][1] - c[i - 1][1])), t);
    out.push([out[i - 1][0] + Math.cos(angle) * length, out[i - 1][1] + Math.sin(angle) * length]);
  }
  return out;
}
const segmentDistance = ([px, py], [[ax, ay], [bx, by]]) => {
  const [dx, dy] = [bx - ax, by - ay];
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(px - ax - dx * t, py - ay - dy * t);
};
const inside = ([x, y], poly) => {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [[xi, yi], [xj, yj]] = [poly[i], poly[j]];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
};
const around = (lines, margin) => {
  const pts = lines.flat();
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  return [Math.min(...xs) - margin, Math.min(...ys) - margin, Math.max(...xs) + margin, Math.max(...ys) + margin];
};

// ---- distance fields -------------------------------------------------------------------------

/** Squared distances along a line of values to the nearest zero (Felzenszwalb and Huttenlocher). */
function distances(f, n) {
  const d = new Float64Array(n);
  const v = new Int32Array(n);
  const z = new Float64Array(n + 1);
  const meet = (q, r) => (f[q] + q * q - (f[r] + r * r)) / (2 * q - 2 * r);
  let k = 0;
  z[0] = -Infinity;
  z[1] = Infinity;
  for (let q = 1; q < n; q++) {
    let s = meet(q, v[k]);
    while (s <= z[k] && k > 0) s = meet(q, v[--k]);
    v[++k] = q;
    z[k] = s;
    z[k + 1] = Infinity;
  }
  k = 0;
  for (let q = 0; q < n; q++) {
    while (z[k + 1] < q) k++;
    d[q] = (q - v[k]) ** 2 + f[v[k]];
  }
  return d;
}
/** Distance from every pixel to the nearest set pixel of `mask`. */
function distanceTo(mask, w, h) {
  const out = Float64Array.from(mask, (m) => (m ? 0 : 1e20));
  const column = new Float64Array(h);
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) column[y] = out[y * w + x];
    distances(column, h).forEach((d, y) => (out[y * w + x] = d));
  }
  for (let y = 0; y < h; y++) distances(out.slice(y * w, (y + 1) * w), w).forEach((d, x) => (out[y * w + x] = d));
  return out.map(Math.sqrt);
}

// ---- the gallop ------------------------------------------------------------------------------

/**
 * The gallop as a grid of frames, `between` in between each pose and the next, from the pose
 * `first`, `fps` a second: an image (WebP, the silhouette as alpha), how many frames, columns and
 * rows, the size of each frame in pixels of the animation, where the ground is in it, how long each
 * frame shows, how far the ground moves under the horse in one stride, and the breath: its frames
 * on the same grid, and the box they fill (x, y, width and height in pixels of the frame).
 */
export async function gallop(file, { first = 0, between = 4, columns = 5, fps = 60 } = {}) {
  const meta = await sharp(file, { animated: true }).metadata();
  const [GW, GH, pages] = [meta.width, meta.pageHeight, meta.pages];
  const { data: gif } = await sharp(file, { animated: true })
    .flatten({ background: '#ffffff' })
    .greyscale()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const page = (k) => gif.subarray(k * GW * GH, (k + 1) * GW * GH);

  // The distinct poses, and the box the horse fills in all of them (the left edge carries a stray
  // pixel, so it's skipped).
  const differ = (a, b) => a.reduce((count, v, i) => count + (Math.abs(v - b[i]) > 40 ? 1 : 0), 0);
  const order = [];
  for (let k = 0; k < pages; k++) if (!order.length || differ(page(k), page(order[order.length - 1])) > 50) order.push(k);
  const n = order.length;
  let [x0, y0, x1, y1] = [GW, GH, 0, 0];
  for (const k of order)
    for (let y = 0; y < GH; y++)
      for (let x = 5; x < GW; x++)
        if (page(k)[y * GW + x] < 128) [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)];
  const ground = y1 + 1 - (y0 - 4);
  [x0, y0, x1, y1] = [x0 - 4, y0 - 4, x1 + 4, y1 + 2];
  const [W, H] = [x1 - x0 + 1, y1 - y0 + 1];
  const [W2, H2] = [W * R, H * R];

  // Each pose, cleaned and smoothed four times larger: blurred by half a pixel, then a soft
  // threshold that keeps half tones.
  const S = 4;
  const curve = Buffer.alloc(256);
  for (let i = 0; i < 256; i++) {
    const t = Math.max(0, Math.min(1, (i / 255 - 0.2) / 0.6));
    curve[i] = Math.round(255 * t * t * (3 - 2 * t));
  }
  const smooth = [];
  const silhouettes = [];
  for (const k of order) {
    const px = page(k);
    const ink = Buffer.alloc(W * H);
    const solid = new Uint8Array(W * H);
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        ink[y * W + x] = 255 - px[(y + y0) * GW + x + x0];
        solid[y * W + x] = ink[y * W + x] > 127 ? 1 : 0;
      }
    const kept = Buffer.alloc(W * H);
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        let near = false;
        for (let dy = -2; dy <= 2 && !near; dy++)
          for (let dx = -2; dx <= 2 && !near; dx++)
            near = solid[Math.min(H - 1, Math.max(0, y + dy)) * W + Math.min(W - 1, Math.max(0, x + dx))] === 1;
        kept[y * W + x] = near ? ink[y * W + x] : 0;
      }
    const big = await sharp(kept, { raw: { width: W, height: H, channels: 1 } })
      .resize(W * S, H * S, { kernel: 'lanczos3' })
      .blur(0.6 * S)
      .toColourspace('b-w')
      .raw()
      .toBuffer();
    for (let i = 0; i < big.length; i++) big[i] = curve[big[i]];
    smooth.push(big);
    silhouettes.push(
      Uint8Array.from({ length: W * H }, (_, i) => (big[(Math.floor(i / W) * S + S / 2) * W * S + (i % W) * S + S / 2] >= 128 ? 1 : 0)),
    );
  }

  // Signed distance to a 4x shape (pixels of the animation, negative inside), at R times.
  const field = (big) => {
    const [w, h] = [W * S, H * S];
    const shape = Uint8Array.from(big, (v) => (v >= 128 ? 1 : 0));
    const outside = distanceTo(shape, w, h);
    const within = distanceTo(
      shape.map((v) => 1 - v),
      w,
      h,
    );
    const f = S / R;
    const out = new Float32Array(W2 * H2);
    for (let y = 0; y < H2; y++)
      for (let x = 0; x < W2; x++) {
        let s = 0;
        for (let yy = 0; yy < f; yy++)
          for (let xx = 0; xx < f; xx++) {
            const i = (y * f + yy) * w + x * f + xx;
            s += outside[i] > 0 ? outside[i] - 0.5 : 0.5 - within[i];
          }
        out[y * W2 + x] = s / (f * f * S);
      }
    return out;
  };

  // Each pose's torso and head: the reference's outlines, turned and moved to fit its outline best.
  const edge = (sil) => {
    const pts = [];
    for (let y = 1; y < H - 1; y++)
      for (let x = 1; x < W - 1; x++)
        if (sil[y * W + x] && (!sil[y * W + x - 1] || !sil[y * W + x + 1] || !sil[(y - 1) * W + x] || !sil[(y + 1) * W + x]))
          pts.push([x, y]);
    return pts;
  };
  const fit = (points, away) => {
    const c = points.reduce((a, p) => [a[0] + p[0] / points.length, a[1] + p[1] / points.length], [0, 0]);
    const cost = (degrees, tx, ty) => {
      const T = { c, th: (degrees * Math.PI) / 180, tx, ty };
      let s = 0;
      for (const p of points) {
        const [x, y] = move(T, p).map(Math.round);
        s += x < 0 || y < 0 || x >= W || y >= H ? 30 : Math.min(30, away[y * W + x]);
      }
      return s;
    };
    let best = [Infinity, 0, 0, 0];
    const search = (range, turn, shift) => {
      const [, d0, tx0, ty0] = best;
      for (let d = d0 - range[0]; d <= d0 + range[0]; d += turn)
        for (let tx = tx0 - range[1]; tx <= tx0 + range[1]; tx += shift)
          for (let ty = ty0 - range[1]; ty <= ty0 + range[1]; ty += shift) {
            const s = cost(d, tx, ty);
            if (s < best[0]) best = [s, d, tx, ty];
          }
    };
    search([12, 40], 1.5, 2);
    search([2, 4], 0.5, 1);
    search([0.8, 2], 0.2, 0.5);
    search([0.32, 1], 0.08, 0.25);
    return { c, th: (best[1] * Math.PI) / 180, tx: best[2], ty: best[3] };
  };
  const reference = edge(silhouettes[REFERENCE]);
  const motions = silhouettes.map((sil, k) => {
    if (k === REFERENCE) return { torso: STILL, head: STILL };
    const outline = new Uint8Array(W * H);
    for (const [x, y] of edge(sil)) outline[y * W + x] = 1;
    const away = distanceTo(outline, W, H);
    return Object.fromEntries(
      Object.entries(REGIONS).map(([part, poly]) => [
        part,
        fit(
          reference.filter((p) => inside(p, poly)),
          away,
        ),
      ]),
    );
  });

  // The tail of each pose: where it leaves the body, a point halfway along it, and its tip.
  const tails = silhouettes.map((sil, k) => {
    const root = move(motions[k].torso, TORSO.dock);
    const middle = (from, to) => {
      let [sx, sy, m] = [0, 0, 0];
      for (let x = from; x <= to; x++) for (let y = 40; y < 170; y++) if (sil[y * W + x]) [sx, sy, m] = [sx + x, sy + y, m + 1];
      return m ? [sx / m, sy / m] : null;
    };
    let tip = null;
    for (let x = 0; x < 150 && !tip; x++) tip = middle(x, x);
    const half = Math.round((tip[0] + root[0]) / 2);
    return [root, middle(half - 3, half + 3), tip];
  });

  /** Each part's bones, at t of the way from pose k to the next, on splines through the poses
      either side. */
  const neighbours = (k) => [-1, 0, 1, 2].map((d) => (k + d + n) % n);
  const centres = Object.fromEntries(['torso', 'head'].map((part) => [part, motions.find((m) => m[part] !== STILL)[part].c]));
  const motionAt = (part, k, t) =>
    motionCurve(
      neighbours(k).map((j) => motions[j][part]),
      centres[part],
      t,
    );
  const bones = (k, t) => {
    const torso = (p) => move(motionAt('torso', k, t), p);
    const head = (p) => move(motionAt('head', k, t), p);
    const back = TORSO.back.map(torso);
    const rump = TORSO.rump.map(torso);
    const top = HEAD.top.map(head);
    const crest = [torso(TORSO.withers), head(HEAD.poll)];
    const tail = chainCurve(
      neighbours(k).map((j) => tails[j]),
      t,
    );
    const legs = LEG_NAMES.map((name) => {
      const c = chainCurve(
        neighbours(k).map((j) => LEGS[name][j]),
        t,
      );
      return [name, [c.slice(0, 2), c.slice(1, 3), c.slice(2, 4)]];
    });
    return {
      body: [
        back,
        TORSO.belly.map(torso),
        TORSO.chest.map(torso),
        rump,
        top,
        HEAD.jaw.map(head),
        crest,
        [torso(TORSO.shoulder), head(HEAD.throat)],
      ],
      mane: [crest, top, back],
      tail: [tail.slice(0, 2), tail.slice(1, 3), rump],
      ...Object.fromEntries(legs),
    };
  };
  const keys = order.map((_, k) => bones(k, 0));

  // Which part each pixel of a pose belongs to. Below the body's underside: the nearest leg. Behind
  // the dock, above the legs: the tail. Above the crest, clear of the neck: the mane.
  const label = (k) => {
    const sil = silhouettes[k];
    const B = keys[k];
    const [belly, rump, chest] = [B.body[1], B.body[3][1], B.body[2][1]];
    const under = [[-50, rump[1]], rump, belly[0], belly[1], chest, [W + 50, chest[1]]];
    const underY = (x) => {
      for (let i = 0; i < under.length - 1; i++) {
        const [p, q] = [under[i], under[i + 1]];
        if (x >= p[0] && x <= q[0]) return p[1] + ((q[1] - p[1]) * (x - p[0])) / (q[0] - p[0] || 1);
      }
      return chest[1];
    };
    const [withers, poll] = B.mane[0];
    const crestY = (x) => withers[1] + ((poll[1] - withers[1]) * (x - withers[0])) / (poll[0] - withers[0]);
    const dock = B.tail[0][0];
    const out = new Int8Array(W * H).fill(-1);
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        if (!sil[y * W + x]) continue;
        let part = 'body';
        if (y > underY(x) + 1) {
          let best = Infinity;
          for (const name of LEG_NAMES)
            for (const bone of B[name]) {
              const d = segmentDistance([x, y], bone);
              if (d < best) [best, part] = [d, name];
            }
        } else if (x < dock[0] - 4 && (x < dock[0] - 25 || y < dock[1] + 8)) part = 'tail';
        else if (x > withers[0] - 45 && x < poll[0] - 8 && y < crestY(x) - 7) part = 'mane';
        out[y * W + x] = PARTS.indexOf(part);
      }
    return out;
  };

  // Each part's distance field: its pixels, grown 6 px into the rest of the horse so parts overlap
  // at their seams; the hair with its dithering closed, so its outline is clean.
  const fields = [];
  for (let k = 0; k < n; k++) {
    const labels = label(k);
    const own = {};
    for (const [index, name] of PARTS.entries()) {
      const grown = new Uint8Array(W * H);
      for (let y = 0; y < H; y++)
        for (let x = 0; x < W; x++) {
          if (labels[y * W + x] !== index) continue;
          for (let dy = -6; dy <= 6; dy++)
            for (let dx = -6; dx <= 6; dx++) {
              const [xx, yy] = [x + dx, y + dy];
              if (dx * dx + dy * dy <= 36 && xx >= 0 && yy >= 0 && xx < W && yy < H && labels[yy * W + xx] >= 0) grown[yy * W + xx] = 1;
            }
        }
      let part = Buffer.alloc(W * S * H * S);
      for (let y = 0; y < H * S; y++)
        for (let x = 0; x < W * S; x++) {
          const [gx, gy] = [Math.floor(x / S), Math.floor(y / S)];
          let ok = false;
          for (let dy = -1; dy <= 1 && !ok; dy++)
            for (let dx = -1; dx <= 1 && !ok; dx++) {
              const [xx, yy] = [gx + dx, gy + dy];
              ok = xx >= 0 && yy >= 0 && xx < W && yy < H && grown[yy * W + xx] === 1;
            }
          if (ok) part[y * W * S + x] = smooth[k][y * W * S + x];
        }
      if (name === 'mane' || name === 'tail') {
        part = await sharp(part, { raw: { width: W * S, height: H * S, channels: 1 } })
          .blur(1.4 * S)
          .toColourspace('b-w')
          .raw()
          .toBuffer();
        for (let i = 0; i < part.length; i++) part[i] = part[i] > 90 ? 255 : 0;
      }
      own[name] = field(part);
    }
    fields.push(own);
  }

  // Beier and Neely: for each point of the frame with bones `to`, where it comes from in the pose
  // with bones `from`, and the field there. Only within `box` (pixels of the animation).
  const warp = (values, from, to, box) => {
    const out = new Float32Array(W2 * H2).fill(20);
    const lines = to.map(([P, Q], i) => {
      const [Ps, Qs] = from[i];
      const d = [Q[0] - P[0], Q[1] - P[1]];
      const ds = [Qs[0] - Ps[0], Qs[1] - Ps[1]];
      const length = Math.hypot(...d) || 1e-6;
      return { P, d, length, Ps, ds, lengthS: Math.hypot(...ds) || 1e-6, strength: Math.sqrt(length) };
    });
    const [bx0, by0, bx1, by1] = box.map((v, i) => Math.max(0, Math.min(i % 2 ? H2 - 1 : W2 - 1, Math.round(v * R))));
    const at = (i, j) => (i < 0 || j < 0 || i >= W2 || j >= H2 ? 20 : values[j * W2 + i]);
    for (let y = by0; y <= by1; y++)
      for (let x = bx0; x <= bx1; x++) {
        const [X, Y] = [x / R, y / R];
        let [sx, sy, sw] = [0, 0, 0];
        for (const l of lines) {
          const [vx, vy] = [X - l.P[0], Y - l.P[1]];
          const u = (vx * l.d[0] + vy * l.d[1]) / (l.length * l.length);
          const v = (vx * -l.d[1] + vy * l.d[0]) / l.length;
          const xs = l.Ps[0] + u * l.ds[0] + (v * -l.ds[1]) / l.lengthS;
          const ys = l.Ps[1] + u * l.ds[1] + (v * l.ds[0]) / l.lengthS;
          const dist = u < 0 ? Math.hypot(vx, vy) : u > 1 ? Math.hypot(vx - l.d[0], vy - l.d[1]) : Math.abs(v);
          const weight = (l.strength / (1 + dist)) ** 2;
          sx += (xs - X) * weight;
          sy += (ys - Y) * weight;
          sw += weight;
        }
        const [px, py] = [(X + sx / sw) * R, (Y + sy / sw) * R];
        const [i0, j0] = [Math.floor(px), Math.floor(py)];
        const [fx, fy] = [px - i0, py - j0];
        out[y * W2 + x] =
          (at(i0, j0) * (1 - fx) + at(i0 + 1, j0) * fx) * (1 - fy) + (at(i0, j0 + 1) * (1 - fx) + at(i0 + 1, j0 + 1) * fx) * fy;
      }
    return out;
  };

  // Specks cut off from the horse in between poses: pieces of fewer than 80 pixels, cleared.
  const clean = (a) => {
    const seen = new Uint8Array(W * H);
    const neighbours = (j, visit) => {
      const [x, y] = [j % W, Math.floor(j / W)];
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const [xx, yy] = [x + dx, y + dy];
          if (xx >= 0 && yy >= 0 && xx < W && yy < H) visit(yy * W + xx);
        }
    };
    for (let i = 0; i < a.length; i++) {
      if (a[i] < 60 || seen[i]) continue;
      const [stack, piece] = [[i], []];
      seen[i] = 1;
      while (stack.length) {
        const j = stack.pop();
        piece.push(j);
        neighbours(j, (q) => {
          if (a[q] >= 60 && !seen[q]) {
            seen[q] = 1;
            stack.push(q);
          }
        });
      }
      if (piece.length < 80) for (const j of piece) neighbours(j, (q) => (a[q] < 60 || q === j) && (a[q] = 0));
    }
  };

  const steps = between + 1;
  const frames = [];
  for (let s = 0; s < n * steps; s++) {
    const k = (first + Math.floor(s / steps)) % n;
    const next = (k + 1) % n;
    const t = (s % steps) / steps;
    const mid = t === 0 ? keys[k] : bones(k, t);
    const union = new Float32Array(W2 * H2).fill(20);
    for (const name of PARTS) {
      let values = fields[k][name];
      if (t > 0) {
        const box = around([...keys[k][name], ...keys[next][name], ...mid[name]], MARGIN[name]);
        const a = warp(fields[k][name], keys[k][name], mid[name], box);
        const b = warp(fields[next][name], keys[next][name], mid[name], box);
        values = a.map((v, i) => v * (1 - t) + b[i] * t);
      }
      for (let i = 0; i < union.length; i++) union[i] = Math.min(union[i], values[i]);
    }
    // One pixel of soft edge, then down to the animation's own size.
    const cover = Buffer.alloc(W2 * H2);
    for (let i = 0; i < union.length; i++) cover[i] = Math.round(255 * Math.max(0, Math.min(1, 0.5 - union[i] * R * 0.5)));
    const frame = await sharp(cover, { raw: { width: W2, height: H2, channels: 1 } })
      .resize(W, H, { kernel: 'lanczos3' })
      .toColourspace('b-w')
      .raw()
      .toBuffer();
    if (t > 0) clean(frame);
    frames.push(frame);
  }

  // The breath: from the nostrils, just behind the tip of the muzzle in the reference pose, puffs
  // stream forward along the head, slow and swell, break off into a round cloud ahead and fade,
  // once a stride, from the fifth pose to the first, as in the animation. Each puff is soft smoke
  // whose texture travels with it.
  const posed = silhouettes[REFERENCE];
  let tip = [0, 0];
  for (let y = 30; y < 110; y++) for (let x = 0; x < W; x++) if (posed[y * W + x] && x > tip[0]) tip = [x, y];
  let [sumY, count] = [0, 0];
  for (let y = 30; y < 110; y++) for (let x = tip[0] - 2; x <= tip[0]; x++) if (posed[y * W + x]) [sumY, count] = [sumY + y, count + 1];
  const nostril = [tip[0] - 3, sumY / count];
  const headAt = (phase) => motionAt('head', Math.floor(phase) % n, phase - Math.floor(phase));
  const BREATH = { from: 3.9, to: 6.3, every: 0.04, speed: 120, drag: 2.4, drift: [12, -4], life: 2.7 };
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const puffs = [];
  for (let te = BREATH.from; te < BREATH.to; te += BREATH.every) {
    const head = headAt(te);
    const strength = Math.sin((Math.PI * (te - BREATH.from)) / (BREATH.to - BREATH.from)) ** 0.7;
    const turn = head.th + 0.27 + (rand() - 0.5) * 0.35;
    const speed = BREATH.speed * strength * (0.8 + 0.4 * rand());
    puffs.push({ born: te, at: move(head, nostril), velocity: [Math.cos(turn) * speed, Math.sin(turn) * speed], grain: rand() * 100 });
  }
  const state = (puff, phase) => {
    const age = (((phase - puff.born) % n) + n) % n;
    if (age > BREATH.life) return null;
    const glide = (1 - Math.exp(-BREATH.drag * age)) / BREATH.drag;
    return {
      x: puff.at[0] + puff.velocity[0] * glide + BREATH.drift[0] * age,
      y: puff.at[1] + puff.velocity[1] * glide + BREATH.drift[1] * age,
      r: 1.8 + 9 * (1 - Math.exp(-1.1 * age)) + 5 * age,
      weight: 0.1 * Math.min(1, age / 0.1) * (1 - Math.max(0, Math.min(1, (age - 1.2) / 1.5))),
      grain: puff.grain,
    };
  };
  const phases = frames.map((_, s) => (first + s / steps) % n);
  // The box the breath stays in, in pixels of the animation.
  let [bx0, by0, bx1, by1] = [nostril[0] - 6, nostril[1] - 6, nostril[0] + 6, nostril[1] + 6];
  for (const phase of phases)
    for (const puff of puffs) {
      const p = state(puff, phase);
      if (p)
        [bx0, by0, bx1, by1] = [
          Math.min(bx0, p.x - 2 * p.r),
          Math.min(by0, p.y - 2 * p.r),
          Math.max(bx1, p.x + 2 * p.r),
          Math.max(by1, p.y + 2 * p.r),
        ];
    }
  const [BX, BY] = [Math.floor(bx0), Math.floor(by0)];
  const [BW, BH] = [Math.ceil(bx1) - BX, Math.ceil(by1) - BY];
  const grain = (x, y) => {
    const [i, j] = [Math.floor(x), Math.floor(y)];
    const [fx, fy] = [x - i, y - j];
    const h = (a, b) => {
      const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
      return v - Math.floor(v);
    };
    const [u, v] = [fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)];
    return (
      h(i, j) + (h(i + 1, j) - h(i, j)) * u + (h(i, j + 1) - h(i, j)) * v + (h(i, j) - h(i + 1, j) - h(i, j + 1) + h(i + 1, j + 1)) * u * v
    );
  };
  const breaths = [];
  for (const phase of phases) {
    const alive = puffs.map((puff) => state(puff, phase)).filter(Boolean);
    const big = Buffer.alloc(BW * 2 * BH * 2);
    for (let y = 0; y < BH * 2; y++)
      for (let x = 0; x < BW * 2; x++) {
        const [px, py] = [BX + (x + 0.5) / 2, BY + (y + 0.5) / 2];
        let density = 0;
        for (const p of alive) {
          const d2 = (px - p.x) ** 2 + (py - p.y) ** 2;
          if (d2 > 9 * p.r * p.r) continue;
          const texture =
            0.15 + 1.1 * grain((px - p.x) / 5 + p.grain, (py - p.y) / 5) + 0.5 * grain((px - p.x) / 2.2 + p.grain, (py - p.y) / 2.2);
          density += p.weight * Math.exp(-d2 / (2 * (p.r / 1.5) ** 2)) * texture;
        }
        big[y * BW * 2 + x] = Math.round(255 * Math.min(0.85, 1 - Math.exp(-2.2 * density)));
      }
    breaths.push(
      await sharp(big, { raw: { width: BW * 2, height: BH * 2, channels: 1 } })
        .resize(BW, BH, { kernel: 'lanczos3' })
        .toColourspace('b-w')
        .raw()
        .toBuffer(),
    );
  }

  // A grid of frames, black with the silhouette as alpha in 16 steps, which compresses well.
  const rows = Math.ceil(frames.length / columns);
  const rgba = Buffer.alloc(W * columns * H * rows * 4);
  frames.forEach((alpha, f) => {
    const [cx, cy] = [(f % columns) * W, Math.floor(f / columns) * H];
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) rgba[((cy + y) * W * columns + cx + x) * 4 + 3] = Math.round((alpha[y * W + x] / 255) * 15) * 17;
  });
  const image = await sharp(rgba, { raw: { width: W * columns, height: H * rows, channels: 4 } })
    .webp({ lossless: true, effort: 6 })
    .toBuffer();
  // The breath's frames on the same grid, in full half tones: soft smoke bands in steps.
  const smoke = Buffer.alloc(BW * columns * BH * rows * 4);
  breaths.forEach((alpha, f) => {
    const [cx, cy] = [(f % columns) * BW, Math.floor(f / columns) * BH];
    for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) smoke[((cy + y) * BW * columns + cx + x) * 4 + 3] = alpha[y * BW + x];
  });
  const breath = await sharp(smoke, { raw: { width: BW * columns, height: BH * rows, channels: 4 } })
    .webp({ lossless: true, effort: 6 })
    .toBuffer();
  const seconds = 1 / fps;
  return {
    image,
    frames: frames.length,
    columns,
    rows,
    size: [W, H],
    ground,
    seconds,
    stride: n * POSE_STRIDE,
    breath: { image: breath, box: [BX, BY, BW, BH] },
  };
}
