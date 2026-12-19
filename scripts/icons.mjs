// Renders every icon from the logo (src/assets/brand/zagrosian-z.svg), the Z in white on a black
// tile, into public/:
//
// - favicon.ico (16, 32 and 48 px) and favicon-96.png: the tile with rounded corners and nothing
//   around it, the Z a little larger in the smallest sizes, where every pixel counts;
// - apple-touch-icon.png (180 px), icon-192.png, icon-512.png and logo.png (512 px, for search
//   engines' knowledge panels): the black to the edges, since phones cut the corners themselves,
//   and the Z small enough to stay inside the maskable safe zone (a circle 80% of the icon wide).
//
// White on black shows on light and dark tab strips alike, so one picture serves both.
//
// Usage: node scripts/icons.mjs
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = fileURLToPath(new URL('..', import.meta.url));
const out = (name) => join(root, 'public', name);

const BLACK = '#0a0a0a';
const WHITE = '#ffffff';
/** Each picture is drawn this many times larger and then reduced, which keeps the hands' thin gaps
    even in the smallest icons. */
const OVERSAMPLE = 8;

const logo = await readFile(join(root, 'src/assets/brand/zagrosian-z.svg'), 'utf8');
const [, , logoWidth, logoHeight] = /viewBox="([^"]+)"/.exec(logo)[1].split(' ').map(Number);
const outline = / d="([^"]+)"/.exec(logo)[1];

/**
 * The tile, `size` px square: the Z `share` of the tile high, in its middle. `corner` is the
 * radius of the tile's corners as a share of its side (0 for black to the edges).
 */
function tile(size, { share, corner }) {
  const scale = (share * size) / logoHeight;
  const [x, y] = [(size - logoWidth * scale) / 2, (size - logoHeight * scale) / 2];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size * OVERSAMPLE}" height="${size * OVERSAMPLE}" viewBox="0 0 ${size} ${size}">
<rect width="${size}" height="${size}" rx="${corner * size}" fill="${BLACK}"/>
<path transform="translate(${x} ${y}) scale(${scale})" fill="${WHITE}" d="${outline}"/>
</svg>`;
  return sharp(Buffer.from(svg)).resize(size, size, { kernel: 'lanczos3' }).png({ compressionLevel: 9 }).toBuffer();
}

const favicon = (size) => tile(size, { share: size < 32 ? 0.7 : size < 48 ? 0.66 : 0.62, corner: 0.22 });
// The Z's corners reach 0.696 of its height from its middle: at 54% of the icon that is 37.6% of
// the icon's width, inside the safe zone's 40%.
const appIcon = (size) => tile(size, { share: 0.54, corner: 0 });

/** An ICO file holding PNG images, which every browser since IE 11 reads. */
function ico(images) {
  const header = Buffer.alloc(6 + 16 * images.length);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  let offset = header.length;
  images.forEach(({ size, png }, i) => {
    const entry = 6 + 16 * i;
    header.writeUInt8(size % 256, entry);
    header.writeUInt8(size % 256, entry + 1);
    header.writeUInt16LE(1, entry + 4);
    header.writeUInt16LE(32, entry + 6);
    header.writeUInt32LE(png.length, entry + 8);
    header.writeUInt32LE(offset, entry + 12);
    offset += png.length;
  });
  return Buffer.concat([header, ...images.map(({ png }) => png)]);
}

const icoImages = await Promise.all([16, 32, 48].map(async (size) => ({ size, png: await favicon(size) })));
await writeFile(out('favicon.ico'), ico(icoImages));
await writeFile(out('favicon-96.png'), await favicon(96));

for (const [name, size] of [
  ['apple-touch-icon.png', 180],
  ['icon-192.png', 192],
  ['icon-512.png', 512],
  ['logo.png', 512],
]) {
  await writeFile(out(name), await appIcon(size));
}

console.log('public/: favicon.ico, favicon-96.png, apple-touch-icon.png, icon-192.png, icon-512.png, logo.png');
