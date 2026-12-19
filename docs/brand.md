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
    robin: the bird belongs to the top of the page only. The social images do the same.
  - The icons are the Z in white on a black tile (below).
- **Seal** (`zagrosian-seal.webp`, drawn by [`scripts/seal.mjs`](../scripts/seal.mjs))
  - The Z pressed into red wax, for the letter on the homepage and the book's social images.
  - A blob of wax (`#7a1620` before the light falls on it) with an uneven, rounded edge. The stamp
    has pressed a disc into it, with a lip squeezed up around the disc. The Z stands up from the
    disc's floor as it is, square corners and all, its hands sunk back to the floor.
  - It is modelled as heights and lit from the upper left, with a weaker light from the lower
    right. It throws a soft shadow down and to the right.
  - One picture on nothing, 660 by 672 px.
    [`SealLogo.astro`](../src/components/home/SealLogo.astro) shows it on the letter in the
    homepage hero.
  - The seal is always drawn by the script, so it is the same seal everywhere: nothing in it is
    random at run time.
  - It is always this red and always lit this way: no other colours, no flat red copy of it, and
    nothing laid over it.
- **In use**
  - Keep clear space around the Z of at least a quarter of its height, and around the wordmark of
    half a capital (more above, for the robin).
  - Don't show the Z below 16 px, or the wordmark with capitals below 16 px.
  - Don't set the name in a typeface in place of the wordmark, and don't move the robin to
    another letter.

When the Z changes, run `node scripts/logo.mjs`, `node scripts/seal.mjs`, `node scripts/icons.mjs`,
`node scripts/og.mjs` and `node scripts/book-share.mjs`, in that order. When only the letters or
the robin change, `node scripts/logo.mjs` and `node scripts/og.mjs` are enough.

## Letter

On the homepage the seal closes a letter: a classic envelope seen from its flap side, with the
seal on the tip of the flap ([`Letter.astro`](../src/components/home/Letter.astro),
[`SealLogo.astro`](../src/components/home/SealLogo.astro)). As the page scrolls, the seal is torn
off and falls out of the screen, the flap opens, and a sheet of paper comes out and becomes the
page, which then scrolls on to the next part
([`motion/story.ts`](../src/scripts/motion/story.ts)).

- **Seal**
  - It lies on the letter as the page arrives: nothing presses it there, and no tool is shown.
  - Once torn off it does not come back: further down the page the logo is only in the header.
  - The wax is never shown faded, tinted or half transparent: a thinned red reads as pink.
- **Envelope** (`src/assets/letter/back.webp`, `pocket.webp`, `flap.webp`, `flap-open.webp`)
  - Cream paper, 960 by 676 (the proportions of a C6), lit from the upper left as the seal is.
  - Drawn in layers by [`scripts/letter.mjs`](../scripts/letter.mjs), so that it can be opened.
- **Sheet**
  - Blank: nothing is written or drawn on it.
  - It never shows where it ends. It is the page to be, so it only ever comes further out of the
    envelope, and its lower end stays in the pocket until the envelope has left the screen.
  - It takes the page's colour as it covers the screen: light in the light theme, dark in the
    dark one.

Regenerate the envelope with `node scripts/letter.mjs`.

## Footer landscape

The mountains, clouds and meadow in `src/assets/landscape/` are drawn in code; the galloping horse
is made from the animation `horse.gif` beside them, with frames drawn in between its poses (its
joints are marked in `scripts/footer-landscape/horse-legs.json`). The mountains are the real ranges
north and east of Choman, from NASA's SRTM elevation data (public domain), as served in the
Terrarium tiles of the AWS Open Data terrain dataset. The first run downloads about 30 MB of tiles
into `node_modules/.cache/zagros-terrain/`. Regenerate everything, and `landscape.css` with
positions and speeds, with `node scripts/footer-landscape.mjs` (it takes a few minutes).

## Icons and social images

The icons, `logo.png` included, are the Z in white (`#ffffff`) on a black tile (`#0a0a0a`), drawn
by `scripts/icons.mjs`.

| File                                                   | Notes                                                                                                                             |
| ------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------- |
| `public/favicon.ico`                                   | 16, 32 and 48 px: the tile with rounded corners on nothing, the Z a little larger in the smallest sizes                           |
| `public/favicon-96.png`                                | The same picture for dense screens                                                                                                |
| `apple-touch-icon.png`, `icon-192.png`, `icon-512.png` | Black to the edges, the Z inside the maskable safe zone (`icon-512` is also `maskable`)                                           |
| `public/og.jpg`, `public/og/<locale>.jpg`              | The footer's scene at night as a still, with the headline and the wordmark's letters; one per language, drawn by `scripts/og.mjs` |
| `public/logo.png`                                      | The same as `icon-512.png`, for search engines (`logo` in the structured data)                                                    |
| `public/og/book.jpg`, `public/og/book-<language>.jpg`  | The open book with the seal, drawn by `scripts/book-share.mjs`                                                                    |

## Color

The palette is black and white, and so is the logo. Two things carry colour of their own: the
wax seal on the homepage letter, the one red thing, and the robin on the wordmark, in the warm
browns and orange of its drawing. Nothing else on the site takes those colours.

The one accent is late sunlight (`--color-sun` and `--sun` in `global.css`), taken from photographs
of Hevalo's kilims. It appears in five places:

- behind the hero logo;
- behind the book;
- across the rug;
- on the footer wordmark;
- in the sun over the footer's mountains, whose golds are matched to it.

## Rug

`src/assets/rug/rug.webp` and `rug-small.webp` are generated in a headless browser by
`node scripts/rug.mjs`. The design is original, after the pile rugs of Bijar and Senneh: a madder
field, an indigo medallion, ivory corners and a rosette border.

## Sun

The 21-ray sun is drawn from measured geometry ([`src/lib/sun.ts`](../src/lib/sun.ts)), so it is
sharp at any size. The source PNGs are kept for reference.

## Hevalo icon and deer

- The sources are cropped to a shared 360 px box so the regular and Christmas versions line up.
- The Christmas version is shown from December 1 to January 6. `theme-init.js` sets
  `data-season="christmas"` before first paint, so only the deer in season is downloaded.
- The pupils are painted out of the served images (`hevalo-eyeless-source.png`) and drawn on top
  by [`HevaloEyes.astro`](../src/components/home/HevaloEyes.astro), so they can follow the pointer.
- The products section's 3D deer is the eyeless icon split into layers in `src/assets/brand/deer/`.
  - The layers are the shade, the neck, the antlers, each ear, the head, the nose and the
    Christmas snow.
  - Regenerate them with `node scripts/deer-layers.cjs`. It prints each layer's bounding box, and
    `HevaloDeer.astro` positions the layers by those boxes.

## Fonts

Two families, both under the OFL and self-hosted:

- **Playfair Display** sets every heading and every Kurdish phrase (400, upright): Fontsource's
  Latin and Latin Extended files, unmodified. The font's name is reserved, so
  it isn't subset. Arabic, Sorani and Persian have no Playfair, so their headings are in Vazirmatn.
- **Inter** (Latin) and **Vazirmatn** (Arabic, Sorani and Persian), variable fonts, set everything
  else. Small labels are Inter in spaced capitals; there is no monospace.
- The wordmark is not set in a font: its letters are outlines, kept in `scripts/logo.mjs`.
- **Turkish and Kurmanji glyphs:** Inter's Latin file lacks Ğ ğ İ Ş ş. They come from a subset,
  `src/assets/fonts/inter-latin-extra-opsz.woff2`:

```sh
pyftsubset node_modules/@fontsource-variable/inter/files/inter-latin-ext-opsz-normal.woff2 \
  --unicodes=U+011E,U+011F,U+0130,U+015E,U+015F --layout-features='*' --flavor=woff2 \
  --output-file=src/assets/fonts/inter-latin-extra-opsz.woff2
```
