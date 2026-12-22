/**
 * The homepage shows Hevalo as it is: its first question can be answered on the page (a wrong
 * choice is marked and the question stays open; the right one shows the answer and the way into
 * Hevalo), and its real screens stand in phones in the hero, described in the page's language
 * (the screens are English where there are none in that language). The homepage's photographs are described for screen readers, and credited once, in
 * its footer, with their photographers, licence and originals; other pages have no photographs and
 * no credits.
 */
import { expect, test } from '@playwright/test';
import { settled } from './support';

test('Hevalo’s first question can be answered on the page', async ({ page }) => {
  await settled(page.context());
  await page.goto('/');
  const question = page.locator('[data-question]');
  const result = question.locator('[data-question-result]');
  await expect(result).toBeHidden();

  await question.getByRole('button', { name: 'sister' }).click();
  await expect(question.getByRole('button', { name: 'sister' })).toHaveAttribute('data-state', 'wrong');
  await expect(result).toBeHidden();

  await question.getByRole('button', { name: 'friend' }).click();
  await expect(question.getByRole('button', { name: 'friend' })).toHaveAttribute('data-state', 'right');
  await expect(result).toBeVisible();
  await expect(result).toBeFocused();
  await expect(result.getByRole('link', { name: 'Continue' })).toHaveAttribute('href', 'https://hevalo.app/start');
});

test('Hevalo’s screens stand in three phones, described in the page’s language', async ({ page }) => {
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
  const german = await phones('/de');
  for (const [index, phone] of english.entries()) {
    expect(phone.alt).toMatch(/\S{3}/);
    // English screens until Hevalo's German ones are added, but a German description.
    expect(german[index]?.src).toBe(phone.src);
    expect(german[index]?.alt).not.toBe(phone.alt);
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
