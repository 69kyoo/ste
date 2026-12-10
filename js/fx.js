(function () {
  'use strict';

  /* ---- Capability checks ------------------------------------------------ */
  function query(q) {
    try { return !!(window.matchMedia && window.matchMedia(q).matches); } catch (e) { return false; }
  }
  /* The footer switch (js/live.js) stores motion=off; that counts as reduced motion. */
  function calm() { try { return localStorage.getItem('motion') === 'off'; } catch (e) { return false; } }
  function motionOK() { return query('(prefers-reduced-motion: no-preference)') && !calm(); }
  function pointerFine() { return query('(hover: hover) and (pointer: fine)'); }
  function forcedColors() { return query('(forced-colors: active)'); }

  var root = document.documentElement;
  if (motionOK()) root.classList.add('fx');
  function fxOn() { return root.classList.contains('fx'); }
  /* Reduced motion switched on while the page is open: stop everything. */
  try {
    var rm = window.matchMedia('(prefers-reduced-motion: reduce)');
    var stop = function () {
      if (!rm.matches) return;
      root.classList.remove('fx', 'boot');
      document.dispatchEvent(new Event('ra:motion'));
      document.dispatchEvent(new Event('ra:booted'));
    };
    if (rm.addEventListener) rm.addEventListener('change', stop); else if (rm.addListener) rm.addListener(stop);
  } catch (e) { /* old engine: nothing to watch */ }
  /* While the boot screen (js/live.js) covers the page, the intro waits for it. */
  function afterBoot(cb) {
    if (!root.classList.contains('boot')) { cb(); return; }
    var done = false;
    function go() { if (!done) { done = true; cb(); } }
    document.addEventListener('ra:booted', go);
    setTimeout(go, 3000);
  }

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
    
    var animate = motionOK();
    var fine = pointerFine();
    var W = 0, H = 0, dpr = 1;
    var mx = 0, my = 0, sx = 0, sy = 0, inside = false, strength = 0;
    var ripples = [];
    var raf = 0, inView = true, visible = true, idleDrawn = false;
    var STRENGTH_EASE = 0.1;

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

    /* Dots with the base alpha and radius share one path and one fill; only
       pushed or rippled dots (a small minority) are painted one by one. */
    function draw(now) {
      ctx.clearRect(0, 0, W, H);
      var reach = animate && strength > 0 ? REACH : 0;
      var live = ripples.length;
      var special = [];
      ctx.beginPath();
      for (var y = GAP / 2; y < H; y += GAP) {
        for (var x = GAP / 2; x < W; x += GAP) {
          var ox = 0, oy = 0, a = ALPHA, s = RADIUS, touched = false;
          if (animate && !fine) {
            oy = WAVE * Math.sin(x * 0.018 + now * 0.0012);
            ox = WAVE * Math.cos(y * 0.018 + now * 0.0012);
          }
          var dx = x - sx, dy = y - sy, d = Math.sqrt(dx * dx + dy * dy);
          if (d < reach) {
            var f = 1 - d / reach; f = f * f * strength;
            ox += dx / (d || 1) * f * PUSH;
            oy += dy / (d || 1) * f * PUSH;
            a += f * EXTRA_ALPHA;
            s += f * EXTRA_RADIUS;
            touched = true;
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
              touched = true;
            }
          }
          if (touched) special.push(x + ox, y + oy, s, a);
          else { ctx.moveTo(x + ox + s, y + oy); ctx.arc(x + ox, y + oy, s, 0, 6.283); }
        }
      }
      ctx.fillStyle = 'rgba(240,160,106,' + ALPHA + ')';
      ctx.fill();
      for (var i = 0; i < special.length; i += 4) {
        ctx.fillStyle = 'rgba(240,160,106,' + Math.min(special[i + 3], 1) + ')';
        ctx.beginPath();
        ctx.arc(special[i], special[i + 1], special[i + 2], 0, 6.283);
        ctx.fill();
      }
    }

    function frame(now) {
      raf = requestAnimationFrame(frame);
      if (inside) { sx += (mx - sx) * SMOOTH; sy += (my - sy) * SMOOTH; }
      strength += ((inside ? 1 : 0) - strength) * STRENGTH_EASE;
      if (!inside && strength < 0.004) strength = 0;
      ripples = ripples.filter(function (r) { return now - r.t < RIPPLE_LIFE; });
      var idle = fine && !inside && strength === 0 && !ripples.length;
      if (idle && idleDrawn) return;
      draw(now);
      idleDrawn = idle;
    }

    function sync() {
      var run = inView && visible && document.documentElement.classList.contains('fx');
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
      if (!inside) {
        inside = true;
        if (strength < 0.3) { sx = mx; sy = my; }
      }
    });
    hero.addEventListener('pointerleave', function () { inside = false; });
    hero.addEventListener('pointerdown', function (e) {
      var p = local(e);
      ripples.push({ x: p.x, y: p.y, t: performance.now() });
    });

    document.addEventListener('ra:motion', sync);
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
    layer.setAttribute('translate', 'no');
    el.classList.add('fx-decoding');
    el.appendChild(layer);
    return layer;
  }
  function unmount(el, layer) {
    if (layer.parentNode) layer.parentNode.removeChild(layer);
    el.classList.remove('fx-decoding');
  }

  function decode(el, ms) {
    if (!el || !fxOn() || forcedColors() || el.classList.contains('fx-decoding')) return;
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
    if (!el || !fxOn() || forcedColors() || el.classList.contains('fx-decoding')) return;
    var layer = null;
    try {
      var parts = snapshot(el);
      var total = 0;
      for (var p = 0; p < parts.length; p++) total += parts[p].text.length;
      layer = mount(el);
      var caret = '<span class="fx-caret"></span>';
      var t0 = 0, shown = -1;
      /* The layer always holds the whole string, so it wraps exactly like the
         real text; what is not typed yet is only painted transparent. */
      var render = function (n) {
        var typed = [], rest = [], left = n;
        for (var q = 0; q < parts.length; q++) {
          var take = Math.min(left, parts[q].text.length);
          left -= take;
          if (take) typed.push({ tag: parts[q].tag, cls: parts[q].cls, text: parts[q].text.slice(0, take) });
          if (take < parts[q].text.length) rest.push({ tag: parts[q].tag, cls: parts[q].cls, text: parts[q].text.slice(take) });
        }
        var plain = function (ch) { return esc(ch); };
        layer.innerHTML = layerHTML(typed, plain) + caret + '<span class="fx-rest">' + layerHTML(rest, plain) + '</span>';
      };
      var step = function (now) {
        try {
        if (!t0) t0 = now;
        var n = Math.floor((now - t0 - startMs) / perCharMs);
        n = Math.max(0, Math.min(total, n));
        if (n >= total && now - t0 - startMs >= total * perCharMs) { unmount(el, layer); return; }
        if (n !== shown) {
          shown = n;
          render(n);
        }
        requestAnimationFrame(step);
        } catch (e) { unmount(el, layer); }
      };
      render(0);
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
    /* now: settle without the wipe (cards that were already on screen). */
    function show(el, now) {
      var k = pending.indexOf(el);
      if (k < 0) return;
      el.classList.add('fx-in');
      if (now) el.classList.add('fx-now');
      if (io) io.unobserve(hosts[k]);
      pending.splice(k, 1);
      hosts.splice(k, 1);
    }
    if (!window.IntersectionObserver) { pending.slice().forEach(function (el) { show(el, true); }); return; }
    /* A clipped element reports no intersection, so the unclipped card is observed. */
    /* Until the page has loaded (and a deep link or restored scroll position
       has been applied), whatever is on screen was there from the start. */
    var settled = document.readyState === 'complete';
    var vh = window.innerHeight || document.documentElement.clientHeight;
    function onScreenNow() {
      hosts.slice().forEach(function (host) {
        var r = host.getBoundingClientRect();
        var seen = Math.min(r.bottom, vh) - Math.max(r.top, 0);
        if (r.height > 0 && seen >= r.height * 0.2) show(pending[hosts.indexOf(host)], true);
      });
    }
    /* Checked by geometry too, so a slow observer callback cannot turn a
       restored position into a wipe. */
    if (!settled) window.addEventListener('load', function () { setTimeout(function () { onScreenNow(); settled = true; }, 150); });
    io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        var k = hosts.indexOf(e.target);
        if (k > -1) show(pending[k], !settled);
      });
    }, { threshold: 0.2 });
    /* Cards that are already on screen now (deep link, restored scroll) just appear. */
    onScreenNow();
    hosts.forEach(function (el) { io.observe(el); });
    var queued = false;
    function sweep() {
      queued = false;
      pending.slice().forEach(function (el) {
        if (el.getBoundingClientRect().bottom < 0) show(el, true);
      });
      if (!pending.length) window.removeEventListener('scroll', onScroll);
    }
    function onScroll() {
      if (!queued) { queued = true; requestAnimationFrame(sweep); }
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  /* ---- Boot --------------------------------------------------------------
     Every step is isolated: whatever throws, the page stays usable. The card
     media is clipped by CSS until cards() wires it, so a failure there opens
     every card at once. */
  function openCards() {
    var media = document.querySelectorAll('.project-media');
    for (var i = 0; i < media.length; i++) media[i].classList.add('fx-in', 'fx-now');
  }
  function safely(fn, onFail) {
    try { fn(); } catch (e) { if (onFail) try { onFail(); } catch (e2) {} }
  }
  window.raFx = { decode: decode, motionOK: motionOK, pointerFine: pointerFine };
  var hero = document.querySelector('section.hero');
  if (hero) safely(function () { field(hero); });
  if (motionOK()) {
    if (hero) safely(function () { afterBoot(function () { whenFonts(function () { safely(function () { text(hero); }); }); }); });
    safely(labels);
    afterBoot(function () { safely(scan); });
    safely(cards, openCards);
  }
})();
