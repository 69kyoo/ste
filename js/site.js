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

    if (isHu && !read() && !isBot && first && !/^hu/i.test(first)) {
      location.replace('/en/' + location.hash);
      return;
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
