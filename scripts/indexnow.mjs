/**
 * Tells IndexNow (Bing, and through it ChatGPT search, Copilot and DuckDuckGo; also Yandex, Seznam
 * and Naver) which pages changed. Runs in CI after each deploy (.github/workflows/indexnow.yml), or
 * manually:
 *
 * ```
 * npm run indexnow          # pages whose sitemap lastmod is from the last two days
 * npm run indexnow -- --all # every page in the sitemap
 * ```
 *
 * IndexNow asks not to resubmit unchanged URLs (https://www.indexnow.org/faq), so a deploy only
 * submits pages whose `lastmod` is recent: the homepage when `site.updated` is bumped, a legal page
 * when its `updated` date changes, the book pages for a new edition. Two days, so a change pushed
 * just before midnight UTC is still caught.
 *
 * The key is in src/site.ts and public/<key>.txt, which proves domain ownership. Google doesn't
 * support IndexNow; submit the sitemap in Search Console instead.
 */
import { readFileSync } from 'node:fs';

const site = readFileSync(new URL('../src/site.ts', import.meta.url), 'utf8');
const host = 'zagrosian.com';
const key = site.match(/indexNowKey: '([0-9a-f]+)'/)?.[1];
if (!key) throw new Error('No IndexNow key in src/site.ts');

const all = process.argv.includes('--all');
const RECENT_DAYS = 2;

const sitemap = await (await fetch(`https://${host}/sitemap.xml`)).text();
const pages = [...sitemap.matchAll(/<url>([\s\S]*?)<\/url>/g)].map(([, entry]) => ({
  url: entry.match(/<loc>([^<]+)<\/loc>/)?.[1],
  lastmod: entry.match(/<lastmod>([^<]+)<\/lastmod>/)?.[1],
}));
if (pages.length === 0) throw new Error('The live sitemap lists no pages.');

const since = new Date(Date.now() - RECENT_DAYS * 864e5).toISOString().slice(0, 10);
const urlList = pages.filter((page) => page.url && (all || (page.lastmod !== undefined && page.lastmod >= since))).map((page) => page.url);

if (urlList.length === 0) {
  console.log(`IndexNow: nothing changed since ${since}; no pages submitted.`);
} else {
  const response = await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ host, key, keyLocation: `https://${host}/${key}.txt`, urlList }),
  });
  console.log(`IndexNow: ${response.status} ${response.statusText} for ${urlList.length} of ${pages.length} pages.`);
  if (!response.ok) process.exitCode = 1;
}
