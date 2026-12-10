(function () {
  'use strict';

  /* ---- Capability checks ------------------------------------------------ */
  function query(q) {
    try { return !!(window.matchMedia && window.matchMedia(q).matches); } catch (e) { return false; }
  }
  function motionOK() { return query('(prefers-reduced-motion: no-preference)'); }
  function pointerFine() { return query('(hover: hover) and (pointer: fine)'); }

  if (motionOK()) document.documentElement.classList.add('fx');

  /* ---- Dot field behind the hero ---------------------------------------- */
  function field(hero) {
    var canvas = document.createElement('canvas');
    canvas.className = 'fx-field';
    canvas.setAttribute('aria-hidden', 'true');
    hero.insertBefore(canvas, hero.firstChild);
    var ctx = canvas.getContext && canvas.getContext('2d');
    if (!ctx) { hero.dataset.fx = 'static'; return; }

    var GAP = 24, RADIUS = 1.1, ALPHA = 0.13;
    var REACH = 150, PUSH = 22, EXTRA_ALPHA = 0.85, EXTRA_RADIUS = 1.6, SMOOTH = 0.15;
    var RIPPLE_LIFE = 1600, RIPPLE_BAND = 40;
    var WAVE = 3;
    var FAR = -2000;

    var animate = motionOK();
    var fine = pointerFine();
    var W = 0, H = 0, dpr = 1;
    var mx = FAR, my = FAR, sx = FAR, sy = FAR;
    var ripples = [];
    var raf = 0, inView = true, visible = true, idleDrawn = false;

    function size() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = hero.clientWidth;
      H = hero.clientHeight;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      idleDrawn = false;
      draw(performance.now());
    }

    function draw(now) {
      ctx.clearRect(0, 0, W, H);
      var reach = animate ? REACH : 0;
      var live = ripples.length;
      for (var y = GAP / 2; y < H; y += GAP) {
        for (var x = GAP / 2; x < W; x += GAP) {
          var ox = 0, oy = 0, a = ALPHA, s = RADIUS;
          if (animate && !fine) {
            oy = WAVE * Math.sin(x * 0.018 + now * 0.0012);
            ox = WAVE * Math.cos(y * 0.018 + now * 0.0012);
          }
          var dx = x - sx, dy = y - sy, d = Math.sqrt(dx * dx + dy * dy);
          if (d < reach) {
            var f = 1 - d / reach; f = f * f;
            ox += dx / (d || 1) * f * PUSH;
            oy += dy / (d || 1) * f * PUSH;
            a += f * EXTRA_ALPHA;
            s += f * EXTRA_RADIUS;
          }
          for (var k = 0; k < live; k++) {
            var rp = ripples[k];
            var age = (now - rp.t) / RIPPLE_LIFE;
            var rad = age * Math.max(W, H) * 0.9;
            var rx = x - rp.x, ry = y - rp.y;
            var rd = Math.sqrt(rx * rx + ry * ry);
            var band = Math.abs(rd - rad);
            if (band < RIPPLE_BAND) {
              var g = (1 - band / RIPPLE_BAND) * (1 - age);
              a += g * 0.9;
              s += g * 1.8;
              ox += rx / (rd || 1) * g * 8;
              oy += ry / (rd || 1) * g * 8;
            }
          }
          ctx.fillStyle = 'rgba(240,160,106,' + Math.min(a, 1) + ')';
          ctx.beginPath();
          ctx.arc(x + ox, y + oy, s, 0, 6.283);
          ctx.fill();
        }
      }
    }

    function frame(now) {
      raf = requestAnimationFrame(frame);
      if (mx > FAR / 2) { sx += (mx - sx) * SMOOTH; sy += (my - sy) * SMOOTH; }
      else { sx += (FAR - sx) * 0.02; sy += (FAR - sy) * 0.02; }
      ripples = ripples.filter(function (r) { return now - r.t < RIPPLE_LIFE; });
      var idle = fine && mx <= FAR / 2 && sx < -500 && sy < -500 && !ripples.length;
      if (idle && idleDrawn) return;
      draw(now);
      idleDrawn = idle;
    }

    function sync() {
      var run = inView && visible;
      hero.dataset.fx = run ? 'running' : 'paused';
      if (run && !raf) raf = requestAnimationFrame(frame);
      else if (!run && raf) { cancelAnimationFrame(raf); raf = 0; }
    }

    size();

    if (window.ResizeObserver) new ResizeObserver(size).observe(hero);
    else window.addEventListener('resize', size);

    if (!animate) {
      hero.dataset.fx = 'static';
      return;
    }

    function local(e) {
      var r = hero.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    }
    hero.addEventListener('pointermove', function (e) {
      var p = local(e);
      mx = p.x; my = p.y;
      if (sx < FAR / 2) { sx = mx; sy = my; }
    });
    hero.addEventListener('pointerleave', function () { mx = my = FAR; });
    hero.addEventListener('pointerdown', function (e) {
      var p = local(e);
      ripples.push({ x: p.x, y: p.y, t: performance.now() });
    });

    document.addEventListener('visibilitychange', function () {
      visible = document.visibilityState === 'visible';
      sync();
    });
    if (window.IntersectionObserver) {
      new IntersectionObserver(function (entries) {
        inView = entries[entries.length - 1].isIntersecting;
        sync();
      }).observe(hero);
    }
    sync();
  }

  /* ---- Decode and typing on text ------------------------------------------
     The real text nodes stay where they are (made transparent by CSS while
     .fx-decoding is set). All motion lives in an aria-hidden overlay, so the
     accessible name and the layout never change. */
  var GLYPHS = '!<>-_\\/[]{}=+*^?#01';
  var NBSP = ' ';

  function esc(s) {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
  function glyph() { return GLYPHS.charAt(Math.floor(Math.random() * GLYPHS.length)); }
  /* The real character keeps its width in the layer (so wrapping can never
     differ from the real text); the glyph is painted over it from data-g. */
  function gSpan(ch, faint) {
    return '<span class="fx-g"' + (faint ? ' style="opacity:.25"' : '') + ' data-g="' + esc(glyph()).replace(/"/g, '&quot;') + '">' + esc(ch) + '</span>';
  }
  function isGap(c) { return c === ' ' || c === NBSP; }

  /* Snapshot of el's children: [{tag, cls, text}], tag === null for text nodes. */
  function snapshot(el) {
    var parts = [];
    for (var n = el.firstChild; n; n = n.nextSibling) {
      if (n.nodeType === 3) parts.push({ tag: null, cls: '', text: n.nodeValue });
      else if (n.nodeType === 1) parts.push({ tag: n.tagName.toLowerCase(), cls: n.className || '', text: n.textContent });
    }
    return parts;
  }

  /* Layer markup; pick(char, index) returns the HTML for one character. */
  function layerHTML(parts, pick) {
    var html = '', i = 0;
    for (var p = 0; p < parts.length; p++) {
      var part = parts[p], inner = '';
      for (var c = 0; c < part.text.length; c++) inner += pick(part.text.charAt(c), i++);
      var tag = part.tag || 'span';
      var cls = part.tag ? part.cls : 'fx-t';
      html += '<' + tag + (cls ? ' class="' + esc(cls) + '"' : '') + '>' + inner + '</' + tag + '>';
    }
    return html;
  }

  function mount(el) {
    var layer = document.createElement('span');
    layer.className = 'fx-layer';
    layer.setAttribute('aria-hidden', 'true');
    el.classList.add('fx-decoding');
    el.appendChild(layer);
    return layer;
  }
  function unmount(el, layer) {
    if (layer.parentNode) layer.parentNode.removeChild(layer);
    el.classList.remove('fx-decoding');
  }

  function decode(el, ms) {
    if (!el || el.classList.contains('fx-decoding')) return;
    var layer = null;
    try {
      var parts = snapshot(el);
      var seeds = [], total = 0;
      for (var p = 0; p < parts.length; p++) total += parts[p].text.length;
      for (var s = 0; s < total; s++) seeds.push(Math.random() * 0.7);
      layer = mount(el);
      layer.innerHTML = layerHTML(parts, function (ch) {
        return isGap(ch) ? ch : gSpan(ch, true);
      });
      var t0 = 0, last = -1000;
      var step = function (now) {
        try {
        if (!t0) t0 = now;
        var prog = (now - t0) / ms;
        if (prog >= 1) { unmount(el, layer); return; }
        if (now - last >= 45) {
          last = now;
          layer.innerHTML = layerHTML(parts, function (ch, i) {
            if (isGap(ch)) return ch === NBSP ? NBSP : ' ';
            if (prog >= seeds[i] + 0.3) return esc(ch);
            if (prog < seeds[i]) return gSpan(ch, true);
            return gSpan(ch, false);
          });
        }
        requestAnimationFrame(step);
        } catch (e) { unmount(el, layer); }
      };
      requestAnimationFrame(step);
    } catch (e) {
      if (layer) unmount(el, layer); else el.classList.remove('fx-decoding');
    }
  }

  function typeOut(el, startMs, perCharMs) {
    if (!el || el.classList.contains('fx-decoding')) return;
    var layer = null;
    try {
      var parts = snapshot(el);
      var total = 0;
      for (var p = 0; p < parts.length; p++) total += parts[p].text.length;
      layer = mount(el);
      var caret = '<span class="fx-caret"></span>';
      var t0 = 0, shown = -1;
      var step = function (now) {
        try {
        if (!t0) t0 = now;
        var n = Math.floor((now - t0 - startMs) / perCharMs);
        n = Math.max(0, Math.min(total, n));
        if (n >= total && now - t0 - startMs >= total * perCharMs) { unmount(el, layer); return; }
        if (n !== shown) {
          shown = n;
          var html = '', left = n;
          for (var q = 0; q < parts.length && left > 0; q++) {
            var take = Math.min(left, parts[q].text.length);
            html += layerHTML([{ tag: parts[q].tag, cls: parts[q].cls, text: parts[q].text.slice(0, take) }], function (ch) { return esc(ch); });
            left -= take;
          }
          layer.innerHTML = html + caret;
        }
        requestAnimationFrame(step);
        } catch (e) { unmount(el, layer); }
      };
      layer.innerHTML = caret;
      requestAnimationFrame(step);
    } catch (e) {
      if (layer) unmount(el, layer); else el.classList.remove('fx-decoding');
    }
  }

  /* Start once the webfonts the hero text uses are in, so a late font swap can
     never move the (visible) overlay. Forcing layout makes the browser request them. */
  function whenFonts(cb) {
    var done = false;
    function go() { if (!done) { done = true; cb(); } }
    if (!(document.fonts && document.fonts.ready)) { go(); return; }
    void document.body.offsetHeight;
    document.fonts.ready.then(go, go);
    setTimeout(go, 1000);
  }

  function text(hero) {
    var title = document.getElementById('hero-title');
    var kicker = hero.querySelector('.kicker');
    var role = hero.querySelector('.role');
    decode(title, 1300);
    decode(kicker, 900);
    typeOut(role, 900, 30);
    if (title && pointerFine()) title.addEventListener('pointerenter', function () { decode(title, 1300); });
  }

  function labels() {
    var list = document.querySelectorAll('.section .label');
    if (!list.length || !window.IntersectionObserver) return;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        io.unobserve(e.target);
        e.target.setAttribute('data-fx-done', '');
        decode(e.target, 600);
      });
    }, { threshold: 0.6 });
    for (var i = 0; i < list.length; i++) io.observe(list[i]);
  }

  /* Portrait is never hidden: the scanline (CSS) only sweeps over it. */
  function scan() {
    var pic = document.querySelector('.hero-portrait');
    if (pic) pic.classList.add('fx-scan');
  }

  /* Card media wipe. Like site.js's reveal, a fast jump can pass a card
     without it ever intersecting, so anything above the viewport is settled
     by a scroll sweep. */
  function cards() {
    var list = document.querySelectorAll('.project');
    var pending = [], hosts = [];
    for (var i = 0; i < list.length; i++) {
      var media = list[i].querySelector('.project-media');
      if (media) { pending.push(media); hosts.push(list[i]); }
      var h3 = list[i].querySelector('h3');
      if (h3 && pointerFine()) list[i].addEventListener('pointerenter', (function (t) {
        return function () { decode(t, 500); };
      })(h3));
    }
    if (!pending.length) return;
    var io = null;
    function show(el) {
      var k = pending.indexOf(el);
      if (k < 0) return;
      el.classList.add('fx-in');
      if (io) io.unobserve(hosts[k]);
      pending.splice(k, 1);
      hosts.splice(k, 1);
    }
    if (!window.IntersectionObserver) { pending.slice().forEach(show); return; }
    /* A clipped element reports no intersection, so the unclipped card is observed. */
    io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        var k = hosts.indexOf(e.target);
        if (k > -1) show(pending[k]);
      });
    }, { threshold: 0.2 });
    hosts.forEach(function (el) { io.observe(el); });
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
    onScroll();
  }

  /* ---- Boot -------------------------------------------------------------- */
  var hero = document.querySelector('section.hero');
  if (hero) field(hero);
  if (motionOK()) {
    if (hero) whenFonts(function () { text(hero); });
    labels();
    scan();
    cards();
  }
})();
