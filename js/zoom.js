/* The page has no end: below the footer every scroll step zooms further out.
   This page -> a screen in a room -> Debrecen -> Earth -> ... -> the multiverse,
   which turns out to be one dot of the dot grid on this very page, and so on.
   Everything is drawn on one canvas, driven by the scroll position. The section
   is built here, so without JavaScript or motion the page ends at the footer. */
(function () {
  'use strict';
  var root = document.documentElement;
  var foot = document.querySelector('.site-footer');
  if (!foot || !root.classList.contains('fx')) return;
  var EN = root.lang === 'en';
  var TAU = Math.PI * 2;

  /* ---- Markup ------------------------------------------------------------ */
  var zoom = document.createElement('section');
  zoom.className = 'zoom';
  zoom.setAttribute('aria-label', EN ? 'Endless zoom-out' : 'Végtelen kizoomolás');
  zoom.innerHTML = '<div class="zoom-stage"><canvas class="zoom-canvas" aria-hidden="true"></canvas>' +
    '<div class="zoom-ui"><div class="zoom-cap"><p class="zoom-name"></p><p class="zoom-scale"></p></div>' +
    '<a class="btn btn-ghost zoom-back" href="#contact">' + (EN ? 'Back to Earth' : 'Vissza a Földre') +
    ' <span class="arrow" aria-hidden="true">↑</span></a></div></div>';
  var stage = zoom.firstChild, canvas = stage.firstChild;
  var nameEl = zoom.querySelector('.zoom-name'), scaleEl = zoom.querySelector('.zoom-scale');
  var g = canvas.getContext && canvas.getContext('2d');
  if (!g) return;
  foot.parentNode.insertBefore(zoom, foot.nextSibling);
  /* the styles are missing or from an older version: end the page at the footer */
  if (getComputedStyle(stage).position !== 'sticky') { foot.parentNode.removeChild(zoom); return; }

  /* ---- Helpers ------------------------------------------------------------ */
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function smooth(a, b, v) { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); }
  function random(seed) { /* mulberry32: the same sky on every visit */
    return function () {
      seed = (seed + 0x6D2B79F5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  var BG = '#0c0c0d', WARM = '240,160,106', PALE = '242,239,233';
  function rgba(c, a) { return 'rgba(' + c + ',' + a + ')'; }

  var W = 1, H = 1, U = 1, dpr = 1; /* U: half of the shorter side */

  /* The transform of the scene being drawn: scene px -> screen px */
  var X = 0, Y = 0, K = 1, A = 1;
  function alpha(a) { g.globalAlpha = clamp(a * A, 0, 1); }
  function local() { g.setTransform(dpr * K, 0, 0, dpr * K, dpr * X, dpr * Y); }
  function screen() { g.setTransform(dpr, 0, 0, dpr, 0, 0); }

  /* Points [x, y, size, tone]: tone 0..1 is brightness, above 1 is warm.
     Their size on screen barely grows with the zoom, so they stay crisp. */
  function points(list, unit, a, grow) {
    screen();
    var k = Math.pow(K, grow == null ? 0.35 : grow), last = -1;
    for (var i = 0; i < list.length; i += 4) {
      var x = X + list[i] * unit * K, y = Y + list[i + 1] * unit * K;
      if (x < -4 || y < -4 || x > W + 4 || y > H + 4) continue;
      var s = Math.max(0.6, list[i + 2] * k), t = list[i + 3];
      if (t !== last) {
        last = t;
        g.fillStyle = t > 1 ? rgba(WARM, 1) : rgba(PALE, 1);
        alpha(a * (t > 1 ? t - 1 : t));
      }
      g.fillRect(x - s / 2, y - s / 2, s, s);
    }
  }
  /* same tones together: far fewer canvas state changes */
  function sorted(list) {
    var rows = [];
    for (var i = 0; i < list.length; i += 4) rows.push([list[i], list[i + 1], list[i + 2], Math.round(list[i + 3] * 10) / 10]);
    rows.sort(function (a, b) { return a[3] - b[3]; });
    return [].concat.apply([], rows);
  }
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

  /* ---- Scene: this page, copied from the live hero and header ------------- */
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
        if (!/\S/.test(n.nodeValue) || p.closest('.visually-hidden, .fx-layer, svg')) continue;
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
  function drawPage() {
    if (!shot) return;
    g.save();
    local();
    g.translate(-W / 2, -H / 2);
    alpha(1);
    g.beginPath(); g.rect(0, 0, W, H); g.clip();
    g.fillStyle = BG; g.fillRect(0, 0, W, H);
    glow(W * 0.78, H * 0.55, Math.min(W * 1.1, 1100) / 2, WARM, 0.13);
    /* only the dots that are on the screen */
    var x0 = Math.max(1, Math.floor((-X / K + W / 2) / GAP)), x1 = Math.min(W / GAP, ((W - X) / K + W / 2) / GAP + 1);
    var y0 = Math.max(1, Math.floor((-Y / K + H / 2) / GAP)), y1 = Math.min(H / GAP, ((H - Y) / K + H / 2) / GAP + 1);
    g.fillStyle = rgba(PALE, 0.13);
    if (K > 0.25) for (var y = y0; y < y1; y++) for (var x = x0; x < x1; x++) g.fillRect(x * GAP - 0.9, y * GAP - 0.9, 1.8, 1.8);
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
    /* the one dot that matters */
    var dx = dotAt[0] + W / 2, dy = dotAt[1] + H / 2;
    glow(dx, dy, 14, WARM, 0.5);
    g.fillStyle = rgba(WARM, 1); disc(dx, dy, 1.7);
    g.restore();
  }

  /* ---- Scene: the screen in a room ---------------------------------------- */
  function drawRoom() {
    var f = SC[1].focus, k = 1 / SC[0].R, w = W * k, h = H * k, x = f[0] - w / 2, y = f[1] - h / 2;
    var b = Math.max(5, U * 0.022), desk = y + h + b + U * 0.17;
    g.save();
    local(); alpha(1);
    g.beginPath(); g.rect(-W / 2, -H / 2, W, H); g.clip();
    g.fillStyle = '#131110'; g.fillRect(-W / 2, -H / 2, W, H);
    glow(f[0], f[1], U * 1.7, WARM, 0.2);
    /* framed print and shelf on the wall */
    g.strokeStyle = rgba(PALE, 0.13); g.lineWidth = 2;
    var sx = f[0] + w / 2 + U * 0.2;
    g.fillStyle = '#1d1916';
    g.fillRect(sx, -U * 0.42, U * 0.75, U * 0.025);
    [0.05, 0.1, 0.17, 0.22, 0.3, 0.35].forEach(function (p, i) {
      var bh = U * (0.15 + (i * 7 % 5) * 0.018);
      g.fillStyle = i === 2 ? rgba(WARM, 0.55) : ['#2b2622', '#38312b', '#241f1c'][i % 3];
      g.fillRect(sx + U * p, -U * 0.42 - bh, U * 0.04, bh);
    });
    var px = f[0] - w / 2 - U * 0.5;
    g.strokeRect(px, -U * 0.62, U * 0.28, U * 0.38);
    g.fillStyle = rgba(WARM, 0.5); g.font = 'italic 400 ' + U * 0.13 + 'px "Instrument Serif", Georgia, serif';
    g.textAlign = 'center'; g.fillText('RA', px + U * 0.14, -U * 0.39); g.textAlign = 'start';
    /* desk */
    g.fillStyle = '#1c1714'; g.fillRect(-W / 2, desk, W, H);
    g.fillStyle = rgba(WARM, 0.22); g.fillRect(-W / 2, desk, W, 1.5);
    glow(f[0], desk + U * 0.06, U * 0.8, WARM, 0.13);
    /* stand, bezel, keyboard, mug */
    g.fillStyle = '#26221f'; g.fillRect(f[0] - U * 0.045, y + h, U * 0.09, desk - y - h + U * 0.02);
    box(f[0] - U * 0.2, desk - U * 0.005, U * 0.4, U * 0.03, U * 0.012); g.fill();
    box(x - b, y - b, w + 2 * b, h + 2 * b, b * 1.2); g.fillStyle = '#2b2724'; g.fill();
    g.strokeStyle = rgba(PALE, 0.16); g.lineWidth = 1; g.stroke();
    g.fillStyle = BG; g.fillRect(x, y, w, h);
    box(f[0] - U * 0.27, desk + U * 0.12, U * 0.54, U * 0.1, U * 0.015); g.fillStyle = '#2b2622'; g.fill();
    g.fillStyle = '#3a332d';
    for (var r = 0; r < 3; r++) for (var c = 0; c < 14; c++) g.fillRect(f[0] - U * 0.252 + c * U * 0.0365, desk + U * (0.133 + r * 0.027), U * 0.029, U * 0.02);
    var mx = f[0] + Math.min(w / 2 + U * 0.12, W / 2 - U * 0.22), my = desk + U * 0.02;
    g.strokeStyle = '#8d5a38'; g.lineWidth = U * 0.014; g.beginPath(); g.arc(mx + U * 0.1, my + U * 0.045, U * 0.03, 0, TAU); g.stroke();
    box(mx, my, U * 0.1, U * 0.11, U * 0.014); g.fillStyle = '#b87648'; g.fill();
    g.restore();
  }

  /* ---- Scene: Debrecen at night ------------------------------------------- */
  var city = (function () {
    var r = random(4), stars = [], far = [], x;
    for (var i = 0; i < 260; i++) stars.push((r() - 0.5) * 9, -r() * 3.2 + 0.1, 0.8 + r() * 1.2, 0.2 + r() * 0.6);
    for (x = -5; x < 5; x += 0.16 + r() * 0.2) {
      var b = { x: x, w: 0.16 + r() * 0.16, h: 0.16 + r() * 0.34, lit: [] };
      for (var k = 0; k < 9; k++) if (r() < 0.4) b.lit.push([0.15 + (k % 3) * 0.28, 0.12 + Math.floor(k / 3) * 0.24]);
      far.push(b);
    }
    var lit = [];
    for (i = 0; i < 60; i++) lit.push(r());
    return { stars: sorted(stars), far: far, lit: lit };
  })();
  function drawCity(t) {
    points(city.stars, U, 0.9);
    g.save(); local(); alpha(1);
    var G = U * 0.52; /* street level */
    glow(0, G, U * 2.6, WARM, 0.13);
    city.far.forEach(function (b) {
      g.fillStyle = '#151314'; g.fillRect(b.x * U, G - b.h * U, b.w * U, b.h * U);
      g.fillStyle = rgba(WARM, 0.32);
      b.lit.forEach(function (l) { g.fillRect((b.x + l[0] * b.w) * U, G - b.h * U * (1 - l[1]), U * 0.018, U * 0.022); });
    });
    /* the Great Church: two towers, a pediment on tall pilasters */
    var cx = -0.5 * U, u = U;
    glow(cx, G - u * 0.3, u * 0.75, WARM, 0.2);
    g.fillStyle = '#4a3a2e';
    g.fillRect(cx - u * 0.36, G - u * 0.4, u * 0.72, u * 0.4);
    [-1, 1].forEach(function (s) {
      var tx = cx + s * u * 0.29;
      g.fillStyle = '#574434'; g.fillRect(tx - u * 0.085, G - u * 0.66, u * 0.17, u * 0.66);
      g.fillStyle = '#6b523d'; g.fillRect(tx - u * 0.098, G - u * 0.42, u * 0.196, u * 0.018); g.fillRect(tx - u * 0.098, G - u * 0.67, u * 0.196, u * 0.018);
      g.fillStyle = '#2f3b36';
      g.beginPath(); g.moveTo(tx - u * 0.088, G - u * 0.67);
      g.bezierCurveTo(tx - u * 0.1, G - u * 0.77, tx - u * 0.035, G - u * 0.78, tx - u * 0.03, G - u * 0.82);
      g.lineTo(tx + u * 0.03, G - u * 0.82);
      g.bezierCurveTo(tx + u * 0.035, G - u * 0.78, tx + u * 0.1, G - u * 0.77, tx + u * 0.088, G - u * 0.67);
      g.closePath(); g.fill();
      g.fillRect(tx - u * 0.022, G - u * 0.87, u * 0.044, u * 0.05); g.fillRect(tx - u * 0.004, G - u * 0.96, u * 0.008, u * 0.1);
      g.fillStyle = '#1a1614';
      box(tx - u * 0.03, G - u * 0.6, u * 0.06, u * 0.12, u * 0.03); g.fill();
      box(tx - u * 0.03, G - u * 0.33, u * 0.06, u * 0.14, u * 0.004); g.fill();
      g.fillStyle = rgba(PALE, 0.85); disc(tx, G - u * 0.445, u * 0.021);
    });
    g.fillStyle = '#6b523d';
    g.beginPath(); g.moveTo(cx - u * 0.21, G - u * 0.42); g.lineTo(cx, G - u * 0.53); g.lineTo(cx + u * 0.21, G - u * 0.42); g.closePath(); g.fill();
    for (var c = -2; c <= 2; c++) { if (c) g.fillRect(cx + c * u * 0.075 - u * 0.012, G - u * 0.42, u * 0.024, u * 0.42); }
    g.fillStyle = '#1a1614'; box(cx - u * 0.04, G - u * 0.17, u * 0.08, u * 0.17, u * 0.04); g.fill();
    /* our block of flats: one window is this room */
    var f = SC[2].focus, w = W / SC[1].R, h = H / SC[1].R, gx = Math.max(w * 1.7, U * 0.12), gy = Math.max(h * 1.6, U * 0.12);
    var bx = f[0] - gx * 2.5, top = f[1] - gy * 1.75;
    g.fillStyle = '#1f1b19'; g.fillRect(bx, top, gx * 5, G - top);
    g.fillStyle = rgba(PALE, 0.09); g.fillRect(bx, top, gx * 5, 1.5);
    for (var row = 0, n = 0; top + gy * (row + 1.2) < G; row++) for (var col = 0; col < 5; col++, n++) {
      var wx = f[0] + (col - 2) * gx - w / 2, wy = f[1] + (row - 1) * gy - h / 2;
      if (row === 1 && col === 2) { g.fillStyle = rgba(WARM, 0.75); g.fillRect(wx - 1.5, wy - 1.5, w + 3, h + 3); continue; }
      var on = city.lit[n % 60] < 0.36;
      g.fillStyle = on ? rgba('255,205,150', 0.3 + city.lit[(n + 7) % 60] * 0.35) : '#121011';
      g.fillRect(wx, wy, w, h);
    }
    glow(f[0], f[1], U * 0.3, WARM, 0.3);
    /* street and tram 1 */
    g.fillStyle = '#100f0f'; g.fillRect(-U * 5, G, U * 10, U * 4);
    g.fillStyle = rgba(WARM, 0.25); g.fillRect(-U * 5, G, U * 10, 1.5);
    var tx = ((t * 0.00006) % 1) * U * 5 - U * 2.5;
    box(tx, G - U * 0.075, U * 0.42, U * 0.08, U * 0.02); g.fillStyle = '#c9803f'; g.fill();
    g.fillStyle = '#ffe3bd';
    for (c = 0; c < 6; c++) g.fillRect(tx + U * (0.025 + c * 0.064), G - U * 0.06, U * 0.048, U * 0.03);
    g.restore();
  }

  /* ---- Scene: Earth as a dot matrix ---------------------------------------- */
  /* land on a 2-degree grid, one bit per cell, from Natural Earth (public domain) */
  var LAND = 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAf4AP/gAAAAAAAAAAAAAAAAAAAAAAAX/z///+AAAAAAAABAAAAAAAAAAAAAYd8P///wAA+AAAAAA8AAAAAAAAAAAwAnw////4AAIAAAAAAGAAAAAAAAAAADivwAf//wAAAAADAAf/wAHYAAAAAADoi3sAP//gAAAAAMAD///sAAAAgBgACfwz/AD/+gAAA4AEHf///+/8gBAP/7/nJdjwD/+AAAH/AA7f///////f4P//////h8H/gAAAf/6//f////////Mf/////9H4D8AeAA+ev///////////AP/////4A0B4AAAD5/////////////Af3////gHgA4AAAH5///////////LwAHgH///gHkAAAAAH4/////////+CIAABAB///4D+AAAAGCx/////////4A8AAIAAf///n/gAAAOCD/////////wA4AAAAAf///n/wAAAbP///////////AgAAAAAP/////wAAADf//////////9AAAAAAAF////0YAAAB///////////9AAAAAAAD////8EAAAB///////////5AAAAAAAD////2AAAAB/f5fP//////wAAAAAAAD////gAAAAfxnwPP//////jAAAAAAAD////AAAAAPCb3/n/////+CAAAAAAAD///8AAAAAfALf/n////+ECAAAAAAAB///8AAAAAGHQP/n/////mMAAAAAAAA///8AAAAAH+Ai///////E8AAAAAAAAf//wAAAAAP/AA///////BgAAAAAAAAP//gAAAAAf/73///////gAAAAAAAAAD/AQAAAAAf////f/////gAAAAAAAAAF+AQAAAAB///+/n/////AAAAAAAAAAC+AAAAAAB///+f0H////AAAAAAAAAAAeAwAAAAD////f/B///8gAAAAAAAAAAeGEAAAAH////v+B/z/AAAAAAAAAAAAPMAgAAAD////n+A/B+gAAAAAAAAAAAD8AAAAAD////n4AeB/AgAAAAAAAAAAAPAAAAAH////3gAcAfAgAAAAAAAAAAADAAAAAD////6AAcAfggAAAAAAAAAAABDwAAAD////8wAMATAIAAAAAAAAAAAAr/AAAB/////gAKASAAAAAAAAAAAAAAH/gAAA/////gACAAAIAAAAAAAAAAAAH/8AAAaH///AAAAsGAAAAAAAAAAAAAH/+AAAAB//+AAAAUOAAAAAAAAAAAAAP/+AAAAB//8AAAAYegAAAAAAAAAAAAP//gAAAD//4AAAAMeBgAAAAAAAAAAAP//8AAAB//wAAAAGdiuAAAAAAAAAAAf///AAAA//wAAAACAQHgAAAAAAAAAAP///gAAA//wAAAABwAHwgAAAAAAAAAH///AAAA//wAAAAACIDQIAAAAAAAAAH//+AAAAf/wAAAAAAAAAAAAAAAAAAAD//+AAAA//wgAAAAABxAAAAAAAAAAAD//+AAAA//wgAAAAAPxgBAAAAAAAAAA//8AAAA//jgAAAAAf5gAAAAAAAAAAAf/8AAAA//DgAAAAAf/gAAAAAAAAAAAf/8AAAAf/DAAAAAD//4CAAAAAAAAAAf/wAAAAf/DAAAAAH//4AAAAAAAAAAAf/AAAAAf+CAAAAAH//8AAAAAAAAAAAf/AAAAAP8AAAAAAH//+AAAAAAAAAAA/+AAAAAP8AAAAAAH//+AAAAAAAAAAA/+AAAAAH4AAAAAAD//+AAAAAAAAAAA/8AAAAAHwAAAAAADwf8AAAAAAAAAAA/gAAAAAAAAAAAAACAH4AIAAAAAAAAB/wAAAAAAAAAAAAAAAD4AEAAAAAAAAB+AAAAAAAAAAAAAAAAAAAGAAAAAAAAB6AAAAAAAAAAAAAAAAAwAMAAAAAAAAA8AAAAAAAAAAAAAAAAAQAYAAAAAAAAB4AAAAAAAAAAAAAAAAAAAwAAAAAAAAB4AAAAAAAAAAAAAAAAAAAAAAAAAAAADwAAAAAAAAAACAAAAAAAAAAAAAAAAADgAAAAAAAAAAAAAAAAAAAAAAAAAAAABwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAAAAAAAAAAAAAAAAAAAAAAAAAAAAAMAAAAAAAAAeAAIP+f/gAAAAAAAAAAAMAAAAAAABP/+H//////AAAAAAAAAAA+AAAAAf////8////////AAAAAAAOEAPAAAB///////////////gAAAP//T//8AAAH//////////////+AAAH/////4AAAH///////////////8AAE//////4ABw////////////////8AAAD//////gCA////////////////wAAAf/////////////////////////+A/4A///////////////////////////////////////////////////////////////////////////////////////';
  var EARTH = 0.74;
  var earth = (function () {
    var bin = atob(LAND), rad = Math.PI / 180, la0 = 33 * rad, lo0 = 12 * rad, out = [];
    function put(lat, lon) {
      var a = lat * rad, o = lon * rad - lo0;
      return [Math.cos(a) * Math.sin(o), -(Math.cos(la0) * Math.sin(a) - Math.sin(la0) * Math.cos(a) * Math.cos(o)),
        Math.sin(la0) * Math.sin(a) + Math.cos(la0) * Math.cos(a) * Math.cos(o)];
    }
    for (var r = 0; r < 90; r++) {
      var lat = 89 - 2 * r, step = Math.max(1, Math.round(1 / Math.cos(lat * rad)));
      for (var c = 0; c < 180; c += step) {
        var i = r * 180 + c, p = put(lat, -179 + 2 * c);
        if (p[2] < 0.04) continue;
        var land = bin.charCodeAt(i >> 3) & (128 >> (i & 7));
        out.push(p[0], p[1], land ? 2.6 : 1.1, land ? 0.35 + 0.55 * p[2] : 0.1 + 0.1 * p[2]);
      }
    }
    var home = put(47.53, 21.63);
    return { dots: sorted(out), home: [home[0] * EARTH, home[1] * EARTH] };
  })();
  function drawEarth() {
    g.save(); local(); alpha(1);
    var r = U * EARTH, gr = g.createRadialGradient(0, 0, r * 0.94, 0, 0, r * 1.28);
    gr.addColorStop(0, rgba('150,185,220', 0.42)); gr.addColorStop(0.3, rgba('150,185,220', 0.13)); gr.addColorStop(1, rgba('150,185,220', 0));
    g.fillStyle = gr; disc(0, 0, r * 1.28);
    gr = g.createRadialGradient(-r * 0.35, -r * 0.45, r * 0.1, 0, 0, r);
    gr.addColorStop(0, '#1d2833'); gr.addColorStop(1, '#0d1116');
    g.fillStyle = gr; disc(0, 0, r);
    g.restore();
    points(earth.dots, r, 1, 0.8);
    g.save(); local(); alpha(1);
    glow(earth.home[0] * U, earth.home[1] * U, U * 0.07, WARM, 0.9);
    g.restore();
  }

  /* ---- Scene: Solar System -------------------------------------------------- */
  var TILT = 0.46;
  /* orbit, size, colour, start angle, speed: Earth stands still, it is our way in */
  var PLANETS = [[0.17, 0.008, '#a39a8f', 2.2, 5], [0.25, 0.013, '#e2c391', 4.4, 3.4], [0.35, 0, '', 0.7, 0], [0.45, 0.01, '#d0703f', 3.5, 1.8],
    [0.63, 0.036, '#d8a878', 5.5, 0.8], [0.79, 0.029, '#e0c795', 2.6, 0.5], [0.91, 0.02, '#9fc6cf', 0.2, 0.3], [1.02, 0.019, '#7390cf', 3.9, 0.2]];
  var belt = (function () {
    var r = random(9), out = [];
    for (var i = 0; i < 420; i++) { var a = r() * TAU, d = 0.52 + (r() + r() - 1) * 0.03; out.push(Math.cos(a) * d, Math.sin(a) * d * TILT, 1, 0.2 + r() * 0.4); }
    return sorted(out);
  })();
  function drawSolar(t) {
    g.save(); local(); alpha(1);
    glow(0, 0, U * 0.55, WARM, 0.55);
    PLANETS.forEach(function (p, i) {
      g.beginPath(); g.ellipse(0, 0, p[0] * U, p[0] * U * TILT, 0, 0, TAU);
      g.strokeStyle = i === 2 ? rgba(WARM, 0.6) : rgba(PALE, 0.17); g.lineWidth = 1 / Math.max(K, 1); g.stroke();
    });
    g.fillStyle = '#ffd9b0'; disc(0, 0, U * 0.06);
    PLANETS.forEach(function (p, i) {
      if (!p[1]) return;
      var a = p[3] + t * 0.00004 * p[4], x = Math.cos(a) * p[0] * U, y = Math.sin(a) * p[0] * U * TILT, r = p[1] * U;
      if (i === 5) { g.beginPath(); g.ellipse(x, y, r * 2, r * 0.6, -0.3, 0, TAU); g.strokeStyle = rgba('224,199,149', 0.6); g.lineWidth = r * 0.28; g.stroke(); }
      g.fillStyle = p[2]; disc(x, y, r);
      g.fillStyle = 'rgba(12,12,13,.35)'; g.beginPath(); /* the side away from the Sun */
      var out = Math.atan2(y, x); g.arc(x, y, r, out - Math.PI / 2, out + Math.PI / 2); g.fill();
    });
    g.fillStyle = '#8fb6dc'; disc(SC[4].focus[0], SC[4].focus[1], U * EARTH / SC[3].R);
    g.restore();
    points(belt, U, 1);
  }

  /* ---- Scene: Milky Way ------------------------------------------------------ */
  var GT = 0.62, GR = -0.35;
  function tilt(x, y) { y *= GT; return [x * Math.cos(GR) - y * Math.sin(GR), x * Math.sin(GR) + y * Math.cos(GR)]; }
  function arm(d, n) { return Math.log(d / 0.09) * 2.1 + n * Math.PI / 2; }
  var galaxy = (function () {
    var r = random(21), out = [], i, d, a, p;
    for (i = 0; i < 3400; i++) {
      d = 0.09 + Math.pow(r(), 0.75) * 0.88;
      a = arm(d, i % 4) + (r() + r() + r() - 1.5) * (i % 2 ? 0.55 : 0.32);
      p = tilt(Math.cos(a) * d, Math.sin(a) * d);
      out.push(p[0], p[1], 0.8 + r() * r() * 1.8, (r() < 0.16 ? 1.25 : 0.12) + (1 - d) * 0.5 * r() + 0.1);
    }
    for (i = 0; i < 900; i++) {
      d = Math.pow(r(), 1.7) * 0.24; a = r() * TAU;
      p = tilt(Math.cos(a) * d, Math.sin(a) * d * 1.15);
      out.push(p[0], p[1], 0.9 + r(), 0.35 + r() * 0.5);
    }
    a = arm(0.55, 0);
    return { dots: sorted(out), sun: tilt(Math.cos(a) * 0.55, Math.sin(a) * 0.55) };
  })();
  function drawGalaxy() {
    g.save(); local(); alpha(1);
    g.rotate(GR); g.scale(1, GT);
    glow(0, 0, U * 1.05, WARM, 0.2); glow(0, 0, U * 0.33, '255,226,190', 0.7);
    g.restore();
    points(galaxy.dots, U, 1);
  }

  /* ---- Scene: the cosmic web -------------------------------------------------- */
  /* unit: half of the screen diagonal, so it fills the screen and then its bubble */
  var web = (function () {
    var r = random(33), nodes = [[0.12, -0.08]], out = [], i, j, tries = 0;
    while (nodes.length < 95 && tries++ < 6000) {
      var a = r() * TAU, d = Math.sqrt(r()) * 1.02, n = [Math.cos(a) * d, Math.sin(a) * d];
      if (nodes.every(function (m) { return Math.hypot(m[0] - n[0], m[1] - n[1]) > 0.13; })) nodes.push(n);
    }
    nodes.forEach(function (n, k) {
      nodes.map(function (m, q) { return [Math.hypot(m[0] - n[0], m[1] - n[1]), q]; })
        .sort(function (p, q) { return p[0] - q[0]; }).slice(1, 4).forEach(function (e) {
          var m = nodes[e[1]], bx = (r() - 0.5) * 0.07, by = (r() - 0.5) * 0.07;
          for (j = 0; j < e[0] * 95; j++) {
            var t = r(), s = (r() + r() - 1) * 0.013, b = 4 * t * (1 - t);
            out.push(n[0] + (m[0] - n[0]) * t + bx * b + s, n[1] + (m[1] - n[1]) * t + by * b + (r() + r() - 1) * 0.013, 0.8 + r() * 0.9, 0.15 + r() * 0.4);
          }
        });
      for (i = 0; i < 14; i++) { var w = r() * TAU, z = r() * r() * 0.035; out.push(n[0] + Math.cos(w) * z, n[1] + Math.sin(w) * z, 1 + r() * 1.4, k % 3 ? 0.8 : 1.8); }
    });
    var clean = [];
    for (i = 0; i < out.length; i += 4) if (Math.hypot(out[i], out[i + 1]) < 0.985) clean.push(out[i], out[i + 1], out[i + 2], out[i + 3]);
    return { dots: sorted(clean), home: nodes[0], nodes: nodes };
  })();
  function drawWeb() {
    var D = Math.hypot(W, H) / 2;
    g.save(); local(); alpha(1);
    glow(web.home[0] * D, web.home[1] * D, D * 0.2, WARM, 0.35);
    g.restore();
    points(web.dots, D, 1);
  }

  /* ---- Scenes: bubble universes ------------------------------------------------ */
  function bubble(x, y, r, c, a) {
    var gr = g.createRadialGradient(x, y, r * 0.55, x, y, r);
    gr.addColorStop(0, rgba(c, 0.02 * a)); gr.addColorStop(0.75, rgba(c, 0.14 * a)); gr.addColorStop(1, rgba(c, 0.5 * a));
    g.fillStyle = gr; disc(x, y, r);
    g.strokeStyle = rgba(c, 0.8 * a); g.lineWidth = Math.max(r * 0.008, 0.8 / K); g.stroke();
    g.beginPath(); g.arc(x, y, r * 0.86, Math.PI * 1.12, Math.PI * 1.42);
    g.strokeStyle = rgba(PALE, 0.5 * a); g.lineWidth = r * 0.03; g.lineCap = 'round'; g.stroke(); g.lineCap = 'butt';
  }
  var OURS = 0.64;
  function drawUniverse() {
    g.save(); local(); alpha(1);
    glow(0, 0, U * 1.25, WARM, 0.22);
    bubble(0, 0, U * OURS, WARM, 1);
    g.restore();
  }
  var HUES = [WARM, '150,185,220', '190,160,215', '150,205,180', '225,190,130', '215,140,140'];
  var multi = (function () {
    var r = random(58), home = [0.16, 0.1, OURS / 11], all = [home], tries = 0;
    while (all.length < 170 && tries++ < 20000) {
      var s = tries < 60 ? 0.17 + r() * 0.12 : tries < 1500 ? 0.07 + r() * 0.08 : 0.018 + r() * 0.045;
      var a = r() * TAU, d = Math.sqrt(r()) * 2.4;
      var b = [Math.cos(a) * d, Math.sin(a) * d, s, HUES[Math.floor(r() * HUES.length)], r() * TAU];
      if (all.every(function (o) { return Math.hypot(o[0] - b[0], o[1] - b[1]) > o[2] + s + 0.012; })) all.push(b);
    }
    return { home: home, rest: all.slice(1) };
  })();
  function drawMulti(t) {
    g.save(); local(); alpha(1);
    glow(0, 0, U * 2, '150,130,190', 0.1);
    multi.rest.forEach(function (b) {
      var x = b[0] * U, y = (b[1] + Math.sin(t * 0.0006 + b[4]) * 0.006) * U, r = b[2] * U;
      if (X + (x + r) * K < 0 || X + (x - r) * K > W || Y + (y + r) * K < 0 || Y + (y - r) * K > H) return;
      bubble(x, y, r, b[3], 0.75);
    });
    glow(multi.home[0] * U, multi.home[1] * U, U * 0.16, WARM, 0.4);
    g.restore();
  }

  /* ---- The chain. R: how many times smaller a scene is inside the next one.
     focus: where the previous scene sits, in px from the centre. solid: stays
     visible when small. sky: how much of the passing starfield shows. ---------- */
  var SC = [
    { id: 'page', draw: drawPage, solid: true, sky: 0 },
    { id: 'room', draw: drawRoom, solid: true, sky: 0 },
    { id: 'city', draw: drawCity, sky: 0, out: [0.12, 0.42] },
    { id: 'earth', draw: drawEarth, sky: 1, solid: true },
    { id: 'solar', draw: drawSolar, sky: 1 },
    { id: 'galaxy', draw: drawGalaxy, sky: 0.7 },
    { id: 'web', draw: drawWeb, solid: true, sky: 0 },
    { id: 'universe', draw: drawUniverse, solid: true, sky: 0.35 },
    { id: 'multiverse', draw: drawMulti, sky: 0.35 }
  ];
  var N = SC.length;
  var TEXT = EN ? [
    ['This is where the page would end.', 'keep scrolling'], ['A screen in a room', '10^0 m'], ['Debrecen', '10^2 m'], ['Earth', '10^7 m'],
    ['Solar System', '10^13 m'], ['Milky Way', '10^21 m'], ['The cosmic web', '10^25 m'], ['Our universe', '10^27 m'], ['Multiverse', '∞ m'],
    ['Look familiar?', 'the multiverse was one dot on this page']
  ] : [
    ['Itt lenne vége az oldalnak.', 'görgess tovább'], ['Egy képernyő egy szobában', '10^0 m'], ['Debrecen', '10^2 m'], ['Föld', '10^7 m'],
    ['Naprendszer', '10^13 m'], ['Tejútrendszer', '10^21 m'], ['Galaxisháló', '10^25 m'], ['A mi univerzumunk', '10^27 m'], ['Multiverzum', '∞ m'],
    ['Ismerős?', 'a multiverzum egy pont volt ezen az oldalon']
  ];

  var LOOP = 1; /* px of scrolling for one full round */
  function layout() {
    var wide = W > H;
    var R = [wide ? 2.7 : 2.1, wide ? 24 : 20, 55, 46, 60, 34, Math.hypot(W, H) / 2 / (U * OURS), 11, 105];
    var orbit = PLANETS[2], F = [dotAt, [0, -H * 0.06], [U * 0.56, -U * 0.1],
      [earth.home[0] * U, earth.home[1] * U],
      [Math.cos(orbit[3]) * orbit[0] * U, Math.sin(orbit[3]) * orbit[0] * U * TILT],
      [galaxy.sun[0] * U, galaxy.sun[1] * U],
      [web.home[0] * Math.hypot(W, H) / 2, web.home[1] * Math.hypot(W, H) / 2],
      [0, 0], [multi.home[0] * U, multi.home[1] * U]];
    LOOP = 0;
    var z = 0;
    SC.forEach(function (s, i) {
      s.R = R[i]; s.focus = F[i]; s.at = LOOP; s.z = z;
      s.len = H * (0.6 + 0.2 * Math.log(s.R)); /* longer jumps get more scrolling */
      LOOP += s.len; z += Math.log(s.R);
    });
    SC.depth = z;
  }

  /* A starfield that never runs out: stars slide inwards and are reborn outside */
  var sky = (function () { var r = random(77), o = []; for (var i = 0; i < 260; i++) o.push([r() * TAU, r(), r()]); return o; })();
  function drawSky(z, a) {
    if (a < 0.02) return;
    screen(); A = 1;
    var span = 4, far = Math.hypot(W, H) * 0.62;
    g.fillStyle = rgba(PALE, 1);
    sky.forEach(function (s) {
      var v = s[1] - z * 0.55 / span; v -= Math.floor(v);
      var d = far * Math.exp((v - 1) * span), size = 0.8 + s[2] * 1.3;
      alpha(a * (0.2 + 0.6 * s[2]) * smooth(0, 0.35, v) * smooth(1, 0.93, v));
      g.fillRect(W / 2 + Math.cos(s[0]) * d, H / 2 + Math.sin(s[0]) * d, size, size);
    });
  }

  /* Draws a scene and, inside it, the solid scenes that are still big enough */
  function nested(i, x, y, k, a, t, depth) {
    var s = SC[i], j = (i + N - 1) % N, c = SC[j];
    X = x; Y = y; K = k; A = a;
    if (a > 0.01) s.draw(t);
    if (depth && c.solid && a > 0.01 && W * k / c.R > 3) nested(j, x + s.focus[0] * k, y + s.focus[1] * k, k / c.R, a, t, depth - 1);
  }

  function render(d, t) {
    var round = Math.floor(d / LOOP), q = d - round * LOOP, i = N - 1;
    while (i && SC[i].at > q) i--;
    var child = SC[i], j = (i + 1) % N, parent = SC[j];
    var f = clamp((q - child.at) / child.len, 0, 1);
    f = f * 0.45 + smooth(0, 1, f) * 0.55; /* linger a little at every stop */
    var R = child.R, S = Math.pow(R, 1 - f);
    /* a zoom around one fixed point takes the child from the centre to its place */
    var m = -R * (S - 1) / (R - 1), px = W / 2 + parent.focus[0] * m, py = H / 2 + parent.focus[1] * m;
    var cx = px + parent.focus[0] * S, cy = py + parent.focus[1] * S;

    screen(); g.globalAlpha = 1;
    g.fillStyle = BG; g.fillRect(0, 0, W, H);
    drawSky(round * SC.depth + child.z + f * Math.log(R), child.sky * (1 - f) + parent.sky * f);
    var into = parent.solid && child.solid ? 1 : child.solid ? smooth(0, 0.4, f) : smooth(0.1, 0.62, f);
    nested(j, px, py, S, into, t, 0);
    var out = child.out || [0.6, 1];
    nested(i, cx, cy, S / R, child.solid ? 1 : 1 - smooth(out[0], out[1], f), t, 2);
    /* a thin ring marks where we came from once it is too small to see */
    if (f > 0.7 && R > 15) {
      screen(); g.globalAlpha = smooth(0.7, 0.95, f) * 0.9;
      g.strokeStyle = rgba(WARM, 1); g.lineWidth = 1.2;
      g.beginPath(); g.arc(cx, cy, 13 + (1 - f) * 40, 0, TAU); g.stroke();
    } else if (f < 0.12 && round + i > 0 && SC[(i + N - 1) % N].R > 15) {
      screen(); g.globalAlpha = (1 - smooth(0, 0.12, f)) * 0.9;
      g.strokeStyle = rgba(WARM, 1); g.lineWidth = 1.2;
      g.beginPath(); g.arc(cx + child.focus[0] * S / R, cy + child.focus[1] * S / R, 13, 0, TAU); g.stroke();
    }
    caption(f < 0.5 ? i : j, f < 0.5 ? round : round + (j ? 0 : 1));
  }

  var shown = '';
  function caption(i, round) {
    var row = i === 0 && round + skipped > 0 ? N : i;
    if (shown === row) return;
    shown = row;
    stage.setAttribute('data-scene', SC[i].id);
    nameEl.textContent = TEXT[row][0];
    scaleEl.innerHTML = TEXT[row][1].replace(/\^(\d+)/, '<sup>$1</sup>');
  }

  /* ---- Scroll: a runway that grows ahead of the visitor --------------------- */
  var top = 0, rounds = 0, skipped = 0, d = 0, raf = 0, lastT = 0;
  function runway(n) { rounds = n; zoom.style.height = Math.round(H + LOOP * n) + 'px'; }
  function active() { return root.classList.contains('fx') && zoom.offsetParent !== null; }
  function goTo(y) { root.classList.add('zoom-jump'); window.scrollTo(0, y); root.classList.remove('zoom-jump'); }

  function measure() {
    if (!active()) return;
    var w = stage.clientWidth, h = stage.clientHeight, changed = w !== W || h !== H;
    if (changed) {
      var place = (window.scrollY - top) / LOOP, inside = top && place > 0;
      W = w; H = h; U = Math.min(W, H) / 2;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      snapshot(); layout();
      runway(Math.max(rounds, 1));
      top = zoom.getBoundingClientRect().top + window.scrollY;
      if (inside) { goTo(top + place * LOOP); d = window.scrollY - top; }
    } else top = zoom.getBoundingClientRect().top + window.scrollY;
  }

  var fresh = false;
  function frame(t) {
    raf = 0;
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
    if (!fresh) { fresh = true; snapshot(); layout(); }
    root.classList.toggle('in-space', want >= 0);
    want = Math.max(0, want);
    if (want > 30 * LOOP) { /* the same picture, 28 rounds earlier: the page never grows too tall */
      skipped += 28; d -= 28 * LOOP; want -= 28 * LOOP;
      goTo(top + want);
    }
    if (rounds * LOOP - want < H * 4) runway(Math.ceil((want + H * 4) / LOOP) + 1);
    /* glide after the wheel; a real jump (keyboard, scrollbar) lands at once */
    var step = lastT ? Math.min(t - lastT, 64) : 16;
    lastT = t;
    d = Math.abs(want - d) > H * 2.5 ? want : d + (want - d) * (1 - Math.exp(-step / 90));
    try { render(d, t); } catch (e) { /* one bad frame never stops the loop */ }
  }
  function wake() { if (!raf) raf = requestAnimationFrame(frame); }

  measure();
  window.addEventListener('scroll', wake, { passive: true });
  window.addEventListener('resize', function () { measure(); fresh = false; wake(); });
  document.addEventListener('visibilitychange', wake);
  document.addEventListener('ra:motion', function () { measure(); wake(); });
  /* In-page links from out here go straight home instead of flying through it all */
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#"]');
    if (!a || !root.classList.contains('in-space')) return;
    root.classList.add('zoom-jump');
    setTimeout(function () { root.classList.remove('zoom-jump'); }, 100);
  }, true);
  wake();
})();
