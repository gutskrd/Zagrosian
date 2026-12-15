# Brand assets

Sources live in `src/assets/brand/`. Served files are generated from them and committed. When a
source changes, regenerate its outputs with the commands below.

## Logo

The logo is a four-pointed star cut into a Z. It is constructed, not traced:
[`scripts/logo.mjs`](../scripts/logo.mjs) draws it from its measurements and writes the SVGs.

- **Construction** (on a height of 1000, centred):
  - points at top and bottom on the vertical axis; side points 412 out, 27.5 off the horizontal;
  - the curved sides are arcs of a circle of radius 680;
  - the diagonal of the Z runs at 13 degrees;
  - each cut turns at a right angle, its inner edge at 56 degrees;
  - sharp points outside, the four corners inside the cuts rounded at 22;
  - it looks the same turned upside down.
- **Black and white** (`zagrosian-logo-dark.svg`, `zagrosian-logo-light.svg`)
  - The same solid mark, filled with `currentColor`, under 0.5 KB.
  - [`Logo.astro`](../src/components/ui/Logo.astro) inlines whichever one matches the theme.
- **Lifted** (`zagrosian-logo-lifted.svg`)
  - The mark set in a block of glass, at 78% of its height, built in CSS 3D by
    [`LiftedLogo.astro`](../src/components/home/LiftedLogo.astro).
  - Its soft shadows and inner shading are pre-rendered WebP images, because blurred box shadows
    are too costly to redraw while the block moves. Regenerate them with
    `node scripts/logo-shadows.mjs`.
- **In use**
  - Beside the wordmark, the mark is 2rem wide where the wordmark is set in the header.
  - Keep clear space around it of at least the depth of one cut, and don't show it below 16 px.
  - Black or white only.

When the logo changes, run `node scripts/logo.mjs`, then regenerate the icons with
`node scripts/icons.mjs` and the book's social images with `node scripts/book-share.mjs`.

## Footer landscape

The mountains, clouds and meadow in `src/assets/landscape/` are drawn in code; the galloping horse
is made from the animation `horse.gif` beside them, with frames drawn in between its poses (its
joints are marked in `scripts/footer-landscape/horse-legs.json`). The mountains are the real ranges
north and east of Choman, from NASA's SRTM elevation data (public domain), as served in the
Terrarium tiles of the AWS Open Data terrain dataset. The first run downloads about 30 MB of tiles
into `node_modules/.cache/zagros-terrain/`. Regenerate everything, and `landscape.css` with
positions and speeds, with `node scripts/footer-landscape.mjs` (it takes a few minutes).

## Icons and social images

The icons, `logo.png` included, are drawn from the logo's SVGs by `scripts/icons.mjs`.

| File                                                   | Notes                                                                                                  |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------ |
| `public/favicon.svg`                                   | Black on light browsers, white on dark ones (`prefers-color-scheme` inside the SVG)                    |
| `public/favicon-96.png`, `favicon-96-dark.png`         | PNG fallbacks, chosen with `media` queries                                                             |
| `public/favicon.ico`                                   | 16, 32 and 48 px, black. Declared as `32x32`, so Chrome prefers the SVG                                |
| `apple-touch-icon.png`, `icon-192.png`, `icon-512.png` | White logo on black, as in the master, inside the maskable safe zone (`icon-512` is also `maskable`)   |
| `public/og.jpg`, `public/og/<locale>.jpg`              | The footer's scene at night as a still, with the headline; one per language, drawn by `scripts/og.mjs` |
| `public/logo.png`                                      | Black logo on transparent, 512 px, for search engines (`logo` in the structured data)                  |
| `public/og/book.jpg`, `public/og/book-<language>.jpg`  | The open book with the white logo, drawn by `scripts/book-share.mjs`                                   |

## Color

The palette is black and white. The one accent is late sunlight (`--color-sun` and `--sun` in
`global.css`), taken from photographs of Hevalo's kilims. It appears in five places:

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
