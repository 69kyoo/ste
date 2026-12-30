/* The page has no end: below the footer every scroll step zooms further out.
   This page -> the monitor in a room -> out of the window, over Debrecen ->
   Earth -> ... -> the multiverse, which turns out to be one pixel of this very
   page, and so on. This file copies the page, grows the runway and turns the
   scroll position into a moment of the journey; js/cosmos.js draws it. Without
   JavaScript, motion or WebGL2 the page ends at the footer. */
(function () {
  'use strict';
  var root = document.documentElement;
  var foot = document.querySelector('.site-footer');
  if (!foot || !root.classList.contains('fx') || !window.WebGL2RenderingContext) return;
  /* the journey weighs about 2 MB: not for visitors who asked to save data */
  if (navigator.connection && navigator.connection.saveData) return;
  var EN = root.lang === 'en';
  var TAU = Math.PI * 2;
  /* the engine, linked with its fingerprint on this script's own tag */
  var ENGINE = document.currentScript && document.currentScript.getAttribute('data-cosmos');
  if (!ENGINE) return;

  /* ---- Markup ------------------------------------------------------------ */
  var zoom = document.createElement('section');
  zoom.className = 'zoom';
  zoom.setAttribute('aria-label', EN ? 'Endless zoom-out' : 'Végtelen kizoomolás');
  zoom.innerHTML = '<div class="zoom-stage" data-scene="page"><canvas class="zoom-canvas" aria-hidden="true"></canvas>' +
    '<div class="zoom-ui"><div class="zoom-cap"><p class="zoom-name"></p><p class="zoom-scale"></p>' +
    '<p class="zoom-credit"></p></div>' +
    '<a class="btn btn-ghost zoom-back" href="#contact">' + (EN ? 'Back to Earth' : 'Vissza a Földre') +
    ' <span class="arrow" aria-hidden="true">↑</span></a></div></div>';
  var stage = zoom.firstChild, canvas = stage.firstChild;
  var nameEl = zoom.querySelector('.zoom-name'), scaleEl = zoom.querySelector('.zoom-scale'), capEl = zoom.querySelector('.zoom-cap');
  var copy = document.createElement('canvas'), g = copy.getContext('2d');
  foot.parentNode.insertBefore(zoom, foot.nextSibling);
  function remove() { if (zoom.parentNode) zoom.parentNode.removeChild(zoom); root.classList.remove('in-space'); zoom = null; }
  /* the styles are missing or from an older version: end the page at the footer */
  if (!g || getComputedStyle(stage).position !== 'sticky') { remove(); return; }

  /* ---- Helpers ------------------------------------------------------------ */
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  var BG = '#0c0c0d', WARM = '240,160,106', PALE = '242,239,233';
  function rgba(c, a) { return 'rgba(' + c + ',' + a + ')'; }
  var W = 1, H = 1, dpr = 1;
  function glow(x, y, r, c, a) {
    var gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, rgba(c, a)); gr.addColorStop(0.4, rgba(c, a * 0.32)); gr.addColorStop(1, rgba(c, 0));
    g.fillStyle = gr;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  function disc(x, y, r) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
  function box(x, y, w, h, r) {
    g.beginPath();
    r = Math.min(r, w / 2, h / 2);
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }

  /* ---- This page, copied from the live hero and header -------------------- */
  var shot = null, dotAt = [0, 0];
  function snapshot() {
    var texts = [], boxes = [], taken = [], sy = window.scrollY;
    var hero = document.querySelector('.hero'), head = document.querySelector('.site-header');
    if (!hero || !head) { shot = { texts: [], boxes: [] }; return; }
    [head, hero].forEach(function (part) {
      var dy = part === hero ? sy : -head.getBoundingClientRect().top;
      Array.prototype.forEach.call(part.querySelectorAll('.btn, .credential, .nav-mail, .brand-mark, .lang, .menu-btn, .dot'), function (el) {
        var r = el.getBoundingClientRect(), cs = getComputedStyle(el);
        if (!r.width) return;
        boxes.push({ x: r.left, y: r.top + dy, w: r.width, h: r.height, r: parseFloat(cs.borderTopLeftRadius) || 0,
          fill: cs.backgroundColor, line: parseFloat(cs.borderTopWidth) ? cs.borderTopColor : '' });
        taken.push([r.left, r.top + dy, r.right, r.bottom + dy]);
      });
      var walk = document.createTreeWalker(part, NodeFilter.SHOW_TEXT), n, range = document.createRange();
      while ((n = walk.nextNode())) {
        var p = n.parentElement;
        if (!/\S/.test(n.nodeValue) || p.closest('.visually-hidden, .fx-layer, .dot-hint, .dot-note, svg')) continue;
        var st = getComputedStyle(p), re = /\S+/g, m;
        var font = st.fontStyle + ' ' + st.fontWeight + ' ' + st.fontSize + ' ' + st.fontFamily;
        g.font = font;
        var mt = g.measureText('M'), up = mt.fontBoundingBoxAscent || parseFloat(st.fontSize) * 0.95;
        while ((m = re.exec(n.nodeValue))) {
          range.setStart(n, m.index); range.setEnd(n, m.index + m[0].length);
          var q = range.getBoundingClientRect();
          if (!q.width) continue;
          texts.push({ t: st.textTransform === 'uppercase' ? m[0].toLocaleUpperCase(root.lang) : m[0],
            x: q.left, y: q.top + dy + up, font: font, color: st.color, ls: st.letterSpacing === 'normal' ? '0px' : st.letterSpacing });
          taken.push([q.left, q.top + dy, q.right, q.bottom + dy]);
        }
      }
    });
    var img = hero.querySelector('img'), pic = null;
    if (img && img.complete && img.naturalWidth) {
      var fig = hero.querySelector('.hero-portrait').getBoundingClientRect();
      var c = document.createElement('canvas'), cw = Math.min(img.naturalWidth, 800), ch = Math.round(cw * fig.height / fig.width);
      c.width = cw; c.height = ch;
      var cg = c.getContext('2d');
      cg.drawImage(img, 0, 0, cw, ch);
      cg.globalCompositeOperation = 'destination-in'; /* the portrait's fade-out */
      var fade = cg.createLinearGradient(0, 0, 0, ch);
      fade.addColorStop(0.58, '#000'); fade.addColorStop(0.97, 'rgba(0,0,0,0)');
      cg.fillStyle = fade; cg.fillRect(0, 0, cw, ch);
      pic = { c: c, x: fig.left, y: fig.top + sy, w: fig.width, h: fig.height };
      taken.push([fig.left, fig.top + sy, fig.right, fig.bottom + sy]);
    }
    shot = { texts: texts, boxes: boxes, pic: pic, head: head.offsetHeight };
    /* the multiverse lives in the roomiest dot of the grid, near the middle */
    var best = -1e9;
    for (var y = GAP * 5; y < H * 0.78; y += GAP) for (var x = GAP * 2; x < W - GAP; x += GAP) {
      var d = 90;
      for (var i = 0; i < taken.length; i++) {
        var b = taken[i];
        d = Math.min(d, Math.hypot(Math.max(b[0] - x, 0, x - b[2]), Math.max(b[1] - y, 0, y - b[3])));
      }
      d -= Math.hypot(x - W / 2, y - H / 2) * 0.12;
      if (d > best) { best = d; dotAt = [x - W / 2, y - H / 2]; }
    }
  }
  var GAP = 24;
  function drawPage(plain) {
    if (!shot) return;
    g.save();
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.globalAlpha = 1;
    g.fillStyle = BG; g.fillRect(0, 0, W, H);
    glow(W * 0.78, H * 0.55, Math.min(W * 1.1, 1100) / 2, WARM, 0.13);
    g.fillStyle = rgba(PALE, 0.13);
    for (var y = 1; y * GAP < H; y++) for (var x = 1; x * GAP < W; x++) g.fillRect(x * GAP - 0.9, y * GAP - 0.9, 1.8, 1.8);
    if (shot.pic) g.drawImage(shot.pic.c, shot.pic.x, shot.pic.y, shot.pic.w, shot.pic.h);
    g.fillStyle = rgba(PALE, 0.08); g.fillRect(0, shot.head - 1, W, 1);
    shot.boxes.forEach(function (b) {
      box(b.x, b.y, b.w, b.h, b.r);
      g.fillStyle = b.fill; g.fill();
      if (b.line) { g.strokeStyle = b.line; g.lineWidth = 1; g.stroke(); }
    });
    shot.texts.forEach(function (t) {
      g.font = t.font; g.fillStyle = t.color;
      if ('letterSpacing' in g) g.letterSpacing = t.ls;
      g.fillText(t.t, t.x, t.y);
    });
    if ('letterSpacing' in g) g.letterSpacing = '0px';
    /* the one dot that matters: every universe there is */
    if (plain) { g.restore(); return; }
    var dx = dotAt[0] + W / 2, dy = dotAt[1] + H / 2;
    glow(dx, dy, 14, WARM, 0.5);
    g.fillStyle = rgba(WARM, 1); disc(dx, dy, 1.7);
    g.restore();
  }

  /* ---- Captions ------------------------------------------------------------ */
  var TEXT = EN ? {
    page: 'This is where the page would end.', room: 'A screen in a room', city: 'Debrecen', earth: 'Earth', solar: 'Solar System',
    galaxy: 'Milky Way', web: 'The cosmic web', universe: 'Our universe', multiverse: 'Multiverse', again: 'Look familiar?',
    go: 'keep scrolling', wait: 'the universe is loading…', dot: 'the multiverse was one pixel on this page', m: ' m from the screen'
  } : {
    page: 'Itt lenne vége az oldalnak.', room: 'Egy képernyő egy szobában', city: 'Debrecen', earth: 'Föld', solar: 'Naprendszer',
    galaxy: 'Tejútrendszer', web: 'Galaxisháló', universe: 'A mi univerzumunk', multiverse: 'Multiverzum', again: 'Ismerős?',
    go: 'görgess tovább', wait: 'töltődik az univerzum…', dot: 'a multiverzum egy pixel volt ezen az oldalon', m: ' m a képernyőtől'
  };
  /* whose data the scenery is made of */
  var CREDIT = { city: '© OpenStreetMap contributors', earth: 'NASA Earth Observatory' };
  /* the city is drawn as it is right now, so its caption tells the time there */
  function clock() { return new Intl.DateTimeFormat(EN ? 'en-GB' : 'hu-HU', { timeZone: 'Europe/Budapest', hour: '2-digit', minute: '2-digit' }).format(new Date()); }
  var creditEl = zoom.querySelector('.zoom-credit'), shown = '', scaled = '';
  function caption(t, round, waiting) {
    var id = 'page';
    cosmos.stops.forEach(function (s) { if (t >= s[0]) id = s[1]; });
    var last = id === 'page' && t > 2, name = id === 'page' && (last || round + skipped > 0) ? 'again' : id;
    if (shown !== name) {
      shown = name;
      stage.setAttribute('data-scene', id);
      nameEl.textContent = TEXT[name];
      creditEl.textContent = CREDIT[id] || '';
      capEl.classList.remove('zoom-new'); void capEl.offsetWidth; capEl.classList.add('zoom-new');
    }
    var p = Math.round(cosmos.power(t));
    var line = waiting ? TEXT.wait : name === 'page' ? TEXT.go : name === 'again' ? TEXT.dot : id === 'multiverse' ? '∞ m' : '10<sup>' + p + '</sup>' + TEXT.m + (id === 'city' ? ' · ' + clock() : '');
    if (line !== scaled) { scaled = line; scaleEl.innerHTML = line; }
  }

  /* The way in at the top of the page (js/inner.js) borrows the copy of the
     page, with the place of its full stop: the warm dot inside that letter's box */
  window.raZoom = {
    engine: ENGINE, text: TEXT, credit: CREDIT,
    copy: function (w, h, scale, letter) {
      var keep = [W, H, dpr, copy.width, copy.height], out = document.createElement('canvas'), x, y, n = 0, sx = 0, sy = 0;
      W = w; H = h; dpr = scale;
      copy.width = out.width = Math.max(2, Math.round(w * scale)); copy.height = out.height = Math.max(2, Math.round(h * scale));
      snapshot(); drawPage(true);
      out.getContext('2d').drawImage(copy, 0, 0);
      var at = { canvas: out, x: dotAt[0] + W / 2, y: dotAt[1] + H / 2 };
      if (letter && letter.bottom < h) {
        var x0 = Math.floor(letter.left * scale), y0 = Math.floor((letter.top + letter.height * 0.5) * scale), bw = Math.ceil(letter.width * scale) + 2, bh = Math.ceil(letter.height * 0.5 * scale);
        var px = g.getImageData(x0, y0, bw, bh).data;
        for (y = 0; y < bh; y++) for (x = 0; x < bw; x++) if (px[(y * bw + x) * 4] > 200) { n++; sx += x; sy += y; }
        if (n > 3) { at.x = (x0 + sx / n + 0.5) / scale; at.y = (y0 + sy / n + 0.5) / scale; }
      }
      W = keep[0]; H = keep[1]; dpr = keep[2]; copy.width = keep[3]; copy.height = keep[4]; fresh = false;
      return at;
    }
  };

  /* ---- Scroll: a runway that grows ahead of the visitor --------------------- */
  var cosmos = null, LOOP = 1, top = 0, rounds = 0, skipped = 0, d = 0, raf = 0, lastT = 0, fresh = false;
  function runway(n) { rounds = n; zoom.style.height = Math.round(H + LOOP * n) + 'px'; }
  function active() { return zoom && root.classList.contains('fx') && zoom.offsetParent !== null; }
  function goTo(y) { root.classList.add('zoom-jump'); window.scrollTo(0, y); root.classList.remove('zoom-jump'); }
  function refresh() { /* the page as it looks now */
    fresh = true;
    copy.width = canvas.width; copy.height = canvas.height;
    snapshot(); drawPage();
    cosmos.page(copy, dotAt[0] + W / 2, dotAt[1] + H / 2);
  }

  function measure() {
    if (!active() || !cosmos) return;
    var w = stage.clientWidth, h = stage.clientHeight, changed = w !== W || h !== H;
    if (changed) {
      var place = (window.scrollY - top) / LOOP, inside = top && place > 0;
      W = w; H = h; LOOP = cosmos.loop * H;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      cosmos.resize(W, H, dpr);
      fresh = false;
      runway(Math.max(rounds, 1));
      top = zoom.getBoundingClientRect().top + window.scrollY;
      if (inside) { goTo(top + place * LOOP); d = window.scrollY - top; }
    } else top = zoom.getBoundingClientRect().top + window.scrollY;
  }

  function frame(t) {
    raf = 0;
    if (!cosmos) return;
    if (root.classList.contains('in-depth') || root.classList.contains('room-on')) { lastT = 0; raf = requestAnimationFrame(frame); return; } /* covered by something else */
    if (!active() || document.hidden) { lastT = 0; fresh = false; root.classList.remove('in-space'); return; }
    top = zoom.getBoundingClientRect().top + window.scrollY;
    var want = window.scrollY - top;
    if (want < -H) { /* back on the page: forget the distance travelled */
      root.classList.remove('in-space');
      if (rounds > 1) runway(1);
      skipped = 0; d = 0; lastT = 0; fresh = false;
      return;
    }
    raf = requestAnimationFrame(frame);
    if (!fresh) refresh();
    root.classList.toggle('in-space', want >= 0);
    want = Math.max(0, want);
    if (want > 30 * LOOP) { /* the same picture, 28 rounds earlier: the page never grows too tall */
      skipped += 28; d -= 28 * LOOP; want -= 28 * LOOP;
      goTo(top + want);
    }
    if (rounds * LOOP - want < H * 4) runway(Math.ceil((want + H * 4) / LOOP) + 1);
    /* what has not arrived yet cannot be flown through: hover until it has */
    var far = cosmos.limit() * H, waiting = far < want - H * 0.05;
    if (waiting) want = far;
    /* glide after the wheel; a real jump (keyboard, scrollbar) lands at once */
    if (!lastT) cosmos.rest();
    var step = lastT ? Math.min(t - lastT, 250) : 16, was = d;
    lastT = t;
    d = Math.abs(want - d) > H * 2.5 ? want : d + (want - d) * (1 - Math.exp(-step / 130));
    var round = Math.floor(d / LOOP), at = (d - round * LOOP) / H, v = Math.abs(d - was) > H ? 0 : (d - was) / H / step * 1000;
    caption(at, round, waiting);
    now = waiting ? -1 : at;
    if (hand) canvas.style.cursor = onMonitor(hand) ? 'pointer' : '';
    try { cosmos.render(at, t, v); } catch (e) { cancelAnimationFrame(raf); raf = 0; remove(); throw e; }
  }
  /* ---- The monitor in the room can be stepped into (js/secrets.js, js/room.js) ---- */
  var now = -1, hand = null;
  function onMonitor(p) {
    var q = cosmos && now >= 0 && window.raSecrets && cosmos.monitor(now), r = canvas.getBoundingClientRect(), x = p[0] - r.left, y = p[1] - r.top;
    if (!q) return false;
    var a = [1e9, 1e9, -1e9, -1e9];
    q.forEach(function (c) { a = [Math.min(a[0], c[0]), Math.min(a[1], c[1]), Math.max(a[2], c[0]), Math.max(a[3], c[1])]; });
    var pad = Math.max(0, 44 - (a[2] - a[0])) / 2; /* never smaller than a fingertip */
    return x > a[0] - pad && x < a[2] + pad && y > a[1] - pad && y < a[3] + pad;
  }
  canvas.addEventListener('pointermove', function (e) { hand = e.pointerType === 'mouse' ? [e.clientX, e.clientY] : null; });
  canvas.addEventListener('pointerleave', function () { hand = null; });
  canvas.addEventListener('click', function (e) { if (onMonitor([e.clientX, e.clientY])) window.raSecrets.open('room'); });
  function wake() { if (!raf && cosmos) raf = requestAnimationFrame(frame); }

  /* ---- The engine arrives when the visitor gets near ------------------------- */
  var asked = false;
  function fetchEngine() {
    if (asked || !zoom) return;
    asked = true;
    var s = document.createElement('script');
    s.src = ENGINE;
    s.onerror = remove;
    s.onload = function () {
      cosmos = window.raCosmos && window.raCosmos(canvas);
      if (!cosmos) { remove(); return; }
      cosmos.lost = remove;
      zoom.classList.add('zoom-on');
      cosmos.load(wake).catch(remove);
      measure(); wake();
    };
    document.head.appendChild(s);
  }
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      if (es.some(function (e) { return e.isIntersecting; })) { io.disconnect(); fetchEngine(); }
    }, { rootMargin: '150% 0px' });
    io.observe(foot);
  } else fetchEngine();
  window.addEventListener('scroll', wake, { passive: true });
  window.addEventListener('resize', function () { measure(); wake(); });
  document.addEventListener('visibilitychange', wake);
  document.addEventListener('ra:motion', function () { measure(); wake(); });
  /* In-page links from out here go straight home instead of flying through it all */
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#"]');
    if (!a || !root.classList.contains('in-space')) return;
    root.classList.add('zoom-jump');
    setTimeout(function () { root.classList.remove('zoom-jump'); }, 100);
  }, true);
})();
