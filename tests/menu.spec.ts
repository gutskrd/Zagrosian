/**
 * The site menu uses the page theme in both light and dark, as the header does all the way through
 * the homepage story, and Escape closes it. Nothing in it or in the language menu
 * overlaps, overflows or is clipped, in every locale and with every word 40% longer (simulating
 * longer translations), at six widths. Without the Popover API (Safari < 17: iPhones and iPads on
 * iOS 15/16) the menus still start hidden, open, cover the right area and close
 * (src/scripts/utils/popover.ts).
 */
import { type Page, expect, test } from '@playwright/test';
import { locales, prefix, settled } from './support';

const paper = { light: 'rgb(255, 255, 255)', dark: 'rgb(10, 10, 10)' };

test.describe('without the Popover API', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test.beforeEach(async ({ page }) => {
    await settled(page.context());
    await page.addInitScript(() => {
      (window as Window & { __popoverFallback?: boolean }).__popoverFallback = true;
    });
  });

  test('site menu starts hidden, opens full screen and closes', async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' });
    await expect(page.locator('html')).toHaveAttribute('data-popover-fallback', '');
    const menu = page.locator('#site-menu');
    const open = page.locator('.menu-button--open');
    await expect(menu).toBeHidden();

    await open.click();
    await expect(menu).toBeVisible();
    await expect(open).toHaveAttribute('aria-expanded', 'true');
    // Covers the full viewport like the top layer, not just the header box.
    expect(await menu.boundingBox()).toEqual({ x: 0, y: 0, width: 390, height: 844 });
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
    await expect(open).toBeFocused();

    await open.click();
    await menu.locator('a[href*="#"]').first().click();
    await expect(menu, 'a link in it closes it').toBeHidden();
    await open.click();
    await menu.locator('.menu-button--close').click();
    await expect(menu, 'and so does its close button').toBeHidden();
  });

  test('language menu closes on an outside click; book contents open and close', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/', { waitUntil: 'networkidle' });
    const languages = page.locator('#language-menu');
    await expect(languages).toBeHidden();
    await page.locator('[popovertarget="language-menu"]').click();
    await expect(languages).toBeVisible();
    await page.mouse.click(640, 600);
    await expect(languages).toBeHidden();

    await page.goto('/book', { waitUntil: 'networkidle' });
    const contents = page.locator('#book-contents');
    await expect(contents).toBeHidden();
    await page.locator('[popovertarget="book-contents"]').first().click();
    await expect(contents).toBeVisible();
    await contents.locator('[popovertargetaction="hide"]').click();
    await expect(contents).toBeHidden();
  });
});

test.describe('mobile', () => {
  test.use({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });

  for (const colorScheme of ['light', 'dark'] as const) {
    test.describe(colorScheme, () => {
      test.use({ colorScheme });

      test('uses the theme colors and closes on Escape', async ({ page }) => {
        await settled(page.context());
        await page.goto('/', { waitUntil: 'networkidle' });
        const menu = page.locator('#site-menu');
        await page.locator('.menu-button--open').click();
        await expect(menu).toBeVisible();
        await expect(menu).toHaveCSS('background-color', paper[colorScheme]);
        await page.keyboard.press('Escape');
        await expect(menu).toBeHidden();
      });
    });
  }

  for (const colorScheme of ['light', 'dark'] as const) {
    test(`the page, the header and the menu keep the ${colorScheme} theme all through the story`, async ({ page }) => {
      await settled(page.context());
      await page.emulateMedia({ colorScheme });
      await page.goto('/', { waitUntil: 'networkidle' });
      await expect(page.locator('html')).toHaveAttribute('data-story', 'on');
      const colors = () =>
        page.evaluate(() => {
          const story = document.querySelector<HTMLElement>('[data-story-section]')!;
          const scene = story.querySelector<HTMLElement>('[data-story-scene]')!;
          const ground = (element: Element) => getComputedStyle(element).backgroundColor;
          return {
            page: ground(document.body),
            stage: ground(story.firstElementChild!),
            scene: ground(scene),
            ink: getComputedStyle(scene).color,
            header: getComputedStyle(document.querySelector('.site-header')!).color,
          };
        });
      const before = await colors();
      expect(before.page).toBe(paper[colorScheme]);
      // Nothing is laid over the page where the sun and the motto play.
      expect(before.stage).toBe('rgba(0, 0, 0, 0)');
      expect(before.scene).toBe('rgba(0, 0, 0, 0)');
      for (let step = 0; step <= 20; step++) {
        await page.evaluate(async (share) => {
          const story = document.querySelector<HTMLElement>('[data-story-section]')!;
          const from = story.getBoundingClientRect().top + scrollY;
          scrollTo({ top: Math.round(from + share * (story.offsetHeight - innerHeight)), behavior: 'instant' });
          await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
        }, step / 20);
        expect(await colors(), `at ${step}/20 of the story`).toEqual(before);
      }
      // Over the sun and the motto, the menu opens in the page theme too.
      await page.locator('.menu-button--open').click();
      const menu = page.locator('#site-menu');
      await expect(menu).toBeVisible();
      await expect(menu).toHaveCSS('background-color', paper[colorScheme]);
    });
  }
});

/** Lengthens every word in a menu by 40%, including the large rolling labels' letters. */
async function lengthen(page: Page, selector: string) {
  await page.evaluate((selector) => {
    const menu = document.querySelector(selector)!;
    const longer = (text: string) => text.replace(/[A-Za-z]{2,}/g, (word) => word + word.slice(0, Math.ceil(word.length * 0.4)));
    const walker = document.createTreeWalker(menu, NodeFilter.SHOW_TEXT);
    const nodes: Node[] = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    for (const node of nodes) node.textContent = longer(node.textContent ?? '');
    for (const track of menu.querySelectorAll('.roll__track')) {
      for (const piece of track.querySelectorAll<HTMLElement>('.roll__word')) {
        const letters = longer([...piece.children].map((letter) => (letter as HTMLElement).dataset.char).join(''));
        piece.replaceChildren(
          ...[...letters].map((letter) => {
            const span = document.createElement('span');
            span.className = 'roll__piece';
            span.dataset.char = letter;
            return span;
          }),
        );
      }
    }
  }, selector);
}

/** Returns what in a menu overlaps, overflows or is clipped. */
function problemsIn(page: Page, selector: string) {
  return page.evaluate((selector) => {
    const menu = document.querySelector(selector)!;
    const width = document.documentElement.clientWidth;
    const out: string[] = [];
    const shown = (element: Element) => {
      const box = element.getBoundingClientRect();
      return (
        element.checkVisibility({
          opacityProperty: true,
          visibilityProperty: true,
        }) &&
        box.width > 0 &&
        box.height > 0
      );
    };
    // Units a reader perceives as one piece: links, buttons, labels.
    const pieces = [...menu.querySelectorAll('a, button, p, li > span, svg')]
      .filter((element) => !element.closest('.visually-hidden') && !element.parentElement!.closest('a, button'))
      .filter(shown);
    const name = (element: Element) => `${element.localName} "${element.textContent?.trim().slice(0, 24)}"`;
    const boxes = pieces.map((piece) => piece.getBoundingClientRect());
    boxes.forEach((a, i) => {
      if (a.right > width + 0.5 || a.left < -0.5) out.push(`${name(pieces[i])} spans ${Math.round(a.left)} to ${Math.round(a.right)}`);
      boxes.forEach((b, j) => {
        if (j <= i || pieces[i].contains(pieces[j]) || pieces[j].contains(pieces[i])) return;
        const x = Math.min(a.right, b.right) - Math.max(a.left, b.left);
        const y = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        if (x > 2 && y > 2) out.push(`${name(pieces[i])} overlaps ${name(pieces[j])}`);
      });
    });
    for (const element of menu.querySelectorAll('*')) {
      const style = getComputedStyle(element);
      if (!shown(element) || element.closest('.visually-hidden')) continue;
      if (style.overflowX !== 'visible' && element.scrollWidth > element.clientWidth + 1) out.push(`${name(element)} is cut off`);
    }
    return [...new Set(out)];
  }, selector);
}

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
    const touch = viewport.width < 800;
    test.use({
      viewport,
      isMobile: touch,
      hasTouch: touch,
      contextOptions: { reducedMotion: 'reduce' },
    });

    test('menus have no overlap, overflow or clipping in any language', async ({ page }) => {
      await settled(page.context());
      const issues: string[] = [];
      const runs = [
        ...locales.map(({ code }) => ({
          name: code,
          path: prefix(code) || '/',
          longer: false,
        })),
        { name: 'en, 40% longer', path: '/', longer: true },
      ];
      for (const run of runs) {
        await page.goto(run.path, { waitUntil: 'networkidle' });
        const menus = [{ selector: '#site-menu', open: page.locator('.menu-button--open') }];
        const languages = page.locator('.language__button');
        if (await languages.isVisible()) menus.push({ selector: '#language-menu', open: languages });
        for (const { selector, open } of menus) {
          await open.click();
          await expect(page.locator(selector)).toBeVisible();
          if (run.longer) await lengthen(page, selector);
          issues.push(...(await problemsIn(page, selector)).map((issue) => `${run.name} ${selector}: ${issue}`));
          await page.keyboard.press('Escape');
          await expect(page.locator(selector)).toBeHidden();
        }
      }
      expect(issues).toEqual([]);
    });
  });
}
