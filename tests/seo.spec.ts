/**
 * Search and crawler metadata: every built page has a title, description, canonical URL, language
 * alternates, a single h1 and valid structured data; 404 pages are noindex; the sitemap lists every
 * page. The registered address, KvK number and phone appear in no page or crawlable file, yet every
 * footer still shows them to visitors.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';
import sharp from 'sharp';
import { registration } from '../src/site';
import { locales, pages, settled } from './support';

const dist = fileURLToPath(new URL('../dist', import.meta.url));
const built = readdirSync(dist, { recursive: true, encoding: 'utf8' }).filter((file) => file.endsWith('.html'));

test('builds every page and lists each in the sitemap', () => {
  // Every page in every locale, plus a 404 page per locale.
  expect(built.length).toBe(pages.length + locales.length);
  const sitemap = readFileSync(join(dist, 'sitemap.xml'), 'utf8');
  expect(sitemap.match(/<loc>/g)?.length).toBe(pages.length);
  // Sorani is declared both as ckb and as Kurdish in Arabic script, which Google documents.
  expect(sitemap).toContain('hreflang="ku-Arab" href="https://zagrosian.com/ckb"');
  expect(readFileSync(join(dist, 'privacy.html'), 'utf8')).toContain(
    '<link rel="alternate" hreflang="ku-Arab" href="https://zagrosian.com/ckb/privacy">',
  );
});

test('shows registration details in every footer but keeps them out of crawlable files', async ({ page }) => {
  const { address, kvk, phone } = registration;
  const details = [address!.street, address!.postalCode, kvk!, phone!, phone!.replace(/[^+\d]/g, '')];
  // Not in any page, its structured data, or its Markdown/llms.txt versions.
  const readable = readdirSync(dist, { recursive: true, encoding: 'utf8' }).filter((file) => /\.(html|md|txt|xml)$/.test(file));
  for (const file of readable) {
    const text = readFileSync(join(dist, file), 'utf8');
    for (const detail of details) expect(text.includes(detail), `${detail} in ${file}`).toBe(false);
  }
  // The file the footer loads them from is disallowed for crawlers.
  expect(readFileSync(join(dist, 'robots.txt'), 'utf8')).toMatch(/^Disallow: \/registration\.json$/m);
  const response = await page.request.get('/registration.json');
  expect(response.headers()['x-robots-tag']).toContain('noindex');

  // Visitors see them in the footer on every page type, in both LTR and RTL.
  await settled(page.context());
  for (const path of ['/', '/ar/privacy', '/book']) {
    await page.goto(path);
    const line = page.locator('[data-registration]');
    await expect(line, path).toHaveAttribute('data-registered', '');
    for (const detail of [address!.street, `${address!.postalCode} ${address!.city}`, kvk!, phone!])
      await expect(line, path).toContainText(detail);
    await expect(line.locator('a[href^="tel:"]'), path).toHaveAttribute('href', `tel:${phone!.replace(/[^+\d]/g, '')}`);
    await expect(page.locator('[data-nosnippet] [data-registration]'), 'not for search snippets').toHaveCount(1);
  }
});

test('favicon is the white Z on a black tile, the same in either color scheme', async () => {
  const html = readFileSync(join(dist, 'index.html'), 'utf8');
  const icons = [...html.matchAll(/<link rel="icon"[^>]*>/g)].map(([link]) => link);
  // An ICO and a PNG, and no vector icon.
  expect(icons.find((link) => link.includes('/favicon.ico'))).toContain('sizes="32x32"');
  expect(icons.find((link) => link.includes('/favicon-96.png'))).toContain('sizes="96x96"');
  expect(icons.filter((link) => link.includes('svg'))).toEqual([]);
  expect(existsSync(join(dist, 'favicon.svg'))).toBe(false);
  // One picture serves light and dark tab strips, so no icon is tied to a color scheme.
  expect(icons.filter((link) => link.includes('media='))).toEqual([]);

  // The ICO holds the three sizes browsers ask for, each a PNG.
  const ico = readFileSync(join(dist, 'favicon.ico'));
  const pictures = Array.from({ length: ico.readUInt16LE(4) }, (_, i) => {
    const entry = 6 + 16 * i;
    return ico.subarray(ico.readUInt32LE(entry + 12), ico.readUInt32LE(entry + 12) + ico.readUInt32LE(entry + 8));
  });
  pictures.push(readFileSync(join(dist, 'favicon-96.png')));
  const sizes: number[] = [];
  for (const picture of pictures) {
    const { data, info } = await sharp(picture).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    expect(info.height).toBe(info.width);
    sizes.push(info.width);
    const pixel = (x: number, y: number) => [...data.subarray((y * info.width + x) * 4, (y * info.width + x) * 4 + 4)];
    // Nothing in the corners, so the tab strip shows around the tile's rounded ones.
    for (const [x, y] of [
      [0, 0],
      [info.width - 1, 0],
      [0, info.height - 1],
      [info.width - 1, info.height - 1],
    ]) {
      expect(pixel(x, y)[3], `corner of the ${info.width} px icon`).toBe(0);
    }
    // Solid black just inside the left edge, halfway down: the tile, beside the Z.
    const [red, green, blue, alpha] = pixel(1, Math.round(info.height / 2));
    expect(alpha, `tile of the ${info.width} px icon`).toBe(255);
    expect(Math.max(red, green, blue), `tile of the ${info.width} px icon`).toBeLessThan(40);
    // The Z is white and takes a good part of the tile, and nothing in the picture has a color.
    let white = 0;
    for (let i = 0; i < data.length; i += 4) {
      const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
      expect(Math.max(r, g, b) - Math.min(r, g, b), `color in the ${info.width} px icon`).toBeLessThanOrEqual(2);
      if (Math.min(r, g, b) > 200) white++;
    }
    const share = white / (info.width * info.height);
    expect(share, `the Z of the ${info.width} px icon`).toBeGreaterThan(0.1);
    expect(share, `the Z of the ${info.width} px icon`).toBeLessThan(0.45);
  }
  expect(sizes).toEqual([16, 32, 48, 96]);
});

test('describes the book with its PDFs, chapters and page count', () => {
  const book = JSON.parse(readFileSync(new URL('../src/assets/book/en/book.json', import.meta.url), 'utf8')) as {
    pageCount: number;
    chapters: { start: number; end: number }[];
  };
  const editions = JSON.parse(readFileSync(new URL('../src/assets/book/editions.json', import.meta.url), 'utf8')) as {
    lang: string;
    file: string;
  }[];
  for (const file of ['book.html', 'de/book.html', 'ar/book.html']) {
    const html = readFileSync(join(dist, file), 'utf8');
    const json = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1] ?? '{}';
    type Node = { '@type': string; '@id'?: string; numberOfPages?: number; encoding?: object[]; hasPart?: object[]; mainEntity?: object };
    const graph = (JSON.parse(json) as { '@graph': Node[] })['@graph'];
    const node = graph.find((item) => item['@type'] === 'Book');
    expect(node, file).toBeDefined();
    expect(node!.numberOfPages).toBe(book.pageCount);
    expect(node!.encoding).toMatchObject(
      editions.map((edition) => ({
        '@type': 'MediaObject',
        encodingFormat: 'application/pdf',
        contentUrl: `https://zagrosian.com/book/${edition.file}`,
        inLanguage: ['ku', edition.lang],
      })),
    );
    expect(node!.hasPart).toHaveLength(book.chapters.length);
    expect(node!.hasPart![0]).toMatchObject({
      '@type': 'Chapter',
      position: 1,
      pageStart: book.chapters[0].start,
      pageEnd: book.chapters[0].end,
    });
    const webPage = graph.find((item) => item['@type'] === 'WebPage')!;
    expect(webPage.mainEntity).toEqual({ '@id': node!['@id'] });
    // Each locale shares the cover of its own edition; structured data describes the English one.
    const image = file === 'book.html' ? 'book.jpg' : `book-${file.split('/')[0]}.jpg`;
    expect(html).toContain(`<meta property="og:image" content="https://zagrosian.com/og/${image}"`);
    expect(html).toContain('<meta property="og:image:type" content="image/jpeg"');
  }
});

for (const file of built) {
  test(`metadata: ${file}`, () => {
    const html = readFileSync(join(dist, file), 'utf8');
    const notFound = file.includes('404');
    const title = html.match(/<title>([^<]*)<\/title>/)?.[1] ?? '';
    const description = html.match(/<meta name="description" content="([^"]*)"/)?.[1] ?? '';
    const robots = html.match(/<meta name="robots" content="([^"]*)"/)?.[1] ?? '';

    expect(html, 'the language').toMatch(/<html[^>]* lang="[^"]+"/);
    expect([...title].length, `title "${title}"`).toBeGreaterThan(0);
    expect([...title].length, `title "${title}"`).toBeLessThanOrEqual(70);
    expect([...description].length, 'description').toBeGreaterThan(0);
    expect([...description].length, 'description').toBeLessThanOrEqual(170);
    expect(html.match(/<h1[\s>]/g)?.length, 'main headings').toBe(1);
    for (const [, json] of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
      expect(() => {
        JSON.parse(json);
      }, 'structured data').not.toThrow();
    }

    // The social image is a file the site serves.
    const image = html.match(/<meta property="og:image" content="https:\/\/zagrosian\.com(\/[^"]+)"/)?.[1] ?? '';
    expect(existsSync(join(dist, image)), `social image ${image}`).toBe(true);

    if (notFound) {
      expect(robots, 'a 404 page is never indexed').toContain('noindex');
    } else {
      expect(robots).not.toContain('noindex');
      expect(html, 'the canonical address').toMatch(/<link rel="canonical" href="https:\/\/[^"]+"/);
      // Every locale, plus x-default.
      expect(html.match(/hreflang="/g)?.length ?? 0, 'alternate languages').toBeGreaterThanOrEqual(locales.length + 1);
    }
  });
}
