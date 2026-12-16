# Brand assets

Sources live in `src/assets/brand/`. Served files are generated from them and committed. When a
source changes, regenerate its outputs with the commands below.

## Logo

The logo is a four-pointed star pressed into a seal of red wax. The seal is the logo on light and
dark grounds alike. At the size of a mark, beside the wordmark, it is the same star in white in a
black tile. [`scripts/logo.mjs`](../scripts/logo.mjs) holds the star's outline and writes it as an
SVG; [`scripts/seal.mjs`](../scripts/seal.mjs) presses it into the wax and writes the pictures.

- **Star** (`zagrosian-star.svg`, in a box 660 wide and 952 high, centred):
  - a cross: an upright stem 210 wide, and two arms 210 deep that reach 330 to either side;
  - two fins: the right arm sweeps down to the foot of the stem along an ellipse 350 across and
    374 down, and the left arm sweeps up to its head the same way;
  - two notches: on its other side, each arm is cut back where it meets the stem;
  - every corner is soft and nothing comes to a point;
  - it looks the same turned upside down.
- **Seal** (`zagrosian-seal.webp`, `zagrosian-seal-small.webp`)
  - A blob of wax (`#7a1620` before the light falls on it) with an uneven, rounded edge. The stamp
    has pressed a disc into it, with a lip squeezed up around the disc and a thin ridge ring just
    inside. The star stands up from the disc's floor, and the floor around it is finely stippled.
  - It is modelled as heights and lit from the upper left, with a weaker light from the lower
    right. It throws a soft shadow down and to the right.
  - `zagrosian-seal.webp` is the seal for large sizes: 1100 by 1120 px, on nothing.
    [`SealLogo.astro`](../src/components/home/SealLogo.astro) shows it in the homepage hero.
  - `zagrosian-seal-small.webp` is cut bolder for small sizes: a larger star that stands higher,
    without the ring and the stipple. The letter on the homepage wears it, and the book's social
    images carry it.
  - The seal is always drawn by the script, so it is the same seal everywhere: nothing in it is
    random at run time.
- **Mark** ([`Logo.astro`](../src/components/ui/Logo.astro))
  - The star in white in a black tile, beside the wordmark in the header and the menu. That
    small, the seal's star is red on red and hard to make out.
  - The tile is 2.25rem wide with corners rounded at 23%, black (`#232323` at the top to `#000`
    at the foot), with a soft shadow under it. The star stands 74% of the tile high.
  - It is the same in both themes. A hairline of light inside the tile's edge keeps its shape on
    a dark ground.
- **In use**
  - Keep clear space around the wax of at least the width of its rim, and don't show it below
    16 px.
  - The seal is always this red and always lit this way: no other colours, no flat red copy of
    it, and nothing laid over it.
  - Where only one flat colour can be printed (a stamp, an engraving), use the star alone
    (`zagrosian-star.svg`) in black or white.

When the star changes, run `node scripts/logo.mjs`. Then, or when the seal changes, run
`node scripts/seal.mjs`, regenerate the icons with `node scripts/icons.mjs` and the book's social
images with `node scripts/book-share.mjs`.

## Letter

On the homepage the seal closes a letter: a classic envelope seen from its flap side, with the
seal on the tip of the flap ([`Letter.astro`](../src/components/home/Letter.astro),
[`Stamp.astro`](../src/components/home/Stamp.astro)). As the page arrives, a stamper presses a drop
of wax into the seal. As the page scrolls, the seal is torn off and falls out of the screen, the
flap opens, and a sheet of paper comes out and becomes the page, which then scrolls on to the next
part ([`motion/story.ts`](../src/scripts/motion/story.ts)).

- **Seal**
  - Once torn off it does not come back: further down the page the logo is only in the header.
- **Envelope** (`src/assets/letter/back.webp`, `pocket.webp`, `flap.webp`, `flap-open.webp`)
  - Cream paper, 960 by 676 (the proportions of a C6), lit from the upper left as the seal is.
  - Drawn in layers by [`scripts/letter.mjs`](../scripts/letter.mjs), so that it can be opened.
- **Sheet**
  - Blank: nothing is written or drawn on it.
  - It never shows where it ends. It is the page to be, so it only ever comes further out of the
    envelope, and its lower end stays in the pocket until the envelope has left the screen.
  - It takes the page's colour as it covers the screen: light in the light theme, dark in the
    dark one.
- **Stamper** (`stamper.webp`, `stamper-shadow.webp`)
  - A brass die on a turned walnut handle, modelled and lit by
    [`scripts/stamper.mjs`](../scripts/stamper.mjs) (it takes about half a minute).
  - It belongs to the sealed letter. Where the seal is gone, over the open letter and on the rest
    of the page, neither it nor the drop is shown, even to a visitor who gets there while it is
    still pressing.
- **Wax drop** (`src/assets/brand/zagrosian-wax.webp`)
  - The seal's wax before it is pressed, drawn by `scripts/seal.mjs`.
- The wax is never shown faded, tinted or half transparent: a thinned red reads as pink. The drop
  wells up at full strength and changes into the seal in one step, under the die.

Regenerate the envelope with `node scripts/letter.mjs` and the stamper with
`node scripts/stamper.mjs`.

## Footer landscape

The mountains, clouds and meadow in `src/assets/landscape/` are drawn in code; the galloping horse
is made from the animation `horse.gif` beside them, with frames drawn in between its poses (its
joints are marked in `scripts/footer-landscape/horse-legs.json`). The mountains are the real ranges
north and east of Choman, from NASA's SRTM elevation data (public domain), as served in the
Terrarium tiles of the AWS Open Data terrain dataset. The first run downloads about 30 MB of tiles
into `node_modules/.cache/zagros-terrain/`. Regenerate everything, and `landscape.css` with
positions and speeds, with `node scripts/footer-landscape.mjs` (it takes a few minutes).

## Icons and social images

The icons, `logo.png` included, are drawn from the seal by `scripts/icons.mjs`.

| File                                                   | Notes                                                                                                  |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------ |
| `public/favicon.ico`                                   | 16, 32 and 48 px: the seal's bold cut on nothing, the wax to the icon's edges                          |
| `public/favicon-96.png`                                | The same picture for dense screens. There is no SVG favicon: the seal is a lit picture                 |
| `apple-touch-icon.png`, `icon-192.png`, `icon-512.png` | The seal lying on white, its wax inside the maskable safe zone (`icon-512` is also `maskable`)         |
| `public/og.jpg`, `public/og/<locale>.jpg`              | The footer's scene at night as a still, with the headline; one per language, drawn by `scripts/og.mjs` |
| `public/logo.png`                                      | The seal on white, 512 px, for search engines (`logo` in the structured data)                          |
| `public/og/book.jpg`, `public/og/book-<language>.jpg`  | The open book with the seal, drawn by `scripts/book-share.mjs`                                         |

## Color

The palette is black and white. The logo is the one red thing: the wax seal and the icons made
from it. Nothing else on the site takes that red.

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

- **Playfair Display** sets the wordmark (600), every heading and every Kurdish phrase (400,
  upright): Fontsource's Latin and Latin Extended files, unmodified. The font's name is reserved, so
  it isn't subset. Arabic, Sorani and Persian have no Playfair, so their headings are in Vazirmatn.
- **Inter** (Latin) and **Vazirmatn** (Arabic, Sorani and Persian), variable fonts, set everything
  else. Small labels are Inter in spaced capitals; there is no monospace.
- **Turkish and Kurmanji glyphs:** Inter's Latin file lacks Ğ ğ İ Ş ş. They come from a subset,
  `src/assets/fonts/inter-latin-extra-opsz.woff2`:

```sh
pyftsubset node_modules/@fontsource-variable/inter/files/inter-latin-ext-opsz-normal.woff2 \
  --unicodes=U+011E,U+011F,U+0130,U+015E,U+015F --layout-features='*' --flavor=woff2 \
  --output-file=src/assets/fonts/inter-latin-extra-opsz.woff2
```
