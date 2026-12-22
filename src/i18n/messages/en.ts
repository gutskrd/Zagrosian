/**
 * English copy. Every other locale implements the same `Messages` shape, so a missing translation
 * is a type error. The HTML pages, their Markdown versions and llms.txt are all built from these
 * files.
 *
 * Brand phrases in Kurmanji (motto, footer line) are the same in every locale; see src/site.ts.
 */
/** Pluralized string per Intl.PluralRules category; `other` is required. */
export type Plural = Partial<Record<Intl.LDMLPluralRule, string>> & { other: string };

export const en = {
  meta: {
    title: 'Zagrosian — Technology for everyday life',
    tagline: 'Technology for everyday life.',
    description:
      'Zagrosian is an independent technology company in the Netherlands. We make Hevalo, where people learn Kurdish together, free in the browser.',
  },
  common: {
    skipToContent: 'Skip to content',
    homeLink: 'Zagrosian, home',
    footerNav: 'Footer',
    socialNav: 'Social media',
    legalNav: 'Legal',
    menu: 'Menu',
    close: 'Close',
    backToTop: 'Back to top',
  },
  nav: {
    home: 'Home',
    hevalo: 'Hevalo',
    /** Book page (/book). Never just "Book", which reads as a verb. */
    book: 'Hevalo’s book',
    about: 'About',
    faq: 'FAQ',
    contact: 'Contact',
    visitHevalo: 'Visit Hevalo',
    privacy: 'Privacy',
    terms: 'Terms',
    security: 'Security',
  },
  theme: {
    legend: 'Theme',
    system: 'System',
    light: 'Light',
    dark: 'Dark',
  },
  sound: {
    /** Sound toggle in the site menu (announced as pressed or not). */
    label: 'Sound',
    on: 'Turn sound on',
    off: 'Turn sound off',
  },
  share: {
    /** Site menu: opens the native share sheet, or copies the link where unavailable. */
    button: 'Share this page',
    copied: 'Link copied',
    copiedStatus: 'Link copied to the clipboard.',
  },
  language: {
    label: 'Language',
    /** Shown to visitors whose browser prefers this locale; written in that locale. */
    suggestion: 'This page is also available in English.',
    switchTo: 'Read in English',
    dismiss: 'Dismiss',
  },
  hero: {
    /** One entry per headline line. */
    headline: ['Technology for', 'everyday life.'],
    lead: 'Zagrosian is an independent technology company in the Netherlands. We make Hevalo, where people learn Kurdish together, a few words at a time.',
    products: 'Meet Hevalo',
  },
  hevalo: {
    eyebrow: 'Products',
    category: 'Learn Kurdish with a friend',
    description:
      'Short lessons that lead to games, letters and conversations with the people you love. Free in your browser today; the iPhone and Android apps are on their way.',
    visit: 'Visit hevalo.app',
    /** Link from the products section to the book page. */
    readBook: 'Read Hevalo’s book, free',
    website: 'Website',
    comingSoon: 'Coming soon',
    /**
     * Facts under Hevalo's description: dialects, price, and native apps (shown with `comingSoon`).
     * `website` labels the hevalo.app link in the Markdown version.
     */
    dialectsLabel: 'Dialects',
    dialects: 'Kurmanji first, more planned',
    priceLabel: 'Price',
    price: 'Free to learn',
    /** What's inside Hevalo, below its description: four features, as hevalo.app describes them. */
    inside: [
      {
        title: 'Lessons that go somewhere',
        text: 'Every word you learn has somewhere to go: a game with a friend, a letter to a pen pal, the next stop on your path.',
      },
      { title: 'Letters by pigeon', text: 'Write to friends and pen pals in Kurdish, and practise on someone who writes back.' },
      {
        title: 'A garden to grow',
        text: 'Lessons plant flowers, crops and fruit trees on your own hill above the clouds. Nothing in it ever dies.',
      },
      { title: 'Kurdish legends', text: 'Kawa the blacksmith, Şahmaran, Mem û Zîn: the old stories, with the hard words explained.' },
    ],
    platformsLabel: 'iOS and Android',
    /**
     * Hevalo's first question, live on the homepage (Hevalo.astro), in Hevalo's own words and
     * translations (hevalo.app). `choices` are the three answers in Hevalo's order; the second is
     * right. `label` sits above the card.
     */
    question: {
      label: 'Try it now',
      prompt: 'What does it mean?',
      choices: ['home', 'friend', 'sister'],
      right: 'Right!',
      answer: 'It’s where Hevalo gets his name: “hevalo!” is how you call out to a friend.',
      next: 'Continue',
    },
    /** Alt text for the three Hevalo screens in the hero's phones (src/assets/hevalo/screens). */
    screens: {
      path: 'Hevalo’s learning path: chapter one, “Hello”, with its lessons as wax seals and a treasure chest along the way.',
      garden:
        'A learner’s garden in Hevalo: a hill above the clouds with flower beds, fruit trees, a well, a beehive and a stork come to visit.',
      games: 'Hevalo’s games, with Peyvok, a word-guessing game, to play alone or with friends.',
    },
    /**
     * Translation of the Kurmanji proverb (`kurdish.proverb` in src/site.ts, at the end of the
     * homepage's About section). Empty in Kurmanji.
     */
    proverb: 'A tree thrives through its roots; a person through their language.',
    /** Shown after "Gotina pêşiyan" (Kurmanji for "proverb"). Empty in Kurmanji. */
    proverbSource: 'Kurdish proverb',
  },
  /** Translation of the Kurmanji motto "Jiyan bi kurdî xweştire." Empty in Kurmanji. */
  motto: 'Life is sweeter in Kurdish.',
  about: {
    eyebrow: 'About',
    mission: 'Most of life happens on ordinary days. We make technology for those days.',
    approach:
      'Zagrosian is one small company, privately owned, with no investors to please. We design and build our products ourselves, and would rather make one thing well than ten things loudly.',
    headquartersLabel: 'Headquarters',
    headquarters: 'Netherlands',
    productsLabel: 'Products',
  },
  /**
   * FAQ (Faq.astro), also used for the Markdown version and FAQPage structured data. Answers may
   * contain {hevalo}, {privacy}, {contact} and {security}, which become links ({privacy} uses
   * `privacyLink`, {security} uses `contact.security.link`).
   */
  faq: {
    eyebrow: 'FAQ',
    title: 'Good questions.',
    privacyLink: 'privacy policy',
    /** After the questions; {contact} becomes the email link. */
    more: 'Still have a question? Email us at {contact}.',
    items: [
      {
        question: 'What does Zagrosian do?',
        answer:
          'We make software for everyday life, and we start close to home: with Hevalo, where people learn Kurdish together. Zagrosian is independent, privately owned and based in the Netherlands.',
      },
      {
        question: 'What is Hevalo?',
        answer:
          'A place to learn Kurdish with other people: short lessons, word games against your friends, letters by pigeon, a garden that grows as you learn, and Kurdish legends to read. Learning is free, at {hevalo}.',
      },
      {
        question: 'Which Kurdish dialects does Hevalo teach?',
        answer:
          'Kurmanji first, in the Latin alphabet. Hevalo’s whole interface also comes in Sorani, and courses in more Kurdish varieties will follow.',
      },
      {
        question: 'Is Hevalo available on iOS and Android?',
        answer:
          'Soon. The apps aren’t in the stores yet, but there’s no need to wait: the lessons already work in your browser, on a phone as well as a computer, at {hevalo}.',
      },
      {
        question: 'Where does the name Zagrosian come from?',
        answer:
          'From the Zagros, the mountains Kurds have called home for thousands of years. The horse at the bottom of this page is still galloping through them.',
      },
      {
        question: 'Does zagrosian.com collect personal data?',
        answer:
          'Very little. The website has no accounts, forms, advertising, analytics or tracking. Your choice of theme, language and sound is saved only in your browser. Our {privacy} has the details.',
      },
      {
        question: 'How can I contact Zagrosian?',
        answer: 'Email {contact} for general enquiries, partnerships and the press. To report a security issue, please see our {security}.',
      },
    ],
  },
  contact: {
    eyebrow: 'Contact',
    title: 'Say silav.',
    lead: 'Silav is Kurmanji for hello. Questions, ideas, partnerships: write to us. We read every email.',
    general: 'General enquiries:',
    copy: 'Copy address',
    copied: 'Copied',
    copiedStatus: '{email} copied to the clipboard.',
    copyFailed: 'Could not copy. Select {email} to copy it instead.',
    /** "To report a security issue, please see our [security policy]." */
    security: { before: 'To report a security issue, please see our', link: 'security policy', after: '.' },
  },
  footer: {
    about: ['Independent technology company', 'based in the Netherlands.'],
    /** Translation of the Kurmanji "Mala we ava." (thank you). Empty in Kurmanji. */
    thanks: 'Thank you. Literally: may your home prosper.',
    /** Labels for the trade register (KvK) and VAT numbers in the footer. */
    kvk: 'KvK',
    vat: 'VAT',
  },
  legal: {
    eyebrow: 'Legal',
    updated: 'Last updated',
    contents: 'On this page',
    /** Shown on translated legal pages only. */
    translationNotice: 'This is a translation. If it differs from the English version, the English version applies.',
    readEnglish: 'Read the English version',
    /** {duration} is a number of minutes, formatted with the unit style below. */
    readingTime: '{duration} read',
    readingTimeUnit: 'short' as 'short' | 'long',
    print: 'Print',
    copyLink: 'Copy link to this section',
    linkCopied: 'Link copied to the clipboard.',
  },
  /**
   * Book page (BookPage.astro) and reader. The book is in Kurmanji with English alongside every
   * line, and its PDF also comes with German, Dutch, French, Spanish, Turkish, Arabic or Sorani in
   * place of English. Its title, Rêya Kurmancî, stays in Kurmanji in every locale (`kurdish.book`
   * in src/site.ts). Placeholders: {size} and {pages} are localized; {a}, {b}, {n} and {total} are
   * page numbers; {where} is a counter and {chapter} a chapter or section name.
   */
  book: {
    /** Max 70 characters in every locale. */
    metaTitle: 'Rêya Kurmancî: Hevalo’s free Kurmanji book — Zagrosian',
    /** Max 170 characters in every locale. */
    metaDescription:
      'Hevalo’s illustrated Kurmanji course book, with Hamo, Xezo and Hevalo and English beside every line. Read it here page by page, or download the free PDF.',
    /** Alt text for the social image (public/og/book.jpg). */
    shareAlt: 'Rêya Kurmancî, Hevalo’s book, open at its first pages',
    eyebrow: 'Free book',
    /**
     * Below the Kurmanji title: its meaning and whose book it is. In Kurmanji only "Pirtûka
     * Hevalo".
     */
    subtitle: 'The Kurmanji Road · Hevalo’s book',
    lead: 'A course book in Kurmanji, with English beside every line. Learn with Hamo, Xezo and Hevalo, from the first hello to stories and songs: read it here, page by page, or download it to print and keep.',
    startReading: 'Start reading',
    download: 'Download the book',
    downloadShort: 'Download',
    /**
     * Below the download: "PDF · English · 3.4 MB · 244 pages". {language} is the edition's own name
     * (`book.languages` in src/site.ts), which can differ from the page's language.
     */
    facts: 'PDF · {language} · {size} · {pages}',
    /** Below the download: opens the list of the book in its other learner languages. */
    otherLanguages: 'Other languages',
    /** Page count per plural category (Intl.PluralRules); `other` is required. */
    pageCount: { one: '{n} page', other: '{n} pages' } as Plural,
    edition: 'Edition of {date}',
    licence: 'Free to download, print and share for learning, but not for sale.',
    /** Link to hevalo.app below the book: its chapters are lessons on Hevalo's path. */
    inHevalo: 'The same lessons, with games and friends, in Hevalo',
    inside: 'Inside the book',
    /** Reader heading, for screen readers. */
    readerTitle: 'Read the book',
    /** Accessible name of the page slider. */
    slider: 'Page',
    contents: 'Contents',
    previous: 'Previous page',
    next: 'Next page',
    zoomIn: 'Zoom in',
    zoomOut: 'Zoom out',
    fit: 'Fit to screen',
    /** The whole book as one scrolling column of pages. */
    scrollView: 'Scroll',
    /** The whole book as continuous text. */
    textView: 'Text',
    fullView: 'Full view',
    /** Shown while the book has keyboard focus. */
    keysHint: 'Arrow keys turn the pages; [ and ] go to the previous or next chapter; + and − zoom in and out.',
    /** Shown briefly on touch devices in place of the bottom toolbar, with `zoomHint` below it. */
    swipeHint: 'Tap the edges or swipe to turn',
    zoomHint: 'Double-tap to zoom',
    counterSpread: 'Pages {a} and {b} of {total}',
    counterPage: 'Page {a} of {total}',
    counterShort: '{a} / {total}',
    pageLabel: 'Page {n}',
    chapterLabel: 'Chapter {n}: {name}',
    /** Announced after a turn: "Pages 12 and 13 of 192. Chapter 1: Hello." */
    status: '{where}. {chapter}.',
    /** Parts of the book outside the chapters. */
    sections: {
      cover: 'Cover',
      letter: 'A letter from Hamo',
      contents: 'Contents',
      passport: 'The passport of the road',
      alphabet: 'The alphabet',
      people: 'The people of the road',
      answers: 'Answers',
      reference: 'Numbers, months and little words',
      words: 'The word list',
      author: 'About the author',
      farewell: 'The last page',
    },
    /**
     * Chapter names, in order, for the locales that read another language's edition (Kurmanji and
     * Persian read the English one); elsewhere the reader names chapters as its own edition does.
     * The English ones must match the book (checked in src/lib/book.ts).
     */
    chapters: [
      'Hello',
      'Family',
      'House and village',
      'The market',
      'Days and time',
      'The city',
      'Weather and Newroz',
      'Body and health',
      'Yesterday',
      'The summer pastures',
      'Work and school',
      'Stories and songs',
    ],
    /** End card after the last page. */
    endTitle: 'That’s the whole book.',
    endLearn: 'Learn with Hevalo',
    backToStart: 'Back to the cover',
    /**
     * Shown when a page image fails to load: offline, or a new edition was deployed mid-session.
     */
    loadFailed: 'Some pages could not be loaded.',
    reload: 'Reload',
    /** For in-app browsers, which often can't download files. */
    inAppHint: 'Download not starting? Open this page in your browser.',
    /** Printed in place of the reader; {url} is the PDF's URL. */
    printNote: 'To print the book, download the PDF from {url}.',
  },
  /**
   * The homepage photographs (src/lib/photos.ts): what each shows, for screen readers, naming the
   * place; `credit` heads the photographers' names in the homepage's footer.
   */
  photos: {
    credit: 'Photos',
    rabana: 'The mountains of Rabana and Merquly near Sulaymaniyah, with a dirt track leading towards them across a spring meadow.',
    oshtorankuh: 'Oshtorankuh in the Zagros, its snowy peaks under heavy cloud, and a single tree on the green hills below.',
    palangan: 'Palangan, a village in Hawraman, its stone houses stacked one above another up a steep mountainside.',
  },
  notFound: {
    title: 'Page not found',
    heading: 'This page doesn’t exist.',
    description: 'The page you were looking for could not be found.',
    body: 'The link may be broken, or the page has wandered off into the mountains.',
    back: 'Back to homepage',
  },
};

export type Messages = typeof en;
