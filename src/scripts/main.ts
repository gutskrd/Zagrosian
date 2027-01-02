/**
 * Client entry point, loaded on every page by BaseLayout.astro. The same bundle runs everywhere:
 * each feature looks for its own elements and does nothing on pages without them.
 */

// First: installs the Popover API fallback for older browsers before anything uses a popover.
import './utils/popover';

import { initLanguageMenu, initLanguageSuggestion } from './language';
import { initLegalTools, initTableOfContents } from './legal';
import { initMotion } from './motion';
import { initCarousels } from './motion/carousel';
import { initHeadline } from './motion/headline';
import { initScenes } from './motion/scenes';
import { initSolids } from './motion/solid';
import { initDeepLink, initHeader, initMenu, initSectionNav } from './navigation';
import { initRegistration } from './registration';
import { site } from '../site';
import { initCopyButtons, initShare } from './share';
import { initSound } from './sound';
import { initTheme } from './theme';

// First, so the footer's registration details are requested as early as possible.
initRegistration();
initHeadline();
initHeader();
initDeepLink();
initMenu();
initTableOfContents();
initSectionNav();
initCopyButtons();
initShare();
initLegalTools();
initTheme();
initLanguageMenu();
initLanguageSuggestion();
initMotion();
initCarousels();
initSolids();
initScenes();
initSound();

// A hello for whoever opens the developer tools.
console.info(
  `%cSilav!%c\nLooking under the hood? We like you already. Say hello: ${site.emails.contact}`,
  'font: 600 1.5em Georgia, serif',
  'font: inherit',
);
