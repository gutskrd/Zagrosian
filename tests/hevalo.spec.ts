/**
 * The homepage shows Hevalo as it is: its section leads to the app, to the research behind its
 * lessons and to its stories, and shows the legends it has to read, by their Kurmanji titles with
 * what each means in the page's language; its real screens stand in phones in the hero, in the
 * page's language where there are screens in it (English otherwise), described in the page's
 * language. The homepage's photographs are described for screen readers, and credited once, in its
 * footer, with their photographers, licence and originals; other pages have no photographs and no
 * credits.
 */
import { expect, test } from '@playwright/test';
import { hevalo, kurdish } from '../src/site';

test('Hevalo’s section leads to the app, how it teaches and its stories', async ({ page }) => {
  await page.goto('/');
  const section = page.locator('#hevalo');
  await expect(section.getByRole('link', { name: 'Visit hevalo.app' })).toHaveAttribute('href', hevalo.url);
  await expect(section.getByRole('link', { name: 'How Hevalo teaches' })).toHaveAttribute('href', hevalo.teaching);
  await expect(section.getByRole('link', { name: 'Open the stories' })).toHaveAttribute('href', hevalo.stories);
  await expect(page.locator('a[href*="/book"]'), 'the book is retired').toHaveCount(0);

  const legends = section.locator('.legends__item');
  await expect(legends).toHaveCount(kurdish.legends.length);
  await expect(legends.first().locator('.legends__title[lang="ku"]')).toHaveText('Kawayê Hesinkar');
  await expect(legends.first()).toContainText('Kawa the blacksmith');
  for (const art of await legends.locator('img').all()) await expect(art, 'far down the page').toHaveAttribute('loading', 'lazy');

  // The letters card: the pigeon's words in Kurmanji, then what they mean.
  await expect(section.locator('.letters__note [lang="ku"]')).toHaveText(kurdish.letter);
  await expect(section.locator('.letters__note')).toContainText('Hello, friend! How are you?');

  // In Kurmanji the titles and the letter need no gloss; in Arabic each has one.
  await page.goto('/ku');
  await expect(page.locator('.legends__meaning, .letters__translation')).toHaveCount(0);
  await page.goto('/ar');
  await expect(page.locator('.legends__meaning')).toHaveCount(kurdish.legends.length);
  await expect(page.locator('.letters__translation')).toHaveCount(1);
});

test('Hevalo’s screens are in the page’s language', async ({ page }) => {
  const phones = async (path: string) => {
    await page.goto(path);
    const images = page.locator('.hero__phone img');
    await expect(images).toHaveCount(3);
    await expect(page.locator('.hero__phone[data-pos="0"] img')).toHaveJSProperty('complete', true);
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
