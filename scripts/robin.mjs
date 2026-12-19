// The robin that stands on the I of the Zagrosian wordmark (scripts/logo.mjs draws the wordmark and
// places the bird). This file only holds the drawing.
//
// The bird is drawn in a box 400 units wide, facing right: a round body with no neck, flat warm
// colours that do not quite reach the line, and a thick black line that is left open in places. Its
// back runs straight up from the tail to the crown. It stands with both feet level, either side of
// x = 234.5 on the line y = 318.6, and is 303 units long from the tip of its tail to its breast.
//
// Every contour is plotted as a list of points, written 'x y' and separated by commas. A third
// number is a corner mark (1) in a closed shape, and the width of the stroke there in a brush line.
//
// There are two drawings. The full one is for sizes where the bird is some 70 px wide or more. The
// small one leaves out the line, the soft tones and the small marks, and stands on thicker legs: it
// is what still reads when the bird is a few millimetres wide, as in the site's header.

/** Where the bird stands, and how long it is, in its own units. */
export const PERCH = [234.5, 318.6];
export const LENGTH = 303;

const COLOURS = {
  back: '#e2a089',
  shade: '#cf8068',
  feather: '#96301a',
  featherPale: '#d98a70',
  orange: '#fea45c',
  orangeSoft: '#fec697',
  orangeDeep: '#fd9648',
  rim: '#f2811e',
  orangeMark: '#f58f4c',
  cheek: '#ff7c48',
  cheekDot: '#e95518',
  hair: '#e58f76',
  tuft: '#fdc9a8',
  bellyTop: '#f7c7bc',
  belly: '#fff6f0',
  bellySmall: '#f8d9cc',
  tail: '#d6957f',
  foot: '#96402c',
  line: '#141414',
  glint: '#ffffff',
};

const points = (text) => text.split(',').map((point) => point.trim().split(/\s+/).map(Number));
const n = (value) => String(Math.round(value * 10) / 10);

/** A closed contour through points that are passed smoothly, or turned at where marked as corners. */
function shape(text) {
  const list = points(text);
  const count = list.length;
  const towards = (from, to) => {
    const length = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1;
    return [(to[0] - from[0]) / length, (to[1] - from[1]) / length];
  };
  let d = `M${list[0][0]} ${list[0][1]}`;
  for (let i = 0; i < count; i++) {
    const [from, to] = [list[i], list[(i + 1) % count]];
    const reach = Math.hypot(to[0] - from[0], to[1] - from[1]) / 3;
    // A corner leaves straight for the next point; a smooth point runs parallel to its neighbours.
    const leave = from[2] ? towards(from, to) : towards(list[(i + count - 1) % count], to);
    const arrive = to[2] ? towards(from, to) : towards(from, list[(i + 2) % count]);
    d += `C${n(from[0] + leave[0] * reach)} ${n(from[1] + leave[1] * reach)} ${n(to[0] - arrive[0] * reach)} ${n(to[1] - arrive[1] * reach)} ${to[0]} ${to[1]}`;
  }
  return `${d}Z`;
}

/** A smooth open line through points. */
function line(list) {
  let d = `M${n(list[0][0])} ${n(list[0][1])}`;
  for (let i = 0; i < list.length - 1; i++) {
    const [before, from, to, after] = [list[Math.max(0, i - 1)], list[i], list[i + 1], list[Math.min(list.length - 1, i + 2)]];
    d += `C${n(from[0] + (to[0] - before[0]) / 6)} ${n(from[1] + (to[1] - before[1]) / 6)} ${n(to[0] - (after[0] - from[0]) / 6)} ${n(to[1] - (after[1] - from[1]) / 6)} ${n(to[0])} ${n(to[1])}`;
  }
  return d;
}

/** A stroke of one width with round ends, as a pen leaves it. */
const pen = (text, width, colour) =>
  `<path d="${line(typeof text === 'string' ? points(text) : text)}" fill="none" stroke="${colour}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;

/** The outline of a stroke that swells and thins along a smooth line through points 'x y width'. */
function brush(list) {
  const last = list.length - 1;
  const at = (i, t) => {
    const [a, b, c, d] = [list[Math.max(0, i - 1)], list[i], list[Math.min(last, i + 1)], list[Math.min(last, i + 2)]];
    return [0, 1, 2].map(
      (k) =>
        0.5 *
        (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t),
    );
  };
  const middle = [];
  for (let i = 0; i < last; i++) for (let step = 0; step < 12; step++) middle.push(at(i, step / 12));
  middle.push(list[last]);
  const [left, right] = [[], []];
  middle.forEach(([x, y, width], i) => {
    const [from, to] = [middle[Math.max(0, i - 1)], middle[Math.min(middle.length - 1, i + 1)]];
    const length = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1;
    const across = [(-(to[1] - from[1]) / length) * (width / 2), ((to[0] - from[0]) / length) * (width / 2)];
    left.push([x + across[0], y + across[1]]);
    right.push([x - across[0], y - across[1]]);
  });
  return `M${[...left, ...right.reverse()].map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}Z`;
}

/** An inked stroke: a brush line with round ends. */
function inked(text, colour) {
  const list = points(text);
  const [first, last] = [list[0], list[list.length - 1]];
  const end = ([x, y, width]) => `<circle cx="${x}" cy="${y}" r="${width / 2}" fill="${colour}"/>`;
  return `<path d="${brush(list)}" fill="${colour}"/>${end(first)}${end(last)}`;
}

/** A few short dashes side by side around a point, each lying at `angle` degrees: feather texture. */
function hatch([x, y], count, length, angle, gap, width, colour) {
  const [dx, dy] = [Math.cos((angle * Math.PI) / 180), Math.sin((angle * Math.PI) / 180)];
  let marks = '';
  for (let i = 0; i < count; i++) {
    const offset = (i - (count - 1) / 2) * gap;
    const [cx, cy] = [x - dy * offset, y + dx * offset];
    // The dashes at the sides of a group are a little shorter than the one in its middle.
    const half = (length * (1 - 0.16 * Math.abs(i - (count - 1) / 2))) / 2;
    marks += pen(
      [
        [cx - dx * half, cy - dy * half],
        [cx + dx * half, cy + dy * half],
      ],
      width,
      colour,
    );
  }
  return marks;
}

// The body is a puffed-up ball: the back runs straight up from the tail to the crown, and the
// profile runs from the forehead past the beak and a slight throat into the pushed-out breast.
const BODY =
  '122 190 1, 150 164, 180 137, 206 114, 232 96, 258 86, 280 86, 297 95, 307 110, 312 128, 318 146, 329 166, 337 188, 339 212, 329 240, 308 266, 274 285, 234 292, 194 286, 160 270, 136 244, 124 216';
const TAIL = '132 184 1, 92 184, 56 185, 39 189, 36 196, 41 202, 58 203, 98 206, 134 220 1';
// The tip of the folded wing, which pokes a little past the body.
const WING_TIP = '174 251 1, 149 266.5, 141.5 268.5, 138 262, 148 248 1';
// The beak is one short club, thick at its root and tipped up, with a small hook that runs down the
// front of the face.
const BEAK = '298 100 1, 307 97, 317 93.5, 324 92, 328.5 93.5, 328.5 97.5, 324 101, 316 106, 307 112 1';
const BEAK_HOOK = '304 107 6, 307.5 116 5, 310 125 1.8';
// The orange face and breast. Its top edge leaves a cap of the back's colour, its rear edge runs
// down behind the cheek to the shoulder, and rounded lobes of feathers hang from its lower edge.
const FACE =
  '352 88 1, 300 96 1, 291 99, 282 103, 273 102, 265.5 105, 262 113, 262 124, 263 136, 259 148, 256 160, 254 172, 255 186, 252 199 1, 262 214, 272 203 1, 285 219, 297 206 1, 310 217, 321 203 1, 330 211, 337 198 1, 352 198 1';
// Everything under the lower edge of the wing is belly.
const BELLY = '252 170 1, 255 186, 251 203, 240 217, 224 227, 207 233.5, 198 238, 149 266.5, 118 286 1, 118 312 1, 352 312 1, 352 170 1';
// A band of shade under the wing and the breast, which fades downwards.
const BELLY_SHADE =
  '254 176 1, 251 203, 240 217, 224 227, 207 233.5, 198 238, 149 266.5, 130 280 1, 170 276, 206 268, 238 255, 266 238, 290 222, 318 210, 345 206 1, 345 180 1';
// The front and lower edge of the folded wing: one long line that drops from the shoulder and
// sweeps back, and after a gap runs straight on to the wing tip.
const WING_FRONT = '252 170 3, 255 186 6.6, 251 203 7.2, 240 217 7, 224 227 6.4, 207 233.5 3';
const WING_REAR = '198 238 3, 184 246 6.2, 166 256.5 6.2, 149 266.5 3';
// The flight feathers: four short bars stacked above the wing's lower edge, the lowest the longest.
const FEATHERS = [
  [
    [164, 214],
    [175.5, 207],
  ],
  [
    [158, 228],
    [178.5, 216],
  ],
  [
    [152, 243.5],
    [182, 226],
  ],
  [
    [144, 261.5],
    [184, 238.5],
  ],
];
// Fine hairs that stand off the throat and the crown, past the outline.
const THROAT_HAIRS = [
  '313 127, 320 123.5',
  '314 133.5, 322.5 132.5',
  '315.5 139, 320.5 139.8',
  '318 146.5, 326 148.5',
  '321 153.5, 325.5 157.5',
  '324.5 160, 330 165.5',
];
const CROWN_HAIRS = ['283.6 84.4, 284.6 88.6', '288.2 85.2, 289.4 89.8', '292.8 87.8, 293.6 91.6'];
// The black line, in the strokes it is drawn in: over the crown, down the back, round the breast,
// under the belly, round the tail and behind it. It is left open between them.
const OUTLINE = [
  '216 106 3, 236 94 6, 256 87 6.2, 272 85.5 3.4',
  '125 188 4, 150 164 6.2, 178 139 6, 203 116 3',
  '333.5 177 3, 338 193 6.6, 339 209 6.2, 336 223 3',
  '317 257 3, 302 270.5 6.2, 283 281 3.2',
  WING_FRONT,
  WING_REAR,
  '156 270.5 3, 166 277 7, 181 282.5 3.4',
  '131 185 5, 92 184 5.4, 56 185 5, 40 188 4.6, 35.5 196 4.6, 41 202.5 4.6, 58 203 5, 98 206 5, 122 213 3',
  '124.5 219 3, 128 231 5.6, 134 242 3',
];
// Short marks where the line breaks off: under the belly, and the fluff of the breast and the rump.
const TICKS = [
  ['238 293, 250 291', 4],
  ['206 289, 214 291', 4],
  ['262 289, 263.2 288.6', 3.6],
  ['337 232, 342 233', 2.6],
  ['334.5 240, 339.5 242.5', 2.6],
  ['330.5 248, 335 251.5', 2.6],
  ['137 251, 132.5 253.5', 2.6],
  ['139.5 258.5, 135 262', 2.6],
];

/**
 * The robin as SVG shapes, in its own units.
 *
 * - `small`: the drawing for small sizes;
 * - `halo`: a colour for a pale edge all round the bird, so that it can stand on a dark ground the
 *   way a sticker does. Without it the black line, the beak and the legs would be lost there.
 */
export function robin({ small = false, halo = '' } = {}) {
  const c = COLOURS;
  const body = shape(BODY);
  const legWidth = small ? 8 : 4.2;
  let defs = `<clipPath id="body"><path d="${body}"/></clipPath>`;
  let art = '';

  if (halo) {
    art += `<g fill="${halo}" stroke="${halo}" stroke-width="20" stroke-linejoin="round" stroke-linecap="round"><path d="${shape(TAIL)}"/><path d="${body}"/><path d="${shape(WING_TIP)}"/><path d="${shape(BEAK)}"/><path d="M213 289L219 317M245 289L247 317" fill="none" stroke-width="14"/></g>`;
  }

  // The tail first, so that the body sits over its root.
  art += `<path d="${shape(TAIL)}" fill="${c.tail}"/><path d="${body}" fill="${c.back}"/><path d="${shape(WING_TIP)}" fill="${c.back}"/>`;

  // What lies inside the body's outline: the belly, and the face and breast.
  let inside = `<path d="${shape(BELLY)}" fill="${small ? c.bellySmall : c.belly}"/>`;
  if (small) {
    inside += `<path d="${shape(FACE)}" fill="${c.orange}"/>`;
  } else {
    defs += `<linearGradient id="orange" gradientUnits="userSpaceOnUse" x1="312" y1="100" x2="276" y2="214"><stop offset="0" stop-color="${c.orangeDeep}"/><stop offset="0.5" stop-color="${c.orange}"/><stop offset="1" stop-color="${c.orangeSoft}"/></linearGradient>`;
    defs += `<filter id="soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3.2"/></filter>`;
    defs += `<clipPath id="face"><path d="${shape(FACE)}"/></clipPath>`;
    defs += `<radialGradient id="down" gradientUnits="userSpaceOnUse" cx="256" cy="160" r="30"><stop offset="0" stop-color="${c.tuft}"/><stop offset="0.45" stop-color="${c.tuft}" stop-opacity="0.8"/><stop offset="1" stop-color="${c.tuft}" stop-opacity="0"/></radialGradient>`;
    inside += `<path d="${shape(BELLY_SHADE)}" fill="${c.bellyTop}" filter="url(#soft)"/>`;
    inside += hatch([216, 258], 4, 10, -24, 4.4, 2.6, c.belly) + hatch([264, 236], 4, 8.5, -30, 4.2, 2.6, c.belly);
    // The orange pales towards the shoulder, where the feathers are downy.
    inside += `<path d="${shape(FACE)}" fill="url(#orange)"/><circle cx="256" cy="160" r="30" fill="url(#down)" clip-path="url(#face)"/>`;
    // A darker rim along the top of the face, as a brush leaves it, and small marks in the breast.
    inside += inked('262 109 1.6, 265.5 105 3, 273 102 3.6, 282 103 3, 291 99 3.6, 300 96 2', c.rim);
    inside += hatch([300, 146], 3, 5, 78, 3.6, 1.8, c.orangeMark) + hatch([284, 176], 3, 5, 82, 3.8, 1.8, c.orangeMark);
    for (const at of [
      [285, 209.5],
      [310, 208],
      [329, 203],
    ]) {
      inside += hatch(at, 2, 5.5, 84, 3.8, 1.8, c.orangeMark);
    }
    // Texture on the back, and paler feather edges that peep out behind the flight feathers.
    inside +=
      hatch([206, 149], 3, 6.5, 62, 3.8, 2.3, c.shade) +
      hatch([229, 203], 4, 8, -32, 4, 2.3, c.shade) +
      hatch([141, 227], 3, 4, 55, 4.2, 2.6, c.shade);
    for (const [[x, y]] of FEATHERS.slice(1, 3))
      inside += inked(`${x - 9} ${y + 3} 2.4, ${x - 2} ${y - 1} 6.2, ${x + 5} ${y - 5} 4`, c.featherPale);
    // The scalloped edge of the small feathers that overlap the flight feathers.
    inside += `<path d="M179 200Q189.5 203 183 212Q193.5 214.5 187 224Q197.5 226.5 191 236" fill="none" stroke="${c.shade}" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/>`;
  }
  art += `<g clip-path="url(#body)">${inside}</g>`;

  if (!small) {
    for (const hair of THROAT_HAIRS) art += pen(hair, 1.9, c.hair);
    for (const hair of CROWN_HAIRS) art += pen(hair, 2, c.hair);
  }

  for (const feather of FEATHERS) {
    const [[x0, y0], [x1, y1]] = feather;
    art += small
      ? pen(feather, 5.6, c.feather)
      : inked(`${x0} ${y0} 4, ${(x0 + x1) / 2 - 0.6} ${(y0 + y1) / 2 - 1} 6.4, ${x1} ${y1} 4.4`, c.feather);
  }

  // A round blush behind a small upright eye, close to the beak.
  art += `<circle cx="270" cy="131.5" r="9.4" fill="${c.cheek}"/>`;
  if (small) {
    art += `<circle cx="285" cy="118" r="6.6" fill="${c.line}"/>`;
  } else {
    for (const speck of ['265.4 133, 266.2 135.6', '269.6 134.6, 270.3 137.2', '273.8 133, 274.5 135.6'])
      art += pen(speck, 1.7, c.cheekDot);
    art += `<ellipse cx="285" cy="118" rx="5.1" ry="6.5" transform="rotate(-6 285 118)" fill="${c.line}"/><circle cx="286.5" cy="114.9" r="1.6" fill="${c.glint}"/>`;
  }
  art += `<path d="${shape(BEAK)}" fill="${c.line}" stroke="${c.line}" stroke-width="1.6" stroke-linejoin="round"/>${inked(BEAK_HOOK, c.line)}`;

  // The legs come straight down to one level; each foot is a single short stroke, toes forward.
  art += pen('213 289, 217 303, 219 316', legWidth, c.line) + pen('245 289, 246.5 303, 247 316', legWidth, c.line);
  art += pen('214 317.4, 220 316.6, 227 317.4', legWidth, c.foot) + pen('242 317.4, 248 316.6, 255 317.4', legWidth, c.foot);

  if (!small) {
    for (const stroke of OUTLINE) art += inked(stroke, c.line);
    for (const [tick, width] of TICKS) art += pen(tick, width, c.line);
  }
  return `<defs>${defs}</defs>${art}`;
}
