// Renders every icon from the logo, the star pressed into a seal of red wax (scripts/seal.mjs),
// into public/:
//
// - favicon.ico (16, 32 and 48 px) and favicon-96.png: the seal's bold cut on nothing, without its
//   shadow, the wax to the icon's edges;
// - apple-touch-icon.png (180 px), icon-192.png, icon-512.png and logo.png (512 px, for search
//   engines' knowledge panels): the seal lying on white with its shadow, small enough that the wax
//   stays inside the maskable safe zone (a circle 80% of the icon wide).
//
// The seal is a lit picture, so there is no vector favicon: the red shows on light and dark tab
// strips alike, and one picture serves both.
//
// Usage: node scripts/icons.mjs (after node scripts/logo.mjs)
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { SEAL, sealImage } from './seal.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const out = (name) => join(root, 'public', name);
const [centreX, centreY] = SEAL.centre;

// The wax alone, cropped to the square its edge just fits in.
const reach = Math.ceil(SEAL.reach);
const alone = await (
  await sealImage({ bold: true, shadow: false })
)
  .extract({ left: centreX - reach, top: centreY - reach, width: 2 * reach, height: 2 * reach })
  .png()
  .toBuffer();
const favicon = (size) => sharp(alone).resize(size, size, { kernel: 'lanczos3' }).png({ compressionLevel: 9 }).toBuffer();

// The seal on white: the wax reaches 36% of the icon's width from its centre, inside the maskable
// safe zone's 40%. The bold cut serves the home screen sizes, the fine one the large pictures.
const sheet = Math.round(SEAL.reach / 0.36);
const lying = async (bold) =>
  sharp({ create: { width: sheet, height: sheet, channels: 3, background: '#fff' } })
    .composite([
      {
        input: await (await sealImage({ bold })).png().toBuffer(),
        left: Math.round(sheet / 2 - centreX),
        top: Math.round(sheet / 2 - centreY),
      },
    ])
    .png()
    .toBuffer();
const sheets = { bold: await lying(true), fine: await lying(false) };
const appIcon = (size, cut) => sharp(sheets[cut]).resize(size, size, { kernel: 'lanczos3' }).png({ compressionLevel: 9 }).toBuffer();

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

for (const [name, size, cut] of [
  ['apple-touch-icon.png', 180, 'bold'],
  ['icon-192.png', 192, 'bold'],
  ['icon-512.png', 512, 'fine'],
  ['logo.png', 512, 'fine'],
]) {
  await writeFile(out(name), await appIcon(size, cut));
}

console.log('public/: favicon.ico, favicon-96.png, apple-touch-icon.png, icon-192.png, icon-512.png, logo.png');
