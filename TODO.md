# TODO

Everything that can be checked automatically is checked on every push (see [Testing](README.md#testing)).
What remains needs a decision, a person or access that the repository doesn't have.

1. **VAT ID.** Add `vat` to `registration` in [`src/site.ts`](src/site.ts) once it is issued: the
   footer and the company details page then show it.
2. **Company facts.** Founders, founding date and Hevalo's numbers belong in the About section and in
   the structured data ([`src/lib/structured-data.ts`](src/lib/structured-data.ts)), when they can be
   verified.
3. **Photography.** The company's own photos and videos, with consent from anyone recognisable, to
   replace the borrowed ones in `src/assets/photos/`.
4. **Hevalo's apps.** When they ship: store links instead of _Coming soon_
   ([`Hevalo.astro`](src/components/home/Hevalo.astro)), the FAQ, and the structured data.
5. **Reviews.** Native speakers for every language, Kurmanji and Sorani first; a lawyer whenever the
   legal pages change in substance.
6. **Real devices.** An iPhone on a current iOS and one on iOS 15 or 16, a low-end Android phone, and
   VoiceOver, TalkBack and NVDA.
7. **Search engines.** Finish Search Console and Bing
   ([docs/operations.md](docs/operations.md#search-engines)).
8. **Dashboard settings.** Cloudflare, DNS and email, as listed in
   [docs/operations.md](docs/operations.md#recommended-dashboard-settings).
9. **Default branch.** Rename it to `main`, update the production branch in Workers Builds, and make
   the _Checks_ workflow required.
10. **More browsers.** Firefox and WebKit projects in [`playwright.config.ts`](playwright.config.ts).
