/**
 * English copy. Every other locale implements the same `Messages` shape, so a missing translation
 * is a type error. The HTML pages, their Markdown versions and llms.txt are all built from these
 * files.
 *
 * Brand phrases in Kurmanji (motto, footer line) are the same in every locale; see src/site.ts.
 */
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
    /** The section links in the header, from tablets up. */
    mainNav: 'Main menu',
    footerNav: 'Footer',
    socialNav: 'Social media',
    legalNav: 'Legal',
    menu: 'Menu',
    close: 'Close',
    backToTop: 'Back to top',
    /** The button beside a picture show that turns by itself. */
    pause: 'Pause',
    play: 'Play',
  },
  nav: {
    home: 'Home',
    hevalo: 'Hevalo',
    about: 'About',
    faq: 'FAQ',
    contact: 'Contact',
    visitHevalo: 'Visit Hevalo',
    privacy: 'Privacy',
    terms: 'Terms',
    security: 'Security',
    company: 'Company details',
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
    category: 'Learn Kurdish with friends',
    description:
      'Short lessons that lead to games, letters and conversations with the people you love. Free in your browser today; the iPhone and Android apps are on their way.',
    visit: 'Visit hevalo.app',
    /** Link to hevalo.app's page on the research its lessons are built on. */
    teaching: 'How Hevalo teaches',
    website: 'Website',
    comingSoon: 'Coming soon',
    /**
     * Facts under Hevalo's description: price, dialects, native apps (shown with `comingSoon`) and
     * the languages its interface comes in. `website` labels the hevalo.app link in the Markdown
     * version.
     */
    dialectsLabel: 'Dialects',
    dialects: 'Kurmanji first, more planned',
    priceLabel: 'Price',
    price: 'Free to learn',
    languagesLabel: 'Languages',
    languages: 'The app in ten languages',
    /** What's inside Hevalo, below its description: six features, as hevalo.app describes them. */
    inside: {
      lessons: {
        title: 'Lessons that go somewhere',
        text: 'Every word you learn has somewhere to go: a game with a friend, a letter to a pen pal, the next stop on your path.',
      },
      games: {
        title: 'Games with friends',
        text: 'Word games in Kurdish, alone or head-to-head with friends, from guessing words to a typing race.',
      },
      letters: {
        title: 'Letters by pigeon',
        text: 'Write to friends and pen pals in Kurdish, and practise on someone who writes back.',
      },
      garden: {
        title: 'A garden to grow',
        text: 'Lessons plant flowers, crops and fruit trees on your own hill above the clouds. Nothing in it ever dies.',
      },
      review: {
        title: 'Words that come back',
        text: 'Reviews bring back what you learned: a day later, then six days later, then after longer and longer gaps.',
      },
      dictionary: {
        title: 'A free dictionary',
        text: 'Kurmanji words in one place, with their Sorani and Arabic forms. No account needed.',
      },
    },
    /** What the pigeon's letter says (`kurdish.letter` in src/site.ts), on the letters card. Empty in Kurmanji. */
    letter: 'Hello, friend! How are you?',
    /**
     * The Kurdish legends to read in Hevalo, with their art (`kurdish.legends` in src/site.ts); `stories` says
     * what each Kurmanji title means, in the same order (empty in Kurmanji).
     */
    legends: {
      title: 'Kurdish legends',
      text: 'Kawa the blacksmith, Şahmaran, Mem û Zîn: the old stories, with the hard words explained.',
      link: 'Open the stories',
      stories: ['Kawa the blacksmith', 'The queen of the snakes', 'Mem and Zîn', 'Siyabend and Xecê', 'The fortress of Dimdim'],
    },
    platformsLabel: 'iOS and Android',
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
    title: 'Questions and answers',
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
          'A place to learn Kurdish with other people: short lessons, word games against your friends, letters by pigeon, a garden that grows as you learn, and Kurdish legends to read. Learning is free, at {hevalo}. It isn’t offered in every country yet: in the United Kingdom and Brazil, among others, you can’t sign up for now.',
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
  /** The company details page: who we are, by law (/company), and the credits for work by others. */
  company: {
    title: 'Company details',
    description: 'Who is behind zagrosian.com and Hevalo, how to reach us, and whose work we use.',
    name: 'Name',
    tradeNames: 'Trade names',
    form: 'Legal form',
    formValue: 'Sole proprietorship under Dutch law (eenmanszaak)',
    address: 'Address',
    register: 'Trade register',
    registerValue: 'Dutch Chamber of Commerce (KvK), number {kvk}',
    phone: 'Phone',
    email: 'Email',
    others: 'Work by others',
    othersText: 'Some of what you see here is the work of others. Their own licences apply to it:',
    photos: 'The photographs on the homepage, scaled down and cropped:',
    terrain: 'The shape of the mountains at the foot of the page, from elevation data courtesy of the U.S. Geological Survey.',
    fonts: 'The fonts {fonts}, under the SIL Open Font License.',
    licences: 'Full licence texts',
  },
  legal: {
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
