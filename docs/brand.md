# Brand assets

Sources live in `src/assets/brand/`. Served files are generated from them and committed. When a
source changes, regenerate its outputs with the commands below.

## Logo

The logo is a Z: a block with square corners whose two gaps are hands that reach towards each
other. It leads the wordmark, ZAGROSIAN in capitals, and stands for the company on its own.

- **Z** (`zagrosian-z.svg`, in a box 968.25 wide and 1000 high)
  - The source of everything else: its outline is kept in this file and not drawn by a script.
  - The hands are those of the company's first logo, taken over as they were. The block around
    them has square corners and straight sides.
  - One flat colour, black or white. Never round its corners, bend it to another shape, or fill
    in the hands.
- **Wordmark** (`zagrosian-wordmark.svg`, drawn by [`scripts/logo.mjs`](../scripts/logo.mjs))
  - The Z, then AGROSIAN in the outlines of Inter ExtraBold, spaced 150 thousandths of the type
    size apart. A capital is as high as the Z.
  - Each A is a bare peak: the letter without its crossbar.
  - The name is 10.087 capitals wide. The drawing's box leaves 0.82 of a capital above the
    letters, where the robin stands.
- **Robin** (`zagrosian-robin-small.svg`, `zagrosian-robin-small-night.svg`, `zagrosian-robin.svg`,
  drawn by [`scripts/robin.mjs`](../scripts/robin.mjs))
  - A round robin that stands on the middle of the I, facing right, as long as a capital is high.
  - It has two drawings. The small one, in flat colours and without a line, is what reads when
    the capitals are a few millimetres high. The full one is for capitals some 60 px high or
    more; the site has no place for it yet.
  - On a dark ground the small one has a pale edge all round (`-night`), without which its beak
    and legs would be lost.
  - The bird keeps its own colours in both themes and in print.
- **On the site**
  - The header and the menu show the wordmark with the robin
    ([`Wordmark.astro`](../src/components/ui/Wordmark.astro)), its capitals 1.25rem high, in the
    text colour.
  - While the footer's large name is on screen, the header keeps only the Z.
  - The footer sets the letters as wide as the page's column, under the landscape, without the
    robin: the bird belongs to the top of the page only.
  - The share image is the wordmark with the robin, as in the header, alone on white (below).
  - The icons are the Z in white on a black tile (below).
- **In use**
  - Keep clear space around the Z of at least a quarter of its height, and around the wordmark of
    half a capital (more above, for the robin).
  - Don't show the Z below 16 px, or the wordmark with capitals below 16 px.
  - Don't set the name in a typeface in place of the wordmark, and don't move the robin to
    another letter.

When the Z changes, run `node scripts/logo.mjs`, `node scripts/icons.mjs` and `node scripts/og.mjs`,
in that order. When only the letters or the robin change, `node scripts/logo.mjs` and
`node scripts/og.mjs` are enough.

## Photographs

The homepage's photographs are in `src/assets/photos/`, listed with their credits in
[`src/lib/photos.ts`](../src/lib/photos.ts):

| File              | Shows                                                        | Photographer               |
| ----------------- | ------------------------------------------------------------ | -------------------------- |
| `rabana.jpg`      | Rabana and Merquly near Sulaymaniyah, behind Hevalo's phones | Osama Shukir Muhammed Amin |
| `oshtorankuh.jpg` | Oshtorankuh in the Zagros, a single tree below it, in About  | Hossein pourakbarian       |
| `palangan.jpg`    | The village of Palangan in Hawraman, in About                | Diyar Muhammed             |

- All three are from Wikimedia Commons under CC BY-SA 4.0. The licence asks for the photographer,
  the licence and a link to the original, in any reasonable place: they're one line at the end of
  the homepage's footer, again on the company details page and in `/licences.txt`, and nowhere on
  the photographs. Write each name exactly as its owner gives it on Commons.
- The files are the originals scaled down to 2560 px wide, and otherwise unedited: no colour
  changes and no cropping. Any crop on the page is the layout's (`object-fit`), not a change to
  the photo, so the credit needs no note of changes. Keep it that way, or add one.
- Each photo has a description for screen readers in every language (`photos.<key>` in the
  message files), naming the place.
- Photographs the company owns are better than borrowed ones. When they arrive, replace the files
  and their entries in `photos.ts`.

## Hevalo's screens

The phones on the homepage show Hevalo as a signed-in learner sees it: the learning path in front,
the garden and the games beside it (`src/assets/hevalo/screens/<locale>/`), in the light theme.
They are screenshots taken for the purpose, with a clean status bar and no browser around the app,
in ten of the site's languages (English, Kurmanji, Sorani, Dutch, German, French, Spanish, Turkish,
Arabic and Persian). A language without its own screens, Swedish for now, shows the English ones,
and its alt texts describe those.
`node scripts/hevalo-screens.mjs` scales them to 900 px wide; for a screenshot taken in Safari it
can also fill the status bar and Safari's bar with the page's colour.

- Only screens of the company's own account, and nothing of other learners: no usernames, pictures
  or posts of other people (the feed and messages are left out for that reason).
- When Hevalo's screens change, take the same three screens again in every language and run the
  script once per language.

The frame ([`Phone.astro`](../src/components/ui/Phone.astro)) is drawn in CSS: a plain rounded body,
a thin bezel, a camera island and, when it is turned, a metal edge and light on the glass, scaled
with the phone and following no brand of phone.

## Footer landscape

The mountains, clouds and meadow in `src/assets/landscape/` are drawn in code. The mountains are the real ranges
north and east of Choman, from NASA's SRTM elevation data (public domain), as served in the
Terrarium tiles of the AWS Open Data terrain dataset. The first run downloads about 30 MB of tiles
into `node_modules/.cache/zagros-terrain/`. Regenerate everything, and `landscape.css` with
positions and speeds, with `node scripts/footer-landscape.mjs` (it takes a few minutes).

## Icons and the share image

The icons, `logo.png` included, are the Z in white (`#ffffff`) on a black tile (`#0a0a0a`), drawn
by `scripts/icons.mjs`.

| File                                                   | Notes                                                                                                                                                                                                                          |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `public/favicon.ico`                                   | 16, 32 and 48 px: the tile with rounded corners on nothing, the Z a little larger in the smallest sizes                                                                                                                        |
| `public/favicon-96.png`                                | The same picture for dense screens                                                                                                                                                                                             |
| `apple-touch-icon.png`, `icon-192.png`, `icon-512.png` | Black to the edges, the Z inside the maskable safe zone (`icon-512` is also `maskable`)                                                                                                                                        |
| `public/share.png`                                     | What apps show with a link to any page, in every language: the wordmark with the robin on white, drawn by `scripts/og.mjs`. Apps keep it for weeks under its address, so a new picture gets a new name (the script says where) |
| `public/logo.png`                                      | The same as `icon-512.png`, for search engines (`logo` in the structured data)                                                                                                                                                 |

## Color

The logo is black and white. The site's palette is taken from Hevalo's own screens, so the company
and its product read as one:

| Token (`global.css`) | Light     | Dark      | Use                                             |
| -------------------- | --------- | --------- | ----------------------------------------------- |
| `--color-paper`      | `#ffffff` | `#151c1f` | The page                                        |
| `--color-surface`    | `#eef2f3` | `#1c2529` | Hevalo's band, quiet fills                      |
| `--color-ink`        | `#17242b` | `#eef2f3` | Text and headings (15.9:1 and 15.3:1)           |
| `--color-ink-soft`   | `#3d4b52` | `#c3cdd1` | Lead paragraphs                                 |
| `--color-muted`      | `#5b6970` | `#8d9aa0` | Small print and labels (at least 5.6:1)         |
| `--color-accent`     | `#00863b` | `#3fcf73` | Hevalo's green: focus and the odd highlight     |
| `--color-button`     | `#00863b` | `#00863b` | The one solid button per view, white text 4.7:1 |

The rest of the colour is what is real: the photographs, Hevalo's screens and icon, and the robin
on the wordmark, in the warm browns and orange of its drawing.

## Hevalo's legends

The five pictures on the homepage's legends panel (`src/assets/hevalo/legends/`) are Hevalo's own
art for its stories, as hevalo.app shows them (its `cosmetics/backgrounds/story-*.webp`), at their
original 1280 by 720 px, re-encoded and otherwise untouched. The page crops each to the panel's
shape around its subject (the CSS in `HevaloLegends.astro`). Take them from hevalo.app again when Hevalo's
art changes; never redraw or recolour them.

## Hevalo's garden and pigeon

The pictures on the cards about the garden and the letters are Hevalo's own too, as the front page
of hevalo.app draws them:

| File in `src/assets/hevalo/`            | Shows                                                                                              |
| --------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `garden/stage-1.webp` to `stage-3.webp` | A learner's garden as it grows, without the counters over it. Each stage is seen from further away |
| `letters/window.webp`                   | The window the pigeon comes to, without the pigeon                                                 |
| `letters/pigeon.webp`                   | The pigeon, four times side by side: wings up, wings down, landed, and its letter given            |

- Between the stages the view pulls back 1.2 and 1.18 times, around points 52% and 70% down the
  picture; the CSS in `HevaloInside.astro` needs both to lay one stage exactly over the last. Measure
  them again when the pictures change.
- What the letter says (`kurdish.letter` in `src/site.ts`) is hevalo.app's own wording.
- The Peyvok board on the games card has the guesses and the colours of the game's icon.

## Hevalo icon

`src/assets/hevalo/icon.png` is Hevalo's current icon, as hevalo.app serves it
(`https://hevalo.app/logo.png`). Take it from there again when Hevalo's icon changes; never redraw
or recolour it. The homepage shows it large, 7.5 to 11rem wide, above Hevalo's name.

## Fonts

Four families, all under the OFL and self-hosted from Fontsource, unmodified:

- **Hanken Grotesk** (variable, weights 100 to 900) sets the interface, the text and the
  headings, in Latin and Latin Extended. Headings are 560 to 600 with tight tracking; text is 400.
  There are no spaced capitals and no monospace.
- **Vazirmatn** sets Arabic, Sorani and Persian, with headings at 600.
- **Newsreader**, a serif with optical sizes, sets the Kurdish phrases only: the legends' titles,
  the pigeon's letter, the alphabet on the dictionary card, the proverb, Hevalo's motto and the
  thanks in the footer.
- **Caprasimo**, a soft, heavy slab serif, writes Hevalo's name on the homepage, as Hevalo writes
  it, and nothing else.
- The wordmark is not set in a font: its letters are outlines, kept in `scripts/logo.mjs`.

Text comes in seven sizes, and no others: small print, text, leads, cards, titles, sections and the
page's headline (`--text-sm` to `--text-display` in `global.css`).
