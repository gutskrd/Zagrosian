/**
 * Captures Hevalo's real screens from hevalo.app for the homepage (src/components/home/Hevalo.astro),
 * in every language Hevalo speaks: the app follows the browser's language, so each capture is the
 * screen a visitor in that language would see. Persian, which Hevalo doesn't offer yet, shows the
 * English screens.
 *
 * ```
 * node scripts/hevalo-screens.mjs
 * ```
 *
 * Writes src/assets/hevalo/screens/<locale>/<screen>.webp at 900 px wide (three times a 300 px
 * phone column), which the build turns into AVIF and WebP at the sizes the page needs. Run it again
 * when Hevalo's screens change.
 */
import { mkdir } from 'node:fs/promises';
import { chromium, devices } from '@playwright/test';
import sharp from 'sharp';

/** Hevalo's interface languages, as site locales. */
const locales = ['en', 'ku', 'ckb', 'nl', 'de', 'es', 'fr', 'tr', 'ar'];

/** The screens shown: where you start, the alphabet, and the stories. */
const screens = {
  start: '/start',
  alphabet: '/app/alphabet',
  stories: '/app/learn/stories',
};

const out = new URL('../src/assets/hevalo/screens/', import.meta.url);
const browser = await chromium.launch();

for (const locale of locales) {
  const context = await browser.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 3, locale, colorScheme: 'dark' });
  const page = await context.newPage();
  const folder = new URL(`${locale}/`, out);
  await mkdir(folder, { recursive: true });
  for (const [name, path] of Object.entries(screens)) {
    await page.goto(`https://hevalo.app${path}`, { waitUntil: 'networkidle' });
    // Let entrances and images settle.
    await page.waitForTimeout(2500);
    const png = await page.screenshot({ type: 'png' });
    await sharp(png)
      .resize({ width: 900 })
      .webp({ quality: 90 })
      .toFile(new URL(`${name}.webp`, folder).pathname);
    console.log(`${locale}/${name}`);
  }
  await context.close();
}

await browser.close();
