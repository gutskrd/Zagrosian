# Hevalo's book

`/book`, with a copy in every locale, publishes _Rêya Kurmancî_, Hevalo's free course book:
twelve chapters of Kurmanji with a translation alongside. It comes in eight learner languages:
English, German, Dutch, French, Spanish, Turkish, Arabic and Sorani. Each locale's page shows the
edition in its own language, or the English one on the Kurmanji and Persian pages: the cover, the
reader, the contents, the text, the Markdown version and the social image all come from it. Every
edition can be downloaded as a PDF (`public/book/`).

## Download

[`BookDownload.astro`](../src/components/book/BookDownload.astro) offers the PDF in the page's
language, or in English on the Kurmanji and Persian pages, with its language, size and page count
below. On a line of its own under that and _Start reading_, an _Other languages_ disclosure lists
the other seven, each named in its own language (`book.languages` in
[`src/site.ts`](../src/site.ts)). The reader's toolbar and contents menu download the visitor's
edition too. Everything is a plain link, so it works without JavaScript.

## Reader

[`BookReader.astro`](../src/components/book/BookReader.astro) holds the markup and
[`src/scripts/book/`](../src/scripts/book/) the behavior. That folder has three modules: `index.ts`
(the reader), `turn.ts` (page-turn animation) and `zoom.ts`.

- **Content first:** every page is an `<article>` in the HTML, with its number as a heading, its
  image (`alt=""`) and its text in the edition's language, Kurmanji marked `lang="ku"`. Only the
  open pages are displayed, so assistive technology stays on them. Without JavaScript the pages
  render as a scrollable column.
- **Direction:** the Arabic and Sorani editions are right-to-left books. They are drawn as the
  mirror image of a left-to-right book, each page the right way round: the cover opens on the
  left, the first page lies on the right, and pages turn leftward. The arrows, the slider, the
  arrow keys, trackpad swipes, clicks, edge taps and dragging all follow the book's direction. A
  left-to-right book on a right-to-left page (English on the Persian page) reads left to right.
- **Layout:** a two-page spread when the stage is at least 600 px wide and wider than tall
  (decided by a container query). Otherwise, one page at a time.
- **Navigation:**
  - buttons and the arrow keys;
  - Page Up and Page Down;
  - trackpad swipes, which never trigger history navigation;
  - clicking a page, tapping its outer edge, or dragging it;
  - `[` and `]` (AltGr too) for chapters, the contents and a page slider.
  - Rapid clicks queue up to eight turns.
- **Turns** take 550 ms. A two-piece leaf curls as it lifts and settles. The next pages' images are
  decoded ahead of time, and a turn never waits more than 120 ms for them.
- **Views:**
  - zoom (1.5×, 2× and 3×; double tap on touch screens), which loads the sharper images;
  - a scrolling column;
  - text only;
  - full view, which traps focus like a dialog.
- **URL:** the address follows the page (`#page-12`, `#chapter-3`) without adding history entries.
- **Resilience:**
  - A missing image shows a reload prompt.
  - If the reader can't start, the static column remains.
  - With reduced motion, pages change instantly.

## Data and build checks

- **One folder per language:** `src/assets/book/<language>/` holds an edition's pages, text and
  manifest.
- **Page images:** every page is a WebP at 720 and 1440 px in `<language>/pages/`. The images are
  imported as assets, so they are fingerprinted and cached for a year.
- **Text:** `text.json` holds each page's words.
- **Edition manifest:** `book.json` holds the edition, page count, direction, chapters (with their
  names in the edition's language), sections and PDF.
- **PDFs:** `editions.json` lists each language's PDF in `public/book/`, with its direction, size
  and page count, in the order of the download list.
- **Build checks:** [`src/lib/book.ts`](../src/lib/book.ts) fails the build when any of these is
  missing or wrong:
  - a page image, in any edition;
  - a chapter name for Kurmanji or Persian, or an English one that differs from the book;
  - a plural form;
  - a PDF, or its size.
- **The PDFs** are served as attachments (`application/pdf`) with `noindex`, without the pages'
  CSP and cross-origin isolation, and are excluded from prerendering. In-app browsers that can't
  save files show them in their PDF viewer; a generic binary type made those show raw bytes.
- **Old addresses:** the single PDF's old address, `/book/reya-kurmanci.pdf`, and the PDFs of
  earlier editions redirect (301) to the current edition in the same language, or else the English
  one. The import keeps `public/_redirects` up to date, so links already shared keep working.

## Publishing a new edition

1. In Hevalo's repository, export the book once for each learner language (`en`, `de`, `nl`, `fr`,
   `es`, `tr`, `ar` and `ckb`), all into the same `<dir>`. Each run writes `<dir>/<language>/`:

   ```sh
   npm run book:export --workspace api -- --out <dir> --lang <language>
   ```

   - The export needs poppler (`poppler-utils` or `brew install poppler`).
   - Export every edition on the same machine. A different poppler or WebP encoder renders
     slightly different pixels, and every image would change.
   - All eight must have the same date.

2. Here, import them:

   ```sh
   node scripts/book.mjs <dir>
   ```

   - The script validates every edition, and does nothing if the site already has it.
   - Each edition's pages, text and manifest in `src/assets/book/<language>/` are replaced only
     when they or its PDF changed (the edition name is a hash of all three); the script then
     reports the changed pages and redraws its social image (`public/og/book.jpg` for English,
     `book-<language>.jpg` for the others) with `scripts/book-share.mjs`. That script also runs on
     its own (`node scripts/book-share.mjs`) to redraw every edition's image, after a logo change
     for instance.
   - Each language's PDF is copied to `public/book/` under its own name, and the previous
     edition's PDFs are removed. `src/assets/book/editions.json` and `public/_redirects` are
     rewritten to match.

3. If a chapter was added or renamed, update `book.chapters` in `en.ts`, `ku.ts` and `fa.ts` (the
   other locales name chapters as their own edition does). The build lists any that are missing.
4. Run `npm run build` and `npm test`, then commit the edition together with the code.

Each edition adds about 400 MB of pages (eight readers of about 50 MB) and 29 MB of PDFs to the
repository's history, and the built site holds about 4,000 page images, a fifth of the host's
20,000-file limit. Keep editions infrequent. If the repository grows too large, move the page
images and PDFs to R2 on the same origin.
