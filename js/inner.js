/* Hidden at the top of the page: whoever keeps scrolling up stretches the page
   like rubber until the full stop of the title pulls them in. The pixel, the
   code behind it (invented, never the site's own), a chip, its atoms, boiling
   space, and there the multiverse from the end of the way out, which leads
   home to this page. A long press on the full stop does the same on phones.
   js/cosmos.js draws it, js/zoom.js lends the copy of the page. */
(function () {
  'use strict';
  var root = document.documentElement, lend = window.raZoom;
  var hero = document.querySelector('section.hero'), title = document.querySelector('#hero-title i');
  if (!lend || !hero || !title) return;
  var EN = root.lang === 'en';
  var TEXT = EN ? {
    pixel: 'One pixel', code: 'Behind the code', chip: 'The chip', atom: 'Silicon', orbital: 'A single atom', froth: 'Quantum foam',
    m: ' m', wait: 'the universe is loading…', back: 'Back to the page', label: 'The way in: a fall into the page'
  } : {
    pixel: 'Egyetlen képpont', code: 'A kód mögött', chip: 'A chip', atom: 'Szilícium', orbital: 'Egyetlen atom', froth: 'Kvantumhab',
    m: ' m', wait: 'töltődik az univerzum…', back: 'Vissza az oldalra', label: 'Az út befelé: zuhanás az oldalba'
  };
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function ready() { return root.classList.contains('fx') && !box && !root.dataset.secret; }

  /* ---- The full stop of the title ------------------------------------------ */
  function stop() {
    var walk = document.createTreeWalker(title, NodeFilter.SHOW_TEXT), n, last = null;
    while ((n = walk.nextNode())) if (/\S/.test(n.nodeValue) && !n.parentElement.closest('.fx-layer')) last = n;
    if (!last) return null;
    var i = last.nodeValue.replace(/\s+$/, '').length, range = document.createRange();
    range.setStart(last, i - 1); range.setEnd(last, i);
    var r = range.getBoundingClientRect(), size = parseFloat(getComputedStyle(title).fontSize);
    if (!r.width) return null;
    /* the box of the letter is much taller than the dot on its baseline */
    return { x: r.left + r.width * 0.42, y: r.top + r.height / 2 + size * 0.315, rect: r };
  }
  var ember = document.createElement('span');
  ember.className = 'inner-ember'; ember.setAttribute('aria-hidden', 'true');
  document.body.appendChild(ember);

  /* ---- Resistance ------------------------------------------------------------ */
  var NEED = 620, pull = 0, held = 0, rest = 0, quiet = 0, arrived = false, raf = 0, lastT = 0, touched = false;
  function show() {
    var p = clamp(Math.max(pull / NEED, held), 0, 1), s = p > 0 && stop();
    if (s) { ember.style.left = s.x + 'px'; ember.style.top = s.y + window.scrollY + 'px'; }
    ember.style.setProperty('--p', p.toFixed(3));
    hero.style.setProperty('--pull', (1 - Math.pow(1 - clamp(pull / NEED, 0, 1), 2)).toFixed(4));
    hero.classList.toggle('inner-pull', p > 0);
  }
  function relax(t) {
    raf = 0;
    var dt = lastT ? Math.min(t - lastT, 64) : 16; lastT = t;
    if (touched) held = Math.min(1, held + dt / 900); else held = Math.max(0, held - dt / 300);
    if (t - rest > 260) pull = Math.max(0, pull - dt * (0.5 + pull * 0.004));
    show();
    if (pull >= NEED || held >= 1) { enter(); return; }
    if (pull > 0 || held > 0 || touched) raf = requestAnimationFrame(relax); else lastT = 0;
  }
  function tug(px) {
    pull += px; rest = performance.now();
    load(); /* the engine is on its way while the page is still being stretched */
    if (!raf) raf = requestAnimationFrame(relax);
  }
  function px(e) { return e.deltaY * (e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? window.innerHeight : 1); }
  window.addEventListener('scroll', function () { if (window.scrollY > 1) { arrived = false; if (pull) pull = 0; } }, { passive: true });
  window.addEventListener('wheel', function (e) {
    /* counted during the fall as well: whoever lands still scrolling stays home */
    var now = performance.now(), gap = now - quiet; quiet = now;
    if (!ready() || e.ctrlKey) return;
    if (window.scrollY > 1 || e.deltaY >= 0) { arrived = false; if (e.deltaY > 0) pull = 0; return; }
    /* the momentum of a long scroll home must not drag anyone in: only a new
       movement, begun at the top, counts */
    if (!arrived) { if (gap < 140) return; arrived = true; }
    tug(Math.min(140, -px(e)));
  }, { passive: true });
  window.addEventListener('keydown', function (e) {
    if (!ready() || window.scrollY > 1 || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (e.key !== 'ArrowUp' || (e.target.closest && e.target.closest('input, textarea, select, [contenteditable]'))) return;
    tug(e.repeat ? 45 : 110);
  });
  /* a long press on the full stop, for hands without a wheel */
  function release() { touched = false; }
  hero.addEventListener('pointerdown', function (e) {
    var s = ready() && e.isPrimary && !e.button && window.scrollY < 80 && stop();
    if (!s || Math.hypot(e.clientX - s.x, e.clientY - s.y) > 30) return;
    touched = true; load();
    if (!raf) raf = requestAnimationFrame(relax);
  });
  ['pointerup', 'pointercancel'].forEach(function (n) { window.addEventListener(n, release); });
  /* pulled instead of held: that is the slingshot (js/dot.js) */
  window.addEventListener('pointermove', function (e) { if (touched && (Math.abs(e.movementX) + Math.abs(e.movementY) > 6 || root.dataset.secret)) release(); }, { passive: true });
  ['contextmenu', 'selectstart'].forEach(function (n) { hero.addEventListener(n, function (e) { if (touched) e.preventDefault(); }); });

  /* ---- The engine -------------------------------------------------------------- */
  var loading = null;
  function load() {
    if (!loading) loading = window.raCosmos ? Promise.resolve() : new Promise(function (ok, no) {
      var s = document.createElement('script');
      s.src = lend.engine; s.onload = ok; s.onerror = function () { loading = null; no(); };
      document.head.appendChild(s);
    });
    loading.catch(function () {});
    return loading;
  }

  /* ---- The fall ------------------------------------------------------------------ */
  var box = null, cosmos = null, want = 0, d = 0, frameT = 0, idle = 0, W = 1, H = 1, was = null, nameEl, scaleEl, creditEl, capEl, stage, shown, lineWas, frameRaf = 0;
  function settle() { pull = held = 0; touched = false; arrived = false; show(); }
  function enter() {
    load().then(function () { if (!box && ready()) open(); }, settle);
  }
  function open() {
    if (window.scrollY > 1) window.scrollTo({ top: 0, behavior: 'instant' });
    pull = held = 0; show();
    box = document.createElement('div');
    box.className = 'inner'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', TEXT.label);
    box.innerHTML = '<div class="inner-stage" data-scene="page"><canvas class="zoom-canvas" aria-hidden="true"></canvas><div class="zoom-ui"><div class="zoom-cap">' +
      '<p class="zoom-name"></p><p class="zoom-scale"></p><p class="zoom-credit"></p></div><button type="button" class="btn btn-ghost zoom-back">' + TEXT.back + '</button></div></div>';
    stage = box.firstChild; nameEl = box.querySelector('.zoom-name'); scaleEl = box.querySelector('.zoom-scale'); creditEl = box.querySelector('.zoom-credit'); capEl = box.querySelector('.zoom-cap');
    shown = lineWas = '';
    cosmos = window.raCosmos && window.raCosmos(stage.firstChild, { inner: true });
    if (!cosmos) { box = null; settle(); return; }
    cosmos.lost = close;
    document.body.appendChild(box);
    root.classList.add('in-depth');
    was = document.activeElement;
    var button = box.querySelector('button');
    button.addEventListener('click', close);
    button.focus({ preventScroll: true });
    want = 0.45; d = 0; frameT = 0; idle = 0;
    size();
    cosmos.load(function () {}).catch(close);
    listen();
    frameRaf = requestAnimationFrame(frame);
  }
  function size() {
    if (!cosmos) return;
    W = box.clientWidth; H = box.clientHeight;
    cosmos.resize(W, H, Math.min(window.devicePixelRatio || 1, 2));
    var s = stop(), c = lend.copy(W, H, Math.min(window.devicePixelRatio || 1, 2), s && s.rect);
    cosmos.page(c.canvas, c.x, c.y);
  }
  function close() {
    if (!box) return;
    var old = box, eng = cosmos;
    cancelAnimationFrame(frameRaf);
    box = cosmos = null; speed = 0; drag = null;
    root.classList.remove('in-depth');
    settle();
    old.classList.add('inner-out');
    setTimeout(function () { if (old.parentNode) old.parentNode.removeChild(old); eng.end(); }, 320);
    if (was && was.focus && was !== document.body) was.focus({ preventScroll: true });
    was = null;
  }
  function caption(at, waiting) {
    var id = at.id, text = TEXT[id] || lend.text[id];
    if (shown !== id) {
      shown = id; stage.setAttribute('data-scene', id);
      if (id !== 'page') { nameEl.textContent = text; creditEl.textContent = lend.credit[id] || ''; }
      capEl.classList.remove('zoom-new'); void capEl.offsetWidth; capEl.classList.add('zoom-new');
    }
    var line = waiting ? TEXT.wait : id === 'multiverse' ? '∞ m' : '10<sup>' + String(Math.round(at.power)).replace('-', '−') + '</sup>' + TEXT.m;
    if (line !== lineWas) { lineWas = line; scaleEl.innerHTML = line; }
  }
  var speed = 0, drag = null;
  function move(px, gain) { want = clamp(want + px * gain / H, Math.max(0, d - 2), Math.min(cosmos.fall, d + 2)); idle = px < 0 ? 0 : 1e9; }
  function frame(t) {
    if (!box) return;
    if (!root.classList.contains('fx')) { close(); return; } /* motion was switched off */
    frameRaf = requestAnimationFrame(frame);
    if (!frameT) cosmos.rest();
    var step = frameT ? Math.min(t - frameT, 250) : 16; frameT = t;
    if (!drag && Math.abs(speed) > 0.02) { move(speed * step, 2.4); speed *= Math.exp(-step / 420); }
    /* the fall goes on by itself, unless the visitor has just climbed back */
    idle += step;
    if (!drag && idle > 1600 && want > 0.3) want = Math.min(cosmos.fall, want + step * 0.00013);
    var reach = cosmos.reach(), waiting = want > reach;
    var to = Math.min(want, reach), old = d;
    /* however slow the machine or wild the wheel, no scene is jumped over */
    d += clamp((to - d) * (1 - Math.exp(-step / 170)), -0.3, 0.3);
    if (d > cosmos.fall - 0.06 || (want <= 0.02 && d < 0.05 && old >= d)) { close(); return; }
    var at = cosmos.along(d);
    caption(at, waiting && d > reach - 0.2);
    try { cosmos.render(at.t, t, (d - old) / step * 1000); } catch (e) { close(); throw e; }
  }
  function listen() {
    box.addEventListener('wheel', function (e) { e.preventDefault(); if (cosmos && !e.ctrlKey) move(-clamp(px(e), -240, 240), 1.7); }, { passive: false });
    box.addEventListener('pointerdown', function (e) { if (e.target.closest('button') || !e.isPrimary) return; drag = { y: e.clientY, t: e.timeStamp }; speed = 0; });
    box.addEventListener('pointermove', function (e) {
      if (!drag || !cosmos || !e.isPrimary) return;
      var dy = e.clientY - drag.y, dt = Math.max(1, e.timeStamp - drag.t);
      move(dy, 2.4); speed = speed * 0.6 + dy / dt * 0.4; drag = { y: e.clientY, t: e.timeStamp };
    });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (n) { box.addEventListener(n, function () { drag = null; }); });
  }
  document.addEventListener('keydown', function (e) {
    if (!box) return;
    var k = { ArrowUp: 90, PageUp: 500, ArrowDown: -90, PageDown: -500 }[e.key];
    if (e.key === 'Escape') { e.preventDefault(); close(); }
    else if (e.key === 'Tab') { e.preventDefault(); box.querySelector('button').focus(); }
    else if (k) { e.preventDefault(); move(k, 1.7); }
    else if (/^(Home|End)$/.test(e.key)) e.preventDefault();
  });
  window.addEventListener('resize', function () { if (box) size(); });
  document.addEventListener('visibilitychange', function () { frameT = 0; });
})();
