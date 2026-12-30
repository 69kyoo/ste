/* Finds the visitors who found something: a held logo (black hole), "sudo"
   typed anywhere (terminal), forty quiet seconds (lights out) and a click on
   the monitor of the journey (the room). Each secret is its own script and
   stylesheet and is only downloaded when it starts. */
(function () {
  'use strict';
  var root = document.documentElement, me = document.currentScript, busy = {};
  function on() { return root.classList.contains('fx'); }
  function free() { return !root.dataset.secret && !root.classList.contains('in-depth') && !root.classList.contains('boot'); }
  function get(tag, attr, url) {
    return busy[url] || (busy[url] = new Promise(function (ok, no) {
      var el = document.createElement(tag);
      el[attr] = url; if (tag === 'link') el.rel = 'stylesheet';
      el.onload = ok; el.onerror = function () { busy[url] = null; el.remove(); no(new Error(url)); };
      document.head.appendChild(el);
    }));
  }
  /* One thing at a time: null while something else runs, else the function that ends it. */
  function claim(name) {
    if (!free()) return null;
    root.dataset.secret = name;
    var over = false;
    return function () {
      if (over) return;
      over = true; delete root.dataset.secret; root.classList.remove('in-depth');
      last = Date.now();
    };
  }
  /* name: hole, term, dark or room. Resolves to true once it runs. */
  function open(name, opts) {
    var js = me && me.getAttribute('data-' + name), css = me && me.getAttribute('data-' + name + '-css');
    if (!js || !free() || (name !== 'term' && !on())) return Promise.resolve(false);
    var done = claim(name);
    return Promise.all([get('link', 'href', css), get('script', 'src', js)]).then(function () {
      if (name === 'hole' || name === 'room') root.classList.add('in-depth');
      if (window.raSecrets[name](Object.assign({ done: done, en: root.lang === 'en' }, opts)) === false) { done(); return false; }
      return true;
    }).catch(function () { done(); return false; });
  }
  window.raSecrets = { open: open, claim: claim };

  /* ---- "sudo" ---------------------------------------------------------------- */
  var typed = '', last = Date.now();
  document.addEventListener('keydown', function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey || !e.key || e.key.length !== 1) return;
    if (e.target.closest && e.target.closest('input, textarea, select, [contenteditable]')) return;
    typed = (typed + e.key.toLowerCase()).slice(-4);
    if (typed === 'sudo') { typed = ''; e.preventDefault(); open('term'); }
  });
  /* five quick taps on the copyright line, for hands without a keyboard */
  var line = document.querySelector('.site-footer p'), taps = [];
  if (line) line.addEventListener('click', function () {
    var now = Date.now();
    taps = taps.filter(function (t) { return now - t < 3000; }); taps.push(now);
    if (taps.length >= 5) { taps = []; open('term'); }
  });

  /* ---- The held logo ----------------------------------------------------------- */
  var brand = document.querySelector('.brand'), hold = 0, held = false, from = null;
  function drop() { clearTimeout(hold); hold = 0; if (brand) brand.classList.remove('brand-held'); }
  if (brand) {
    brand.addEventListener('pointerdown', function (e) {
      held = false;
      if (e.button || !e.isPrimary || !on() || !free()) return;
      from = [e.clientX, e.clientY];
      brand.classList.add('brand-held');
      hold = setTimeout(function () {
        drop(); held = true;
        var m = brand.querySelector('.brand-mark'), r = (m && m.offsetWidth ? m : brand).getBoundingClientRect();
        open('hole', { x: r.left + r.width / 2, y: r.top + r.height / 2 });
      }, 900);
    });
    window.addEventListener('pointermove', function (e) { if (hold && Math.hypot(e.clientX - from[0], e.clientY - from[1]) > 14) drop(); }, { passive: true });
    ['pointerup', 'pointercancel', 'blur'].forEach(function (n) { window.addEventListener(n, drop); });
    brand.addEventListener('click', function (e) { if (held) { held = false; e.preventDefault(); } });
    brand.addEventListener('contextmenu', function (e) { if (hold || held) e.preventDefault(); });
    brand.addEventListener('dragstart', function (e) { e.preventDefault(); });
  }

  /* ---- Forty quiet seconds, once per visit to the page --------------------------- */
  var QUIET = 40000, slept = false;
  ['pointermove', 'pointerdown', 'keydown', 'wheel', 'scroll', 'touchstart', 'visibilitychange'].forEach(function (n) {
    document.addEventListener(n, function () { last = Date.now(); }, { passive: true, capture: true });
  });
  setInterval(function () {
    if (slept || document.hidden || !on() || !free() || root.classList.contains('in-space') || root.classList.contains('pixel')) { if (document.hidden) last = Date.now(); return; }
    if (Date.now() - last < QUIET) return;
    slept = true; open('dark');
  }, 1000);

  /* ---- The two that beckon: the full stop of the title and the paper beside the address.
     They come after the page has settled, and only when their place is on the screen. ---- */
  function near(el, name, wait) {
    var url = me && me.getAttribute('data-' + name);
    if (!el || !url || !window.IntersectionObserver) return;
    function look() {
      new IntersectionObserver(function (list, io) {
        if (!list[0].isIntersecting || !on()) return;
        io.disconnect(); get('script', 'src', url).catch(function () {});
      }, { rootMargin: '300px', threshold: [0, 0.1, 0.5, 1] }).observe(el);
    }
    function later() { setTimeout(look, wait); }
    if (document.readyState === 'complete') later(); else window.addEventListener('load', later);
    document.addEventListener('ra:motion', look);
  }
  near(document.getElementById('hero-title'), 'dot', 2600);
  near(document.querySelector('.contact-mail'), 'plane', 600);
})();
