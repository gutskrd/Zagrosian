// Imports an edition of Hevalo's book, which comes in eight learner languages. Hevalo's export
// (`npm run book:export --workspace api -- --out <dir> --lang <language>` in the Hevalo repo, once
// per language) writes <dir>/<language>/ with the PDF, every page as WebP at 720 and 1440px wide,
// each page's text (text.json) and a manifest (book.json). The book page (src/pages/book.astro)
// shows the edition in the site's language in its reader (English where there is none) and offers
// every language's PDF.
//
// Validates everything first and stops at the first problem. For every edition: its language and
// direction, the same date as the English one, page count, both renditions of every page at the
// right sizes, text on every page, contiguous chapters, and the PDF against its recorded size and
// hash. No file may be over the host's 25 MiB limit.
//
// Then installs what changed. An edition's pages, text and manifest in src/assets/book/<language>/
// are replaced only when its pages, text or PDF did (the edition name includes a content hash of
// all three, excluding the PDF's timestamp); the script then reports which pages changed and renders
// the edition's social image (public/og/book.jpg for English, book-<language>.jpg for the others;
// JPEG to stay well under messaging apps' preview size limits): the open book on the site's dark
// background with the white logo, and no text in any language (the title is on the cover). Each PDF
// is copied to public/book/ under its own name, and PDFs of earlier editions are removed.
// src/assets/book/editions.json lists the editions for the site, and public/_redirects sends links
// to removed PDFs to the current edition in the same language. Editions already in the site are a
// no-op.
//
// Usage: node scripts/book.mjs <dir holding en/, de/, nl/, fr/, es/, tr/, ar/ and ckb/>, then npm
// run build
import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import sharp from 'sharp';

const root = fileURLToPath(new URL('..', import.meta.url));
const ASSETS = join(root, 'src/assets/book');
const EDITIONS = join(ASSETS, 'editions.json');
const PDFS = join(root, 'public/book');
const REDIRECTS = join(root, 'public/_redirects');
const LIMIT = 25 * 1024 * 1024;
// The order of the download list, and of `book.languages` in src/site.ts. English comes first: the
// others must match its date.
const LANGUAGES = ['en', 'de', 'nl', 'fr', 'es', 'tr', 'ar', 'ckb'];
const RTL = new Set(['ar', 'ckb']);

const source = process.argv[2];
if (!source) {
  console.error('usage: node scripts/book.mjs <editions dir>');
  process.exit(2);
}
const editionsDir = resolve(source);

const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');
const pageFile = (n, width) => `p${String(n).padStart(3, '0')}-${width}.webp`;
const fail = (message) => {
  console.error(`book.mjs: ${message}`);
  process.exit(1);
};
const mb = (bytes) => `${(bytes / 1e6).toFixed(1)} MB`;
const readJson = (file) =>
  readFile(file, 'utf8')
    .then((raw) => JSON.parse(raw))
    .catch(() => null);
const present = async (file) =>
  stat(file).then(
    () => true,
    () => false,
  );
const assetsOf = (lang) => join(ASSETS, lang);
const shareImageOf = (lang) => join(root, 'public/og', lang === 'en' ? 'book.jpg' : `book-${lang}.jpg`);
/** "1–3, 7, 9–12". */
const ranges = (numbers) =>
  numbers
    .reduce((runs, n) => {
      const last = runs.at(-1);
      if (last && last[1] === n - 1) last[1] = n;
      else runs.push([n, n]);
      return runs;
    }, [])
    .map(([a, b]) => (a === b ? `${a}` : `${a}–${b}`))
    .join(', ');

// --- Validation ---

const editions = [];
for (const lang of LANGUAGES) {
  const dir = join(editionsDir, lang);
  const book = (await readJson(join(dir, 'book.json'))) ?? fail(`no ${lang} edition in ${editionsDir}`);
  const textRaw = await readFile(join(dir, 'text.json'), 'utf8').catch(() => fail(`${lang}/text.json is missing`));
  const text = JSON.parse(textRaw);
  const { pageCount, renditions } = book;
  const expectedDir = RTL.has(lang) ? 'rtl' : 'ltr';

  if (book.lang !== lang) fail(`${lang}/book.json is for “${book.lang}”`);
  if (book.dir !== expectedDir) fail(`${lang}/book.json gives the direction “${book.dir}”, expected ${expectedDir}`);
  if (editions.length > 0 && book.date !== editions[0].book.date)
    fail(`the ${lang} edition is dated ${book.date}, the English one ${editions[0].book.date}`);
  if (!Number.isInteger(pageCount) || pageCount < 4) fail(`${lang}/book.json gives ${pageCount} pages`);
  if (JSON.stringify(renditions) !== JSON.stringify([720, 1440]))
    fail(`${lang}: renditions ${JSON.stringify(renditions)}, expected [720, 1440]`);
  if (text.pages?.length !== pageCount) fail(`${lang}/text.json has ${text.pages?.length} pages, book.json ${pageCount}`);
  if (Buffer.byteLength(textRaw) > LIMIT) fail(`${lang}/text.json is over 25 MiB`);

  const ratio = book.pagePt.h / book.pagePt.w;
  const files = (await readdir(join(dir, 'pages'))).filter((name) => name.endsWith('.webp'));
  if (files.length !== pageCount * renditions.length)
    fail(`${lang}/pages/ holds ${files.length} pictures, expected ${pageCount * renditions.length}`);
  const hashes = new Map();
  for (let n = 1; n <= pageCount; n++) {
    for (const width of renditions) {
      const bytes = await readFile(join(dir, 'pages', pageFile(n, width))).catch(() =>
        fail(`${lang}: page ${n} has no picture ${width} pixels wide`),
      );
      const meta = await sharp(bytes).metadata();
      if (meta.format !== 'webp' || meta.width !== width || Math.abs(meta.height - width * ratio) > 1) {
        fail(
          `${lang}/${pageFile(n, width)} is ${meta.format} ${meta.width}×${meta.height}, expected WebP ${width}×${Math.round(width * ratio)}`,
        );
      }
      if (bytes.length > LIMIT) fail(`${lang}/${pageFile(n, width)} is over 25 MiB`);
      hashes.set(pageFile(n, width), sha256(bytes));
    }
    const page = text.pages[n - 1];
    if (page.n !== n || !Array.isArray(page.blocks) || page.blocks.length === 0) fail(`${lang}: page ${n} has no words in text.json`);
  }

  let next = null;
  for (const chapter of book.chapters) {
    if (next !== null && chapter.start !== next)
      fail(`${lang}: chapter ${chapter.number} starts on page ${chapter.start}, not right after the one before (${next})`);
    if (chapter.end < chapter.start) fail(`${lang}: chapter ${chapter.number} ends before it starts`);
    next = chapter.end + 1;
  }

  const { file, bytes, sha256: hash } = book.pdf ?? {};
  if (typeof file !== 'string' || !/^[\w.-]+\.pdf$/.test(file)) fail(`${lang}/book.json names the PDF ${JSON.stringify(file)}`);
  const pdf = await readFile(join(dir, file)).catch(() => fail(`${lang}/${file} is missing`));
  if (pdf.length !== bytes || sha256(pdf) !== hash) fail(`${lang}/${file} does not match the size and hash its book.json records`);
  if (pdf.length > LIMIT) fail(`${lang}/${file} is over 25 MiB`);
  editions.push({ lang, dir: book.dir, file, bytes, pageCount, pdf, hash, book, textRaw, hashes, source: dir });
}
if (new Set(editions.map((edition) => edition.file)).size !== editions.length) fail('two editions have the same PDF file name');

// --- Readers: each edition's pages, text and manifest ---

const contentHash = (edition) => String(edition ?? '').split('.')[1];
// Before the book came in eight languages, the English edition lived directly in src/assets/book/.
const legacy = await readJson(join(ASSETS, 'book.json'));
const drawn = [];
let changes = 0;

for (const edition of editions) {
  const { lang, book, textRaw, hashes, source: dir } = edition;
  const target = assetsOf(lang);
  const inPlace = await readJson(join(target, 'book.json'));
  const installed = inPlace ?? (lang === 'en' ? legacy : null);
  const installedPages = join(inPlace ? target : ASSETS, 'pages');
  const contentChanged = !installed || contentHash(installed.edition) !== contentHash(book.edition);
  // The same pages under a new date still name a new PDF.
  const manifestRaw = `${JSON.stringify(book, null, 2)}\n`;
  // (A run that stopped before rendering a social image completes it next time.)
  if (contentChanged || !(await present(shareImageOf(lang)))) drawn.push(edition);

  if (contentChanged || !inPlace) {
    changes++;
    const before = new Map();
    if (installed) {
      for (const name of await readdir(installedPages).catch(() => [])) {
        before.set(name, sha256(await readFile(join(installedPages, name))));
      }
    }
    await rm(target, { recursive: true, force: true });
    await mkdir(join(target, 'pages'), { recursive: true });
    await cp(join(dir, 'pages'), join(target, 'pages'), { recursive: true, filter: (from) => !/\.(?!webp$)[^/.]+$/.test(from) });
    await writeFile(join(target, 'book.json'), manifestRaw);
    await writeFile(join(target, 'text.json'), textRaw);

    let weight = Buffer.byteLength(textRaw);
    for (const name of hashes.keys()) weight += (await stat(join(target, 'pages', name))).size;
    const changed = [];
    for (let n = 1; n <= book.pageCount; n++) {
      if (book.renditions.some((width) => before.get(pageFile(n, width)) !== hashes.get(pageFile(n, width)))) changed.push(n);
    }
    console.log(
      `${lang.padEnd(4)}edition ${book.edition}: ${book.pageCount} pages, ${book.chapters.length} chapters, ${mb(weight)} of pages and text`,
    );
    if (!installed) console.log('    first edition');
    else if (!contentChanged) console.log(`    unchanged, now in src/assets/book/${lang}/`);
    else console.log(`    pages changed: ${changed.length === 0 ? 'none (the words or the PDF did)' : ranges(changed)}`);
    if (installed && changed.length === book.pageCount && contentChanged) {
      // The same book rendered by a different poppler or WebP encoder version differs slightly on
      // every page.
      console.log(
        '    every page changed: if the book itself did not, the export ran with other versions of poppler or sharp than the last',
      );
    }
  } else if ((await readFile(join(target, 'book.json'), 'utf8')) !== manifestRaw) {
    changes++;
    await writeFile(join(target, 'book.json'), manifestRaw);
    console.log(`${lang.padEnd(4)}pages and text unchanged, now as edition ${book.edition}`);
  }
}

// Anything else in src/assets/book/ is from an earlier layout or a language no longer exported.
for (const name of await readdir(ASSETS)) {
  if (LANGUAGES.includes(name) || name === 'editions.json') continue;
  await rm(join(ASSETS, name), { recursive: true, force: true });
  changes++;
}

// --- PDFs ---

await mkdir(PDFS, { recursive: true });
const copied = [];
for (const edition of editions) {
  const target = join(PDFS, edition.file);
  const current = await readFile(target).catch(() => null);
  if (current && sha256(current) === edition.hash) continue;
  await writeFile(target, edition.pdf);
  copied.push(edition.lang);
}
const keep = new Set(editions.map((edition) => edition.file));
const retired = (await readdir(PDFS)).filter((name) => name.endsWith('.pdf') && !keep.has(name));
for (const name of retired) await rm(join(PDFS, name));

const list = `${JSON.stringify(
  editions.map(({ lang, dir, file, bytes, pageCount }) => ({ lang, dir, file, bytes, pageCount })),
  null,
  2,
)}\n`;
const listChanged = (await readFile(EDITIONS, 'utf8').catch(() => '')) !== list;
if (listChanged) await writeFile(EDITIONS, list);

// Links to PDFs that are gone (each earlier edition's, and the single English one from before the
// book came in eight languages) go to the current edition in their language, or else in English.
const url = (file) => `/book/${file}`;
const currentUrls = new Map(editions.map((edition) => [edition.lang, url(edition.file)]));
const sources = new Set(retired.map(url));
for (const line of (await readFile(REDIRECTS, 'utf8').catch(() => '')).split('\n')) {
  const [from] = line.trim().split(/\s+/);
  if (from?.startsWith('/book/')) sources.add(from);
}
const languageOf = (path) => /-([a-z]{2,3})-\d{4}-\d{2}-\d{2}\.pdf$/.exec(path)?.[1];
const rules = [...sources]
  .filter((from) => ![...currentUrls.values()].includes(from))
  .sort()
  .map((from) => `${from} ${currentUrls.get(languageOf(from)) ?? currentUrls.get('en')} 301`);
const redirects = `# Written by scripts/book.mjs: links to PDFs of Hevalo's book that have since been replaced go to the
# current edition in the same language.
${rules.join('\n')}
`;
const redirectsChanged = (await readFile(REDIRECTS, 'utf8').catch(() => '')) !== redirects;
if (redirectsChanged) await writeFile(REDIRECTS, redirects);

if (changes === 0 && drawn.length === 0 && copied.length === 0 && retired.length === 0 && !listChanged && !redirectsChanged) {
  console.log(`unchanged: edition ${editions[0].book.date} is already in the site, in ${editions.length} languages`);
  process.exit(0);
}

for (const edition of editions) {
  const note = copied.includes(edition.lang) ? '' : ' (unchanged)';
  console.log(`${edition.lang.padEnd(4)}${edition.file}  ${mb(edition.bytes)}, ${edition.pageCount} pages${note}`);
}
console.log(`PDFs: ${mb(editions.reduce((sum, edition) => sum + edition.bytes, 0))} in all`);
if (retired.length > 0) console.log(`removed: ${retired.join(', ')}`);
if (redirectsChanged)
  console.log(`public/_redirects: ${rules.length} earlier ${rules.length === 1 ? 'PDF redirects' : 'PDFs redirect'} to this edition`);

if (drawn.length === 0) process.exit(0);

// --- Social images ---

// The open book as the reader shows it: the cover in front, slightly rotated, with the first spread
// open behind it, on the dark background of the other social images, under a faint patch of
// sunlight. A right-to-left book is drawn mirrored, its pages the right way round: the cover's
// spine is on its right and the spread reads from the right.
const logo = (await readFile(join(root, 'src/assets/brand/zagrosian-logo-light.svg'), 'utf8')).replace('<svg ', '<svg class="logo" ');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 2 });
for (const { lang, dir } of drawn) {
  const dataUrl = async (file) => `data:image/webp;base64,${(await readFile(file)).toString('base64')}`;
  const [cover, left, right] = await Promise.all([1, 2, 3].map((n) => dataUrl(join(assetsOf(lang), 'pages', pageFile(n, 1440)))));
  const mirror = dir === 'rtl' ? '.scene, .scene img { transform: scaleX(-1); }' : '';
  await page.setContent(`<!doctype html><style>
  html, body { margin: 0; width: 1200px; height: 630px; overflow: hidden; background: #0a0a0a; color: #fff; }
  .sun { position: absolute; inset: 0; background: radial-gradient(ellipse 46% 60% at 66% 46%, rgb(241 178 102 / 0.16), transparent 70%); }
  .logo { position: absolute; left: 80px; top: 78px; width: 74px; height: auto; }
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
