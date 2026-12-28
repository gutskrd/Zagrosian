/**
 * Photographs on the homepage, with what their licence asks for: the photographer, the licence and
 * a link to the original, given once in the homepage's footer (Footer.astro) rather than under each
 * photo. The files in src/assets/photos are the originals scaled down, otherwise unedited; any crop
 * is the page's layout (object-fit), not a change to the photo. Descriptions for screen readers are
 * in the message files (`photos.<key>`).
 */
import type { ImageMetadata } from 'astro';
import oshtorankuh from '../assets/photos/oshtorankuh.jpg';
import palangan from '../assets/photos/palangan.jpg';
import rabana from '../assets/photos/rabana.jpg';

export interface Photo {
  image: ImageMetadata;
  author: string;
  licence: string;
  licenceUrl: string;
  /** The original file on Wikimedia Commons, with its full description and licence. */
  source: string;
}

const ccBySa4 = { licence: 'CC BY-SA 4.0', licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0/' };

/** In the order they appear on the page, which is also the order of the credits. */
export const photos = {
  /** Rabana (left) and Merquly (right), on Mount Piramagrun near Sulaymaniyah: behind Hevalo's phones. */
  rabana: {
    image: rabana,
    author: 'Osama Shukir Muhammed Amin FRCP(Glasg)',
    ...ccBySa4,
    source:
      'https://commons.wikimedia.org/wiki/File:The_sites_of_Rabana_(left_mountain)_and_Merquli_(right_mountain),_where_the_Parthian_rock-reliefs_of_Rabana_and_Merquli,_respectively,_were_carved._Near_Qarachatan_village,_Sulaymaniyah,_Iraqi_Kurdistan.jpg',
  },
  /** Oshtorankuh, seen from Dorud County, Lorestan: a single tree below the snow. In About. */
  oshtorankuh: {
    image: oshtorankuh,
    author: 'Hossein pourakbarian',
    ...ccBySa4,
    source: 'https://commons.wikimedia.org/wiki/File:%D8%B4%DA%A9%D9%88%D9%87_%D8%AA%D9%86%D9%87%D8%A7%DB%8C%DB%8C.jpg',
  },
  /** Palangan, a village in Hawraman, Kurdistan Province, Iran. In About. */
  palangan: {
    image: palangan,
    author: 'Diyar Muhammed',
    ...ccBySa4,
    source: 'https://commons.wikimedia.org/wiki/File:Palangan_Village_in_Hawraman,_Kamyaran,Kurdistan,_Iran.JPG',
  },
} satisfies Record<string, Photo>;
