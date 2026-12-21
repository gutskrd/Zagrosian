/**
 * The homepage shows Hevalo as it is: its first question can be answered on the page (a wrong
 * choice is marked and the question stays open; the right one shows the answer and the way into
 * Hevalo), and its real screens, in phones in the hero, are in the visitor's language where Hevalo
 * speaks it. The photograph behind them is credited with its photographer and licence.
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

test('Hevalo’s screens are in the page’s language, and English where Hevalo has none', async ({ page }) => {
  const screen = async (path: string) => {
    await page.goto(path);
    return page.locator('.hero__phone--front img').getAttribute('src');
  };
  const german = await screen('/de');
  const english = await screen('/');
  expect(german).not.toBe(english);
  // Persian, which Hevalo doesn't speak yet, shows the English screens.
  expect(await screen('/fa')).toBe(english);
});

test('the photograph is credited with its photographer and licence', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.hero__backdrop img')).toHaveAttribute('alt', /\S/);
  const credit = page.locator('.hero__credit');
  await expect(credit.locator('a[rel="license"]')).toHaveAttribute('href', /^https:\/\/creativecommons\.org\//);
  await expect(credit.locator('a').first()).toHaveAttribute('href', /^https:\/\/commons\.wikimedia\.org\//);
});
