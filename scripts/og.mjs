// Draws the site's share image (public/share.png), which messaging apps and social networks show
// with a link to any page, in every language: the wordmark as the header has it, letters and robin,
// alone in the middle of a white card.
//
// It is put together from the drawings in src/assets/brand/ (scripts/logo.mjs, scripts/robin.mjs),
// so rerun it when either changes. Apps keep a share image for weeks under its address: when the
// picture changes for good, give the file a new name here, in BaseLayout.astro and in
// src/lib/structured-data.ts, and send the old one on in worker/index.ts.
//
// Usage: node scripts/og.mjs
import { readFile, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const brand = (name) => readFile(new URL(`../src/assets/brand/${name}.svg`, import.meta.url), 'utf8');
const out = fileURLToPath(new URL('../public/share.png', import.meta.url));

const [WIDTH, HEIGHT] = [1200, 630];
/** The light theme's paper and ink (global.css). */
const PAPER = '#ffffff';
const INK = '#17242b';
/** How wide the name is set, in pixels: three quarters of the card. */
const NAME = 900;
/** The drawings' box, in thousandths of a capital: the letters, and room above them for the robin. */
const BOX = { width: 10087, height: 1820, above: 820 };
/** How far the letters sit below the middle, in capitals, so that name and bird together look centred. */
const DROP = 0.14;
/** Drawn larger than needed and scaled down, for clean edges. */
const SCALE = 3;

const width = NAME * SCALE;
const unit = width / BOX.width;
const height = Math.round(BOX.height * unit);
const draw = (svg) =>
  sharp(Buffer.from(svg.replaceAll('currentColor', INK).replace('<svg ', `<svg width="${width}" height="${height}" `)))
    .png()
    .toBuffer();
const layers = await Promise.all([brand('zagrosian-wordmark'), brand('zagrosian-robin-small')].map(async (svg) => draw(await svg)));

const left = Math.round((WIDTH * SCALE - width) / 2);
const top = Math.round((HEIGHT * SCALE) / 2 - (500 + BOX.above - DROP * 1000) * unit);
const card = await sharp({ create: { width: WIDTH * SCALE, height: HEIGHT * SCALE, channels: 3, background: PAPER } })
  .composite(layers.map((input) => ({ input, left, top })))
  .png()
  .toBuffer();
await sharp(card)
  .resize(WIDTH, HEIGHT, { kernel: 'lanczos3' })
  .png({ compressionLevel: 9, palette: true, quality: 100, effort: 10 })
  .toFile(out);
console.log(`public/share.png (${Math.round((await stat(out)).size / 1000)} kB)`);
