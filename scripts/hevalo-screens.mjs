/**
 * Captures Hevalo's real screens from hevalo.app for the homepage's phones (src/components/home/Hero.astro),
 * in every language Hevalo speaks: the app follows the browser's language, so each capture is the
 * screen a visitor in that language would see. Persian, which Hevalo doesn't offer yet, shows the
 * English screens.
 *
 * ```
 * node scripts/hevalo-screens.mjs
 * ```
 *
 * Writes src/assets/hevalo/screens/<locale>/<screen>.webp at 900 × 1948 (a 390 × 844 phone screen
 * at three times), which the build turns into AVIF and WebP at the sizes the page needs. Run it again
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

/** The iPhone status bar, in CSS pixels: the frame's camera island sits in it. */
const statusBar = 47;

const out = new URL('../src/assets/hevalo/screens/', import.meta.url);
const browser = await chromium.launch();

for (const locale of locales) {
  // The page as Hevalo shows it on the home screen: the phone's whole height (844) less the
  // status bar (47), which is added back below in the page's own colour.
  const context = await browser.newContext({
    ...devices['iPhone 13'],
    viewport: { width: 390, height: 844 - statusBar },
    deviceScaleFactor: 3,
    locale,
    colorScheme: 'dark',
  });
  const page = await context.newPage();
  const folder = new URL(`${locale}/`, out);
  await mkdir(folder, { recursive: true });
  for (const [name, path] of Object.entries(screens)) {
    await page.goto(`https://hevalo.app${path}`, { waitUntil: 'networkidle' });
    // Let entrances and images settle.
    await page.waitForTimeout(2500);
    const png = await page.screenshot({ type: 'png' });
    const [r = 0, g = 0, b = 0] = await sharp(png).extract({ left: 0, top: 0, width: 1, height: 1 }).raw().toBuffer();
    const page900 = await sharp(png).resize({ width: 900 }).png().toBuffer();
    const { height = 0 } = await sharp(page900).metadata();
    await sharp(page900)
      .extend({ top: Math.round((844 * 900) / 390) - height, background: { r, g, b } })
      .webp({ quality: 90 })
      .toFile(new URL(`${name}.webp`, folder).pathname);
    console.log(`${locale}/${name}`);
  }
  await context.close();
}

await browser.close();
