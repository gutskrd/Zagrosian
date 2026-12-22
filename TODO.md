# TODO

Everything that can be checked automatically is checked on every push (see [Testing](README.md#testing)).
The items below need a decision, a person or access that the repository doesn't have.

## Decisions

1. **VAT ID.** Zagrosian is registered as an eenmanszaak, and the VAT ID hasn't been issued yet.
   - Once it is, add `vat` to `registration` in [`src/site.ts`](src/site.ts). The footer shows it
     automatically.
   - Have an accountant confirm the required disclosures for this legal form.
   - Keep `site.legalName` in sync with the register.
2. **Company facts.** Partners, press and applicants look for the founders, the founding date and
   real Hevalo numbers (learners, lessons, ratings). Publish only facts that are true and
   verifiable. They belong in the About section and in the structured data (`founder` and
   `foundingDate` in [`src/lib/structured-data.ts`](src/lib/structured-data.ts)).
3. **Photography.** The photographs on the homepage are from Wikimedia Commons, under CC BY-SA 4.0
   ([`src/lib/photos.ts`](src/lib/photos.ts)), credited in its footer. The company's own photos and
   videos (the Zagros, everyday life, with consent from anyone recognisable) would be better: when
   they arrive, replace the files in `src/assets/photos/` and the credits.
4. **Hevalo's screens in other languages.** The phones show English screens on every page. The same
   three screens (the path, the garden, the games) with Hevalo set to Kurmanji, Sorani or another
   language would show it in the visitor's own language; see
   [docs/brand.md](docs/brand.md#hevalos-screens).
5. **Hevalo's apps.** When the iOS and Android apps ship:
   - replace the _Coming soon_ note with store links
     ([`Hevalo.astro`](src/components/home/Hevalo.astro));
   - add them to the structured data.
6. **The book, before launch** (see [docs/book.md](docs/book.md)):
   - **Chapters:** export the same set as hevalo.app's download, or state that the whole book is
     free.
   - **License:** confirm the line under the book (`book.licence`), which is CC BY-NC-ND 4.0 in
     plain words.
   - **Author:** page 243 names the author in indexable text. Confirm that, and decide whether
     to add `author` to the structured data.
   - **Reading position:** saving it is deliberately left out. Storing it would need a mention in
     the privacy policy, and possibly consent under the ePrivacy rules.
   - **The PDF** (in Hevalo's repository): add chapter bookmarks, linked contents and the document
     language.
   - **Editions:** each one adds about 400 MB of pages (a reader per language) and 29 MB of PDFs
     to the repository's history, so keep them infrequent.

## Needs people

1. **Native speakers.** No native speaker has reviewed the translations. Review every language,
   Kurmanji and Sorani first. The newest strings are Hevalo's (`hevalo.category`,
   `hevalo.description`, `hevalo.price`, `hevalo.inside`), `hero.lead`, `hero.products`,
   `about.mission`, `about.approach`, the FAQ, `contact.title`, `contact.lead`, `notFound.body` and
   `book.inHevalo`, and the changes to the legal pages of 8 and 15 December 2026. Before them came
   the Arabic and Sorani book strings, with the characters' names in script and smoother phrasing
   (`book.lead`, `book.metaDescription`, `book.sections.letter`, `book.keysHint`, `book.swipeHint`;
   in Arabic also `book.inside` and `book.zoomHint`, in Sorani `book.licence`),
   `book.otherLanguages` and `book.sections.reference`; before them `footer.vat`, `share`, all
   `book.*` strings (`book.slider`, `book.zoomHint`, `book.loadFailed`) and `book.chapters`.
2. **A lawyer.** No lawyer has reviewed the privacy policy, terms or security policy.
   - Review them now that the company is registered, and again whenever the site starts collecting
     more data.
   - Confirm that showing the registration details in the footer, while keeping them out of the
     HTML, satisfies the disclosure duties.
3. **Real devices and assistive technology.** CI runs Chromium only. Spend some time with each of
   these:
   - an iPhone on a current iOS, and one on iOS 15 or 16, which uses the Popover API fallback;
   - a low-end Android phone;
   - VoiceOver, TalkBack and NVDA.

   Cover the menus, Hevalo's question, the legal pages and, above all, the book: turning pages
   by touch, downloading the PDF, and reading with a screen reader.

## Needs access

1. **Search engines.** Finish the Search Console and Bing setup
   ([docs/operations.md](docs/operations.md#search-engines)), then check that all ten languages
   are indexed.
2. **Field data.** Once there is traffic, real-user performance shows up in Search Console (Core
   Web Vitals) and [PageSpeed Insights](https://pagespeed.web.dev). Cloudflare's dashboard
   analytics need no script on the page.
3. **Default branch.** Rename the default branch to `main`, then update the production branch in
   Workers Builds and make the _Checks_ workflow required before merging.
4. **Cloudflare, DNS and email.** Apply the settings in
   [docs/operations.md](docs/operations.md#recommended-dashboard-settings). They can't be verified
   from the repository.

## Engineering

1. **More browsers.** Add Firefox and WebKit projects to
   [`playwright.config.ts`](playwright.config.ts).
2. **Visual regression.** Screenshot key states (hero, menus, Hevalo, About, footer) in both themes
   and both directions. Generate the reference images on CI, because font rendering differs
   between systems.
3. **Lighthouse.** A performance score below 90 is a warning for now. Make it a failure once a
   few CI runs show how much runner speed varies.
