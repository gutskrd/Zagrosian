// Draws the letter on the homepage, a classic envelope seen from its flap side, as the layers
// Letter.astro stacks and src/scripts/motion/story.ts moves. It writes, in src/assets/letter/:
//
// - back.webp: the envelope's far side seen from inside, with the shadow the envelope throws;
// - pocket.webp: the near side, two side flaps under a bottom flap, open in a V at the top;
// - flap.webp: the top flap closed, its outside, with the shadow it throws on the pocket;
// - flap-open.webp: the top flap opened upward, its lined inside.
//
// The envelope is 960 by 676 (the proportions of a C6). Every picture keeps a margin of 120
// around the part it shows, for its shadow, and the two flap pictures are as high as the flap is
// long. The light comes from the upper left, as it does on the seal.
//
// Usage: node scripts/letter.mjs
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const out = fileURLToPath(new URL('../src/assets/letter/', import.meta.url));

/**
 * The envelope's size, the margin its pictures keep, how far down the closed flap reaches and the
 * lowest point of the pocket's opening.
 */
export const LETTER = { width: 960, height: 676, margin: 120, flap: 406, mouth: 318 };
const { width: W, height: H, margin: M, flap: FLAP, mouth: MOUTH } = LETTER;

const PAPER = '#efe6d2';
const LIGHT = '#f8f1e2';
const SHADE = '#e2d6bc';
const INSIDE = '#d9cdb3';
const DEEP = '#c6b899';
const SEAM = 'rgb(84 62 30 / 0.2)';
const SHINE = 'rgb(255 255 255 / 0.5)';

/** A triangle from `a` to `b` whose third corner `tip` is rounded over `soft` pixels. */
function pointed([ax, ay], [bx, by], [tx, ty], soft) {
  const toward = (x, y) => {
    const length = Math.hypot(x - tx, y - ty);
    return `${tx + ((x - tx) * soft) / length} ${ty + ((y - ty) * soft) / length}`;
  };
  return `M${ax} ${ay}L${toward(ax, ay)}Q${tx} ${ty} ${toward(bx, by)}L${bx} ${by}Z`;
}

/** A picture of the part `width` by `height`, with the margin around it. */
const picture = (width, height, shapes) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${width + 2 * M}" height="${height + 2 * M}" viewBox="${-M} ${-M} ${width + 2 * M} ${height + 2 * M}">
  <defs>
    <filter id="soft" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="24"/></filter>
    <filter id="near" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="9"/></filter>
    <filter id="tight" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="4"/></filter>
    <clipPath id="body"><rect width="${W}" height="${H}" rx="10"/></clipPath>
    <linearGradient id="lit" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fff" stop-opacity=".34"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#3a2a10" stop-opacity=".07"/></linearGradient>
    <linearGradient id="inside" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${INSIDE}"/><stop offset="1" stop-color="${DEEP}"/></linearGradient>
    <linearGradient id="lining" x1="0" y1="1" x2="0" y2="0"><stop stop-color="${DEEP}"/><stop offset=".3" stop-color="${INSIDE}"/><stop offset="1" stop-color="#e0d5bd"/></linearGradient>
  </defs>
  ${shapes}
</svg>`;

const mouth = pointed([0, 0], [W, 0], [W / 2, MOUTH], 40);
// The same edge left open along the top, where the pocket has none: a line drawn there would lie
// across the sheet that comes out of it.
const lip = mouth.slice(0, -1);
const closed = pointed([0, 0], [W, 0], [W / 2, FLAP], 54);
// Opened, the flap points up from the envelope's top edge, which is the foot of its picture.
const opened = pointed([0, FLAP], [W, FLAP], [W / 2, 0], 54);

const layers = {
  // What shows through the opening, and the shadow of the whole envelope on the page.
  back: picture(
    W,
    H,
    `<rect width="${W}" height="${H}" rx="10" opacity=".26" filter="url(#soft)" transform="translate(10 26)"/>
     <rect width="${W}" height="${H}" rx="10" opacity=".24" filter="url(#tight)" transform="translate(2 5)"/>
     <rect width="${W}" height="${H}" rx="10" fill="url(#inside)"/>
     <rect width="${W}" height="26" rx="10" fill="#3a2a10" opacity=".1"/>`,
  ),
  // The pocket: everything but the opening. Its edge darkens what lies just inside it.
  pocket: picture(
    W,
    H,
    `<g clip-path="url(#body)">
       <path d="M0 0H${W}V${H}H0Z${mouth}" fill-rule="evenodd" opacity=".3" filter="url(#near)" transform="translate(0 -4)"/>
       <path d="M0 0H${W}V${H}H0Z${mouth}" fill-rule="evenodd" fill="${PAPER}"/>
       <path d="M${W} 0V${H}L${W / 2} ${MOUTH + 16}Z" fill="${SHADE}" opacity=".55"/>
       <path d="M0 0V${H}L${W / 2} ${MOUTH + 16}Z" fill="${LIGHT}" opacity=".6"/>
       <path d="${pointed([0, H], [W, H], [W / 2, MOUTH + 34], 30)}" opacity=".2" filter="url(#tight)" transform="translate(0 -3)"/>
       <path d="${pointed([0, H], [W, H], [W / 2, MOUTH + 34], 30)}" fill="${PAPER}" stroke="${SEAM}" stroke-width="1.5"/>
       <path d="M0 0H${W}V${H}H0Z${mouth}" fill-rule="evenodd" fill="url(#lit)"/>
       <path d="${lip}" fill="none" stroke="${SHINE}" stroke-width="2"/>
     </g>`,
  ),
  flap: picture(
    W,
    FLAP,
    `<path d="${closed}" opacity=".34" filter="url(#near)" transform="translate(4 12)"/>
     <path d="${closed}" opacity=".2" filter="url(#tight)" transform="translate(1 3)"/>
     <g clip-path="url(#body)">
       <path d="${closed}" fill="${LIGHT}"/>
       <path d="${closed}" fill="url(#lit)"/>
       <path d="${closed}" fill="none" stroke="${SEAM}" stroke-width="1.5"/>
       <rect width="${W}" height="3" fill="${SHINE}"/>
     </g>`,
  ),
  'flap-open': picture(
    W,
    FLAP,
    `<path d="${opened}" opacity=".2" filter="url(#soft)" transform="translate(10 22)"/>
     <path d="${opened}" opacity=".2" filter="url(#tight)" transform="translate(2 5)"/>
     <path d="${opened}" fill="${PAPER}"/>
     <path d="${pointed([70, FLAP], [W - 70, FLAP], [W / 2, 62], 40)}" fill="url(#lining)"/>
     <path d="${opened}" fill="none" stroke="${SEAM}" stroke-width="1.5"/>
     <rect y="${FLAP - 10}" width="${W}" height="10" fill="#3a2a10" opacity=".12"/>`,
  ),
};

await mkdir(out, { recursive: true });
for (const [name, svg] of Object.entries(layers)) {
  await sharp(Buffer.from(svg))
    .webp({ quality: 90, alphaQuality: 100, effort: 6 })
    .toFile(join(out, `${name}.webp`));
}
console.log(
  `src/assets/letter/: ${Object.keys(layers)
    .map((name) => `${name}.webp`)
    .join(', ')}`,
);
