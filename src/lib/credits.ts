/**
 * Work by others that the site serves, with what its licences ask for: listed on the company details
 * page (CompanyPage.astro) and written out in /licences.txt (pages/licences.txt.ts).
 */
import caprasimo from '../../node_modules/@fontsource/caprasimo/LICENSE?raw';
import hankenGrotesk from '../../node_modules/@fontsource-variable/hanken-grotesk/LICENSE?raw';
import newsreader from '../../node_modules/@fontsource-variable/newsreader/LICENSE?raw';
import vazirmatn from '../../node_modules/@fontsource-variable/vazirmatn/LICENSE?raw';

/** The fonts, with the copyright notice and licence text that the SIL Open Font License keeps with them. */
export const fonts = [
  { name: 'Hanken Grotesk', licence: hankenGrotesk },
  { name: 'Newsreader', licence: newsreader },
  { name: 'Vazirmatn', licence: vazirmatn },
  { name: 'Caprasimo', licence: caprasimo },
];

/** The heights behind the footer's mountains (scripts/footer-landscape/terrain.mjs). */
export const terrain = `The mountains in the footer are drawn from the Terrain Tiles by Mapzen (Tilezen), as served by the
AWS Open Data programme. SRTM and GMTED2010 terrain data courtesy of the U.S. Geological Survey.
https://github.com/tilezen/joerd/blob/master/docs/attribution.md`;
