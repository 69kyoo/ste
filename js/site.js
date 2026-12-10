(function () {
  'use strict';

  /* ---- Language: redirect and switch ---------------------------------- */
  (function language() {
    function read() { try { return localStorage.getItem('lang'); } catch (e) { return null; } }
    function write(v) { try { localStorage.setItem('lang', v); } catch (e) { /* storage blocked */ } }

    var path = location.pathname;
    var isHu = path === '/' || path === '/index.html';
    var isBot = /bot|crawl|spider|slurp|lighthouse/i.test(navigator.userAgent || '');
    var first = (navigator.languages && navigator.languages[0]) || navigator.language || '';

    function fromThisSite() {
      try { return !!document.referrer && new URL(document.referrer).origin === location.origin; } catch (e) { return false; }
    }

    if (isHu && !isBot && !fromThisSite()) {
      var stored = read();
      var goEn = stored === 'en' || (!stored && first && !/^hu/i.test(first));
      if (goEn) {
        location.replace('/en/' + location.hash);
        return;
      }
    }

    var link = document.querySelector('a.lang');
    if (link) {
      link.addEventListener('click', function () {
        write(link.getAttribute('hreflang') === 'en' ? 'en' : 'hu');
        link.setAttribute('href', link.getAttribute('href').split('#')[0] + location.hash);
      });
    }
  })();
})();
