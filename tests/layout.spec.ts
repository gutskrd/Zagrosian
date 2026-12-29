/**
 * Every page in every locale at six viewport sizes, from a small phone to a large monitor: nothing
 * overflows or is clipped, and every interactive target is at least 24x24px (WCAG 2.2 SC 2.5.8).
 * The text comes in seven sizes, and the sections stand on the same twelve columns.
 */
import { expect, test } from '@playwright/test';
import { companyPages, missing, pages } from './support';

const sizes = [
  { width: 320, height: 640 },
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
  { width: 1440, height: 900 },
  { width: 1920, height: 1080 },
];

for (const viewport of sizes) {
  test.describe(`${viewport.width}px`, () => {
    // Reduced motion puts every section at rest.
    test.use({ viewport, contextOptions: { reducedMotion: 'reduce' }, deviceScaleFactor: 1 });

    test('has no overflow, clipping or undersized tap targets', async ({ page }) => {
      const issues: string[] = [];
      for (const path of [...pages, ...companyPages, ...missing]) {
        await page.goto(path, { waitUntil: 'networkidle' });
        const found = await page.evaluate(() => {
          const out: string[] = [];
          const width = document.documentElement.clientWidth;
          const overflow = document.documentElement.scrollWidth - width;
          if (overflow > 0) out.push(`the page is ${overflow}px too wide`);
          // Excluded: decorative art that intentionally bleeds, the carousels (their neighbouring
          // slides run off the edge), visually hidden text, and closed popovers.
          const exempt = '.visually-hidden, [popover], .site-footer__mark, .hero__phones, .legends__list';
          for (const element of document.querySelectorAll<HTMLElement>('h1, h2, h3, p, a, button, li, dd, dt, span')) {
            const style = getComputedStyle(element);
            if (style.display === 'none' || style.visibility === 'hidden' || element.closest(exempt)) continue;
            const box = element.getBoundingClientRect();
            if (box.width === 0) continue;
            const name = `${element.localName}.${element.className.toString().split(' ')[0]} "${element.textContent?.trim().slice(0, 24)}"`;
            if (box.right > width + 0.5 || box.left < -0.5) out.push(`${name} spans ${Math.round(box.left)} to ${Math.round(box.right)}`);
            if (element.scrollWidth > element.clientWidth + 1 && style.overflowX !== 'visible') out.push(`${name} is cut off`);
          }
          // Links within running text are exempt from the target size requirement.
          for (const element of document.querySelectorAll<HTMLElement>('a, button, summary')) {
            const box = element.getBoundingClientRect();
            if (getComputedStyle(element).display === 'none' || box.width === 0) continue;
            if (element.closest('[popover], .skip-link, .legal__content, .contact__note, .showcase__soon-text')) continue;
            if (box.width < 24 || box.height < 24) {
              out.push(`target ${Math.round(box.width)}x${Math.round(box.height)}: "${element.textContent?.trim().slice(0, 20)}"`);
            }
          }
          return [...new Set(out)];
        });
        issues.push(...found.map((issue) => `${path}: ${issue}`));
      }
      expect(issues).toEqual([]);
    });
  });
}

for (const width of [390, 1440]) {
  test(`text comes in seven sizes and no others, ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const sizes = new Set<number>();
    for (const path of ['/', '/ku', '/fa', '/privacy', '/company', '/no-such-page']) {
      await page.goto(path);
      const found = await page.evaluate(() => {
        const all: number[] = [];
        const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        while (texts.nextNode()) {
          const element = texts.currentNode.parentElement;
          // Excluded: Hevalo's name and the letters in the cards' pictures, which are drawings.
          if (
            !texts.currentNode.textContent?.trim() ||
            element?.closest('script, style, svg, [popover], .hevalo__head h2, .alphabet, .peyvok')
          )
            continue;
          if (element) all.push(Math.round(parseFloat(getComputedStyle(element).fontSize) * 10) / 10);
        }
        return all;
      });
      for (const size of found) sizes.add(size);
    }
    expect([...sizes].sort((a, b) => a - b)).toHaveLength(7);
  });
}

for (const width of [1024, 1440, 1920]) {
  test(`the sections stand on the same twelve columns, ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    for (const path of ['/', '/ar']) {
      await page.goto(path);
      const off = await page.evaluate(() => {
        const gap = 20;
        const page = document.querySelector('.hevalo__facts')?.getBoundingClientRect();
        if (!page) throw new Error('no facts');
        const column = (page.width - 11 * gap) / 12 + gap;
        const rtl = document.documentElement.dir === 'rtl';
        const selectors =
          '.hero__title, .hero__aside, .card, .about__body, .about__media, .about__proverb, #faq h2, #faq details, #contact h2, .site-footer__about, .site-footer nav';
        return [...document.querySelectorAll(selectors)].flatMap((element) => {
          const box = element.getBoundingClientRect();
          const at = (rtl ? page.right - box.right : box.left - page.left) / column;
          return Math.abs(at - Math.round(at)) * column > 1
            ? [`${element.className || element.id || element.localName} at column ${(at + 1).toFixed(2)}`]
            : [];
        });
      });
      expect(off, path).toEqual([]);
    }
  });
}
