/**
 * The homepage shows Hevalo as it is: its section leads to the app and to its book, in the page's
 * language, and its real screens stand in phones in the hero, in the page's language where there
 * are screens in it (English otherwise), described in the page's language. The homepage's
 * photographs are described for screen readers, and credited once, in its footer, with their
 * photographers, licence and originals; other pages have no photographs and no credits.
 */
import { expect, test } from '@playwright/test';

test('Hevalo’s section leads to the app and to its book', async ({ page }) => {
  await page.goto('/');
  const section = page.locator('#hevalo');
  await expect(section.getByRole('link', { name: 'Visit hevalo.app' })).toHaveAttribute('href', 'https://hevalo.app');
  await expect(section.getByRole('link', { name: 'Read Hevalo’s book, free' })).toHaveAttribute('href', '/book');

  await page.goto('/nl');
  await expect(page.locator('#hevalo a[href="/nl/book"]')).toHaveCount(1);
});

test('Hevalo’s screens are in the page’s language', async ({ page }) => {
  const phones = async (path: string) => {
    await page.goto(path);
    const images = page.locator('.hero__phone img');
    await expect(images).toHaveCount(3);
    await expect(page.locator('.hero__phone--front img')).toHaveJSProperty('complete', true);
    return images.evaluateAll((all) =>
      all.map((img) => ({ src: (img as HTMLImageElement).currentSrc, alt: img.getAttribute('alt') ?? '' })),
    );
  };
  const english = await phones('/');
  for (const path of ['/de', '/fa']) {
    const other = await phones(path);
    for (const [index, phone] of english.entries()) {
      expect(phone.alt).toMatch(/\S{3}/);
      expect(other[index]?.src, path).not.toBe(phone.src);
      expect(other[index]?.alt, path).not.toBe(phone.alt);
    }
  }
});

test('the photographs are described and credited', async ({ page }) => {
  await page.goto('/');
  for (const img of await page.locator('.hero__backdrop img, .about__photo img').all()) {
    await expect(img).toHaveAttribute('alt', /\S{3}/);
  }
  const credits = page.locator('.site-footer__credits');
  await expect(credits.locator('a[rel="license"]')).toHaveAttribute('href', /^https:\/\/creativecommons\.org\/licenses\//);
  await expect(credits.locator('a[href^="https://commons.wikimedia.org/wiki/File:"]')).toHaveCount(3);

  await page.goto('/privacy');
  await expect(page.locator('.site-footer__credits')).toHaveCount(0);
});
