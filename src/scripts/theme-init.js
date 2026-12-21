// Render-blocking script in <head> (an inline script would violate the CSP). Runs before first
// paint:
//
// - applies the stored theme, avoiding a flash of the wrong one (controls live in theme.ts);
// - flags arrivals via a same-site view transition (global.css), so the homepage skips its own
//   entrance;
// - holds the homepage entrance until the fonts are ready, so the headline comes up once, in its
//   own face, rather than swapping fonts mid-animation.
(function () {
  var preference = 'system';
  try {
    var stored = localStorage.getItem('theme');
    if (stored === 'light' || stored === 'dark') preference = stored;
  } catch {
    // Storage can be unavailable (private browsing, blocked cookies).
  }
  var dark = preference === 'dark' || (preference === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  var root = document.documentElement;
  root.dataset.theme = dark ? 'dark' : 'light';
  root.dataset.themePreference = preference;

  var motion = matchMedia('(prefers-reduced-motion: no-preference)').matches;

  if (motion) {
    // Hero.astro pauses the entrance while this is set. Released when the fonts are ready,
    // at most 0.6 s after DOMContentLoaded, and 2.5 s after navigation at the latest.
    root.dataset.entrance = 'waiting';
    var release = function () {
      delete root.dataset.entrance;
    };
    setTimeout(release, 2500);
    document.addEventListener('DOMContentLoaded', function () {
      var waits = [];
      var fonts = document.fonts;
      if (fonts) {
        waits.push(fonts.load('400 1em "Inter Variable"'), fonts.load('400 1em "Newsreader Variable"'));
        if (root.dir === 'rtl') waits.push(fonts.load('600 1em "Vazirmatn Variable"', '\u0627'));
      }
      var settled = waits.map(function (wait) {
        return wait.catch(function () {});
      });
      Promise.race([
        Promise.all(settled),
        new Promise(function (resolve) {
          setTimeout(resolve, 600);
        }),
      ]).then(release);
    });
  }

  // Fires just before first render, including for pages Chrome prerendered.
  addEventListener('pagereveal', function (event) {
    if (event.viewTransition) {
      root.dataset.arrival = 'slide';
    }
  });
})();
