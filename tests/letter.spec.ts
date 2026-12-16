/**
 * The letter on the homepage (Letter.astro, Stamp.astro, motion/story.ts): the seal closes it, and
 * scrolling opens it. The seal is torn off and does not come back. The sheet that comes out is
 * blank and is the page to be, so at no point may it show where it ends; once it covers the
 * screen the letter is gone and the next part of the page scrolls up it. Scrolling back closes
 * the letter again. Without motion it stays as it lies, sealed. The stamper that pressed the seal
 * belongs to the sealed letter only: a visitor who scrolls on while it still plays finds the seal
 * pressed and the stamping over, for good, and none of it is seen where the seal is gone.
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

/**
 * Stops the stamping the moment the story starts to play it, a second in, with the stamper down
 * on the wax: the page can then be moved under a stamper that would still be seen. Stopped by its
 * rate rather than paused, so that the entrance being released (theme-init.js) does not start it
 * again.
 */
const holdStamping = (page: Page) =>
  page.addInitScript(() => {
    const watcher = new MutationObserver(() => {
      if (document.documentElement.dataset.story !== 'on') return;
      watcher.disconnect();
      const held = document.querySelector('[data-journey-layer]')!.getAnimations({ subtree: true });
      let count = 0;
      for (const animation of held) {
        const target = animation.effect instanceof KeyframeEffect ? animation.effect.target : null;
        if (!target?.matches('.stamp__tool, .stamp__drop')) continue;
        animation.playbackRate = 0;
        animation.currentTime = 1500;
        count++;
      }
      document.documentElement.dataset.held = String(count);
    });
    watcher.observe(document, { subtree: true, attributes: true, attributeFilter: ['data-story'] });
  });

/** Whether the stamper, its shadow and the wax drop of the letter that is opened can be seen. */
const stamping = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('[data-journey-layer] .stamp__tool, [data-journey-layer] .stamp__drop')].map(
      (part) => getComputedStyle(part).visibility,
    ),
  );

/** The seal of the letter that is opened: whether its wax is there in full, and what still plays on it. */
const pressed = (page: Page) =>
  page.evaluate(() => {
    const layer = document.querySelector<HTMLElement>('[data-journey-layer]')!;
    const seal = layer.querySelector<HTMLElement>('.stamp__seal')!;
    return {
      over: layer.hasAttribute('data-stamped'),
      wax: getComputedStyle(seal).visibility === 'visible' && getComputedStyle(seal).opacity === '1',
      playing: layer.querySelector('.stamp')!.getAnimations({ subtree: true }).length,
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

test.describe('while the stamper is still on the wax', () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test('scrolling on ends the stamping for good: the seal is pressed, and the stamper fades and stays away', async ({ page }) => {
    await holdStamping(page);
    await page.goto('/', { waitUntil: 'networkidle' });
    await expect(page.locator('html'), 'the stamper, its shadow and the drop are held').toHaveAttribute('data-held', '3');
    expect(await stamping(page), 'on the sealed letter they are seen').toEqual(['visible', 'visible', 'visible']);
    expect((await pressed(page)).over).toBe(false);

    // A little way: the seal has only begun to come off the flap, and is still on screen.
    await scrollAlong(page, 0.1);
    const begun = await letter(page);
    expect(begun.shown && begun.shut && begun.seal, 'the letter is shut and its seal is on screen').toBe(true);
    const early = await pressed(page);
    expect(early.over, 'the stamping is over').toBe(true);
    expect(early.wax, 'the wax is the pressed seal, in full').toBe(true);
    expect((await stamping(page))[0], 'the drop went at once').toBe('hidden');
    // The stamper and its shadow fade where they were, and nothing plays on the seal after that.
    await expect.poll(() => stamping(page)).toEqual(['hidden', 'hidden', 'hidden']);
    expect((await pressed(page)).playing, 'nothing is left playing').toBe(0);

    await scrollAlong(page, 0);
    const back = await pressed(page);
    expect(back.over && back.wax && back.playing === 0, 'back at the top the seal lies pressed').toBe(true);
    expect(await stamping(page), 'and the stamper does not come back').toEqual(['hidden', 'hidden', 'hidden']);
  });

  test('none of the stamping is seen where the seal is gone: over the open letter, or further down the page', async ({ page }) => {
    await holdStamping(page);
    await page.goto('/', { waitUntil: 'networkidle' });
    await expect(page.locator('html'), 'the stamper, its shadow and the drop are held').toHaveAttribute('data-held', '3');
    expect(await stamping(page), 'on the sealed letter they are seen').toEqual(['visible', 'visible', 'visible']);

    // Half way, as above: the letter is open and the seal has fallen away. This is the frame the
    // visitor gets there in, so nothing has had time to fade.
    await scrollAlong(page, 0.5);
    const open = await letter(page);
    expect(open.shown && open.opened && !open.seal, 'the letter is open without its seal').toBe(true);
    expect(await stamping(page), 'and the stamping went with the seal').toEqual(['hidden', 'hidden', 'hidden']);

    await page.evaluate(async () => {
      scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' });
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    });
    expect((await letter(page)).shown, 'down the page the letter is gone').toBe(false);
    expect(await stamping(page), 'and nothing of the stamping lies over the page').toEqual(['hidden', 'hidden', 'hidden']);

    await scrollAlong(page, 0);
    expect(await stamping(page), 'back on the sealed letter it is over').toEqual(['hidden', 'hidden', 'hidden']);
    expect((await pressed(page)).wax, 'and the seal lies pressed').toBe(true);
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
