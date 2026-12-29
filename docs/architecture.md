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

Motion shows the product or answers the visitor: Hevalo's phones and legends turn, its cards play
what they say, and the menu, an answer or the theme opens when asked. No text or section fades or
slides in as it scrolls into view. These rules apply throughout:

- Only `transform`, `opacity`, masks, clips and color animate (and the width of a carousel's 8 px
  mark), so work stays off layout.
- Whatever moves by itself for more than five seconds has a pause button, and waits while it is off
  screen or the tab is in the background.
- [`motion/index.ts`](../src/scripts/motion/index.ts) is a small, dependency-free runtime for the
  legal pages' reading progress and contents tracker. Its effects share one
  `requestAnimationFrame` loop: every effect reads layout first, then writes, and runs only while
  its element is near the viewport.
- Where CSS scroll-driven animations are supported (`animation-timeline`), the CSS version runs
  instead of the script. These are written as longhand properties, because the minifier would
  otherwise fold the timeline into the `animation` shorthand, which browsers reject. The
  photographs' slow drift in their frames, Hevalo's icon and name growing into place, and night
  falling on the legends are such animations too, and stand still where they aren't supported.
- Links answer ([`Cta.astro`](../src/components/ui/Cta.astro)): when pointed at, focused or pressed,
  the arrow leaves the way it points and the next one takes its place, and a press gives a little.
- Moving between pages is a short cross-fade (a same-site view transition).
- Nothing changes size while scrolling, so the page never shifts under the reader. On mobile,
  layout uses `svh` and `clientHeight` rather than the dynamic toolbar height.
- With `prefers-reduced-motion`, nothing moves by itself, and the carousels change slides at once.
  Without JavaScript, everything is visible and static.

`motion.spec.ts` holds the page to these rules.

Two small scripts do the timing; what things look like, and how they move, is in the components'
CSS:

- [`motion/carousel.ts`](../src/scripts/motion/carousel.ts) keeps slides in a ring and gives each
  its place (`data-pos`: 0 in front, -1 and 1 beside it, and so on). The controls
  ([`CarouselControls.astro`](../src/components/ui/CarouselControls.astro)) have a mark per slide,
  and the current one fills up as a CSS animation: when that ends, the ring turns, so pausing the
  animation is all it takes to pause the show. It stops for good once someone picks a slide or
  swipes.
- [`motion/scenes.ts`](../src/scripts/motion/scenes.ts) plays a scene once, when most of it is on
  screen (`data-scene`: `waiting`, then `playing`). The markup is the scene as it ends, so that is
  what shows without the script.

### The homepage

From 64rem up, every section stands on the same twelve columns, `--column-gap` apart, and text comes
in seven sizes (`--text-*`); both are in [`global.css`](../src/styles/global.css) and
`layout.spec.ts` holds the pages to them.

- **Hero** ([`Hero.astro`](../src/components/home/Hero.astro))
  - The headline is written across once, line by line (a mask, from the side the language starts
    on), while Hevalo's three phones come up as one and part. The entrance waits for the fonts (see
    `theme-init.js` above), and is skipped when arriving from another page of the site.
  - The phones stand in a ring that turns in space (`perspective`), each coming to the front in its
    turn, from its side to its face; the one that goes round passes behind the others. On a narrow
    screen the two at the sides run off its edges.
  - A phone's metal edge is its own outline behind it, moved aside as far as it is turned, and a
    band of light crosses its glass on the way: two layers each, moved by `transform` alone, so the
    turn stays smooth where a WebGL scene would cost a download and a battery.
  - The phones are CSS frames ([`Phone.astro`](../src/components/ui/Phone.astro)) around
    Hevalo's real screens: the learning path, the games and the garden, in the page's language
    where there are screens in it and in English otherwise (see
    [brand.md](brand.md#hevalos-screens)).
  - They stand in front of a photograph and step out of it at its foot. The layout is set by the
    front phone's width alone (custom properties on `.hero__stage`): a phone is 2.1 times as tall
    as it is wide, and a negative margin pulls them up by 62% of the front one's height.
- **Hevalo** ([`Hevalo.astro`](../src/components/home/Hevalo.astro)) is a band of its own, set
  out as a product billboard: the icon and the name, large, and what it is, with the way in and
  Hevalo's page on the research behind its lessons; four facts; and its motto at the end.
  - [`HevaloInside.astro`](../src/components/home/HevaloInside.astro): six cards, each showing what
    it says. Four are scenes: the garden grows in three stages, _heval_ is guessed in Peyvok, the
    pigeon brings a letter to the window, and the same word comes back after longer and longer gaps.
    The pictures are hidden from screen readers, except the letter's text.
  - [`HevaloLegends.astro`](../src/components/home/HevaloLegends.astro): the five legends as posters
    in a ring. The section comes up the page as a card at dusk, as wide as the cards above it, and
    scrolling makes it night: the card opens to the edges of the screen (`clip-path`, so nothing
    around it moves) while the dusk over its sky fades. With reduced motion, or where scrolling can't
    drive it, it is a card at night. Without JavaScript the posters stand beside each other.
- **Header** ([`Header.astro`](../src/components/layout/Header.astro)): from 64rem up, the
  homepage's sections are links beside the language picker and the menu button. The current
  section is marked in the header and the menu alike (`initSectionNav` in `navigation.ts`).
- **Photographs** ([`src/lib/photos.ts`](../src/lib/photos.ts)) are served as AVIF and WebP at
  the widths each layout needs (`astro:assets`). Their credits are one line in the homepage's
  footer (`photoCredits` on `BaseLayout`).

### Company details

[`CompanyPage.astro`](../src/views/CompanyPage.astro) (`/company`, in every language) has the facts
a business must keep at hand, in the HTML, so they don't depend on JavaScript as the footer's line
does, and credits the work by others, whose licence texts are in `/licences.txt`
([`credits.ts`](../src/lib/credits.ts)). Every footer links to it. It stays out of search like the
footer's line: `noindex` in its markup and headers, and not in the sitemap or the Markdown versions.

### Interactive pieces

- **Sound** ([`sound/`](../src/scripts/sound/))
  - Opt-in, and synthesized with Web Audio, so no audio files are downloaded.
  - Autoplay rules allow audio only after a user gesture. Chrome and Edge carry activation across
    same-site navigations, so the score resumes on load there. Other browsers resume on the first
    interaction.
- **Footer landscape** ([`FooterLandscape.astro`](../src/components/layout/FooterLandscape.astro))
  - The Zagros pass slowly by: six ranges of real mountains painted in tones, snow on the high
    ground and a sea of fog in the valleys, under thin, wind-drawn cloud, behind a meadow (the same
    under a full moon in the dark theme).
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
  - The ranges and clouds are pictures (WebP), one set for each theme, of which only the theme's
    loads; the meadow is a shape used as a CSS mask over colours set per theme. All are cached across pages rather than inlined. Each layer is drawn twice side by side
    and slid left by a tile forever on the compositor, nearer ranges faster; the sun and the moon
    stay put, as far-off things do.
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
