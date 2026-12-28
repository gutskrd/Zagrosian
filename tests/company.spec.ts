/**
 * The company details page: what the law asks a business to keep easily, directly and permanently at
 * hand is in the HTML (no JavaScript needed), one link from every page, in every language, and out of
 * search. The work by others is credited there, with its licence texts.
 */
import { expect, test } from '@playwright/test';
import { registration, site } from '../src/site';
import { locales, prefix } from './support';

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  for (const { code } of locales) {
    test(`says who we are and how to reach us, ${code}`, async ({ page }) => {
      await page.goto(`${prefix(code)}/privacy`);
      await page.locator(`.site-footer__legal a[href="${prefix(code)}/company"]`).click();
      const { address, kvk, phone } = registration;
      const facts = page.locator('.company__facts');
      for (const fact of [site.legalName, address!.street, `${address!.postalCode} ${address!.city}`, kvk!, phone!, site.emails.contact])
        await expect(facts).toContainText(fact);
      await expect(page.locator('.company a[rel="license"]')).toHaveCount(3);
      // The terms point here for the licences of what isn't ours.
      await page.goto(`${prefix(code)}/terms`);
      await expect(page.locator(`.legal__content a[href="${prefix(code)}/company"]`)).toHaveCount(1);
    });
  }
});

test('stays out of search, and out of the sitemap', async ({ request }) => {
  for (const path of ['/company', '/de/company', '/ckb/company']) {
    const response = await request.get(path);
    expect(response.headers()['x-robots-tag'], path).toBe('noindex, noarchive, nosnippet');
    expect(await response.text(), path).toContain('<meta name="robots" content="noindex">');
  }
  expect(await (await request.get('/sitemap.xml')).text()).not.toContain('/company');
  expect(await (await request.get('/llms.txt')).text()).not.toContain('/company');
});

test('keeps the licence texts with the fonts, and credits the photographs and the terrain', async ({ request }) => {
  const response = await request.get('/licences.txt');
  expect(response.headers()['content-type']).toBe('text/plain; charset=utf-8');
  const text = await response.text();
  for (const font of ['Hanken Grotesk', 'Newsreader', 'Vazirmatn', 'Caprasimo']) expect(text).toContain(`${font} Project Authors`);
  expect(text.match(/SIL OPEN FONT LICENSE Version 1\.1/g)).toHaveLength(4);
  expect(text.match(/creativecommons\.org\/licenses\/by-sa\/4\.0/g)).toHaveLength(3);
  expect(text).toContain('courtesy of the U.S. Geological Survey');
});
