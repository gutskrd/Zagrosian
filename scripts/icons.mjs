// Renders every icon from the vector logo (src/assets/brand/zagrosian-logo.svg, the white star in
// its green tile, and zagrosian-star.svg, the star on its own) into public/:
//
// - favicon.svg: the logo as it is, the tile to the icon's edges;
// - favicon.ico (16, 32 and 48 px), favicon-96.png and logo.png (512 px, for search engines'
//   knowledge panels): the same picture;
// - apple-touch-icon.png (180 px), icon-192.png and icon-512.png: the white star on the tile's green
//   to the icon's edges, small enough that the star stays inside the maskable safe zone (a circle
//   80% of the icon wide).
//
// The green tile shows on light and dark tab strips alike, so one picture serves both.
//
// Usage: node scripts/icons.mjs
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = fileURLToPath(new URL('..', import.meta.url));
const brand = (name) => readFile(join(root, 'src/assets/brand', name), 'utf8');
const out = (name) => join(root, 'public', name);

const logo = await brand('zagrosian-logo.svg');
const star = await brand('zagrosian-star.svg');
const viewBox = (svg) =>
  svg
    .match(/viewBox="([^"]+)"/)[1]
    .split(/[\s,]+/)
    .map(Number);
const inside = (svg) => svg.match(/<svg[^>]*>(.*)<\/svg>/s)[1];
const [, , side] = viewBox(logo);
const [, , width, height] = viewBox(star);
// The tile's green sweep, to paint other shapes with.
const [sweep] = logo.match(/<defs>.*<\/defs>/s);
const green = logo.match(/stop-color="([^"]+)"/)[1];

/** The white star, centred in the tile's square at `scale` of its height. */
const whiteStar = (scale) =>
  `<path fill="#fff" transform="translate(${side / 2} ${side / 2}) scale(${+((scale * side) / height).toFixed(4)}) translate(${-width / 2} ${-height / 2})" d="${star.match(/ d="([^"]+)"/)[1]}"/>`;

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

await writeFile(out('favicon.svg'), logo);

const sizes = [16, 32, 48];
const icoImages = await Promise.all(sizes.map(async (size) => ({ size, png: await icon(inside(logo), { size }) })));
await writeFile(out('favicon.ico'), ico(icoImages));
await writeFile(out('favicon-96.png'), await icon(inside(logo), { size: 96 }));
await writeFile(out('logo.png'), await icon(inside(logo), { size: 512 }));

// App icons: at 72% of the icon's height, the star's ends are 36% from its centre, inside the
// maskable safe zone's 40%.
for (const [name, size] of [
  ['apple-touch-icon.png', 180],
  ['icon-192.png', 192],
  ['icon-512.png', 512],
]) {
  await writeFile(
    out(name),
    await icon(`${sweep}<rect width="${side}" height="${side}" fill="url(#g)"/>${whiteStar(0.72)}`, { size, background: green }),
  );
}

console.log('public/: favicon.svg, favicon.ico, favicon-96.png, apple-touch-icon.png, icon-192.png, icon-512.png, logo.png');
