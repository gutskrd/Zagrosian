/**
 * The letter on the homepage (Letter.astro, SealLogo.astro, motion/story.ts): the seal closes it,
 * and scrolling opens it. The seal lies on the letter from the start, one picture and nothing
 * else, and lies still: it does not follow the mouse. It is torn off and does not come back. The sheet that comes out is blank and is the page
 * to be, so at no point may it show where it ends; once it covers the screen the letter is gone
 * and the next part of the page scrolls up it. Scrolling back closes the letter again. Without
 * motion it stays as it lies, sealed.
 *
 * That next part is the story's three values, which stand together: none is dimmed for another.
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

    test('the three values stand together all through the story: none is dimmed for another', async ({ page }) => {
      await page.goto('/', { waitUntil: 'networkidle' });
      await expect(page.locator('html')).toHaveAttribute('data-story', 'on');
      // From a screen before the story to its end: each value's own strength and colour.
      for (let step = 0; step <= 30; step++) {
        const values = await page.evaluate(async (share) => {
          const story = document.querySelector<HTMLElement>('[data-story-section]')!;
          const from = story.getBoundingClientRect().top + scrollY - innerHeight;
          scrollTo({ top: Math.round(from + share * story.offsetHeight), behavior: 'instant' });
          await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
          return [...story.querySelectorAll<HTMLElement>('h2 .story__value')].map((value) => {
            const { opacity, color } = getComputedStyle(value);
            return { opacity, color };
          });
        }, step / 30);
        expect(values, `three values at ${step}/30`).toHaveLength(3);
        for (const value of values) expect(value, `at ${step}/30`).toEqual({ opacity: '1', color: values[0].color });
      }
    });

    test('scrolling tears the seal off for good, and the blank sheet becomes the page without showing its end', async ({ page }) => {
      await page.goto('/', { waitUntil: 'networkidle' });
      await expect(page.locator('html')).toHaveAttribute('data-story', 'on');
      // Until the entrance is over: the letter then lies where it stays, with nothing left playing.
      const lying = await page.evaluate(async () => {
        const layer = document.querySelector('[data-journey-layer]')!;
        await Promise.all(layer.getAnimations({ subtree: true }).map((animation) => animation.finished));
        return {
          playing: layer.getAnimations({ subtree: true }).length,
          pictures: layer.querySelectorAll('.journey__art img').length,
        };
      });
      expect(lying, 'the seal is one picture, at rest').toEqual({ playing: 0, pictures: 1 });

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

test.describe('as the page arrives', () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test('the seal is set on the letter at full strength: its wax is never faded or blurred', async ({ page }) => {
    // Every frame from the first: how many showed the seal, and in how many it was thinned.
    await page.addInitScript(() => {
      const seen = { frames: 0, thinned: 0 };
      Object.assign(window, { sealSeen: seen });
      const look = () => {
        const picture = document.querySelector('[data-journey-layer] .seal-logo img');
        if (picture && document.documentElement.dataset.story === 'on') {
          let strength = 1;
          let blurred = false;
          for (let node: Element | null = picture; node; node = node.parentElement) {
            const style = getComputedStyle(node);
            strength *= Number(style.opacity);
            blurred ||= style.filter !== 'none';
          }
          seen.frames++;
          if (strength < 1 || blurred) seen.thinned++;
        }
        requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
    });
    await page.goto('/', { waitUntil: 'networkidle' });
    await expect(page.locator('html')).toHaveAttribute('data-story', 'on');
    await page.evaluate(async () => {
      const layer = document.querySelector('[data-journey-layer]')!;
      await Promise.all(layer.getAnimations({ subtree: true }).map((animation) => animation.finished));
    });
    const seen = await page.evaluate(() => (window as unknown as { sealSeen: { frames: number; thinned: number } }).sealSeen);
    expect(seen.frames, 'the entrance was watched').toBeGreaterThan(10);
    expect(seen.thinned, 'frames in which the wax was faded or blurred').toBe(0);
  });
});

test.describe('with a mouse', () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test('the seal lies still on the letter: it does not follow the pointer', async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' });
    await expect(page.locator('html')).toHaveAttribute('data-story', 'on');
    await page.evaluate(async () => {
      const layer = document.querySelector('[data-journey-layer]')!;
      await Promise.all(layer.getAnimations({ subtree: true }).map((animation) => animation.finished));
    });
    const where = () =>
      page.evaluate(() => {
        const { x, y, width, height } = document.querySelector('[data-journey-layer] .seal-logo img')!.getBoundingClientRect();
        return [x, y, width, height].map((value) => Math.round(value * 100) / 100);
      });
    const lying = await where();
    // From one corner of the window to the other, across the seal, and time for anything to follow.
    await page.mouse.move(40, 760);
    await page.mouse.move(1240, 60, { steps: 12 });
    await page.waitForTimeout(700);
    expect(await where(), 'the seal is where it lay').toEqual(lying);
    await page.mouse.move(640, 400, { steps: 6 });
    await page.waitForTimeout(400);
    expect(await where(), 'and stays there').toEqual(lying);
  });
});

test.describe('on a phone held sideways', () => {
  test.use({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true });

  test('the letter lies below the first screen, comes up with the page and is never laid under the hero’s text', async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' });
    await expect(page.locator('html')).toHaveAttribute('data-story', 'on');
    // What of the hero's text the letter that is opened lies under, and whether its seal has been seen.
    const now = () =>
      page.evaluate(() => {
        const holder = document.querySelector<HTMLElement>('[data-journey-letter]')!;
        const parts = [holder.querySelector('.letter')!, holder.querySelector('[data-letter-flap-open]')!]
          .filter((part) => getComputedStyle(part).visibility === 'visible')
          .map((part) => part.getBoundingClientRect());
        const wax = document.querySelector('[data-journey-layer] .seal-logo')!;
        const seal = wax.getBoundingClientRect();
        return {
          under: [...document.querySelectorAll('.hero__title, .hero__lead, .hero__actions a')]
            .filter((piece) => {
              const text = piece.getBoundingClientRect();
              const seen = text.bottom > 0 && text.top < innerHeight;
              return (
                seen &&
                parts.some((part) => text.left < part.right && text.right > part.left && text.top < part.bottom && text.bottom > part.top)
              );
            })
            .map((piece) => piece.className.split(' ')[0]),
          shut: getComputedStyle(holder.querySelector('[data-letter-flap]')!).visibility === 'visible',
          sealed: getComputedStyle(wax).visibility === 'visible' && seal.top >= 0 && seal.bottom <= innerHeight,
        };
      });

    let sealed = false;
    for (let step = 0; step <= 60; step++) {
      await scrollAlong(page, step / 60);
      const here = await now();
      expect(here.under, `the letter lies under none of the text at ${step}/60`).toEqual([]);
      // The whole seal is on screen at some point before the flap opens.
      sealed ||= here.shut && here.sealed;
    }
    expect(sealed, 'the seal was seen whole on the shut letter').toBe(true);
  });
});

test.describe('with reduced motion', () => {
  test.use({ viewport: { width: 1280, height: 800 }, contextOptions: { reducedMotion: 'reduce' } });

  test('the letter lies sealed in the hero, and the story does not play', async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' });
    const hero = page.locator('[data-journey-from]');
    await expect(hero.locator('.seal-logo')).toBeVisible();
    await expect(hero.getByRole('img')).toHaveCount(1);
    await expect(hero.locator('[data-letter-flap]')).toBeVisible();
    await expect(hero.locator('[data-letter-flap-open]')).toBeHidden();
    await expect(page.locator('html')).not.toHaveAttribute('data-story', 'on');
  });
});
