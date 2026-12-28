# Architecture

## Rendering

Every page is prerendered to a static HTML file (`build.format: 'file'`, no trailing slashes). The
default locale is served at the root and the others under `/[lang]`. Each page type has a view in
`src/views/`, which both route files render.

The Content-Security-Policy allows no inline code, and that shapes the build
([`astro.config.mjs`](../astro.config.mjs)):

- Styles and scripts are always emitted as files (`inlineStylesheets: 'never'`,
  `assetsInlineLimit: 0`).
- The whole site shares a single stylesheet (`cssCodeSplit: false`). It is one request, cached
  across pages.
- [`theme-init.js`](../src/scripts/theme-init.js) is a render-blocking classic script in `<head>`.
  It is imported with `?url` and minified by a small Vite plugin. Before first paint it:
  - applies the stored theme;
  - holds the homepage entrance until the fonts are ready (at most 2.5 s), so the headline comes
    up once, in its own face.

## Client scripts

[`src/scripts/main.ts`](../src/scripts/main.ts) is the only entry point and runs on every page.
Each feature looks for its own elements and does nothing when they are absent.

The sound engine (`sound/engine`) loads only when the visitor turns sound on.

Under the CSP, scripts never build HTML from strings. Elements are created with the DOM API and
styles are set through the CSSOM (`element.style`). Trusted Types are enforced with no policies
(`trusted-types 'none'`), so no sink that parses HTML can be used.

## Motion

Motion is kept for one entrance (the hero) and for answers to what the visitor does: opening the
menu or an answer, turning a page, switching the theme. Nothing fades or slides in as it scrolls
into view. These rules apply throughout:

- Only `transform`, `opacity` and color animate, so work stays on the compositor.
- [`motion/index.ts`](../src/scripts/motion/index.ts) is a small, dependency-free runtime for the
  legal pages' reading progress and contents tracker. Its effects share one
  `requestAnimationFrame` loop: every effect reads layout first, then writes, and runs only while
  its element is near the viewport.
- Where CSS scroll-driven animations are supported (`animation-timeline`), the CSS version runs
  instead of the script. These are written as longhand properties, because the minifier would
  otherwise fold the timeline into the `animation` shorthand, which browsers reject.
- Moving between pages is a short cross-fade (a same-site view transition).
- Nothing changes size while scrolling, so the page never shifts under the reader. On mobile,
  layout uses `svh` and `clientHeight` rather than the dynamic toolbar height.
- With `prefers-reduced-motion`, nothing moves. Without JavaScript, everything is visible and
  static.

### The homepage

The homepage is mostly still: the motion is what the page needs to read well, not a show.

- **Hero** ([`Hero.astro`](../src/components/home/Hero.astro))
  - The headline and lead come up once (a CSS animation), then Hevalo's three phones, the front
    one first. The entrance waits for the fonts (see `theme-init.js` above).
  - The phones are flat CSS frames ([`Phone.astro`](../src/components/ui/Phone.astro)) around
    Hevalo's real screens: the learning path, the garden and the games, in the page's language
    where there are screens in it and in English otherwise (see
    [brand.md](brand.md#hevalos-screens)).
  - They stand in front of a photograph and step out of it at its foot. The layout is set by the
    phones' widths alone (custom properties on `.hero__stage`): a phone is 2.1 times as tall as
    it is wide, and a negative margin pulls the row up by 62% of the front phone's height.
- **Hevalo** ([`Hevalo.astro`](../src/components/home/Hevalo.astro)) is a band of its own, set
  out as a product billboard: the icon, the name and what it is, centred, with the way in and
  Hevalo's page on the research behind its lessons; four facts; six things inside it; its five
  legends on a night-coloured panel, with Hevalo's own art for each
  (`src/assets/hevalo/legends`); and its motto.
- **Header** ([`Header.astro`](../src/components/layout/Header.astro)): from 64rem up, the
  homepage's sections are links beside the language picker and the menu button. The current
  section is marked in the header and the menu alike (`initSectionNav` in `navigation.ts`).
- **Photographs** ([`src/lib/photos.ts`](../src/lib/photos.ts)) are served as AVIF and WebP at
  the widths each layout needs (`astro:assets`). Their credits are one line in the homepage's
  footer (`photoCredits` on `BaseLayout`).

### Interactive pieces

- **Sound** ([`sound/`](../src/scripts/sound/))
  - Opt-in, and synthesized with Web Audio, so no audio files are downloaded.
  - Autoplay rules allow audio only after a user gesture. Chrome and Edge carry activation across
    same-site navigations, so the score resumes on load there. Other browsers resume on the first
    interaction.
- **Footer landscape** ([`FooterLandscape.astro`](../src/components/layout/FooterLandscape.astro))
  - A horse gallops through the Zagros, past six ranges of real mountains painted in tones, snow on
    the high ground and a sea of fog in the valleys, under thin, wind-drawn cloud (the same under a
    full moon in the dark theme). Its breath puffs from its nostrils once a stride.
  - Drawn by [`scripts/footer-landscape.mjs`](../scripts/footer-landscape.mjs) into
    `src/assets/landscape/`. The mountains are the ranges north and east of Choman, painted from
    SRTM elevation data ([`terrain.mjs`](../scripts/footer-landscape/terrain.mjs)): for each
    column of the view a ray is marched out through a band of distance, and every pixel's patch of
    ground is lit by the sun (its slope, the ridges between it and the sun, the open sky), given
    its cover (grass, oak trees, limestone in beds, snow lying in the gullies) and seen through the
    haze. The light sets each pixel between the range's shade and light, in tones from pale
    blue-grey far off to deep slate near, as a painter of mountains keeps them. Below the data's resolution, erosion-like relief is added. The mountains are drawn twice
    as high for their width, as painters draw them; a tile spans 160 degrees, the ground at its two
    ends blended so it repeats. Each range is painted as if everything nearer were a valley floor,
    and the bands part along valleys, so no mountain is split between two layers.
  - The clouds are long wisps drawn out by the wind, soft at every edge, and the sea of fog a soft,
    slowly heaving surface, solid below it
    ([`scenery.mjs`](../scripts/footer-landscape/scenery.mjs)).
  - The horse is a gallop animation ([`horse.gif`](../src/assets/landscape/horse.gif)) of nine
    poses, drawn on twos. Four more are drawn between each pose and the next, so it moves at 60
    frames a second, a frame to each refresh of most screens: each pose is cut into body, mane, tail
    and legs, their bones move on splines through the poses, every part is warped along its own
    bones (Beier and Neely's field morphing) from the poses either side, and the two are blended as
    distance fields, which keeps outlines crisp. The joints are marked in
    [`horse-legs.json`](../scripts/footer-landscape/horse-legs.json). The breath is soft smoke
    drawn frame by frame on a grid of its own.
  - The ranges and clouds are pictures (WebP), one set for each theme, of which only the theme's
    loads; the meadow, the horse and its breath are shapes used as CSS masks over colours set per
    theme. All are cached across pages rather than inlined. Each layer is drawn twice side by side
    and slid left by a tile forever on the compositor, nearer ranges faster; the sun and the moon
    stay put, as far-off things do. The meadow moves at the pace of the horse's stride, so its
    hooves don't slide. The horse steps through its 45 frames, and its breath with it, once per
    stride.
  - Everything pauses while the footer is off screen, and stands still with reduced motion.
    Hidden in forced colors and print.

## Browser support

The code targets current browsers, plus Safari 15+ (iPhones and iPads that stay on iOS 15 or 16)
and Chrome 91+. Neither needs syntax lowering, but several features need a fallback:

- **Popover API** (Safari < 17, Chrome < 114):
  - [`utils/popover.ts`](../src/scripts/utils/popover.ts) emulates what the menus need: toggling,
    light dismiss, Escape and focus return.
  - A PostCSS plugin ([`postcss.config.mjs`](../postcss.config.mjs)) gives every `:popover-open`
    rule a twin that uses the fallback's class, scoped to `[data-popover-fallback]`.
  - While a fallback popover is open, the header's `backdrop-filter` is removed. A filtered
    ancestor would otherwise become the containing block of the fixed menu.
  - `menu.spec.ts` runs the menus with the fallback forced on.
- **Container query units** (Safari 16): each `cqi` size is preceded by an equivalent `vw` or
  `--cq` value.
- **Optional APIs:**
  - `checkVisibility`, `Intl.Segmenter`, view transitions, the Web Share API and the Clipboard API
    are feature-detected.
  - The features that depend on them are skipped or hidden when the API is missing.

## Performance

- Fonts are self-hosted:
  - Hanken Grotesk (Latin) is preloaded on every page, and Vazirmatn on Arabic-script ones.
    Newsreader, for the Kurdish phrases, is not preloaded: they sit below the fold.
  - The Latin Extended glyphs (Turkish and Kurmanji's Ğ ğ İ Ş ş among them) load only on pages
    that use them.
  - Each swaps in over a system font sized to its metrics (Arial for Hanken Grotesk, Times New
    Roman for Newsreader), so text doesn't move.
- The hero's photograph and front phone load first (`fetchpriority="high"`); the other images are
  lazy. Photographs, Hevalo's screens and its legend art are served as AVIF and WebP at the widths
  each layout needs. Fingerprinted assets are cached for a year.
- A `Speculation-Rules` header prerenders same-site pages on hover in Chromium browsers.

## Accessibility

- Every page is tested with axe against WCAG 2.2 AA, in both themes and on desktop and mobile.
- The site honors these preferences:
  - `prefers-reduced-motion`;
  - `prefers-contrast: more`;
  - `prefers-reduced-transparency`;
  - forced colors.
- Menus are fully keyboard operable. Menu targets are at least 44 px, and
  every target is at least 24 px.
- Kurdish phrases are marked `lang="ku"`. RTL pages mirror through logical properties.

## Search and machine-readable output

- **Structured data:** every page carries a JSON-LD graph
  ([`src/lib/structured-data.ts`](../src/lib/structured-data.ts)): the website, the organization,
  Hevalo, the page itself and the FAQ.
- **Markdown versions:** every page is also published as Markdown (`/index.md`, `/de/privacy.md`,
  …).
- **llms.txt:** `/llms.txt` gives an overview, and `/llms-full.txt` holds the full English text.
  Both are built from the same sources as the pages ([`src/lib/pages.ts`](../src/lib/pages.ts)) and
  served with `noindex`.
- **Sitemap and robots.txt:** the sitemap lists every page with its `hreflang` alternates and
  `lastmod`. `robots.txt` allows all crawlers, AI assistants included.
- **One address per page:** the Worker redirects `/de/`, `/privacy.html` and the like to the
  canonical address with a permanent 301, in one hop together with the HTTPS and www redirects.
- **Clean text:** crawlers that read raw HTML see each text exactly once.
