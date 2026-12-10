/* Runs synchronously in <head>, before the stylesheet, on / and /en/.
   1. Language redirect (on / only), before first paint.
   2. Boot-screen flag: html.boot hides the first paint until js/live.js plays
      the intro (once per session). CSS removes the cover by itself after 3 s,
      so a failed script can never leave the page hidden. */
(function () {
  var bot = /bot|crawl|spider|slurp|lighthouse/i.test(navigator.userAgent || '');

  function redirect() {
    var path = location.pathname;
    if (path !== '/' && path !== '/index.html') return false;
    if (bot) return false;
    try {
      if (document.referrer && new URL(document.referrer).origin === location.origin) return false;
    } catch (e) { /* unreadable referrer: treat as external */ }
    var stored = null;
    try { stored = localStorage.getItem('lang'); } catch (e) { /* storage blocked */ }
    var first = (navigator.languages && navigator.languages[0]) || navigator.language || '';
    if (stored === 'en' || (!stored && first && !/^hu/i.test(first))) {
      location.replace('/en/' + location.hash);
      return true;
    }
    return false;
  }

  function boot() {
    if (bot || navigator.webdriver) return;
    if (!window.matchMedia || !window.matchMedia('(prefers-reduced-motion: no-preference)').matches) return;
    if (localStorage.getItem('motion') === 'off' || sessionStorage.getItem('booted')) return;
    sessionStorage.setItem('booted', '1');
    document.documentElement.classList.add('boot');
  }

  try {
    if (!redirect()) boot();
  } catch (e) { /* never block the page */ }
})();
