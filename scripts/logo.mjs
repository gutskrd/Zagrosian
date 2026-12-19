// Draws the Zagrosian wordmark, ZAGROSIAN in capitals, around the logo and writes it to
// src/assets/brand/:
//
// - zagrosian-wordmark.svg: the letters, filled with currentColor unless the page gives the picture
//   another fill;
// - zagrosian-robin-small.svg: the robin that stands on the I, in its drawing for small sizes
//   (scripts/robin.mjs), in the wordmark's own box so that it is laid over the letters as it is;
// - zagrosian-robin-small-night.svg: the same bird with a pale edge all round, for dark grounds;
// - zagrosian-robin.svg: the bird's full drawing in the same box, for uses where the capitals are
//   some 60 px high or more. The site has none: its header sets the name small, and its footer
//   sets the letters large without the bird.
//
// The logo is the Z: a block with square corners whose two gaps are hands that reach towards each
// other. Its outline is not drawn here. It is kept in src/assets/brand/zagrosian-z.svg, in a box
// 968.25 wide and 1000 high: the hands are those of the company's first logo, and the block around
// them was squared.
//
// Everything is on a scale where a capital is 1000 high, with y = 0 at the top of the capitals.
//
// - The Z is the logo itself, as high as the capitals.
// - The other letters are those of Inter ExtraBold (SIL Open Font License), each kept below as an
//   outline from its own origin with the distance to the next origin, set 150 thousandths of the
//   type size apart.
// - Each A is a bare peak: the typeface's A without its crossbar, its two flanks meeting in the
//   flat summit of the letter.
// - The robin is as long as a capital is high, and stands on the middle of the I.
//
// Usage: node scripts/logo.mjs, then node scripts/seal.mjs, node scripts/icons.mjs,
// node scripts/og.mjs and node scripts/book-share.mjs
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LENGTH, PERCH, robin } from './robin.mjs';

const brand = fileURLToPath(new URL('../src/assets/brand/', import.meta.url));

const CAPITAL = 1000;
/** The type size on this scale (Inter's capitals are 1490 of its 2048 units high). */
const EM = (2048 / 1490) * CAPITAL;
const TRACKING = 0.15 * EM;
/** The space the typeface leaves on either side of its own Z, kept around the logo. */
const Z_SIDE = 72.5;
/** The logo's width in its file. */
const Z_WIDTH = 968.25;

const LETTERS = {
  A: {
    advance: 1057.7,
    d: 'M31.5 1000L365.1 0L682.6 0L1026.2 1000L760.4 1000L522.8 254.3L294.6 1000Z',
  },
  G: {
    advance: 1034.2,
    d: 'M535 1013C791 1013 975 854 975 587L975 455L546 455L546 629L746 629C744 738 669 805 537 805C386 805 297 693 297 499C297 305 391 195 536 195C635 195 702 244 725 326L964 326C940 127 762 -13 532 -13C266 -13 55 175 55 502C55 818 249 1013 535 1013Z',
  },
  R: {
    advance: 910.1,
    d: 'M78 1000L315 1000L315 656L444 656L627 1000L887 1000L678 618C789 568 852 470 852 332C852 128 713 0 487 0L78 0ZM315 468L315 192L437 192C548 192 606 239 606 332C606 426 548 468 438 468Z',
  },
  O: {
    advance: 1062.4,
    d: 'M532 1013C799 1013 1007 830 1007 501C1007 170 799 -13 532 -13C262 -13 55 170 55 501C55 829 262 1013 532 1013ZM532 805C386 805 297 698 297 501C297 303 386 195 532 195C677 195 765 302 765 501C765 698 677 805 532 805Z',
  },
  S: {
    advance: 907.4,
    d: 'M464 1013C711 1013 859 900 859 710C859 550 747 454 554 411L467 391C378 371 319 342 319 280C319 224 368 183 463 183C558 183 611 226 618 298L846 298C843 113 695 -13 464 -13C237 -13 74 111 74 296C74 446 179 533 352 572L458 597C567 622 619 652 619 709C619 773 559 817 461 817C353 817 281 767 276 670L48 670C52 901 213 1013 464 1013Z',
  },
  // The I and the N stand 77.9 in from their origins, and the N ends as far before the next one.
  I: { advance: 392.6, d: 'M315 0L78 0L78 1000L315 1000Z' },
  N: {
    advance: 1052.3,
    d: 'M78 1000L321 1000L321 586C321 523 314 414 306 295C362 415 399 490 458 586L713 1000L974 1000L974 0L732 0L732 426C732 495 739 610 746 710C703 601 662 526 617 452L338 0L78 0Z',
  },
};
const SIDE = 77.9;
const I_WIDTH = 236.8;

const n = (value) => String(Math.round(value * 10) / 10);

// Set the letters after the Z, whose left edge is the wordmark's.
let origin = Z_WIDTH + Z_SIDE + TRACKING;
let letters = '';
let perch = 0;
let right = 0;
for (const letter of 'AGROSIAN') {
  const { advance, d } = LETTERS[letter];
  // Moved along in its points, not by a transform: one gradient can then run across the whole name
  // (the footer lays sunlight over it).
  const from = origin;
  letters += `<path d="${d.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, x, y) => `${n(Number(x) + from)} ${y}`)}"/>`;
  if (letter === 'I') perch = origin + SIDE + I_WIDTH / 2;
  right = origin + advance - SIDE;
  origin += advance + TRACKING;
}

// The bird's feet on the top of the I; the box leaves room above the capitals for the bird and its
// pale edge.
const scale = CAPITAL / LENGTH;
const place = `translate(${n(perch - PERCH[0] * scale)} ${n(-PERCH[1] * scale)}) scale(${scale.toFixed(4)})`;
const HEADROOM = 820;
const box = `0 ${-HEADROOM} ${Math.ceil(right)} ${HEADROOM + CAPITAL}`;
const svg = (shapes, fill = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}"${fill && ` fill="${fill}"`}>${shapes}</svg>\n`;

const z = (await readFile(join(brand, 'zagrosian-z.svg'), 'utf8')).match(/ d="([^"]+)"/)[1];
const files = {
  // The Z and the rest of the name are told apart, so that a page can show the logo on its own.
  'zagrosian-wordmark.svg': svg(`<path class="wordmark__z" d="${z}"/><g class="wordmark__rest">${letters}</g>`, 'currentColor'),
  'zagrosian-robin.svg': svg(`<g transform="${place}">${robin()}</g>`),
  'zagrosian-robin-small.svg': svg(`<g transform="${place}">${robin({ small: true })}</g>`),
  'zagrosian-robin-small-night.svg': svg(`<g transform="${place}">${robin({ small: true, halo: '#f2f2f2' })}</g>`),
};
for (const [name, content] of Object.entries(files)) await writeFile(join(brand, name), content);
console.log(`src/assets/brand/: ${Object.keys(files).join(', ')} (box ${box})`);
