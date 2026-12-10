/* Language redirect: runs synchronously in <head> on / only, before first paint. */
(function () {
  try {
    var path = location.pathname;
    if (path !== '/' && path !== '/index.html') return;
    if (/bot|crawl|spider|slurp|lighthouse/i.test(navigator.userAgent || '')) return;
    try {
      if (document.referrer && new URL(document.referrer).origin === location.origin) return;
    } catch (e) { /* unreadable referrer: treat as external */ }
    var stored = null;
    try { stored = localStorage.getItem('lang'); } catch (e) { /* storage blocked */ }
    var first = (navigator.languages && navigator.languages[0]) || navigator.language || '';
    if (stored === 'en' || (!stored && first && !/^hu/i.test(first))) {
      location.replace('/en/' + location.hash);
    }
  } catch (e) { /* never block the page */ }
})();
