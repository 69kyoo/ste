/* The full stop of the title is a slingshot: it leans back now and then, and
   whoever pulls it and lets go knocks the headline over. The letters fall as
   solid blocks, lie about for a moment and climb back to where they belong.
   Holding the dot still keeps being the way in (js/inner.js). */
(function () {
  'use strict';
  var root = document.documentElement, title = document.getElementById('hero-title'), hero = document.querySelector('.hero');
  if (!title || !hero || !window.raSecrets || !window.PointerEvent) return;
  var EN = root.lang === 'en';
  var TEXT = EN ? { label: 'Pull the full stop back and let go', hint: 'pull it back, let go', miss: 'Missed. The letters can breathe again.', few: ['hit', 'hits', 'The rest just panicked.'], many: 'A typographic emergency.' }
    : { label: 'Húzd hátra a pontot, és engedd el', hint: 'húzd hátra, engedd el', miss: 'Mellé. A betűk fellélegeztek.', few: ['találat', 'találat', 'A többi csak megijedt.'], many: 'Tipográfiai vészhelyzet.' };
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function on() { return root.classList.contains('fx') && !root.classList.contains('pixel'); }

  /* ---- Where the ink is --------------------------------------------------------- */
  var walk = document.createTreeWalker(title, NodeFilter.SHOW_TEXT), last = null, n;
  while ((n = walk.nextNode())) if (/\S/.test(n.nodeValue) && !n.parentElement.closest('.fx-layer')) last = n;
  if (!last || !/\.\s*$/.test(last.nodeValue)) return;
  var stop = last.splitText(last.nodeValue.lastIndexOf('.')), glyph = document.createElement('span');
  glyph.className = 'dot-glyph'; stop.parentNode.insertBefore(glyph, stop); glyph.appendChild(stop);
  var probe = document.createElement('canvas').getContext('2d');
  function inks() { /* every letter: its text, where its baseline starts, the box of its ink */
    var out = [], w = document.createTreeWalker(title, NodeFilter.SHOW_TEXT), t, range = document.createRange();
    while ((t = w.nextNode())) {
      if (t.parentElement.closest('.fx-layer')) continue;
      var cs = getComputedStyle(t.parentElement), font = cs.fontStyle + ' ' + cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
      probe.font = font;
      for (var i = 0; i < t.nodeValue.length; i++) {
        var ch = t.nodeValue[i];
        if (!/\S/.test(ch)) continue;
        range.setStart(t, i); range.setEnd(t, i + 1);
        var r = range.getBoundingClientRect(), m = probe.measureText(ch), a = m.fontBoundingBoxAscent, base = r.top + a * r.height / (a + m.fontBoundingBoxDescent);
        out.push({ ch: ch, font: font, colour: cs.color, x: r.left, base: base, l: r.left - m.actualBoundingBoxLeft, r: r.left + m.actualBoundingBoxRight, t: base - m.actualBoundingBoxAscent, b: base + m.actualBoundingBoxDescent });
      }
    }
    return out;
  }
  function home() { var q = inks().pop(); return { x: (q.l + q.r) / 2, y: (q.t + q.b) / 2, r: (q.b - q.t) / 2, colour: getComputedStyle(glyph.parentElement).color }; }

  /* ---- The handle and the sheet everything is drawn on ---------------------------- */
  var grab = document.createElement('button'), hint = document.createElement('span'), note = document.createElement('p'), sheet = document.createElement('canvas'), g = sheet.getContext('2d');
  grab.type = 'button'; grab.className = 'dot-grab'; grab.setAttribute('aria-label', TEXT.label);
  hint.className = 'dot-hint'; hint.setAttribute('aria-hidden', 'true'); hint.textContent = TEXT.hint;
  note.className = 'dot-note'; note.setAttribute('role', 'status');
  sheet.className = 'dot-sheet'; sheet.setAttribute('aria-hidden', 'true');
  hero.append(grab, hint, note); document.body.appendChild(sheet);
  var W = 1, H = 1, dpr = 1, H0 = null;
  function place() {
    var h = home(), b = hero.getBoundingClientRect();
    grab.style.left = hint.style.left = h.x - b.left + 'px'; grab.style.top = hint.style.top = h.y - b.top + 'px';
    return h;
  }
  function open() { /* the sheet lies over what is on the screen now and scrolls along */
    H0 = place(); W = root.clientWidth; H = window.innerHeight; dpr = Math.min(window.devicePixelRatio || 1, 2);
    sheet.width = W * dpr; sheet.height = H * dpr; sheet.style.width = W + 'px'; sheet.style.height = H + 'px'; sheet.style.top = window.scrollY + 'px';
    sheet.hidden = false; title.classList.add('dot-away');
  }
  function shut() { sheet.hidden = true; title.classList.remove('dot-away', 'dot-shot'); }

  /* ---- Drawing -------------------------------------------------------------------- */
  function clear() { g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H); }
  function ball(x, y, r, vx, vy) { /* stretched along its way */
    var v = Math.hypot(vx || 0, vy || 0), s = Math.min(0.55, v / 4200);
    g.save(); g.translate(x, y); g.rotate(Math.atan2(vy || 0, vx || 0)); g.scale(1 + s, 1 - s * 0.45);
    g.shadowColor = H0.colour; g.shadowBlur = (v > 60 ? 22 : 10) * dpr; g.fillStyle = H0.colour;
    g.beginPath(); g.arc(0, 0, r, 0, 6.2832); g.fill(); g.restore();
  }
  function band(x, y) { /* two strands between two little pegs, round the back of the dot */
    var dx = x - H0.x, dy = y - H0.y, d = Math.hypot(dx, dy) || 1, nx = -dy / d, ny = dx / d, R = H0.r, peg = R * 2.5, thin = clamp(1 - d / 420, 0.4, 1);
    g.lineCap = 'round'; g.lineWidth = R * 0.42 * thin; g.strokeStyle = 'rgba(242,239,233,' + clamp(d / 24, 0, 0.8) + ')';
    g.beginPath(); g.moveTo(H0.x + nx * peg, H0.y + ny * peg);
    g.quadraticCurveTo(x + nx * R * 1.5, y + ny * R * 1.5, x + dx / d * R * 1.05, y + dy / d * R * 1.05);
    g.quadraticCurveTo(x - nx * R * 1.5, y - ny * R * 1.5, H0.x - nx * peg, H0.y - ny * peg); g.stroke();
    g.fillStyle = 'rgba(242,239,233,' + clamp(d / 24, 0, 1) + ')';
    [1, -1].forEach(function (s) { g.beginPath(); g.arc(H0.x + s * nx * peg, H0.y + s * ny * peg, R * 0.38, 0, 6.2832); g.fill(); });
  }

  /* ---- The invitation: it leans back, trembles and slips off again ------------------- */
  var mode = '', raf = 0, t0 = 0, turn = 0, seen = true;
  function lure() {
    if (mode || !on() || !seen || document.hidden || root.dataset.secret || root.classList.contains('in-depth') || root.classList.contains('boot') || title.classList.contains('fx-decoding')) return;
    mode = 'lure'; t0 = 0; open(); turn++;
    if (turn > 1) { hint.classList.add('dot-hint-on'); setTimeout(function () { if (!grab.matches(':hover')) hint.classList.remove('dot-hint-on'); }, 3600); }
    raf = requestAnimationFrame(function beat(t) {
      if (mode !== 'lure') return;
      if (!t0) t0 = t;
      var s = (t - t0) / 1000, far = Math.min(46, W * 0.09), k;
      if (s < 1) k = Math.pow(s, 0.6) * (1 + 0.035 * Math.sin(s * 70) * s); else k = Math.exp(-(s - 1) * 6.5) * Math.cos((s - 1) * 38);
      clear(); var x = H0.x + far * 0.86 * k, y = H0.y + far * 0.5 * k;
      band(x, y); ball(x, y, H0.r);
      if (s > 1.9) { mode = ''; shut(); return; }
      raf = requestAnimationFrame(beat);
    });
  }

  /* ---- Pulling ------------------------------------------------------------------------ */
  var G = 2300, pull = null, down = null, free = null;
  function limit() { return Math.min(210, W * 0.42); }
  function aim(x, y) {
    var dx = x - H0.x, dy = y - H0.y, d = Math.hypot(dx, dy), m = limit(), k = d > 1 ? m * (1 - Math.exp(-d / m)) / d : 0;
    pull = { x: H0.x + dx * k, y: H0.y + dy * k, d: d * k };
  }
  function speed() { var v = 700 + pull.d * 11; return [(H0.x - pull.x) / pull.d * v, (H0.y - pull.y) / pull.d * v]; }
  function tense() {
    if (mode !== 'pull') return;
    clear();
    if (pull && pull.d > 1) {
      var v = speed(), i, q;
      g.fillStyle = H0.colour;
      for (i = 1; i < 12; i++) { q = i * 0.022; g.globalAlpha = 0.6 * (1 - i / 12); g.beginPath(); g.arc(H0.x + v[0] * q, H0.y + v[1] * q + G * q * q / 2, H0.r * (0.42 - i * 0.02), 0, 6.2832); g.fill(); }
      g.globalAlpha = 1;
      var shake = pull.d > limit() * 0.62 ? (pull.d / limit() - 0.6) * 4 : 0;
      band(pull.x, pull.y); ball(pull.x + (Math.random() - 0.5) * shake, pull.y + (Math.random() - 0.5) * shake, H0.r);
    } else ball(H0.x, H0.y, H0.r);
    raf = requestAnimationFrame(tense);
  }
  function begin() {
    if (!on() || mode === 'pull' || mode === 'shot') return false;
    free = window.raSecrets.claim && window.raSecrets.claim('dot');
    if (!free) return false;
    cancelAnimationFrame(raf); mode = 'pull'; pull = null; note.textContent = ''; hint.classList.remove('dot-hint-on');
    open(); raf = requestAnimationFrame(tense); return true;
  }
  grab.addEventListener('pointerdown', function (e) { if (e.isPrimary && !e.button) { down = { x: e.clientX, y: e.clientY, t: e.timeStamp, moved: false }; try { grab.setPointerCapture(e.pointerId); } catch (x) { /* already gone */ } } });
  grab.addEventListener('pointermove', function (e) {
    if (!down || !e.isPrimary) return;
    if (!down.moved) { if (Math.hypot(e.clientX - down.x, e.clientY - down.y) < 9 || !begin()) return; down.moved = true; }
    if (mode === 'pull') aim(e.clientX, e.clientY);
  });
  grab.addEventListener('pointerup', function () { if (down && down.moved && mode === 'pull') { if (pull && pull.d > 16) fire(); else finish(); } if (down) down.up = true; });
  grab.addEventListener('pointercancel', function () { down = null; if (mode === 'pull') finish(); });
  grab.addEventListener('click', function (e) { /* a click or Enter: it pulls itself back */
    var was = down; down = null;
    if (was && (was.moved || e.timeStamp - was.t > 500) || !begin()) return;
    var from = performance.now(), m = Math.min(limit() * 0.8, W - H0.x - 24);
    (function draw() {
      if (mode !== 'pull') return;
      var k = clamp((performance.now() - from) / 620, 0, 1); k = 1 - Math.pow(1 - k, 3);
      pull = { x: H0.x + m * 0.93 * k, y: H0.y + m * 0.34 * k, d: Math.max(0.01, m * 0.99 * k) };
      if (k > 0.999) fire(); else requestAnimationFrame(draw);
    })();
  });
  grab.addEventListener('pointerenter', function () { hint.classList.add('dot-hint-on'); });
  grab.addEventListener('pointerleave', function () { hint.classList.remove('dot-hint-on'); });

  /* ---- Solid letters: boxes with impulses, 120 steps a second --------------------------- */
  var bodies, walls, dot, sparks, wave, hits, clock, acc, lastT, back;
  function body(x, y, w, h, fixed) { var m = fixed ? 0 : w * h; return { x: x, y: y, a: 0, vx: 0, vy: 0, w: 0, hx: w / 2, hy: h / 2, im: m ? 1 / m : 0, ii: m ? 12 / (m * (w * w + h * h)) : 0, awake: !fixed, fixed: fixed }; }
  function corners(b) { var c = Math.cos(b.a), s = Math.sin(b.a); return [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(function (q) { var x = q[0] * b.hx, y = q[1] * b.hy; return [b.x + x * c - y * s, b.y + x * s + y * c]; }); }
  function deepest(A, B, cb) { /* separating axis of A's sides against B's corners */
    var c = Math.cos(A.a), s = Math.sin(A.a), best = null;
    [[c, s, A.hx], [-c, -s, A.hx], [-s, c, A.hy], [s, -c, A.hy]].forEach(function (f) {
      var pts = cb.map(function (p) { return [p, (p[0] - A.x) * f[0] + (p[1] - A.y) * f[1] - f[2]]; }).sort(function (a, b) { return a[1] - b[1]; });
      if (!best || pts[0][1] > best.d) best = { d: pts[0][1], n: f, pts: pts };
    });
    return best;
  }
  function touch(A, B, out) {
    var rx = Math.hypot(A.hx, A.hy) + Math.hypot(B.hx, B.hy);
    if (!A.fixed && !B.fixed && (Math.abs(A.x - B.x) > rx || Math.abs(A.y - B.y) > rx)) return;
    var p = deepest(A, B, corners(B)); if (p.d > 0) return;
    var q = deepest(B, A, corners(A)); if (q.d > 0) return;
    var f = p.d >= q.d - 0.5 ? p : q, first = f === p, a = first ? A : B, b = first ? B : A, tx = -f.n[1], ty = f.n[0], half = Math.abs(f.n[0] * Math.cos(a.a) + f.n[1] * Math.sin(a.a)) > 0.7 ? a.hy : a.hx;
    f.pts.slice(0, 2).forEach(function (c) {
      if (c[1] > 0) return;
      var along = (c[0][0] - a.x) * tx + (c[0][1] - a.y) * ty, slip = clamp(along, -half, half) - along;
      out.push({ a: a, b: b, nx: f.n[0], ny: f.n[1], x: c[0][0] + tx * slip, y: c[0][1] + ty * slip, d: -c[1], jn: 0, jt: 0 });
    });
  }
  function push(b, x, y, jx, jy) { b.vx += jx * b.im; b.vy += jy * b.im; b.w += ((x - b.x) * jy - (y - b.y) * jx) * b.ii; }
  function solve(c, h) {
    var a = c.a, b = c.b, ax = c.x - a.x, ay = c.y - a.y, bx = c.x - b.x, by = c.y - b.y, tx = -c.ny, ty = c.nx;
    function k(x, y) { var p = ax * y - ay * x, q = bx * y - by * x; return a.im + b.im + p * p * a.ii + q * q * b.ii; }
    function rel(x, y) { return (b.vx - b.w * by - a.vx + a.w * ay) * x + (b.vy + b.w * bx - a.vy - a.w * ax) * y; }
    var v = rel(c.nx, c.ny);
    if (c.e === undefined) c.e = v < -140 ? -v * 0.28 : 0;
    var j = Math.max(0, c.jn + (-v + c.e + 0.18 / h * Math.max(0, c.d - 0.6)) / k(c.nx, c.ny)), dj = j - c.jn; c.jn = j;
    push(a, c.x, c.y, -c.nx * dj, -c.ny * dj); push(b, c.x, c.y, c.nx * dj, c.ny * dj);
    j = clamp(c.jt - rel(tx, ty) / k(tx, ty), -0.45 * c.jn, 0.45 * c.jn); dj = j - c.jt; c.jt = j;
    push(a, c.x, c.y, -tx * dj, -ty * dj); push(b, c.x, c.y, tx * dj, ty * dj);
  }
  function wake(b, now) { if (!b.awake) { b.awake = true; b.im = b.im0; b.ii = b.ii0; b.since = now; } }
  function burst(x, y, v) {
    for (var i = 0; i < 16; i++) { var a = Math.random() * 6.28, s = (0.15 + Math.random()) * Math.min(900, v * 0.45); sparks.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 120, t: 0, life: 0.35 + Math.random() * 0.45 }); }
  }
  function strike(b) { /* the round dot against a box */
    var c = Math.cos(b.a), s = Math.sin(b.a), dx = dot.x - b.x, dy = dot.y - b.y, lx = dx * c + dy * s, ly = -dx * s + dy * c;
    var px = clamp(lx, -b.hx, b.hx), py = clamp(ly, -b.hy, b.hy), ex = lx - px, ey = ly - py, d = Math.hypot(ex, ey);
    if (d > dot.r) return;
    if (d < 0.01) { if (b.hx - Math.abs(lx) < b.hy - Math.abs(ly)) { ex = lx < 0 ? -1 : 1; ey = 0; d = -(b.hx - Math.abs(lx)); } else { ex = 0; ey = ly < 0 ? -1 : 1; d = -(b.hy - Math.abs(ly)); } } else { ex /= d; ey /= d; }
    var nx = ex * c - ey * s, ny = ex * s + ey * c, x = b.x + px * c - py * s, y = b.y + px * s + py * c, rx = x - b.x, ry = y - b.y;
    if (!b.fixed && !b.hit) { b.hit = true; hits++; if (!wave) wave = { x: x, y: y, t: clock }; burst(x, y, Math.hypot(dot.vx, dot.vy)); }
    if (!b.fixed) wake(b, clock);
    var v = (dot.vx - b.vx + b.w * ry) * nx + (dot.vy - b.vy - b.w * rx) * ny, cr = rx * ny - ry * nx;
    dot.x += nx * (dot.r - d); dot.y += ny * (dot.r - d);
    if (v >= 0) return;
    var j = -(1 + (b.fixed ? 0.55 : 0.2)) * v / (dot.im + b.im + cr * cr * b.ii);
    dot.vx += nx * j * dot.im; dot.vy += ny * j * dot.im; push(b, x, y, -nx * j, -ny * j);
  }
  function step(h) {
    clock += h;
    bodies.forEach(function (b) {
      /* the bang runs through the line: letters let go one after the other */
      if (wave && !b.awake) { var d = Math.hypot(b.x - wave.x, b.y - wave.y); if (clock - wave.t > 0.03 + d / 1500) { wake(b, clock); var k = clamp(1 - d / 1100, 0.25, 1); b.vx += (b.x - wave.x) / (d + 1) * 330 * k; b.vy -= (240 + Math.random() * 330) * k; b.w += (Math.random() - 0.5) * 5; } }
      if (b.awake) { b.vy += G * h; b.w *= 0.999; }
    });
    dot.vy += G * h;
    var con = [], i, j;
    for (i = 0; i < bodies.length; i++) {
      if (!bodies[i].awake) continue;
      for (j = 0; j < walls.length; j++) touch(walls[j], bodies[i], con);
      for (j = 0; j < bodies.length; j++) if (j > i && bodies[j].awake) touch(bodies[i], bodies[j], con);
    }
    for (i = 0; i < 9; i++) for (j = 0; j < con.length; j++) solve(con[j], h);
    bodies.forEach(function (b) { if (b.awake) { b.x += b.vx * h; b.y += b.vy * h; b.a += b.w * h; } });
    dot.x += dot.vx * h; dot.y += dot.vy * h;
    bodies.concat(walls).forEach(strike);
    if (Math.abs(dot.vy) < 60) dot.vx *= 1 - 1.4 * h;
    sparks = sparks.filter(function (q) { q.t += h; q.vy += G * 0.5 * h; q.x += q.vx * h; q.y += q.vy * h; return q.t < q.life; });
  }

  /* ---- The shot ---------------------------------------------------------------------------- */
  function fire() {
    var v = speed(), all = inks(), box = hero.getBoundingClientRect(), floor = Math.min(H, box.bottom) - 2;
    all.pop();
    bodies = all.map(function (q) {
      var b = body((q.l + q.r) / 2, (q.t + q.b) / 2, Math.max(8, (q.r - q.l) * 0.92), Math.max(8, (q.b - q.t) * 0.96));
      b.q = q; b.ox = q.x - b.x; b.oy = q.base - b.y; b.hx0 = b.x; b.hy0 = b.y; b.im0 = b.im; b.ii0 = b.ii; b.im = b.ii = 0; b.awake = false; return b;
    });
    walls = [body(W / 2, floor + 200, W + 800, 400, true), body(-200, H / 2, 400, H * 6, true), body(W + 200, H / 2, 400, H * 6, true)];
    hero.querySelectorAll('.credential, .actions .btn').forEach(function (el) { var r = el.getBoundingClientRect(); if (r.width && r.bottom < floor - 4) walls.push(body(r.left + r.width / 2, r.top + r.height / 2, r.width, r.height, true)); });
    var mean = bodies.reduce(function (s, b) { return s + 1 / b.im0; }, 0) / bodies.length;
    dot = { x: pull.x, y: pull.y, vx: v[0], vy: v[1], r: H0.r, im: 1 / (mean * 1.5) };
    sparks = []; wave = null; hits = 0; clock = 0; acc = 0; lastT = 0; back = 0;
    mode = 'shot'; title.classList.add('dot-shot');
    cancelAnimationFrame(raf); raf = requestAnimationFrame(play);
  }
  function letter(b, x, y, a) { g.save(); g.translate(x, y); g.rotate(a); g.font = b.q.font; g.fillStyle = b.q.colour; g.fillText(b.q.ch, b.ox, b.oy); g.restore(); }
  function play(t) {
    if (mode !== 'shot') return;
    var dt = lastT ? Math.min(0.05, (t - lastT) / 1000) : 0; lastT = t;
    clear();
    if (!back) {
      acc += dt; while (acc > 1 / 120) { step(1 / 120); acc -= 1 / 120; }
      bodies.forEach(function (b) { letter(b, b.x, b.y, b.a); });
      sparks.forEach(function (q) { g.globalAlpha = 1 - q.t / q.life; g.strokeStyle = H0.colour; g.lineWidth = 2; g.beginPath(); g.moveTo(q.x, q.y); g.lineTo(q.x - q.vx * 0.022, q.y - q.vy * 0.022); g.stroke(); }); g.globalAlpha = 1;
      ball(dot.x, dot.y, dot.r, dot.vx, dot.vy);
      if (clock > (wave ? wave.t + 3.3 : 2.1)) {
        back = t; note.textContent = hits ? hits + ' ' + TEXT.few[hits > 1 ? 1 : 0] + '. ' + (hits > 4 ? TEXT.many : TEXT.few[2]) : TEXT.miss; note.classList.add('dot-note-on');
        bodies.concat(dot).forEach(function (b) { b.sx = b.x; b.sy = b.y; b.sa = b.a ? b.a - Math.round(b.a / 6.2832) * 6.2832 : 0; });
      }
    } else { /* everybody back to their places, the dot last and in one hop */
      var s = (t - back) / 1000, end = bodies.length * 0.045 + 0.95;
      bodies.forEach(function (b, i) {
        if (!b.awake) { letter(b, b.hx0, b.hy0, 0); return; }
        var k = clamp((s - 0.15 - i * 0.045) / 0.8, 0, 1), e = k < 1 ? 1 - Math.pow(1 - k, 3) * Math.cos(k * 4.2) : 1;
        letter(b, b.sx + (b.hx0 - b.sx) * e, b.sy + (b.hy0 - b.sy) * e - Math.sin(k * 3.1416) * 46, b.sa * (1 - e));
      });
      var k = clamp((s - end + 0.35) / 0.6, 0, 1), x = dot.sx + (H0.x - dot.sx) * k, up = Math.max(90, dot.sy - H0.y + 90), y = dot.sy + (H0.y - dot.sy) * k - 4 * up * 0.62 * k * (1 - k), land = clamp((s - end - 0.25) / 0.35, 0, 1), sq = land > 0 && land < 1 ? Math.sin(land * 9.42) * (1 - land) * 0.4 : 0;
      g.save(); g.translate(x, y + H0.r * sq); g.scale(1 + sq, 1 - sq); ball(0, 0, H0.r); g.restore();
      if (s > end + 0.62) { finish(); return; }
    }
    raf = requestAnimationFrame(play);
  }
  function finish() {
    cancelAnimationFrame(raf); mode = ''; pull = null; shut();
    setTimeout(function () { note.classList.remove('dot-note-on'); }, 2600);
    if (free) { free(); free = null; }
  }

  /* ---- Housekeeping ---------------------------------------------------------------------- */
  function drop() { if (mode) finish(); }
  window.addEventListener('resize', function () { drop(); place(); });
  document.addEventListener('ra:motion', function () { drop(); grab.hidden = hint.hidden = !on(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && (mode === 'pull' || mode === 'shot')) { e.preventDefault(); down = null; finish(); } });
  document.addEventListener('visibilitychange', drop);
  if (window.IntersectionObserver) new IntersectionObserver(function (e) { seen = e[0].isIntersecting; if (!seen) drop(); }, { threshold: 0.25 }).observe(hero);
  if (window.ResizeObserver) new ResizeObserver(function () { if (!mode) place(); }).observe(title);
  place(); grab.hidden = hint.hidden = !on();
  setTimeout(lure, 1200); setInterval(lure, 9000);
  window.raSecrets.dot = { state: function () { return { mode: mode, hits: hits || 0, home: H0 || home() }; } };
})();
