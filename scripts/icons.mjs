// Renders every icon from the vector logo (src/assets/brand/zagrosian-logo-dark.svg, the tile with
// the star cut out of it, and zagrosian-logo-light.svg, the star on its own) into public/:
//
// - favicon.svg: the black tile on light browsers, the white star on dark ones (prefers-color-scheme
//   inside the SVG);
// - favicon.ico (16, 32 and 48 px) and favicon-96.png: the black tile with the star filled white,
//   so the star still shows where a browser puts the icon on a dark tab strip;
// - favicon-96-dark.png: the white star, transparent;
// - apple-touch-icon.png (180 px), icon-192.png and icon-512.png: the white star on black to the
//   icon's edges, small enough that the star stays inside the maskable safe zone (a circle 80% of
//   the icon wide);
// - logo.png (512 px): the black tile with the white star, for search engines' knowledge panels.
//
// Usage: node scripts/icons.mjs
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = fileURLToPath(new URL('..', import.meta.url));
const brand = (name) => readFile(join(root, 'src/assets/brand', name), 'utf8');
const out = (name) => join(root, 'public', name);

const tile = await brand('zagrosian-logo-dark.svg');
const star = await brand('zagrosian-logo-light.svg');
const viewBox = (svg) =>
  svg
    .match(/viewBox="([^"]+)"/)[1]
    .split(/[\s,]+/)
    .map(Number);
const pathOf = (svg) => svg.match(/ d="([^"]+)"/)[1];
const [, , side] = viewBox(tile);
const [, , width, height] = viewBox(star);
// The star's share of the tile's height in the tile drawing.
const IN_TILE = height / side;

/** The star in `color`, centred in the tile's square at `scale` of its height. */
const starPath = (color, scale, attributes = '') =>
  `<path${attributes} fill="${color}" transform="translate(${side / 2} ${side / 2}) scale(${+((scale * side) / height).toFixed(4)}) translate(${-width / 2} ${-height / 2})" d="${pathOf(star)}"/>`;

/** A square icon `size` px wide, drawn from `shapes` in the tile's square. */
async function icon(shapes, { size, background }) {
  const square = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${side} ${side}">${shapes}</svg>`;
  // Drawn at 8x and scaled down, for even antialiasing at small sizes.
  const big = await sharp(Buffer.from(square), { density: (72 * size * 8) / side })
    .resize(size * 8, size * 8)
    .png()
    .toBuffer();
  const image = sharp(big).resize(size, size, { kernel: 'lanczos3' });
  return (background ? image.flatten({ background }) : image).png({ compressionLevel: 9 }).toBuffer();
}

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

// The favicon SVG: the tile to the edges, or the star alone at full height. Its CSP
// (public/_headers) allows the inline style.
const favicon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${side} ${side}"><style>.w{display:none}@media (prefers-color-scheme:dark){.b{display:none}.w{display:inline}}</style><path class="b" fill="#000" fill-rule="evenodd" d="${pathOf(tile)}"/>${starPath('#fff', 1, ' class="w"')}</svg>\n`;
await writeFile(out('favicon.svg'), favicon);

// The tile as an image: the star is filled rather than left open, so it shows on any ground.
const blackTile = `<path fill="#000" d="${pathOf(tile)}"/>${starPath('#fff', IN_TILE)}`;
const sizes = [16, 32, 48];
const icoImages = await Promise.all(sizes.map(async (size) => ({ size, png: await icon(blackTile, { size }) })));
await writeFile(out('favicon.ico'), ico(icoImages));
await writeFile(out('favicon-96.png'), await icon(blackTile, { size: 96 }));
await writeFile(out('favicon-96-dark.png'), await icon(starPath('#fff', 1), { size: 96 }));

// App icons: at 72% of the icon's height, the star's ends are 36% from its centre, inside the
// maskable safe zone's 40%.
for (const [name, size] of [
  ['apple-touch-icon.png', 180],
  ['icon-192.png', 192],
  ['icon-512.png', 512],
]) {
  await writeFile(
    out(name),
    await icon(`<rect width="${side}" height="${side}" fill="#000"/>${starPath('#fff', 0.72)}`, { size, background: '#000' }),
  );
}
await writeFile(out('logo.png'), await icon(blackTile, { size: 512 }));

console.log(
  'public/: favicon.svg, favicon.ico, favicon-96.png, favicon-96-dark.png, apple-touch-icon.png, icon-192.png, icon-512.png, logo.png',
);
