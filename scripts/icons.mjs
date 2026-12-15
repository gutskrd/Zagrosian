// Renders every icon from the vector logo (src/assets/brand/zagrosian-logo-dark.svg and the finer
// white version, zagrosian-logo-light.svg) into public/:
//
// - favicon.svg: black on light browsers, white on dark ones (prefers-color-scheme inside the SVG);
// - favicon.ico (16, 32 and 48 px) and favicon-96.png: black, transparent;
// - favicon-96-dark.png: white, transparent;
// - apple-touch-icon.png (180 px), icon-192.png and icon-512.png: the white logo on black, as in
//   the master, small enough that the star's points stay inside the maskable safe zone (a circle
//   80% of the icon wide);
// - logo.png (512 px): black on transparent, for search engines' knowledge panels.
//
// Usage: node scripts/icons.mjs
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = fileURLToPath(new URL('..', import.meta.url));
const brand = (name) => readFile(join(root, 'src/assets/brand', name), 'utf8');
const out = (name) => join(root, 'public', name);

const dark = await brand('zagrosian-logo-dark.svg');
const light = await brand('zagrosian-logo-light.svg');
const viewBox = (svg) =>
  svg
    .match(/viewBox="([^"]+)"/)[1]
    .split(/[\s,]+/)
    .map(Number);
const pathOf = (svg) => svg.match(/ d="([^"]+)"/)[1];
const [, , width, height] = viewBox(dark);

/** The logo in `color`, centred in a square `size` px wide, `scale` of its height; `background` or transparent. */
async function icon(svg, { size, color, scale = 1, background }) {
  const side = height / scale;
  const square = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${(width - side) / 2} ${(height - side) / 2} ${side} ${side}">${
    background ? `<rect x="${(width - side) / 2}" y="${(height - side) / 2}" width="${side}" height="${side}" fill="${background}"/>` : ''
  }<path fill="${color}" fill-rule="evenodd" d="${pathOf(svg)}"/></svg>`;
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

// The favicon SVG: square, the logo at full height. Its CSP (public/_headers) allows the inline style.
const side = height;
const favicon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${+((width - side) / 2).toFixed(2)} 0 ${side} ${side}"><style>.w{display:none}@media (prefers-color-scheme:dark){.b{display:none}.w{display:inline}}</style><path class="b" fill="#000" fill-rule="evenodd" d="${pathOf(dark)}"/><path class="w" fill="#fff" fill-rule="evenodd" d="${pathOf(light)}"/></svg>\n`;
await writeFile(out('favicon.svg'), favicon);

const sizes = [16, 32, 48];
const icoImages = await Promise.all(sizes.map(async (size) => ({ size, png: await icon(dark, { size, color: '#000' }) })));
await writeFile(out('favicon.ico'), ico(icoImages));
await writeFile(out('favicon-96.png'), await icon(dark, { size: 96, color: '#000' }));
await writeFile(out('favicon-96-dark.png'), await icon(light, { size: 96, color: '#fff' }));

// App icons: at 72% of the icon's height, the star's points are 36% from its centre, inside the
// maskable safe zone's 40%.
for (const [name, size] of [
  ['apple-touch-icon.png', 180],
  ['icon-192.png', 192],
  ['icon-512.png', 512],
]) {
  await writeFile(out(name), await icon(light, { size, color: '#fff', scale: 0.72, background: '#000' }));
}
await writeFile(out('logo.png'), await icon(dark, { size: 512, color: '#000', scale: 0.86 }));

console.log(
  'public/: favicon.svg, favicon.ico, favicon-96.png, favicon-96-dark.png, apple-touch-icon.png, icon-192.png, icon-512.png, logo.png',
);
