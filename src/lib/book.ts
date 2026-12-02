/**
 * Hevalo's book as rendered on the site: one edition per learner language in
 * src/assets/book/<language>/ (imported from Hevalo's export by scripts/book.mjs), read once at
 * build time.
 *
 * The book page shows the edition in the site's language, or English where there is none (Kurmanji
 * and Persian): its pages in the reader, its contents and text, and its PDF first among the
 * downloads (editions.json, in the order of `book.languages` in src/site.ts). The English edition
 * is also the one structured data describes.
 *
 * Each page has two renditions, 720 and 1440 px wide, imported as assets so they get content-hashed
 * names under /_astro/ (immutable caching, served without the Worker). The page text (text.json) is
 * imported raw and parsed here, so the large JSON doesn't slow down type checking.
 *
 * Any inconsistency fails the build rather than shipping a broken reader: images vs. each manifest,
 * each PDF vs. its recorded size, chapter names for the locales that show another language's
 * edition (English from the book itself), and every plural form needed for "192 pages".
 */
import { statSync } from 'node:fs';
import { join } from 'node:path';
import type { ImageMetadata } from 'astro';
import { formatDate, localeInfo, locales, messages, type Locale } from '../i18n';
import editionsJson from '../assets/book/editions.json';
import { book as bookSite } from '../site';

export type SectionKey =
  'cover' | 'letter' | 'contents' | 'passport' | 'alphabet' | 'people' | 'answers' | 'reference' | 'words' | 'author' | 'farewell';

export type EditionLanguage = keyof typeof bookSite.languages;

export interface TextSpan {
  /** Kurmanji (`ku`) or the edition's language. */
  lang: string;
  text: string;
}

export interface TextBlock {
  kind: 'heading' | 'speaker' | 'label' | 'text';
  spans: TextSpan[];
}

export interface BookChapter {
  number: number;
  cefr: string;
  titleKu: string;
  /** The chapter's name in the edition's language (the field is named for the first edition). */
  titleEn: string;
  start: number;
  end: number;
  parts: { titleKu: string; start: number }[];
}

export interface BookSection {
  key: SectionKey;
  start: number;
  end: number;
}

export interface BookPage {
  n: number;
  /**
   * Page 1 is on the right; after that, even pages are on the left and odd pages on the right. A
   * right-to-left book is drawn mirrored, so there these sides swap on screen.
   */
  side: 'left' | 'right';
  /** Chapter containing the page, if any. */
  chapter: BookChapter | null;
  /** Front or back matter section containing the page, if it isn't in a chapter. */
  section: BookSection | null;
  /** Chapter this page opens, if any. */
  opens: BookChapter | null;
  images: Record<720 | 1440, ImageMetadata>;
  blocks: TextBlock[];
}

/** A learner language's PDF of the current edition, served at /book/<file>. */
export interface BookEdition {
  lang: EditionLanguage;
  dir: 'ltr' | 'rtl';
  file: string;
  bytes: number;
  pageCount: number;
}

/** An edition's manifest (book.json). */
export interface Manifest {
  edition: string;
  date: string;
  lang: EditionLanguage;
  dir: 'ltr' | 'rtl';
  pageCount: number;
  pagePt: { w: number; h: number };
  pdf: { file: string; bytes: number; sha256: string };
  chapters: BookChapter[];
  sections: BookSection[];
}

/** One language's edition as the book page shows it. */
export interface Reader {
  lang: EditionLanguage;
  dir: 'ltr' | 'rtl';
  manifest: Manifest;
  chapters: BookChapter[];
  sections: BookSection[];
  pages: BookPage[];
  /** CEFR range the book covers, e.g. "A1–B1". */
  levels: string;
}

/** Widths each page is rendered at. */
export const renditions = [720, 1440] as const;

/** Every language's PDF, English first. */
export const editions = editionsJson as BookEdition[];

/** URL path of an edition's PDF. */
export const pdfPath = (edition: BookEdition) => `/book/${edition.file}`;

/** The visitor's edition: the one in the site's language, or else English. */
export const editionFor = (locale: Locale): BookEdition => editions.find((edition) => edition.lang === locale) ?? editions[0]!;

/** Social image of an edition's book page, rendered by scripts/book.mjs from its cover. */
export const shareImageOf = (edition: BookEdition) => (edition.lang === 'en' ? bookSite.shareImage : `/og/book-${edition.lang}.jpg`);

/** Page image filename, e.g. p001-720.webp. */
const fileName = (n: number, width: number) => `p${String(n).padStart(3, '0')}-${width}.webp`;

const manifests = import.meta.glob<Manifest>('../assets/book/*/book.json', { eager: true, import: 'default' });
const texts = import.meta.glob<string>('../assets/book/*/text.json', { eager: true, query: '?raw', import: 'default' });
const files = import.meta.glob<{ default: ImageMetadata }>('../assets/book/*/pages/*.webp', { eager: true });
/** Page images by language and filename, e.g. "de/p001-720.webp". */
const images = new Map(
  Object.entries(files).map(([path, module]) => [path.split('/').slice(-3).join('/').replace('/pages/', '/'), module.default]),
);

const fail = (message: string): never => {
  throw new Error(`Hevalo's book (src/assets/book): ${message}`);
};

const within = <T extends { start: number; end: number }>(list: T[], n: number) =>
  list.find((item) => item.start <= n && n <= item.end) ?? null;

/** Reads and checks one language's edition. */
function readerOf(edition: BookEdition): Reader {
  const { lang } = edition;
  const manifest = manifests[`../assets/book/${lang}/book.json`] ?? fail(`no edition in ${lang}/`);
  const text = JSON.parse(texts[`../assets/book/${lang}/text.json`] ?? fail(`no ${lang}/text.json`)) as {
    pages: { n: number; blocks: TextBlock[] }[];
  };
  const { pageCount } = manifest;
  if (manifest.lang !== lang || manifest.dir !== edition.dir) fail(`${lang}/book.json is a ${manifest.dir} edition in “${manifest.lang}”`);
  if (manifest.pdf.file !== edition.file || manifest.pdf.bytes !== edition.bytes || pageCount !== edition.pageCount)
    fail(`the ${lang} PDF in editions.json is not the one ${lang}/book.json describes`);
  if (text.pages.length !== pageCount) fail(`${lang}/text.json has ${text.pages.length} pages, book.json ${pageCount}`);
  const count = [...images.keys()].filter((key) => key.startsWith(`${lang}/`)).length;
  if (count !== pageCount * renditions.length) fail(`${count} page pictures in ${lang}/, expected ${pageCount * renditions.length}`);
  const ratio = manifest.pagePt.h / manifest.pagePt.w;
  const image = (n: number, width: number) => {
    const found = images.get(`${lang}/${fileName(n, width)}`) ?? fail(`no picture ${lang}/${fileName(n, width)}`);
    if (found.width !== width || Math.abs(found.height - width * ratio) > 1)
      fail(`${lang}/${fileName(n, width)} is ${found.width}×${found.height}`);
    return found;
  };

  const { chapters, sections } = manifest;
  const pages: BookPage[] = text.pages.map(({ n, blocks }) => {
    const chapter = within(chapters, n);
    return {
      n,
      side: n === 1 || n % 2 === 1 ? 'right' : 'left',
      chapter,
      section: chapter ? null : within(sections, n),
      opens: chapters.find((c) => c.start === n) ?? null,
      images: { 720: image(n, 720), 1440: image(n, 1440) },
      blocks,
    };
  });
  const all = [...new Set(chapters.map((chapter) => chapter.cefr))];
  const levels = all.length > 1 ? `${all[0]}–${all.at(-1)}` : (all[0] ?? '');
  return { lang, dir: manifest.dir, manifest, chapters, sections, pages, levels };
}

// --- Build-time checks ---

const languages = Object.keys(bookSite.languages);
if (editions.map((edition) => edition.lang).join() !== languages.join())
  fail(`editions.json lists ${editions.map((edition) => edition.lang).join(', ')}, expected ${languages.join(', ')}`);
for (const edition of editions) {
  const bytes = statSync(join(process.cwd(), 'public', pdfPath(edition)), { throwIfNoEntry: false })?.size;
  if (bytes !== edition.bytes) fail(`public${pdfPath(edition)} is ${bytes ?? 'missing'} bytes, editions.json says ${edition.bytes}`);
  if (!statSync(join(process.cwd(), 'public', shareImageOf(edition)), { throwIfNoEntry: false }))
    fail(`public${shareImageOf(edition)} is missing`);
}

/** Every language's edition. */
export const readers = Object.fromEntries(editions.map((edition) => [edition.lang, readerOf(edition)])) as Record<EditionLanguage, Reader>;

/** The visitor's edition, as `editionFor`. */
export const readerFor = (locale: Locale): Reader => readers[editionFor(locale).lang];

/** The English edition's manifest: its date is every edition's, and structured data describes it. */
export const book = readers.en.manifest;

for (const { code, intl } of locales) {
  const t = messages(code).book;
  const reader = readerFor(code);
  // Where the visitor's edition is in another language, the chapter names come from the messages.
  if (reader.lang !== code || code === 'en') {
    for (const chapter of reader.chapters) {
      const name = t.chapters[chapter.number - 1];
      if (!name) fail(`chapter ${chapter.number} has no name in src/i18n/messages/${code}.ts (book.chapters)`);
      if (code === 'en' && name !== chapter.titleEn)
        fail(`chapter ${chapter.number} is “${chapter.titleEn}”, but book.chapters in en.ts says “${name}”`);
    }
  }
  for (const category of new Intl.PluralRules(intl).resolvedOptions().pluralCategories) {
    if (!(category in t.pageCount)) fail(`book.pageCount in ${code}.ts has no “${category}” form`);
  }
  for (const value of ['{language}', '{size}', '{pages}']) {
    if (!t.facts.includes(value)) fail(`book.facts in ${code}.ts has no ${value}`);
  }
}

/**
 * `sizes` for page images: two pages side by side on wide screens (half the width, or whatever the
 * height allows below the header and toolbars), one page on phones (width minus margins). An
 * estimate, since the reader's stage sets the real size, but enough to choose between 720 and 1440.
 */
export const pageSizes =
  '(min-aspect-ratio: 5/4) and (min-width: 600px) min(calc(50vw - 2rem), calc(70.5vh - 8.25rem)), min(calc(100vw - 2rem), calc(70.5vh - 9.75rem))';

// --- Localized strings ---

/** Formats a number with the locale's digits. */
export const formatNumber = (locale: Locale, value: number) => new Intl.NumberFormat(localeInfo(locale).intl).format(value);

/** "192 pages", with the locale's plural rules. */
export function pageCountText(locale: Locale, count: number): string {
  const forms = messages(locale).book.pageCount;
  const form = forms[new Intl.PluralRules(localeInfo(locale).intl).select(count)] ?? forms.other;
  return form.replace('{n}', formatNumber(locale, count));
}

/** PDF size in MB, localized, always with one decimal so a list of sizes lines up: "2.6 MB", "4,0 Mo". */
export const pdfSize = (locale: Locale, edition: BookEdition) =>
  new Intl.NumberFormat(localeInfo(locale).intl, {
    style: 'unit',
    unit: 'megabyte',
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(edition.bytes / 1e6);

/** A part of `pdfFacts`: text from the message, or one of its values. */
export interface FactsPart {
  text: string;
  value?: 'language' | 'size' | 'pages';
}

/**
 * What a PDF is, in parts: "PDF · ", "English", " · ", "3.4 MB", " · ", "244 pages". Shown with each
 * value isolated, so a line in Arabic, Sorani or Persian keeps its reading order around the Latin
 * "PDF" and "MB".
 */
export function pdfFactsParts(locale: Locale, edition: BookEdition): FactsPart[] {
  const values = {
    language: bookSite.languages[edition.lang],
    size: pdfSize(locale, edition),
    pages: pageCountText(locale, edition.pageCount),
  };
  return messages(locale)
    .book.facts.split(/(\{\w+\})/)
    .filter(Boolean)
    .map((piece) => {
      const key = /^\{(\w+)\}$/.exec(piece)?.[1];
      return key && key in values ? { text: values[key as keyof typeof values], value: key as keyof typeof values } : { text: piece };
    });
}

/** What a PDF is, as plain text: "PDF · English · 3.4 MB · 244 pages". */
export const pdfFacts = (locale: Locale, edition: BookEdition) =>
  pdfFactsParts(locale, edition)
    .map((part) => part.text)
    .join('');

/** Edition date, localized. */
export const editionDate = (locale: Locale) => formatDate(locale, book.date);

/**
 * A chapter of the visitor's edition, named in the given locale: the edition's own name where it is
 * in that language, the messages' name otherwise.
 */
export const chapterName = (locale: Locale, chapter: BookChapter) =>
  readerFor(locale).lang === locale ? chapter.titleEn : (messages(locale).book.chapters[chapter.number - 1] ?? chapter.titleEn);
