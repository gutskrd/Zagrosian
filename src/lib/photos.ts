/**
 * Photographs on the homepage, with the credit their licence asks for. Each is shown with a caption
 * naming the place (`photos.<key>.place` in the message files) and the photographer, linked to the
 * licence and the original. The files in src/assets/photos are graded alike (a little less
 * saturated, slightly warm); the build turns them into AVIF and WebP at the sizes each layout needs.
 * Each photo's focal point for crops is set in Photo.astro.
 */
import type { ImageMetadata } from 'astro';
import palangan from '../assets/photos/palangan.jpg';
import sepidDasht from '../assets/photos/sepid-dasht.jpg';

export interface Photo {
  image: ImageMetadata;
  author: string;
  /** The photographer's own page. */
  authorUrl: string;
  licence: string;
  licenceUrl: string;
  /** The original file, with its full description and licence. */
  source: string;
}

const ninara = { author: 'Ninara', authorUrl: 'https://www.flickr.com/photos/ninara/' };
const ccBy2 = { licence: 'CC BY 2.0', licenceUrl: 'https://creativecommons.org/licenses/by/2.0/' };

export const photos = {
  /** The peaks of Oshtorankuh above the valley of Sepid Dasht, Lorestan: the central Zagros. */
  sepidDasht: {
    image: sepidDasht,
    ...ninara,
    ...ccBy2,
    source: 'https://commons.wikimedia.org/wiki/File:Oshtoran_kuhj.jpg',
  },
  /** Palangan, a stone village up a valley side in Kurdistan Province, Iran. */
  palangan: {
    image: palangan,
    ...ninara,
    ...ccBy2,
    source: 'https://commons.wikimedia.org/wiki/File:P%C4%81lang%C4%81n_village_(12864111605).jpg',
  },
} satisfies Record<string, Photo>;

export type PhotoKey = keyof typeof photos;
