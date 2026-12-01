# Hevalo's book

`/book`, with a copy in every locale, publishes _Rêya Kurmancî_, Hevalo's free course book:
twelve chapters of Kurmanji with English alongside. It can be read in the browser or downloaded
as a PDF, which comes in eight learner languages: English, German, Dutch, French, Spanish,
Turkish, Arabic and Sorani (`public/book/`).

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
  image (`alt=""`) and its text, Kurmanji marked `lang="ku"`. Only the open pages are displayed, so
  assistive technology stays on them. Without JavaScript the pages render as a scrollable column.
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

- **Page images:** every page is a WebP at 720 and 1440 px in `src/assets/book/pages/`. The images
  are imported as assets, so they are fingerprinted and cached for a year.
- **Text:** `text.json` holds each page's words.
- **Edition manifest:** `book.json` holds the edition, page count, chapters and English PDF.
- **PDFs:** `editions.json` lists each language's PDF in `public/book/`, with its direction, size
  and page count, in the order of the download list.
- **Build checks:** [`src/lib/book.ts`](../src/lib/book.ts) fails the build when any of these is
  missing or wrong:
  - a page image;
  - a chapter name in any locale;
  - a plural form;
  - a PDF, or its size.
- **The PDFs** are served as attachments (`application/octet-stream`) with `noindex`, and are
  excluded from prerendering.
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
   - The reader comes from the English edition. Its pages, text and manifest are replaced only
     when they or the English PDF changed (the edition name is a hash of all three); the script
     then reports the changed pages and redraws `public/og/book.jpg`.
   - Each language's PDF is copied to `public/book/` under its own name, and the previous
     edition's PDFs are removed. `src/assets/book/editions.json` and `public/_redirects` are
     rewritten to match.

3. If a chapter was added or renamed, add its name to `book.chapters` in every message file. The
   build lists any that are missing.
4. Run `npm run build` and `npm test`, then commit the edition together with the code.

Each edition adds about 50 MB of pages and 29 MB of PDFs to the repository's history. Keep
editions infrequent. If the repository grows too large, move the page images and PDFs to R2 on the
same origin.
