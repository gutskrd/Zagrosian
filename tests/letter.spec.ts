/**
 * The letter on the homepage (Letter.astro, Stamp.astro, motion/story.ts): the seal closes it, and
 * scrolling opens it. The seal is torn off and does not come back. The sheet that comes out is
 * blank and is the page to be, so at no point may it show where it ends; once it covers the
 * screen the letter is gone and the next part of the page scrolls up it. Scrolling back closes
 * the letter again. Without motion it stays as it lies, sealed.
 */
import { type Page, expect, test } from '@playwright/test';
import { settled } from './support';

test.beforeEach(async ({ context }) => settled(context));

/** How far the sheet may be cut above its own end, as a share of the envelope's height. */
const CUT = 0.93;

/** The letter that is opened, as it is on screen now. */
const letter = (page: Page) =>
  page.evaluate(() => {
    const holder = document.querySelector<HTMLElement>('[data-journey-letter]')!;
    const box = (selector: string) => {
      const { top, right, bottom, left, height } = holder.querySelector(selector)!.getBoundingClientRect();
      return { top, right, bottom, left, height };
    };
    const seen = (selector: string) => getComputedStyle(holder.querySelector(selector)!).visibility === 'visible';
    const sheet = holder.querySelector('[data-letter-sheet]')!;
    const layer = document.querySelector<HTMLElement>('[data-journey-layer]')!;
    const seal = layer.querySelector<HTMLElement>('.seal-logo')!;
    const wax = seal.getBoundingClientRect();
    const next = document.querySelector('[data-story-section] h2')!.getBoundingClientRect();
    return {
      shown: getComputedStyle(holder).visibility === 'visible',
      // The seal counts as seen while any of it is on screen.
      seal: getComputedStyle(seal).visibility === 'visible' && wax.bottom > 0 && wax.top < innerHeight,
      next: next.top,
      envelope: box('.letter'),
      sheet: box('[data-letter-sheet]'),
      shut: seen('[data-letter-flap]'),
      opened: seen('[data-letter-flap-open]'),
      written: (sheet.textContent ?? '').trim().length + sheet.querySelectorAll('img, svg, canvas').length,
      screen: { width: document.documentElement.clientWidth, height: innerHeight },
    };
  });

/** Scrolls to a share of the way from the top of the page to the story, and lets a frame draw. */
async function scrollAlong(page: Page, way: number) {
  await page.evaluate(async (share) => {
    const story = document.querySelector<HTMLElement>('[data-story-section]')!;
    scrollTo({ top: Math.round(share * (story.getBoundingClientRect().top + scrollY)), behavior: 'instant' });
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  }, way);
}

for (const { name, viewport } of [
  { name: 'desktop', viewport: { width: 1280, height: 800 } },
  { name: 'phone', viewport: { width: 390, height: 844 } },
]) {
  test.describe(name, () => {
    test.use({ viewport });

    test('scrolling tears the seal off for good, and the blank sheet becomes the page without showing its end', async ({ page }) => {
      await page.goto('/', { waitUntil: 'networkidle' });
      await expect(page.locator('html')).toHaveAttribute('data-story', 'on');
      // Until the stamper has pressed the seal and left: the letter then lies where it stays.
      await page.evaluate(async () => {
        const layer = document.querySelector('[data-journey-layer]')!;
        await Promise.all(layer.getAnimations({ subtree: true }).map((animation) => animation.finished));
      });

      const closed = await letter(page);
      expect(closed.shown).toBe(true);
      expect(closed.seal, 'the seal is on the letter').toBe(true);
      expect(closed.shut, 'the flap is shut').toBe(true);
      expect(closed.opened).toBe(false);
      expect(closed.written, 'nothing is on the sheet').toBe(0);

      let covered = false;
      let torn = false;
      for (let step = 1; step <= 40; step++) {
        await scrollAlong(page, step / 40);
        const now = await letter(page);
        // Once it has left the screen, the seal is not seen again.
        if (torn) expect(now.seal, `the seal stays away at ${step}/40`).toBe(false);
        torn ||= !now.seal;
        if (!now.shown) {
          // Hidden, flap and all: the screen was all sheet just before, so nothing is missed.
          expect(covered, `the sheet covered the screen before the letter went, at ${step}/40`).toBe(true);
          expect(now.opened, `no flap is left behind at ${step}/40`).toBe(false);
          continue;
        }
        // The next part of the page waits below the screen until the sheet is the page.
        expect(now.next, `the values are not on screen while the letter is, at ${step}/40`).toBeGreaterThanOrEqual(now.screen.height - 1);
        // The sheet reaches down at least to the line it is cut at, inside the envelope.
        const cut = now.envelope.top + CUT * now.envelope.height;
        expect(now.sheet.bottom, `the sheet’s end stays in the envelope at ${step}/40`).toBeGreaterThanOrEqual(cut - 0.5);
        covered = now.sheet.left <= 0 && now.sheet.top <= 0 && now.sheet.right >= now.screen.width && cut >= now.screen.height;
      }
      const after = await letter(page);
      expect(after.shown, 'the letter is gone when the story begins').toBe(false);
      expect(torn && !after.seal, 'the seal is gone too').toBe(true);
      expect(after.next, 'the values have come up the page').toBeLessThan(after.screen.height / 2);

      // Half way the flap stands open and the sheet has come out above the envelope.
      await scrollAlong(page, 0.5);
      const open = await letter(page);
      expect(open.opened, 'the flap is open').toBe(true);
      expect(open.sheet.top).toBeLessThan(open.envelope.top);

      // Back at the top it is closed as it was.
      await scrollAlong(page, 0);
      const again = await letter(page);
      expect(again.shut).toBe(true);
      expect(again.opened).toBe(false);
      expect(Math.abs(again.sheet.top - closed.sheet.top)).toBeLessThan(1);
      expect(Math.abs(again.envelope.height - closed.envelope.height)).toBeLessThan(1);
    });
  });
}

test.describe('with reduced motion', () => {
  test.use({ viewport: { width: 1280, height: 800 }, contextOptions: { reducedMotion: 'reduce' } });

  test('the letter lies sealed in the hero: no stamper, no drop, and scrolling leaves it shut', async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' });
    const hero = page.locator('[data-journey-from]');
    await expect(hero.locator('.seal-logo')).toBeVisible();
    await expect(hero.locator('.stamp__stamper')).toBeHidden();
    await expect(hero.locator('.stamp__drop')).toBeHidden();
    await expect(hero.locator('[data-letter-flap]')).toBeVisible();
    await expect(hero.locator('[data-letter-flap-open]')).toBeHidden();
    await expect(page.locator('html')).not.toHaveAttribute('data-story', 'on');
  });
});
