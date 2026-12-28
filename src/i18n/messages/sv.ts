import type { Messages } from './en';

/* Swedish. The reader is "du", as is natural in Swedish, the legal pages included. Swedish
   quotation marks (”…”), and the language names in lower case (kurdiska, kurmanji, sorani). Hevalo's
   screens have no Swedish version, so the alt texts describe the English ones shown instead. */
export const sv: Messages = {
  meta: {
    title: 'Zagrosian — Teknik för vardagen',
    tagline: 'Teknik för vardagen.',
    description:
      'Zagrosian är ett oberoende teknikföretag i Nederländerna. Vi gör Hevalo, där människor lär sig kurdiska tillsammans, gratis i webbläsaren.',
  },
  common: {
    skipToContent: 'Hoppa till innehållet',
    homeLink: 'Zagrosian, startsidan',
    mainNav: 'Huvudmeny',
    footerNav: 'Sidfot',
    socialNav: 'Sociala medier',
    legalNav: 'Juridiskt',
    menu: 'Meny',
    close: 'Stäng',
    backToTop: 'Till toppen',
    pause: 'Pausa',
    play: 'Spela upp',
  },
  nav: {
    home: 'Hem',
    hevalo: 'Hevalo',
    about: 'Om oss',
    faq: 'Vanliga frågor',
    contact: 'Kontakt',
    visitHevalo: 'Besök Hevalo',
    privacy: 'Integritetspolicy',
    terms: 'Villkor',
    security: 'Säkerhet',
    company: 'Företagsuppgifter',
  },
  theme: {
    legend: 'Tema',
    system: 'System',
    light: 'Ljust',
    dark: 'Mörkt',
  },
  sound: {
    label: 'Ljud',
    on: 'Slå på ljudet',
    off: 'Stäng av ljudet',
  },
  share: {
    button: 'Dela sidan',
    copied: 'Länken är kopierad',
    copiedStatus: 'Länken har kopierats till urklipp.',
  },
  language: {
    label: 'Språk',
    suggestion: 'Den här sidan finns också på svenska.',
    switchTo: 'Läs på svenska',
    dismiss: 'Stäng',
  },
  hero: {
    headline: ['Teknik för', 'vardagen.'],
    lead: 'Zagrosian är ett oberoende teknikföretag i Nederländerna. Vi gör Hevalo, där människor lär sig kurdiska tillsammans, några ord i taget.',
    products: 'Lär känna Hevalo',
  },
  hevalo: {
    eyebrow: 'Produkter',
    category: 'Lär dig kurdiska med vänner',
    description:
      'Korta lektioner som leder till spel, brev och samtal med dem du håller av. Gratis i webbläsaren redan i dag, och apparna för iPhone och Android är på väg.',
    visit: 'Besök hevalo.app',
    teaching: 'Så lär Hevalo ut',
    website: 'Webbplats',
    comingSoon: 'Kommer snart',
    dialectsLabel: 'Dialekter',
    dialects: 'Först kurmanji, fler planeras',
    priceLabel: 'Pris',
    price: 'Gratis att lära sig',
    languagesLabel: 'Språk',
    languages: 'Appen på tio språk',
    inside: {
      lessons: {
        title: 'Lektioner som leder någonstans',
        text: 'Varje ord du lär dig kommer till användning: i ett spel med en vän, i ett brev till en brevvän, vid nästa stopp på din väg.',
      },
      games: {
        title: 'Spel med vänner',
        text: 'Ordspel på kurdiska, ensam eller mot dina vänner, från att gissa ord till att tävla i snabbskrivning.',
      },
      letters: {
        title: 'Brev med brevduva',
        text: 'Skriv till vänner och brevvänner på kurdiska, och öva med någon som svarar.',
      },
      garden: {
        title: 'En trädgård som växer',
        text: 'Lektionerna planterar blommor, grödor och fruktträd på din egen kulle ovanför molnen. Där dör aldrig något.',
      },
      review: {
        title: 'Ord som kommer tillbaka',
        text: 'Repetitionerna tar fram det du har lärt dig igen: en dag senare, sedan sex dagar senare och sedan med allt längre mellanrum.',
      },
      dictionary: {
        title: 'Ett gratis lexikon',
        text: 'Ord på kurmanji på ett ställe, med deras former på sorani och arabiska. Inget konto behövs.',
      },
    },
    letter: 'Hej, min vän! Hur mår du?',
    legends: {
      title: 'Kurdiska legender',
      text: 'Kawa smeden, Şahmaran, Mem û Zîn: de gamla berättelserna, med förklaringar av de svåra orden.',
      link: 'Öppna berättelserna',
      stories: ['Kawa smeden', 'Ormarnas drottning', 'Mem och Zîn', 'Siyabend och Xecê', 'Fästningen Dimdim'],
    },
    platformsLabel: 'iOS och Android',
    screens: {
      path: 'Hevalos inlärningsväg: kapitel ett, ”Hello”, med lektionerna som lacksigill och en skattkista längs vägen.',
      garden:
        'En användares trädgård i Hevalo: en kulle ovanför molnen med blomrabatter, fruktträd, en brunn, en bikupa och en stork på besök.',
      games: 'Hevalos spel, med Peyvok, ett ordgissningsspel att spela ensam eller med vänner.',
    },
    proverb: 'Ett träd frodas genom sina rötter, en människa genom sitt språk.',
    proverbSource: 'kurdiskt ordspråk',
  },
  motto: 'Livet är ljuvare på kurdiska.',
  about: {
    eyebrow: 'Om oss',
    mission: 'Det mesta av livet händer på vanliga dagar. Vi gör teknik för de dagarna.',
    approach:
      'Zagrosian är ett litet, privatägt företag utan investerare att göra till lags. Vi formger och bygger våra produkter själva, och gör hellre en sak bra än tio saker med buller och bång.',
    headquartersLabel: 'Huvudkontor',
    headquarters: 'Nederländerna',
    productsLabel: 'Produkter',
  },
  faq: {
    title: 'Frågor och svar',
    privacyLink: 'integritetspolicy',
    more: 'Har du fler frågor? Mejla oss på {contact}.',
    items: [
      {
        question: 'Vad gör Zagrosian?',
        answer:
          'Vi gör programvara för vardagen, och vi börjar nära hemmet: med Hevalo, där människor lär sig kurdiska tillsammans. Zagrosian är oberoende, privatägt och har sin bas i Nederländerna.',
      },
      {
        question: 'Vad är Hevalo?',
        answer:
          'En plats där man lär sig kurdiska tillsammans med andra: korta lektioner, ordspel mot dina vänner, brev med brevduva, en trädgård som växer när du lär dig och kurdiska legender att läsa. Det är gratis att lära sig, på {hevalo}. Det erbjuds inte i alla länder än: i bland annat Storbritannien och Brasilien går det tills vidare inte att registrera sig.',
      },
      {
        question: 'Vilka kurdiska dialekter lär Hevalo ut?',
        answer:
          'Först kurmanji, med latinska bokstäver. Hela Hevalos gränssnitt finns också på sorani, och kurser i fler varianter av kurdiska kommer längre fram.',
      },
      {
        question: 'Finns Hevalo för iOS och Android?',
        answer:
          'Snart. Apparna finns inte i butikerna än, men du behöver inte vänta: lektionerna fungerar redan i webbläsaren, i mobilen såväl som på datorn, på {hevalo}.',
      },
      {
        question: 'Var kommer namnet Zagrosian ifrån?',
        answer:
          'Från Zagros, bergen som kurder har kallat sitt hem i tusentals år. Hästen längst ner på den här sidan galopperar fortfarande genom dem.',
      },
      {
        question: 'Samlar zagrosian.com in personuppgifter?',
        answer:
          'Väldigt lite. Webbplatsen har inga konton, formulär, annonser, analysverktyg eller spårning. Ditt val av tema, språk och ljud sparas bara i din webbläsare. Mer om det står i vår {privacy}.',
      },
      {
        question: 'Hur kontaktar jag Zagrosian?',
        answer:
          'Mejla {contact} för allmänna frågor, samarbeten och pressfrågor. Om du vill rapportera ett säkerhetsproblem, läs vår {security}.',
      },
    ],
  },
  contact: {
    eyebrow: 'Kontakt',
    title: 'Säg silav.',
    lead: 'Silav betyder hej på kurmanji. Frågor, idéer, samarbeten: skriv till oss. Vi läser varje mejl.',
    general: 'Allmänna frågor:',
    copy: 'Kopiera adressen',
    copied: 'Kopierad',
    copiedStatus: '{email} har kopierats till urklipp.',
    copyFailed: 'Det gick inte att kopiera. Markera {email} och kopiera adressen själv.',
    security: { before: 'Om du vill rapportera ett säkerhetsproblem, läs vår', link: 'säkerhetspolicy', after: '.' },
  },
  footer: {
    about: ['Oberoende teknikföretag', 'med bas i Nederländerna.'],
    thanks: 'Tack. Ordagrant: må ert hem blomstra.',
    kvk: 'KvK',
    vat: 'Momsreg.nr',
  },
  company: {
    title: 'Företagsuppgifter',
    description: 'Vem som står bakom zagrosian.com och Hevalo, hur du når oss och vems verk vi använder.',
    name: 'Namn',
    tradeNames: 'Handelsnamn',
    form: 'Företagsform',
    formValue: 'Enskild firma enligt nederländsk rätt (eenmanszaak)',
    address: 'Adress',
    register: 'Handelsregister',
    registerValue: 'Nederländska handelskammaren (KvK), nummer {kvk}',
    phone: 'Telefon',
    email: 'E-post',
    others: 'Andras verk',
    othersText: 'En del av det du ser här är gjort av andra. För det gäller deras egna licenser:',
    photos: 'Fotografierna på startsidan, förminskade och beskurna:',
    terrain: 'Bergens form längst ner på sidan, efter höjddata från U.S. Geological Survey.',
    fonts: 'Typsnitten {fonts}, under SIL Open Font License.',
    licences: 'Fullständiga licenstexter',
  },
  legal: {
    updated: 'Senast uppdaterad',
    contents: 'På den här sidan',
    translationNotice: 'Det här är en översättning. Om den skiljer sig från den engelska versionen gäller den engelska.',
    readEnglish: 'Läs den engelska versionen',
    readingTime: 'Lästid {duration}',
    readingTimeUnit: 'short',
    print: 'Skriv ut',
    copyLink: 'Kopiera länk till avsnittet',
    linkCopied: 'Länken har kopierats till urklipp.',
  },
  photos: {
    credit: 'Foto',
    rabana: 'Bergen Rabana och Merquly nära Sulaymaniyya, med en grusväg som leder dit över en äng på våren.',
    oshtorankuh: 'Oshtorankuh i Zagros, med snöklädda toppar under tunga moln och ett ensamt träd på de gröna kullarna nedanför.',
    palangan: 'Palangan, en by i Hawraman, där stenhusen är byggda ovanpå varandra uppför en brant bergssida.',
  },
  notFound: {
    title: 'Sidan hittades inte',
    heading: 'Den här sidan finns inte.',
    description: 'Sidan du letade efter kunde inte hittas.',
    body: 'Länken kan vara trasig, eller så har sidan vandrat iväg upp i bergen.',
    back: 'Till startsidan',
  },
};
