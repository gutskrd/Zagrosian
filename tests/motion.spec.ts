/**
 * What moves on the homepage, and what stops it. The two carousels (Hevalo's phones and its legends)
 * turn by themselves while they're on screen, can be paused (WCAG 2.2.2), and stop for good once
 * someone takes over with a mark, a neighbouring slide or a swipe. The scenes on Hevalo's cards wait
 * until they're seen and play once. Night falls on the legends with the scroll, and buttons answer.
 * With reduced motion nothing moves by itself, and without JavaScript everything is there.
 */
import { type Locator, type Page, expect, test } from '@playwright/test';
import { kurdish } from '../src/site';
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

    test('a swipe forward brings the next book, a small one springs back', async ({ page }) => {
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
      round: / round [1-9]/.test(getComputedStyle(element).clipPath),
      dusk: dusk.content === 'none' ? 0 : Number(dusk.opacity),
    };
  }, share);

test('night falls on the legends as the page scrolls: a card at dusk opens to the edges of the screen', async ({ page }) => {
  await page.goto('/');
  expect(await legendsAt(page, 0.05)).toEqual({ atEdge: false, asWideAsCards: true, round: true, dusk: 1 });
  const { dusk } = await legendsAt(page, 0.3);
  expect(dusk).toBeGreaterThan(0);
  expect(dusk).toBeLessThan(1);
  expect(await legendsAt(page, 0.6)).toEqual({ atEdge: true, asWideAsCards: false, round: false, dusk: 0 });
});

test('the legends are books: a title on the cover and the same down the spine, and pages at the other side', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  const books = await page.locator('.legends__item').evaluateAll((all) =>
    all.map((book) => {
      const part = (name: string) => {
        const element = book.querySelector<HTMLElement>(`.legends__${name}`);
        if (!element) throw new Error(`no ${name}`);
        return element;
      };
      const seen = (name: string) => part(name).getBoundingClientRect();
      return {
        pos: Number((book as HTMLElement).dataset.pos),
        title: part('title').textContent.trim(),
        spineTitle: part('spine').dataset.title,
        cloth: getComputedStyle(part('cover')).backgroundColor,
        spineCloth: getComputedStyle(part('spine')).backgroundColor,
        // The pages start at the cover's edge: crossing it, Chrome leaves part of the cover out.
        pagesAtEdge: part('pages').offsetLeft === part('cover').offsetWidth,
        showsSpine: seen('spine').left < seen('cover').left - 4,
        showsPages: seen('pages').right > seen('cover').right + 4,
      };
    }),
  );
  expect(new Set(books.map(({ cloth }) => cloth)).size).toBe(books.length);
  for (const { title, pos, ...book } of books) {
    expect(book.spineTitle, title).toBe(title);
    expect(book.spineCloth, title).toBe(book.cloth);
    expect(book.pagesAtEdge, title).toBe(true);
    // Seen from outside the ring: those on the right show their spines, those on the left their pages.
    if (pos > 0) expect(book.showsSpine, title).toBe(true);
    if (pos < 0) expect(book.showsPages, title).toBe(true);
  }
});

test('with reduced motion it is night from the start, on a card as wide as the others', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  for (const share of [0.05, 0.6]) {
    expect(await legendsAt(page, share)).toEqual({ atEdge: false, asWideAsCards: true, round: true, dusk: 0 });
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

test('the pigeon comes from outside: over the hills and through the window, not over the wall', async ({ page }) => {
  await page.goto('/');
  const scene = page.locator('.letters');
  await scene.evaluate((element) => element.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await expect(scene).toHaveAttribute('data-scene', 'playing');
  const flight = await scene.evaluate((element) => {
    const bird = element.querySelector('.letters__flight');
    const picture = element.querySelector('.letters__window')?.getBoundingClientRect();
    const come = bird?.getAnimations()[0];
    if (!bird || !picture || !come) throw new Error('no pigeon');
    come.pause();
    // The opening of the window in the picture, which fills its frame and is square.
    const side = Math.max(picture.width, picture.height);
    const [x, y] = [picture.left + (picture.width - side) / 2, picture.top + (picture.height - side) / 2];
    const opening = { left: x + 0.223 * side, right: x + 0.789 * side, top: y + 0.191 * side, bottom: y + 0.733 * side };
    const { delay = 0, duration } = come.effect?.getComputedTiming() ?? {};
    return Array.from({ length: 21 }, (_, step) => {
      come.currentTime = delay + (Number(duration) * step) / 20.001;
      const box = bird.getBoundingClientRect();
      const inside = box.left > opening.left && box.right < opening.right && box.top > opening.top && box.bottom < opening.bottom;
      return { size: box.width / side, inside };
    });
  });
  expect(flight[0]?.size).toBeLessThan(0.03);
  flight.reduce((before, now) => {
    expect(now.size).toBeGreaterThan(before.size);
    return now;
  });
  // Outside until it is at the sill; only then, landing, is it on this side of the frame.
  for (const { size, inside } of flight) if (size < 0.29) expect(inside, `at ${size.toFixed(2)} of the window`).toBe(true);
});

test('the footer’s name stands up letter by letter, and is up when the page ends', async ({ page }) => {
  await page.goto('/');
  const letters = page.locator('[data-footer-mark] path');
  await expect(letters).toHaveCount(9);
  const down = () =>
    letters.evaluateAll((all) => all.map((letter) => Number(/ (-?[\d.]+)px/.exec(getComputedStyle(letter).translate)?.[1] ?? 0)));
  // Just coming in: the first letters are ahead of the last.
  await expect
    .poll(async () => {
      await page.locator('[data-footer-mark]').evaluate((mark) => {
        const { bottom } = mark.getBoundingClientRect();
        scrollTo({ top: scrollY + bottom - innerHeight + 24, behavior: 'instant' });
      });
      const [first = 0, last = 0] = [(await down()).at(0), (await down()).at(-1)];
      return last - first;
    })
    .toBeGreaterThan(100);
  await page.evaluate(() => scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }));
  await expect.poll(down).toEqual(Array<number>(9).fill(0));
});

test('the headline comes in letter by letter and is one text again after', async ({ page }) => {
  await page.goto('/', { waitUntil: 'commit' });
  const headline = page.locator('.hero__title');
  await expect(headline).toHaveAttribute('data-letters', '');
  await expect(headline.locator('.hero__letter')).toHaveCount(0);
  await expect(headline).not.toHaveAttribute('aria-label');
  await expect(headline.locator('[aria-hidden]')).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1, name: 'Technology for everyday life.' })).toBeVisible();
});

test('the headline keeps its name while its letters are apart, and whole words in Arabic script', async ({ page }) => {
  await page.addInitScript(() => {
    new MutationObserver((_, observer) => {
      if (!document.querySelector('.hero__letter')) return;
      observer.disconnect();
      for (const animation of document.getAnimations()) if (animation.timeline === document.timeline) animation.pause();
    }).observe(document, { subtree: true, childList: true });
  });
  await page.goto('/');
  await expect(page.locator('.hero__letter')).toHaveCount(26);
  await expect(page.getByRole('heading', { level: 1, name: 'Technology for everyday life.' })).toHaveCount(1);
  await page.goto('/ar');
  const words = (await page.locator('.hero__title').getAttribute('aria-label'))?.split(' ') ?? [];
  await expect(page.locator('.hero__letter')).toHaveText(words);
});

test.describe('solid things', () => {
  /**
   * The test browser draws with the processor, which the site declines, by asking for a real graphics
   * chip and by name. This has it pass for one that keeps up.
   */
  const withGraphics = (page: Page) =>
    page.addInitScript(() => {
      const counts = window as unknown as { drawn: number };
      counts.drawn = 0;
      type Of<Arguments extends unknown[], Result> = (this: WebGL2RenderingContext, ...of: Arguments) => Result;
      const own = Object.getOwnPropertyDescriptors(WebGL2RenderingContext.prototype);
      const getParameter = own.getParameter.value as Of<[number], unknown>;
      const drawElements = own.drawElements.value as Of<[number, number, number, number], void>;
      WebGL2RenderingContext.prototype.getParameter = function (name: number) {
        return name === 37446 || name === 7937 ? 'Graphics' : getParameter.call(this, name);
      };
      WebGL2RenderingContext.prototype.drawElements = function (...of) {
        counts.drawn++;
        drawElements.apply(this, of);
      };
      const getContext = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, 'getContext')?.value as (
        this: HTMLCanvasElement,
        type: string,
        options?: WebGLContextAttributes,
      ) => unknown;
      HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, options?: WebGLContextAttributes) {
        return getContext.call(this, type, { ...options, failIfMajorPerformanceCaveat: false });
      } as typeof HTMLCanvasElement.prototype.getContext;
      const next = window.requestAnimationFrame.bind(window);
      let time = 0;
      window.requestAnimationFrame = (callback) => next(() => callback((time += 16)));
    });
  const drawn = (page: Page) => page.evaluate(() => (window as unknown as { drawn: number }).drawn);

  for (const { name, selector } of carousels) {
    test(`${name}: drawn solid over the page's own, which stays for clicks and screen readers`, async ({ page }) => {
      await withGraphics(page);
      const root = await open(page, selector);
      await expect(root).toHaveAttribute('data-solid-on', '', { timeout: 15_000 });
      const canvas = root.locator('canvas.solid');
      await expect(canvas).toHaveAttribute('aria-hidden', 'true');
      await expect(canvas).toHaveCSS('pointer-events', 'none');
      await expect(canvas).toHaveCSS('opacity', '1');
      if (selector === '.hero__stage') await expect(root.getByRole('img')).toHaveCount(4);
      else await expect(root.getByRole('listitem')).toHaveText(kurdish.legends.map(({ title }) => new RegExp(title)));

      await root.locator('[data-carousel-toggle]').click();
      const before = await drawn(page);
      await root.locator('[data-carousel-mark]').nth(2).click();
      expect(await inFront(root)).toBe(2);
      await expect.poll(() => drawn(page)).toBeGreaterThan(before);
    });
  }

  test('gives way to the page when the graphics are lost', async ({ page }) => {
    await withGraphics(page);
    const root = await open(page, '.hero__stage');
    await expect(root).toHaveAttribute('data-solid-on', '', { timeout: 15_000 });
    await root
      .locator('canvas.solid')
      .evaluate((canvas: HTMLCanvasElement) => canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext());
    await expect(root.locator('canvas.solid')).toHaveCount(0);
    await expect(root).not.toHaveAttribute('data-solid-on');
    await expect(root.locator('.phone').first()).toHaveCSS('opacity', '1');
  });

  test('is not even fetched with reduced motion, and not used without a graphics chip', async ({ page }) => {
    const fetched: string[] = [];
    page.on('request', (request) => {
      if (/solid/.test(request.url())) fetched.push(request.url());
    });
    await open(page, '.hero__stage');
    await expect.poll(() => fetched.length, { timeout: 15_000 }).toBeGreaterThan(0);
    await expect(page.locator('canvas.solid')).toHaveCount(0);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    fetched.length = 0;
    await open(page, '.hero__stage');
    await page.waitForLoadState('networkidle');
    expect(fetched).toEqual([]);
  });
});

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

  test('every book is in view with its title, and nothing waits to play', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('.controls').first()).toBeHidden();
    const width = page.viewportSize()?.width ?? 0;
    for (const book of await page.locator('.legends__item').all()) {
      const box = await book.boundingBox();
      expect(box?.x).toBeGreaterThanOrEqual(0);
      expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(width);
      await expect(book.locator('.legends__caption')).toHaveCSS('opacity', '1');
    }
    await expect(page.locator('.letters__note')).toHaveCSS('opacity', '1');
    for (const scene of await page.locator('[data-scene]').all()) await expect(scene).toHaveAttribute('data-scene', '');
  });
});
