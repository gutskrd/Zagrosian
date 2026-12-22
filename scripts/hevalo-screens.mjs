/**
 * Prepares screenshots of Hevalo for the phones on the homepage (src/components/home/Hero.astro):
 * the learning path, the garden and the games, taken on an iPhone in Safari while signed in.
 *
 * ```
 * node scripts/hevalo-screens.mjs <locale> path=<png>@<cut> garden=<png>@<cut> games=<png>@<cut>
 * ```
 *
 * `<cut>` is the row, in the screenshot's pixels, where the app ends and Safari's bar (or anything
 * else that isn't Hevalo) begins: just below Hevalo's tab bar, or below the last line worth
 * showing. Everything from there down, and the status bar at the top (the time, the battery), is
 * filled with the colour of the page behind them, so the phone shows Hevalo as an app, its camera
 * island over plain ground. Nothing else is changed.
 *
 * Writes src/assets/hevalo/screens/<locale>/<screen>.webp, 900 px wide, which the build turns into
 * AVIF and WebP at the sizes the page needs. Languages without their own screens show the English
 * ones; to add a language, take the same three screens with Hevalo set to it.
 */
import { mkdir } from 'node:fs/promises';
import sharp from 'sharp';

const screens = ['path', 'garden', 'games'];

/** The status bar of an iPhone with a Dynamic Island, as a share of the screen's height (62 of 874 pt). */
const statusBar = 62 / 874;

const [locale, ...args] = process.argv.slice(2);
if (!locale || args.length === 0) {
  console.error('Usage: node scripts/hevalo-screens.mjs <locale> path=<png>@<cut> garden=<png>@<cut> games=<png>@<cut>');
  process.exit(1);
}

const folder = new URL(`../src/assets/hevalo/screens/${locale}/`, import.meta.url);
await mkdir(folder, { recursive: true });

for (const arg of args) {
  const [, name, file, cutText] = /^(\w+)=(.+)@(\d+)$/.exec(arg) ?? [];
  if (!name || !file || !screens.includes(name))
    throw new Error(`Expected <screen>=<png>@<cut> with a screen of ${screens.join(', ')}: ${arg}`);
  const { width = 0, height = 0 } = await sharp(file).metadata();
  const top = Math.round(height * statusBar);
  const cut = Number(cutText);
  if (cut <= top || cut > height) throw new Error(`${name}: the cut must be between ${top} and ${height}`);

  // The page's colour, just below the status bar at the left edge.
  const [r = 0, g = 0, b = 0] = await sharp(file)
    .extract({ left: 2, top: top + 4, width: 1, height: 1 })
    .raw()
    .toBuffer();
  const app = await sharp(file)
    .extract({ left: 0, top, width, height: cut - top })
    .png()
    .toBuffer();
  const screen = await sharp({ create: { width, height, channels: 3, background: { r, g, b } } })
    .composite([{ input: app, top, left: 0 }])
    .png()
    .toBuffer();
  await sharp(screen)
    .resize({ width: 900 })
    .webp({ quality: 90 })
    .toFile(new URL(`${name}.webp`, folder).pathname);
  console.log(`${locale}/${name}`);
}
