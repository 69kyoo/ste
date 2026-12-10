(function () {
  'use strict';

  /* ---- Enhancement flag: no-js -> js ---------------------------------- */
  (function enhance() {
    var root = document.documentElement;
    root.classList.remove('no-js');
    root.classList.add('js');
  })();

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

  /* ---- Mobile menu ----------------------------------------------------- */
  (function mobileMenu() {
    var btn = document.querySelector('.menu-btn');
    var menu = document.getElementById('menu');
    if (!btn || !menu) return;

    function setOpen(open, returnFocus) {
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (!open && returnFocus) btn.focus();
    }
    function isOpen() { return btn.getAttribute('aria-expanded') === 'true'; }

    btn.addEventListener('click', function () { setOpen(!isOpen(), false); });
    menu.addEventListener('click', function (e) {
      if (e.target.closest && e.target.closest('a')) setOpen(false, false);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && isOpen()) { setOpen(false, true); }
    });
    document.addEventListener('click', function (e) {
      if (isOpen() && !btn.contains(e.target) && !menu.contains(e.target)) setOpen(false, false);
    });
    if (window.matchMedia) {
      var wide = window.matchMedia('(min-width: 720px)');
      var reset = function (m) { if (m.matches) setOpen(false, false); };
      if (wide.addEventListener) wide.addEventListener('change', reset);
      else if (wide.addListener) wide.addListener(reset);
    }
  })();

  /* ---- Reveal on scroll ------------------------------------------------ */
  (function reveal() {
    var items = document.querySelectorAll('.reveal');
    if (!items.length) return;
    if (!('IntersectionObserver' in window)) {
      for (var i = 0; i < items.length; i++) items[i].classList.add('is-in');
      return;
    }
    var pending = Array.prototype.slice.call(items);
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) show(entry.target);
      });
    }, { threshold: 0.15, rootMargin: '0px 0px -4% 0px' });
    function show(el) {
      el.classList.add('is-in');
      io.unobserve(el);
      var k = pending.indexOf(el);
      if (k > -1) pending.splice(k, 1);
    }
    // A fast jump (End key, anchor) can pass an element without it ever
    // intersecting; anything left above the viewport is settled here.
    var queued = false;
    function sweep() {
      queued = false;
      pending.slice().forEach(function (el) {
        if (el.getBoundingClientRect().bottom < 0) show(el);
      });
      if (!pending.length) window.removeEventListener('scroll', onScroll);
    }
    function onScroll() {
      if (!queued) { queued = true; requestAnimationFrame(sweep); }
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    for (var j = 0; j < items.length; j++) io.observe(items[j]);
  })();
})();
