/**
 * /licences.txt: the credits and licence texts for the work by others on this site, linked from the
 * company details page. The SIL Open Font License asks for its text to stay with the fonts.
 */
import type { APIRoute } from 'astro';
import { fonts, terrain } from '../lib/credits';
import { photos } from '../lib/photos';
import { site } from '../site';

const rule = `\n\n${'='.repeat(80)}\n\n`;

export const GET: APIRoute = () => {
  const photographs = Object.values(photos).map((photo) => `- ${photo.author}: ${photo.licence} (${photo.licenceUrl})\n  ${photo.source}`);
  const body = [
    `Work by others on ${site.url}\n\nThese parts of the website are the work of others. Their own licences apply to them.`,
    `PHOTOGRAPHS, scaled down and cropped to fit the page\n\n${photographs.join('\n')}`,
    `TERRAIN DATA\n\n${terrain}`,
    ...fonts.map((font) => `FONT: ${font.name}, subset into WOFF2 files by Fontsource (https://fontsource.org)\n\n${font.licence.trim()}`),
  ].join(rule);
  return new Response(`${body}\n`, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
