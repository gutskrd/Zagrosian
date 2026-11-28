// Cuts the two hands out of the logo for the footer's tea scene (src/lib/tea.ts). In the logo they
// are negative space: bays of the outline around which the Z is drawn. Each hand runs along the
// outline from one side of its arm to the other, where the arm meets the Z's notch.
//
// The outline is sampled evenly by arc length in Chromium (SVGPathElement.getPointAtLength), so the
// result follows the logo exactly, arcs included.
//
// Usage: node scripts/footer-hands.mjs (after `npm install`)
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const LOGO = fileURLToPath(new URL('../src/assets/brand/zagrosian-logo-light.svg', import.meta.url));
const OUT = fileURLToPath(new URL('../src/assets/brand/logo-hands.json', import.meta.url));

/** Samples along the whole outline, and per hand. */
const SAMPLES = 8000;
const PER_HAND = 900;

/** Where each arm meets the notch of the Z, in logo units: the outline between them is the hand. */
const CUTS = {
  upper: [
    [352, 486],
    [520, 658],
  ],
  lower: [
    [978, 855],
    [755, 688],
  ],
};

const d = (await readFile(LOGO, 'utf8')).match(/ d="([^"]+)"/)[1];

const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent(`<svg xmlns="http://www.w3.org/2000/svg"><path d="${d}"/></svg>`);
const outline = await page.evaluate((count) => {
  const path = document.querySelector('path');
  const length = path.getTotalLength();
  return Array.from({ length: count }, (_, i) => {
    const { x, y } = path.getPointAtLength((i / count) * length);
    return [x, y];
  });
}, SAMPLES);
await browser.close();

const nearest = ([x, y]) =>
  outline.reduce((best, p, i) => (Math.hypot(p[0] - x, p[1] - y) < Math.hypot(outline[best][0] - x, outline[best][1] - y) ? i : best), 0);

/** The outline from one cut to the other, resampled evenly. */
function hand([from, to]) {
  const a = nearest(from);
  const b = nearest(to);
  const run = a < b ? outline.slice(a, b + 1) : [...outline.slice(a), ...outline.slice(0, b + 1)];
  const lengths = [0];
  for (let i = 1; i < run.length; i++) lengths.push(lengths[i - 1] + Math.hypot(run[i][0] - run[i - 1][0], run[i][1] - run[i - 1][1]));
  const total = lengths.at(-1);
  const points = [];
  for (let k = 0, i = 0; k < PER_HAND; k++) {
    const target = (k / (PER_HAND - 1)) * total;
    while (i < run.length - 2 && lengths[i + 1] < target) i++;
    const t = (target - lengths[i]) / (lengths[i + 1] - lengths[i] || 1);
    points.push(
      [run[i][0] + (run[i + 1][0] - run[i][0]) * t, run[i][1] + (run[i + 1][1] - run[i][1]) * t].map((v) => Math.round(v * 10) / 10),
    );
  }
  return points;
}

await writeFile(OUT, `${JSON.stringify({ upper: hand(CUTS.upper), lower: hand(CUTS.lower) })}\n`);
console.log(`Wrote ${OUT}`);
