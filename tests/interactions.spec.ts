/** User-facing controls: language menu and suggestion, site menu, theme, Share and the footer. */
import { expect, test } from '@playwright/test';

/** Sound off. */
test.beforeEach(async ({ context }) => {
  await context.addInitScript(() => {
    try {
      localStorage.setItem('sound', 'off');
    } catch {
      // Storage may be unavailable.
    }
  });
});

test.describe('desktop', () => {
  test.use({ viewport: { width: 1440, height: 900 }, locale: 'de-DE' });

  test('switches language from the language menu and keeps the theme', async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' });
    // A German browser is offered the German site.
    await expect(page.locator('.suggest__card[data-locale="de"]')).toBeVisible();

    await page.locator('.language__button').click();
    await expect(page.locator('#language-menu')).toBeVisible();
    await page.locator('#language-menu a[hreflang="ar"]').click();
    await page.waitForURL('**/ar');
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    // An explicitly chosen language is never overridden by a suggestion.
    await page.waitForTimeout(1200);
    await expect(page.locator('.suggest')).toBeHidden();

    const theme = await page.locator('html').getAttribute('data-theme');
    const other = theme === 'dark' ? 'light' : 'dark';
    // The theme is a setting in the site menu.
    await page.locator('.menu-button--open').click();
    await page.locator(`#site-menu [data-theme-switch] label[data-value="${other}"]`).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', other);
    await page.goto('/ar/privacy');
    await expect(page.locator('html')).toHaveAttribute('data-theme', other);
  });
});

test.describe('site menu', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('Share copies the canonical URL without the Web Share API', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await context.addInitScript(() => {
      // Simulates a browser without a native share sheet (desktop Firefox).
      Object.defineProperty(navigator, 'share', { value: undefined });
    });
    await page.goto('/de/privacy', { waitUntil: 'networkidle' });
    await page.locator('.menu-button--open').click();
    const share = page.locator('#site-menu [data-share]');
    await expect(share).toHaveText('Diese Seite teilen');
    await share.click();
    await expect(share).toHaveText('Link kopiert');
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('https://zagrosian.com/de/privacy');
  });
});

test.describe('mobile', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test.describe('Turkish', () => {
    test.use({ locale: 'tr-TR' });

    test('accepting the language suggestion opens the same page in that language', async ({ page }) => {
      await page.goto('/privacy', { waitUntil: 'networkidle' });
      await page.locator('.suggest__card[data-locale="tr"] .suggest__link').click();
      await page.waitForURL('**/tr/privacy');
      expect(await page.evaluate(() => localStorage.getItem('language-chosen'))).not.toBeNull();
    });
  });

  test.describe('Sorani', () => {
    test.use({ locale: 'ckb-IQ' });

    test('remembers a dismissed suggestion and switches language from the menu', async ({ page }) => {
      await page.goto('/', { waitUntil: 'networkidle' });
      const card = page.locator('.suggest__card[data-locale="ckb"]');
      await expect(card).toBeVisible();
      await card.locator('[data-language-suggestion-dismiss]').click();
      await expect(page.locator('.suggest')).toBeHidden();
      await page.reload({ waitUntil: 'networkidle' });
      await page.waitForTimeout(1200);
      await expect(page.locator('.suggest')).toBeHidden();

      await page.locator('.menu-button--open').click();
      await expect(page.locator('#site-menu')).toBeVisible();
      await page.locator('.site-menu__languages a[hreflang="ku"]').click();
      await page.waitForURL('**/ku');
      await expect(page.locator('html')).toHaveAttribute('lang', 'ku');
    });
  });
});

test.describe('section links', () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  /** Distance from the section's top to the header's bottom, in whole pixels. */
  const offset = (page: import('@playwright/test').Page, id: string) =>
    page.evaluate((target) => {
      const header = document.querySelector<HTMLElement>('[data-site-header]')!.offsetHeight;
      return Math.abs(Math.round(document.getElementById(target)!.getBoundingClientRect().top - header));
    }, id);

  test('land on the section once the page settles when opened directly', async ({ page }) => {
    await page.goto('/#about', { waitUntil: 'load' });
    await expect.poll(() => offset(page, 'about'), { timeout: 6000 }).toBeLessThanOrEqual(1);
  });

  test('land on the section when followed from another page', async ({ page }) => {
    await page.goto('/privacy', { waitUntil: 'load' });
    await page.locator('.site-footer a[href="/#faq"]').click();
    await page.waitForURL('**/#faq');
    await expect.poll(() => offset(page, 'faq'), { timeout: 6000 }).toBeLessThanOrEqual(1);
  });
});

test.describe('footer', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, contextOptions: { reducedMotion: 'reduce' } });

  test('names the company once, and the header shows only the logo beside the footer wordmark', async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' });
    await expect(page.locator('[data-registration]')).toHaveAttribute('data-registered', '');

    // Visible text only: the large wordmark is decorative (aria-hidden) and the email is lowercase.
    const mentions = await page.locator('footer').evaluate((footer) => {
      const walker = document.createTreeWalker(footer, NodeFilter.SHOW_TEXT);
      let text = '';
      while (walker.nextNode()) {
        if (!walker.currentNode.parentElement?.closest('[aria-hidden="true"]')) text += ` ${walker.currentNode.textContent}`;
      }
      return text.match(/\bZagrosian\b/g)?.length ?? 0;
    });
    expect(mentions).toBe(1);

    // The header's wordmark begins with the logo, the Z, which stays; the rest of the name and
    // the robin on its I make way for the footer's.
    const wordmark = page.locator('[data-site-header] .site-header__wordmark');
    const logo = wordmark.locator('.wordmark__z');
    const rest = [wordmark.locator('.wordmark__rest'), wordmark.locator('.wordmark__robin')];
    for (const part of rest) await expect(part).toHaveCSS('opacity', '1');
    await page.locator('[data-footer-mark]').scrollIntoViewIfNeeded();
    for (const part of rest) await expect(part).toHaveCSS('opacity', '0');
    await expect(logo).toHaveCSS('opacity', '1');
    await page.evaluate(() => window.scrollTo(0, 0));
    for (const part of rest) await expect(part).toHaveCSS('opacity', '1');
  });

  test('the robin stands on the name at the top of the page only, not on the footer’s', async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' });
    // One on the header's name and one on the menu's, which opens from the header.
    await expect(page.locator('.site-header__wordmark .wordmark__robin')).toHaveCount(1);
    await expect(page.locator('.wordmark__robin')).toHaveCount(2);
    await expect(page.locator('footer .wordmark__robin')).toHaveCount(0);
    // The footer's name is the letters alone, in their own box: no room above them for the bird.
    const letters = page.locator('[data-footer-mark] svg.site-footer__letters');
    await expect(letters).toHaveCount(2);
    for (const picture of await letters.all()) await expect(picture).toHaveAttribute('viewBox', '0 0 10087 1000');
  });
});

test.describe('footer landscape', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test('gallops only while the footer is on screen', async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' });
    const horse = page.locator('.landscape__gallop');
    const breath = page.locator('.landscape__puffs');
    const meadow = page.locator('.landscape__drift--meadow');
    await expect(horse).toHaveCSS('animation-play-state', 'paused');
    await expect(breath).toHaveCSS('animation-play-state', 'paused');
    await expect(meadow).toHaveCSS('animation-play-state', /^paused/);

    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await expect(horse).toHaveCSS('animation-play-state', 'running');
    await expect(breath).toHaveCSS('animation-play-state', 'running');
    await expect(meadow).toHaveCSS('animation-play-state', /^running/);
  });

  test('paints the mountains for the theme', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto('/', { waitUntil: 'networkidle' });
    const range = page.locator('.landscape__drift--range-1');
    await expect(range).toHaveCSS('background-image', /range-1-day/);

    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('/', { waitUntil: 'networkidle' });
    await expect(range).toHaveCSS('background-image', /range-1-night/);
  });

  test('lines its frames up with their windows in right-to-left languages', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/ar', { waitUntil: 'networkidle' });
    for (const [window, frames] of [
      ['.landscape__horse', '.landscape__gallop'],
      ['.landscape__breath', '.landscape__puffs'],
    ]) {
      const [a, b] = await Promise.all([page.locator(window).boundingBox(), page.locator(frames).boundingBox()]);
      expect(Math.abs((a?.x ?? 0) - (b?.x ?? 1))).toBeLessThan(1);
    }
  });

  test('stands still with reduced motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/', { waitUntil: 'networkidle' });
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await expect(page.locator('.landscape__gallop')).toHaveCSS('animation-name', 'none');
    await expect(page.locator('.landscape__puffs')).toHaveCSS('animation-name', 'none');
    await expect(page.locator('.landscape__drift--meadow')).toHaveCSS('animation-name', 'none');
  });
});
