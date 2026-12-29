/**
 * What moves on the homepage, and what stops it. The two carousels (Hevalo's phones and its legends)
 * turn by themselves while they're on screen, can be paused (WCAG 2.2.2), and stop for good once
 * someone takes over with a mark, a neighbouring slide or a swipe. The scenes on Hevalo's cards wait
 * until they're seen and play once. Night falls on the legends with the scroll, and buttons answer.
 * With reduced motion nothing moves by itself, and without JavaScript everything is there.
 */
import { type Locator, type Page, expect, test } from '@playwright/test';
import { settled } from './support';

test.beforeEach(async ({ context, javaScriptEnabled }) => {
  if (javaScriptEnabled !== false) await settled(context);
});

const carousels = [
  { name: 'phones', selector: '.hero__stage', slides: 3 },
  { name: 'legends', selector: '.legends', slides: 5 },
];

/** The slide in front, by its place in the markup. */
const inFront = (root: Locator) =>
  root.locator('[data-carousel-slide]').evaluateAll((slides) => slides.findIndex((slide) => (slide as HTMLElement).dataset.pos === '0'));

/** Skips to the end of the wait before the next slide. */
const endWait = (root: Locator) =>
  root.evaluate((element) => {
    for (const animation of element.getAnimations({ subtree: true })) {
      if ((animation as CSSAnimation).animationName === 'carousel-turn') animation.finish();
    }
  });

async function open(page: Page, selector: string, path = '/') {
  await page.goto(path);
  const root = page.locator(selector);
  await root.locator('[data-carousel-track]').scrollIntoViewIfNeeded();
  return root;
}

for (const { name, selector, slides } of carousels) {
  test(`${name}: turn by themselves, pause and start again`, async ({ page }) => {
    const root = await open(page, selector);
    const toggle = root.locator('[data-carousel-toggle]');
    await expect(toggle).toHaveAccessibleName('Pause');
    await expect(root).toHaveAttribute('data-in-view', '');
    for (let turn = 1; turn <= slides; turn++) {
      await endWait(root);
      await expect.poll(() => inFront(root)).toBe(turn % slides);
      await expect(root.locator('[data-carousel-mark][aria-current="true"]')).toHaveCount(1);
    }

    await toggle.click();
    await expect(toggle).toHaveAccessibleName('Play');
    expect(
      await root.evaluate((element) => element.getAnimations({ subtree: true }).map((a) => (a as CSSAnimation).animationName)),
    ).not.toContain('carousel-turn');
    await toggle.click();
    await expect(toggle).toHaveAccessibleName('Pause');
  });

  test(`${name}: stop once someone picks a slide`, async ({ page }) => {
    const root = await open(page, selector);
    await root.locator('[data-carousel-mark]').nth(2).click();
    expect(await inFront(root)).toBe(2);
    await expect(root.locator('[data-carousel-mark]').nth(2)).toHaveAttribute('aria-current', 'true');
    await expect(root).toHaveAttribute('data-carousel', 'paused');
  });

  test(`${name}: don't turn with reduced motion, but can be turned`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const root = await open(page, selector);
    await expect(root.locator('[data-carousel-toggle]')).toBeHidden();
    await expect(root).toHaveAttribute('data-carousel', '');
    await root.locator('[data-carousel-mark]').nth(1).click();
    expect(await inFront(root)).toBe(1);
  });
}

test('the phones wait while they are off screen', async ({ page }) => {
  const root = await open(page, '.hero__stage');
  await expect(root).toHaveAttribute('data-in-view', '');
  await page.locator('#contact').scrollIntoViewIfNeeded();
  await expect(root).not.toHaveAttribute('data-in-view', '');
});

for (const [path, next] of [
  ['/', -1],
  ['/ar', 1],
] as const) {
  test.describe(`swiping, ${path}`, () => {
    test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

    test('a swipe forward brings the next poster, a small one springs back', async ({ page }) => {
      const root = await open(page, '.legends', path);
      const track = root.locator('[data-carousel-track]');
      const box = await track.boundingBox();
      if (!box) throw new Error('no track');
      const touch = await page.context().newCDPSession(page);
      const y = box.y + box.height / 2;
      const swipe = async (distance: number, pause: number) => {
        const point = (x: number) => [{ x, y }];
        await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: point(195) });
        for (let step = 1; step <= 5; step++) {
          await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: point(195 + (distance * step) / 5) });
          await page.waitForTimeout(pause);
        }
        await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      };
      await swipe(next * 24, 90);
      expect(await inFront(root)).toBe(0);
      await swipe(next * 150, 20);
      expect(await inFront(root)).toBe(1);
      await expect(root).toHaveAttribute('data-carousel', 'paused');
      await expect(root).not.toHaveAttribute('data-dragging', '');
      await swipe(-next * 150, 20);
      expect(await inFront(root)).toBe(0);
    });
  });
}

test('the photographs drift in their frames and Hevalo’s name grows as the page scrolls', async ({ page }) => {
  await page.goto('/');
  for (const [selector, property] of [
    ['.hero__backdrop img', 'transform'],
    ['.about__photo--tree img', 'transform'],
    ['.about__photo--village img', 'transform'],
    ['.hevalo__icon', 'scale'],
    ['.hevalo__head h2', 'scale'],
  ] as const) {
    const at = (share: number) =>
      page.locator(selector).evaluate(
        async (element, [name, place]) => {
          const top = (element.closest('.hero__backdrop, .about__photo') ?? element).getBoundingClientRect().top;
          scrollTo({ top: scrollY + top - innerHeight * place, behavior: 'instant' });
          await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
          return getComputedStyle(element).getPropertyValue(name);
        },
        [property, share] as const,
      );
    const low = await at(0.95);
    expect(low, `${selector} coming in`).not.toBe('none');
    expect(await at(0.4), `${selector} further up`).not.toBe(low);
  }
});

for (const [path, start] of [
  ['/', 1],
  ['/ar', -1],
] as const) {
  test(`the phones at the sides are turned to face the middle, ${path}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const root = await open(page, '.hero__stage', path);
    const turned = () =>
      root.locator('[data-carousel-slide]').evaluateAll((slides) =>
        slides.map((slide) => {
          const edge = slide.querySelector('.phone__edge')?.getBoundingClientRect();
          const face = slide.querySelector('.phone__body')?.getBoundingClientRect();
          const middle = innerWidth / 2;
          if (!edge || !face) throw new Error('no phone');
          return {
            angle: getComputedStyle(slide).rotate,
            // Its side is seen on the outside.
            outside:
              Math.sign(edge.left + edge.width / 2 - (face.left + face.width / 2)) === Math.sign(face.left + face.width / 2 - middle),
          };
        }),
      );
    const [front, next, previous] = await turned();
    expect(front?.angle).toBe('y 0deg');
    expect(next).toEqual({ angle: `y ${-30 * start}deg`, outside: true });
    expect(previous).toEqual({ angle: `y ${30 * start}deg`, outside: true });
    await root.locator('[data-carousel-mark]').nth(1).click();
    expect((await turned()).map(({ angle }) => angle)).toEqual([`y ${30 * start}deg`, 'y 0deg', `y ${-30 * start}deg`]);
  });
}

/** The legends, `share` of the way through their pass up the screen: do they reach its edge, and how much dusk is left? */
const legendsAt = (page: Page, share: number) =>
  page.locator('.legends').evaluate(async (element, place) => {
    const box = element.getBoundingClientRect();
    scrollTo({ top: scrollY + box.top - innerHeight + place * (box.height + innerHeight), behavior: 'instant' });
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    const { top, bottom } = element.getBoundingClientRect();
    const height = (Math.max(top, 80) + Math.min(bottom, innerHeight)) / 2;
    const shows = (x: number) => element.contains(document.elementFromPoint(x, height));
    const card = document.querySelector('.hevalo__facts')?.getBoundingClientRect().left ?? 0;
    const dusk = getComputedStyle(element, '::before');
    return {
      atEdge: shows(2),
      asWideAsCards: shows(card + 2) && !shows(card - 2),
      dusk: dusk.content === 'none' ? 0 : Number(dusk.opacity),
    };
  }, share);

test('night falls on the legends as the page scrolls: a card at dusk opens to the edges of the screen', async ({ page }) => {
  await page.goto('/');
  expect(await legendsAt(page, 0.05)).toEqual({ atEdge: false, asWideAsCards: true, dusk: 1 });
  const { dusk } = await legendsAt(page, 0.3);
  expect(dusk).toBeGreaterThan(0);
  expect(dusk).toBeLessThan(1);
  expect(await legendsAt(page, 0.6)).toEqual({ atEdge: true, asWideAsCards: false, dusk: 0 });
});

test('with reduced motion it is night from the start, on a card as wide as the others', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  for (const share of [0.05, 0.6]) {
    expect(await legendsAt(page, share)).toEqual({ atEdge: false, asWideAsCards: true, dusk: 0 });
  }
});

for (const [path, out] of [
  ['/', 1],
  ['/fa', -1],
] as const) {
  test(`a button's arrow leaves the way it points and the next one takes its place, ${path}`, async ({ page }) => {
    await page.goto(path);
    const button = page.locator('.hero .cta').first();
    const arrows = () =>
      button.locator('.cta__arrow').evaluateAll((all) =>
        all.map((arrow) => {
          const [x = '0', y = '0'] = getComputedStyle(arrow).translate.replace('none', '0 0').split(' ');
          return [Math.sign(parseFloat(x)), Math.sign(parseFloat(y))].map((sign) => sign + 0);
        }),
      );
    expect(await arrows()).toEqual([
      [0, 0],
      [-out, 1],
    ]);
    await button.hover();
    await expect.poll(arrows).toEqual([
      [out, -1],
      [0, 0],
    ]);
    await page.mouse.move(0, 0);
    await expect.poll(async () => (await arrows())[0]).toEqual([0, 0]);
  });
}

test('the scenes wait until they are seen, then play once', async ({ page }) => {
  await page.goto('/');
  const scenes = page.locator('[data-scene]');
  await expect(scenes).toHaveCount(4);
  for (const scene of await scenes.all()) await expect(scene).toHaveAttribute('data-scene', 'waiting');
  for (const scene of await scenes.all()) {
    await scene.evaluate((element) => element.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await expect(scene).toHaveAttribute('data-scene', 'playing');
  }
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('every poster is in view with its title, and nothing waits to play', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('.controls').first()).toBeHidden();
    const width = page.viewportSize()?.width ?? 0;
    for (const poster of await page.locator('.legends__item').all()) {
      const box = await poster.boundingBox();
      expect(box?.x).toBeGreaterThanOrEqual(0);
      expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(width);
      await expect(poster.locator('.legends__caption')).toHaveCSS('opacity', '1');
    }
    await expect(page.locator('.letters__note')).toHaveCSS('opacity', '1');
    for (const scene of await page.locator('[data-scene]').all()) await expect(scene).toHaveAttribute('data-scene', '');
  });
});
