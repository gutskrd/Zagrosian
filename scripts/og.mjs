// Renders the site's social images (public/og.jpg for English, public/og/<locale>.jpg for the other
// languages): the footer's landscape at night as a still, the pale horse galloping through the
// Zagros under the moon, the wordmark's letters below as in the footer (without the robin, which
// stands on the I only in the header), and the language's headline as a signature, centred in the sky between hairlines: small capitals spaced wide (in Arabic script,
// which has no capitals and must not be spaced, its letters as they are). JPEG, to stay well under messaging apps' preview size limits.
// With --theme day, the same card by day, in the light theme's colours.
//
// It is drawn from the landscape's own pictures and frames (src/assets/landscape/, drawn by
// scripts/footer-landscape.mjs), placed as landscape.css places them, so rerun it after redrawing
// the landscape or the wordmark (scripts/logo.mjs), or when a headline changes.
//
// Usage: node scripts/og.mjs
//        node scripts/og.mjs --preview <dir> --frames 0,5,10 [--languages en,ar] [--theme day]
//        (English unless told, one card per frame of the gallop, to choose from; at night unless told)
import { mkdir, readFile, rm, stat } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { chromium } from '@playwright/test';
import sharp from 'sharp';

const root = fileURLToPath(new URL('..', import.meta.url));
const LANDSCAPE = join(root, 'src/assets/landscape');
const [WIDTH, HEIGHT] = [1200, 630];
/** Pixels to a view unit of the landscape, the unit at the card's top edge, and when in the loop
    (seconds) the layers are caught: where each has drifted to then. */
const UNIT = 1.5;
const TOP = 50;
const MOMENT = 12.4;
/** The frame of the gallop: one of the animation's own poses, not one drawn in between, the legs gathered
    under the horse in mid-air. */
const FRAME = 25;
/** How wide the wordmark is set, in pixels. Its capitals are a tenth of that high. */
const WORDMARK = 1040;
/** Each theme's colours (FooterLandscape.astro, global.css); the moon only at night. */
const THEMES = {
  night: {
    page: '#0a0a0a',
    skyTop: '#090a0f',
    skyLow: '#181b25',
    mist: '#0c0c10',
    meadow: '#08090c',
    horse: '#efe6da',
    ink: '#f2f2f2',
    moon: ['#f3ede2', 'rgb(208 212 240 / 0.3)', 'rgb(150 156 210 / 0.12)'],
  },
  day: {
    page: '#ffffff',
    skyTop: '#c3d2e4',
    skyLow: '#eaf0f6',
    mist: '#f8f9fa',
    meadow: '#232b2f',
    horse: '#16110d',
    ink: '#0a0a0a',
  },
};

const { values: options } = parseArgs({
  options: {
    preview: { type: 'string' },
    frames: { type: 'string' },
    languages: { type: 'string' },
    theme: { type: 'string', default: 'night' },
  },
});
const frames = options.frames ? options.frames.split(',').map(Number) : [FRAME];
const COLOURS = THEMES[options.theme];
if (!COLOURS) throw new Error(`--theme is one of ${Object.keys(THEMES).join(', ')}`);

// Where everything is, from the stylesheet the landscape's generator writes.
const css = await readFile(join(LANDSCAPE, 'landscape.css'), 'utf8');
const variable = (block, name) => Number(new RegExp(`${block}[^}]*?--${name}:\\s*([-\\d.]+)`).exec(css)[1]);
const scene = (name) => variable('\\.landscape \\{', name);
const layer = (name) => ({
  speed: variable(`\\.landscape__drift--${name} \\{`, 'speed'),
  top: variable(`\\.landscape__drift--${name} \\{`, 'box-top'),
  height: variable(`\\.landscape__drift--${name} \\{`, 'box-height'),
});
const tile = scene('tile');
const stride = Number(/--stride:\s*([\d.]+)s/.exec(css)[1]);
const tileSeconds = scene('strides-per-tile') * stride;

const dataUrl = async (file, type) => `data:${type};base64,${(await readFile(file)).toString('base64')}`;
const picture = (file) => dataUrl(join(LANDSCAPE, file), 'image/webp');
/** One frame of a grid of frames, as a PNG of its alpha. */
async function frame(file, f) {
  const columns = scene('horse-columns');
  const rows = scene('horse-rows');
  const image = sharp(join(LANDSCAPE, file));
  const { width, height } = await image.metadata();
  const [w, h] = [width / columns, height / rows];
  const png = await image
    .extract({ left: (f % columns) * w, top: Math.floor(f / columns) * h, width: w, height: h })
    .png()
    .toBuffer();
  return `data:image/png;base64,${png.toString('base64')}`;
}

// The headline of each language, from its messages.
const codes = [...(await readFile(join(root, 'src/i18n/locales.ts'), 'utf8')).matchAll(/code: '([a-z]+)'/g)].map((m) => m[1]);
const headlines = {};
for (const code of options.languages?.split(',') ?? (options.preview ? ['en'] : codes)) {
  const source = await readFile(join(root, 'src/i18n/messages', `${code}.ts`), 'utf8');
  const found = /headline:\s*\[([^\]]*)\]/.exec(source);
  if (found) headlines[code] = [...found[1].matchAll(/'((?:[^'\\]|\\.)*)'/g)].map((m) => m[1].replace(/\\'/g, "'")).join(' ');
}
const rtl = new Set(['ar', 'fa', 'ckb']);

// The wordmark's letters, cut to their own box: the drawing leaves room above them for the robin.
const wordmark = (await readFile(join(root, 'src/assets/brand/zagrosian-wordmark.svg'), 'utf8')).replace(
  /viewBox="0 (-?[\d.]+) ([\d.]+) ([\d.]+)"/,
  (_, top, width, height) => `viewBox="0 0 ${width} ${Number(height) + Number(top)}"`,
);

const fonts = {
  latin: await dataUrl(join(root, 'node_modules/@fontsource-variable/inter/files/inter-latin-opsz-normal.woff2'), 'font/woff2'),
  latinExtra: await dataUrl(join(root, 'src/assets/fonts/inter-latin-extra-opsz.woff2'), 'font/woff2'),
  arabic: await dataUrl(join(root, 'node_modules/@fontsource-variable/vazirmatn/files/vazirmatn-arabic-wght-normal.woff2'), 'font/woff2'),
};
const px = (units) => `${(units * UNIT).toFixed(2)}px`;
const y = (units) => px(units - TOP);
const drift = (name) => (((MOMENT / (tileSeconds / layer(name).speed)) % 1) * tile * UNIT).toFixed(2);
const box = (name) => `top: ${y(layer(name).top)}; height: ${px(layer(name).height)};`;
const pictures = ['clouds', 'range-1', 'range-2', 'range-3', 'range-4', 'sea', 'range-5', 'range-6'];
const layers = (
  await Promise.all(
    pictures.map(
      async (name) =>
        `<div class="layer" style="${box(name)} background-image: url(${await picture(`${name}-${options.theme}.webp`)}); background-position: -${drift(name)}px 0;"></div>`,
    ),
  )
).join('');
const meadow = await dataUrl(join(LANDSCAPE, 'meadow.svg'), 'image/svg+xml');
const meadowTop = variable('\\.landscape__drift--meadow \\{', 'top') - layer('meadow').top;
const horizon = scene('horizon');
const middle = WIDTH / 2;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: WIDTH, height: HEIGHT }, deviceScaleFactor: 2 });
const preview = options.preview && resolve(options.preview);
await mkdir(preview ?? join(root, 'public/og'), { recursive: true });
for (const f of frames) {
  const horse = await frame('horse.webp', f);
  for (const [code, headline] of Object.entries(headlines)) {
    await page.setContent(`<!doctype html><style>
  @font-face { font-family: Text; src: url(${fonts.latin}); font-weight: 100 900; }
  @font-face { font-family: Text; src: url(${fonts.latinExtra}); font-weight: 100 900; unicode-range: U+011E-011F, U+0130, U+015E-015F; }
  @font-face { font-family: Text; src: url(${fonts.arabic}); font-weight: 100 900; unicode-range: U+0600-06FF, U+0750-077F, U+08A0-08FF, U+FB50-FDFF, U+FE70-FEFF; }
  html, body { margin: 0; width: ${WIDTH}px; height: ${HEIGHT}px; overflow: hidden; background: ${COLOURS.page}; }
  .sky { position: absolute; inset: 0; background: linear-gradient(${COLOURS.skyTop}, ${COLOURS.skyLow} ${y(horizon - 20)}, ${COLOURS.mist} ${y(horizon + 10)}, ${COLOURS.page} ${y(horizon + 60)}); }
  .moon { position: absolute; left: ${(WIDTH * 0.8 - 150 * UNIT).toFixed(2)}px; top: ${y(-50)}; width: ${px(300)}; height: ${px(300)}; }
  ${COLOURS.moon ? `.moon { background: radial-gradient(closest-side, ${COLOURS.moon[0]} 9%, ${COLOURS.moon[1]} 11%, ${COLOURS.moon[2]} 40%, transparent); }` : ''}
  .layer { position: absolute; left: 0; width: 100%; background-size: ${px(tile)} 100%; background-repeat: repeat-x; }
  .meadow { position: absolute; left: 0; width: 100%; ${box('meadow')}
    background: linear-gradient(${COLOURS.meadow} ${px(meadowTop + 9)}, ${COLOURS.page} ${px(meadowTop + 40)});
    -webkit-mask: url(${meadow}) -${drift('meadow')}px 0 / ${px(2 * tile)} 100% repeat-x; }
  .horse { position: absolute; left: ${(middle + scene('horse-x') * UNIT).toFixed(2)}px; top: ${y(scene('horse-y'))}; width: ${px(scene('horse-width'))}; height: ${px(scene('horse-height'))}; background: ${COLOURS.horse}; -webkit-mask: url(${horse}) 0 0 / 100% 100%; }
  .wordmark { position: absolute; left: ${(WIDTH - WORDMARK) / 2}px; bottom: 60px; width: ${WORDMARK}px; color: ${COLOURS.ink}; }
  .wordmark svg { display: block; width: 100%; height: auto; }
  .headline { position: absolute; top: 40px; left: 0; right: 0; display: flex; align-items: center; justify-content: center; gap: 22px; font: 500 15px/1 Text; letter-spacing: 0.32em; text-transform: uppercase; color: ${COLOURS.ink}; opacity: 0.88; }
  .headline span { margin-inline-end: -0.32em; }
  .headline::before, .headline::after { content: ''; width: 56px; height: 1px; background: currentColor; opacity: 0.45; }
  [dir='rtl'] .headline { top: 36px; font-size: 20px; letter-spacing: 0; }
  [dir='rtl'] .headline span { margin: 0; }
</style>
<body lang="${code}" dir="${rtl.has(code) ? 'rtl' : 'ltr'}">
<div class="sky"></div><div class="moon"></div>${layers}<div class="horse"></div><div class="meadow"></div>
<div class="headline"><span>${headline.replace(/[.。۔]$/, '')}</span></div>
<div class="wordmark">${wordmark}</div>
</body>`);
    await page.evaluate(() => document.fonts.ready);
    const png = await page.screenshot({ type: 'png' });
    const file = preview
      ? join(preview, `og-${options.theme}-${code}-${f}.jpg`)
      : join(root, code === 'en' ? 'public/og.jpg' : `public/og/${code}.jpg`);
    await sharp(png).resize(WIDTH, HEIGHT).jpeg({ quality: 86, mozjpeg: true, chromaSubsampling: '4:4:4' }).toFile(file);
    // The social images used to be PNGs.
    if (!preview) await rm(file.replace(/\.jpg$/, '.png'), { force: true });
    console.log(`${file.replace(root, '')} (${Math.round((await stat(file)).size / 1000)} kB)`);
  }
}
await browser.close();
