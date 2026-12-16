// Draws the social images of Hevalo's book (public/og/book.jpg for English, book-<language>.jpg
// for the others): the open book as the reader shows it, the cover in front, slightly rotated, with
// the first spread open behind it, on the dark background of the other social images, under a faint
// patch of sunlight, with the logo. A right-to-left book is drawn mirrored, its pages the right
// way round: the cover's spine is on its right and the spread reads from the right. No text in any
// language: the title is on the cover. JPEG, to stay well under messaging apps' preview size limits.
//
// scripts/book.mjs calls it for each edition it installs. Run on its own, it redraws every
// installed edition's image, for instance after a logo change.
//
// Usage: node scripts/book-share.mjs
import { mkdir, readFile, rm, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import sharp from 'sharp';

const root = fileURLToPath(new URL('..', import.meta.url));
const ASSETS = join(root, 'src/assets/book');
const pageFile = (n, width) => `p${String(n).padStart(3, '0')}-${width}.webp`;
export const shareImageOf = (lang) => join(root, 'public/og', lang === 'en' ? 'book.jpg' : `book-${lang}.jpg`);

/** Draws the social image of each edition ({ lang, dir }) from its installed pages. */
export async function drawShareImages(editions) {
  const seal = (await readFile(join(root, 'src/assets/brand/zagrosian-seal-small.webp'))).toString('base64');
  const logo = `<img class="logo" src="data:image/webp;base64,${seal}" alt="">`;
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 2 });
  for (const { lang, dir } of editions) {
    const dataUrl = async (file) => `data:image/webp;base64,${(await readFile(file)).toString('base64')}`;
    const [cover, left, right] = await Promise.all([1, 2, 3].map((n) => dataUrl(join(ASSETS, lang, 'pages', pageFile(n, 1440)))));
    const mirror = dir === 'rtl' ? '.scene, .scene img { transform: scaleX(-1); }' : '';
    await page.setContent(`<!doctype html><style>
    html, body { margin: 0; width: 1200px; height: 630px; overflow: hidden; background: #0a0a0a; color: #fff; }
    .sun { position: absolute; inset: 0; background: radial-gradient(ellipse 46% 60% at 66% 46%, rgb(241 178 102 / 0.16), transparent 70%); }
    .logo { position: absolute; left: 58px; top: 58px; width: 128px; height: auto; }
    .scene { position: absolute; left: 330px; top: 70px; width: 780px; height: 490px; perspective: 2200px; }
    .spread { position: absolute; left: 0; top: 34px; width: 640px; height: 454px; display: flex; transform: rotateX(16deg) rotateZ(-4deg); transform-origin: 50% 100%; box-shadow: 0 40px 70px -20px rgb(0 0 0 / 0.9); }
    .spread img { width: 320px; height: 454px; display: block; filter: brightness(0.82); }
    .spread::after { content: ''; position: absolute; left: 300px; width: 40px; top: 0; bottom: 0; background: linear-gradient(90deg, transparent, rgb(0 0 0 / 0.28), transparent); }
    .cover { position: absolute; left: 440px; top: 0; width: 340px; height: 482px; transform: rotateY(-14deg) rotateZ(3deg); transform-origin: 0 50%; box-shadow: -18px 30px 60px -10px rgb(0 0 0 / 0.85); border-radius: 2px 6px 6px 2px; overflow: hidden; }
    .cover img { width: 100%; height: 100%; display: block; }
    .cover::after { content: ''; position: absolute; inset: 0; background: linear-gradient(100deg, rgb(255 255 255 / 0.16), transparent 30%, transparent 80%, rgb(0 0 0 / 0.12)); }
    ${mirror}
  </style>
  <div class="sun"></div>${logo}
  <div class="scene">
    <div class="spread"><img src="${left}" alt=""><img src="${right}" alt=""></div>
    <div class="cover"><img src="${cover}" alt=""></div>
  </div>`);
    await page.evaluate(() => Promise.all([...document.images].map((image) => image.decode())));
    const png = await page.screenshot({ type: 'png' });
    const target = shareImageOf(lang);
    await mkdir(join(root, 'public/og'), { recursive: true });
    await sharp(png).resize(1200, 630).jpeg({ quality: 85, mozjpeg: true, chromaSubsampling: '4:4:4' }).toFile(target);
    console.log(`${target.slice(root.length)} (${Math.round((await stat(target)).size / 1000)} kB)`);
  }
  await browser.close();
  // The share image used to be a PNG.
  await rm(join(root, 'public/og/book.png'), { force: true });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const editions = JSON.parse(await readFile(join(ASSETS, 'editions.json'), 'utf8'));
  await drawShareImages(editions.map(({ lang, dir }) => ({ lang, dir })));
}
