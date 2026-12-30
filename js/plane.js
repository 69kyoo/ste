/* A letter that travels: the sheet of paper beside the address folds itself
   into a dart. Thrown, it circles over the page, breaks through the clouds
   above Debrecen, crosses the city as it is right now and lands on the desk
   behind the lit window. Then the visitor's own mail program opens.
   The city comes from the engine of the journey (js/cosmos.js). */
(function () {
  'use strict';
  var root = document.documentElement, mail = document.querySelector('.contact-mail');
  if (!mail || !window.raSecrets || !window.PointerEvent) return;
  var EN = root.lang === 'en', TAU = Math.PI * 2;
  var TEXT = EN ? { label: 'Fold your letter into a paper plane and throw it', hint: 'throw it', dialog: 'A paper plane over Debrecen', skip: 'Skip', back: 'Back to the page', write: 'Write the e-mail',
    clouds: 'Air mail.', city: 'Over Debrecen', window: 'The window is open.', done: 'It landed.', sub: 'The plane is on the desk, only the words are missing. You know those best.', mail: 'One new letter' }
    : { label: 'Hajtsd papírrepülővé a leveled, és dobd el', hint: 'dobd el', dialog: 'Papírrepülő Debrecen felett', skip: 'Átugrom', back: 'Vissza az oldalra', write: 'Megírom az e-mailt',
    clouds: 'Légiposta.', city: 'Debrecen felett', window: 'Nyitva az ablak.', done: 'Megérkezett.', sub: 'A gép az íróasztalon van, már csak a szöveg hiányzik belőle. Azt te tudod a legjobban.', mail: 'Egy új levél' };
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function mix(a, b, k) { return a + (b - a) * k; }
  function smooth(a, b, v) { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); }
  function on() { return root.classList.contains('fx') && !root.classList.contains('pixel'); }

  /* ---- The paper: a sheet that is really folded, crease after crease ------------------
     Sheet coordinates: x to the right, y towards the nose, z towards whoever folds. */
  var N = 1.35;
  function cut(poly, ax, ay, dx, dy) { /* by the line through a along d: [right of it, left of it] */
    var R = [], L = [], i, n = poly.length;
    function side(p) { return dx * (p[1] - ay) - dy * (p[0] - ax); }
    for (i = 0; i < n; i++) {
      var p = poly[i], q = poly[(i + 1) % n], a = side(p), b = side(q);
      if (a <= 1e-6) R.push(p); if (a >= -1e-6) L.push(p);
      if ((a > 1e-6 && b < -1e-6) || (a < -1e-6 && b > 1e-6)) { var k = a / (a - b), m = [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, 0]; R.push(m); L.push(m); }
    }
    return [R.length > 2 ? R : null, L.length > 2 ? L : null];
  }
  function sheet(f, flap) { /* f 0 flat .. 1 a dart; polygons of one half and its mirror image */
    var polys = [{ p: [[0, N, 0], [0, -N, 0], [1, -N, 0], [1, N, 0]], up: 0 }];
    [[Math.PI / 4, 0, 0.3], [Math.PI / 8, 0.26, 0.56]].forEach(function (s, no) {
      var k = smooth(s[1], s[2], f), dx = Math.sin(s[0]), dy = -Math.cos(s[0]), out = [], w = k * Math.PI * 0.985, c = Math.cos(w), t = Math.sin(w);
      if (!k) return;
      polys.forEach(function (o) {
        var h = cut(o.p, 0, N, dx, dy), inner = h[0], outer = h[1];
        if (inner) out.push({ p: inner, up: o.up });
        if (outer) out.push({ p: outer.map(function (q) { /* round the crease, towards the viewer */
          var al = q[0] * dx + (q[1] - N) * dy, ox = q[0] - al * dx, oy = q[1] - N - al * dy, d = Math.hypot(ox, oy) || 1, z = q[2] || 0;
          return [al * dx + ox * c - ox / d * z * t, N + al * dy + oy * c - oy / d * z * t, d * t + z * c + 0.012 * (no + 1) * k];
        }), up: no + 1 });
      });
      polys = out;
    });
    var k = smooth(0.54, 1, f);
    if (k) {
      var T = Math.tan(10.5 * Math.PI / 180), a = k * 1.32, dih = (0.16 + (flap || 0)) * k, cut2 = [];
      polys.forEach(function (o) { cut(o.p, 0, N, Math.sin(10.5 * Math.PI / 180), -Math.cos(10.5 * Math.PI / 180)).forEach(function (h, i) { if (h) cut2.push({ p: h, up: o.up, keel: !i }); }); });
      polys = cut2.map(function (o) {
        return { up: o.up, keel: o.keel, p: o.p.map(function (q) {
          var e = (N - q[1]) * T, z = q[2] || 0;
          if (o.keel) return [q[0] * Math.cos(a) + z * Math.sin(a) * 0.3 + 0.004, q[1], -q[0] * Math.sin(a) + z * 0.3];
          return [e * Math.cos(a) + (q[0] - e) * Math.cos(dih), q[1], -e * Math.sin(a) + (q[0] - e) * Math.sin(dih) + z];
        }) };
      });
    }
    return polys.concat(polys.map(function (o) { return { up: o.up, keel: o.keel, p: o.p.map(function (q) { return [-q[0], q[1], q[2]]; }).reverse() }; }));
  }
  /* pose: x, y, s size, yaw, pitch, roll, tilt (the eye above it); light: [r, g, b] of the lit side, rgb of the shade */
  var DAYLIGHT = [[255, 248, 238], [132, 116, 108]];
  function paint(g, o, f, flap, light) {
    var cy = Math.cos(o.yaw), sy = Math.sin(o.yaw), cp = Math.cos(o.pitch), sp = Math.sin(o.pitch), cr = Math.cos(o.roll), sr = Math.sin(o.roll), ct = Math.cos(o.tilt || 0), st = Math.sin(o.tilt || 0);
    light = light || DAYLIGHT;
    var list = sheet(f, flap).map(function (q) {
      var p = q.p.map(function (v) {
        var x = v[0] * cr + v[2] * sr, z = -v[0] * sr + v[2] * cr, y = v[1] * cp - z * sp; z = v[1] * sp + z * cp;
        var X = x * cy - y * sy, Y = x * sy + y * cy, Z = Y * st + z * ct; Y = Y * ct - z * st;
        var k = 5.2 / (5.2 + Y); return [o.x + X * o.s * k, o.y - Z * o.s * k, Y, X, Z];
      });
      var ux = p[1][3] - p[0][3], uy = p[1][2] - p[0][2], uz = p[1][4] - p[0][4], vx = p[2][3] - p[0][3], vy = p[2][2] - p[0][2], vz = p[2][4] - p[0][4];
      var nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, d = Math.hypot(nx, ny, nz) || 1;
      if (ny > 0) d = -d; /* the side that is seen */
      var lit = clamp(0.30 + 0.75 * (nx * -0.42 + ny * -0.55 + nz * 0.72) / d, 0.06, 1) * (q.keel ? 0.8 : 1);
      return { p: p, lit: lit, far: p.reduce(function (s, v) { return s + v[2]; }, 0) / p.length - q.up * 0.05 * (f < 1 ? 1 : 0) };
    }).sort(function (a, b) { return b.far - a.far; });
    g.lineJoin = 'round';
    list.forEach(function (q) {
      var c = [0, 1, 2].map(function (i) { return Math.round(mix(light[1][i], light[0][i], q.lit)); }).join(',');
      g.beginPath(); q.p.forEach(function (v, i) { if (i) g.lineTo(v[0], v[1]); else g.moveTo(v[0], v[1]); }); g.closePath();
      g.fillStyle = 'rgb(' + c + ')'; g.fill(); g.lineWidth = Math.max(0.5, o.s * 0.008); g.strokeStyle = 'rgba(70,40,24,.28)'; g.stroke();
    });
  }
  function heading(dx, dy, dz) { var d = Math.hypot(dx, dy, dz) || 1; return { yaw: Math.atan2(-dx, dy), pitch: Math.asin(clamp(dz / d, -1, 1)) }; }

  /* ---- The sheet beside the address: it folds a corner, thinks better of it, folds again -- */
  var paper = document.createElement('button'), small = document.createElement('canvas'), c2 = small.getContext('2d'), SIZE = 132;
  paper.type = 'button'; paper.className = 'plane-paper'; paper.setAttribute('aria-label', TEXT.label);
  paper.innerHTML = '<span aria-hidden="true">' + TEXT.hint + '</span>'; paper.insertBefore(small, paper.firstChild);
  mail.after(paper);
  var fold = 0, over = false, seen = false, raf = 0, before = 0, clock = 0;
  function rest(f, t) { /* lies in the hand at first, then points up and away */
    var k = smooth(0.5, 1, f);
    return { x: SIZE / 2, y: SIZE / 2 + mix(0, Math.sin(t * 2.6) * 4, k), s: mix(30, 38, k), yaw: mix(0.32, -0.75, k) + Math.sin(t * 1.3) * 0.06, pitch: mix(1.12, 0.5, k) + Math.sin(t * 1.7) * 0.05, roll: mix(0.1, 0.12, k), tilt: 0.22 };
  }
  function idle(t) {
    raf = 0;
    if (!seen || !on() || root.dataset.secret || document.hidden) { before = 0; return; }
    var dt = before ? Math.min(0.05, (t - before) / 1000) : 0; before = t; clock += dt;
    var c = clock % 8, want = over ? 1 : c < 1.2 ? 0 : c < 2.6 ? 0.28 : c < 3.3 ? 0.12 : c < 6.4 ? 1 : 0;
    fold += clamp(want - fold, -dt * 0.95, dt * (over ? 1.9 : 0.62));
    var d = Math.min(window.devicePixelRatio || 1, 2);
    if (small.width !== SIZE * d) small.width = small.height = SIZE * d;
    c2.setTransform(d, 0, 0, d, 0, 0); c2.clearRect(0, 0, SIZE, SIZE);
    paint(c2, rest(fold, clock), fold, 0.05 * Math.sin(clock * 7) * fold);
    raf = requestAnimationFrame(idle);
  }
  function run() { if (!raf) raf = requestAnimationFrame(idle); }
  paper.addEventListener('pointerenter', function () { over = true; });
  paper.addEventListener('pointerleave', function () { over = false; });
  paper.addEventListener('focus', function () { over = true; }); paper.addEventListener('blur', function () { over = false; });
  new IntersectionObserver(function (e) { seen = e[0].isIntersecting; run(); }).observe(paper);
  document.addEventListener('visibilitychange', run);

  /* ---- In the hand ------------------------------------------------------------------------ */
  var box = null, end = null, top, sky, g, say, W, H, dpr, me, trail, phase, start, lastT, eng, ready, T, frameRaf, was, steer, light, spin, shown;
  function engine() { /* the script may be there already; its address is on the tag of the journey */
    if (window.raCosmos) return Promise.resolve();
    var tag = document.querySelector('script[data-cosmos]');
    return new Promise(function (ok, no) { if (!tag) { no(); return; } var s = document.createElement('script'); s.src = tag.getAttribute('data-cosmos'); s.onload = ok; s.onerror = no; document.head.appendChild(s); });
  }
  function size() {
    if (!box) return;
    W = box.clientWidth; H = box.clientHeight; dpr = Math.min(window.devicePixelRatio || 1, 2);
    top.width = W * dpr; top.height = H * dpr;
    if (eng) { eng.resize(W, H, dpr); eng.page(letter(), W / 2, H / 2); }
  }
  function letter() { /* what the monitor on the desk shows */
    var c = document.createElement('canvas'), x = c.getContext('2d'), u = Math.min(W, H) * dpr;
    c.width = W * dpr; c.height = H * dpr;
    x.fillStyle = '#141110'; x.fillRect(0, 0, c.width, c.height);
    x.translate(c.width / 2, c.height / 2);
    var w = u * 0.21, h = u * 0.14, y = -u * 0.09;
    x.strokeStyle = '#f0a06a'; x.lineWidth = u * 0.012; x.lineJoin = 'round';
    x.strokeRect(-w, y - h, w * 2, h * 2); x.beginPath(); x.moveTo(-w, y - h); x.lineTo(0, y + h * 0.2); x.lineTo(w, y - h); x.stroke();
    x.fillStyle = '#f2efe9'; x.textAlign = 'center'; x.font = 'italic ' + u * 0.105 + 'px "Instrument Serif", serif'; x.fillText(TEXT.mail, 0, u * 0.21);
    return c;
  }
  function take(x, y) {
    if (box || !on()) return false;
    end = window.raSecrets.claim('plane');
    if (!end) return false;
    was = document.activeElement;
    box = document.createElement('div'); box.className = 'plane-box';
    box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', TEXT.dialog);
    box.innerHTML = '<canvas class="plane-sky" aria-hidden="true"></canvas><canvas class="plane-top" aria-hidden="true"></canvas><p class="plane-say" aria-live="polite"><b></b><span></span></p><button type="button" class="btn btn-ghost plane-skip"></button>';
    sky = box.firstChild; top = sky.nextSibling; g = top.getContext('2d'); say = box.querySelector('.plane-say');
    var skip = box.querySelector('button'); skip.textContent = TEXT.skip; skip.addEventListener('click', land);
    document.body.appendChild(box); paper.classList.add('plane-gone');
    eng = null; ready = false; shown = ''; trail = []; phase = 'hand'; steer = null; spin = 0; lastT = 0; light = DAYLIGHT; T = 0;
    me = { x: x, y: y, vx: 0, vy: 0, tx: x, ty: y, s: 38, yaw: -0.75, pitch: 0.5, roll: 0.12, tilt: 0.22 };
    size();
    engine().then(function () {
      if (!box || !window.raCosmos) return;
      eng = window.raCosmos(sky); if (!eng) return;
      light = { k: [[226, 214, 206], [46, 42, 52]], s: [[255, 214, 172], [96, 62, 66]], d: [[255, 253, 248], [126, 134, 150]] }[eng.light.light];
      eng.lost = function () { if (phase !== 'desk') land(); };
      size(); eng.load(function () {}).then(function () { ready = true; }, function () { if (box) land(); });
    }).catch(function () {});
    box.addEventListener('pointermove', function (e) { if (phase === 'sky') steer = [e.clientX / W * 2 - 1, e.clientY / H * 2 - 1]; });
    box.addEventListener('pointerdown', function (e) { if (phase === 'sky' && !e.target.closest('button') && !spin) spin = 0.001; });
    box.addEventListener('wheel', function (e) { e.preventDefault(); }, { passive: false });
    frameRaf = requestAnimationFrame(frame);
    return true;
  }
  function launch(vx, vy) {
    var v = Math.hypot(vx, vy);
    if (v < 420) { vx = 520; vy = -560; } else if (v > 2100) { vx *= 2100 / v; vy *= 2100 / v; }
    me.vx = vx; me.vy = vy; phase = 'page'; start = performance.now();
    box.querySelector('button').focus({ preventScroll: true });
  }
  var hold = null;
  paper.addEventListener('pointerdown', function (e) { if (!e.isPrimary || e.button) return; hold = { x: e.clientX, y: e.clientY, log: [], moved: false }; try { paper.setPointerCapture(e.pointerId); } catch (x) { /* already gone */ } });
  paper.addEventListener('pointermove', function (e) {
    if (!hold || !e.isPrimary) return;
    if (!hold.moved) { if (Math.hypot(e.clientX - hold.x, e.clientY - hold.y) < 8) return; if (!take(e.clientX, e.clientY)) { hold = null; return; } hold.moved = true; }
    if (phase !== 'hand') return;
    me.tx = e.clientX; me.ty = e.clientY; hold.log.push([e.clientX, e.clientY, e.timeStamp]); if (hold.log.length > 6) hold.log.shift();
  });
  paper.addEventListener('pointerup', function (e) {
    if (hold && hold.moved && phase === 'hand') { var a = hold.log[0], dt = Math.max(8, e.timeStamp - a[2]) / 1000; launch((e.clientX - a[0]) / dt, (e.clientY - a[1]) / dt); }
  });
  paper.addEventListener('pointercancel', function () { if (hold && hold.moved && phase === 'hand') launch(0, 0); hold = null; });
  paper.addEventListener('click', function () {
    var h = hold; hold = null;
    if (h && h.moved) return;
    var r = small.getBoundingClientRect();
    if (take(r.left + r.width / 2, r.top + r.height / 2)) launch(0, 0);
  });

  /* ---- The flight: seconds after the clouds -> moment of the journey, running backwards ------- */
  var WAY = [[0, 6.55], [1.6, 6.15], [3.6, 5.2], [6.2, 4.2], [8.8, 3.35], [11, 2.45], [13, 1.45], [14.6, 1.05]], LONG = 14.6;
  function moment(s) {
    var i = 0, n = WAY.length; if (s >= LONG) return WAY[n - 1][1];
    while (WAY[i + 1][0] < s) i++;
    function m(j) { return j <= 0 || j >= n - 1 ? 0 : (WAY[j + 1][1] - WAY[j - 1][1]) / (WAY[j + 1][0] - WAY[j - 1][0]); }
    var h = WAY[i + 1][0] - WAY[i][0], k = (s - WAY[i][0]) / h, k2 = k * k, k3 = k2 * k;
    return (2 * k3 - 3 * k2 + 1) * WAY[i][1] + (k3 - 2 * k2 + k) * h * (i ? m(i) : -0.2) + (3 * k2 - 2 * k3) * WAY[i + 1][1] + (k3 - k2) * h * m(i + 1);
  }
  function words(t) {
    var id = t > 5.4 ? 'clouds' : t > 2.5 ? 'city' : 'window';
    if (id === shown) return; shown = id;
    say.firstChild.textContent = TEXT[id];
    say.lastChild.textContent = id === 'city' ? new Intl.DateTimeFormat(EN ? 'en-GB' : 'hu-HU', { timeZone: 'Europe/Budapest', hour: '2-digit', minute: '2-digit' }).format(new Date()) + ' · © OpenStreetMap contributors' : '';
  }
  function frame(t) {
    if (!box) return;
    if (!on()) { close(); return; } /* motion was switched off */
    frameRaf = requestAnimationFrame(frame);
    var dt = lastT ? Math.min(0.05, (t - lastT) / 1000) : 0.016, s = t / 1000, flap = 0.05 * Math.sin(s * 9); lastT = t;
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    if (phase === 'hand') {
      var k = 1 - Math.exp(-dt * 22), ox = me.x; me.x += (me.tx - me.x) * k; me.y += (me.ty - me.y) * k;
      me.roll += (clamp((me.x - ox) * 0.03, -0.7, 0.7) + 0.12 - me.roll) * 0.2; me.s += (52 - me.s) * k * 0.4; fold = Math.min(1, fold + dt * 3.2);
      paint(g, me, fold, flap); return;
    }
    fold = Math.min(1, fold + dt * 3.2);
    if (phase === 'page') page(dt, s, flap, t); else if (phase === 'sky') city(dt, s, flap, t); else if (phase === 'desk') desk(t);
  }
  function page(dt, s, flap, t) { /* round and round over the page until the city is there */
    var age = (performance.now() - start) / 1000, cx = W * 0.5, cy = H * 0.45, R = Math.min(W, H) * 0.3, a = Math.atan2(me.y - cy, me.x - cx) + 0.75, want = 760 + Math.min(W, H) * 0.2;
    var ax = cx + Math.cos(a) * R * Math.min(1.5, W / H) - me.x, ay = cy + Math.sin(a) * R - me.y, d = Math.hypot(ax, ay) || 1, pullIn = smooth(0.12, 0.9, age), k = 1 - Math.exp(-dt * 4.2 * pullIn);
    var ovx = me.vx, ovy = me.vy;
    me.vx += (ax / d * want - me.vx) * k; me.vy += (ay / d * want - me.vy) * k; me.x += me.vx * dt; me.y += me.vy * dt;
    var v = Math.hypot(me.vx, me.vy) || 1, turn = (ovx * me.vy - ovy * me.vx) / (v * v) / Math.max(dt, 0.004), h = heading(me.vx, v * 0.42, -me.vy);
    me.yaw = h.yaw; me.pitch = h.pitch; me.tilt = 0.15; me.roll += (clamp(turn * 0.32, -1.1, 1.1) - me.roll) * 0.14; me.s += (50 - me.s) * 0.06;
    dash(); paint(g, me, fold, flap);
    if (eng && ready && age > 1.5) { /* off into the clouds */
      root.classList.add('in-depth'); box.classList.add('plane-high'); phase = 'sky'; start = performance.now(); eng.rest(); T = 0; trail = [];
      me.sx = me.x; me.sy = me.y; me.from = { yaw: me.yaw, pitch: me.pitch, roll: me.roll };
    } else if (age > 14 || (!eng && age > 3)) land(); /* no graphics card or no network: the letter counts */
  }
  function dash() { /* the dotted line every paper plane leaves in the comics */
    var q = trail[trail.length - 1];
    if (!q || Math.hypot(me.x - q[0], me.y - q[1]) > 15) trail.push([me.x, me.y]);
    if (trail.length > 34) trail.shift();
    g.fillStyle = '#f0a06a';
    trail.forEach(function (p, i) { if (i > trail.length - 4) return; g.globalAlpha = i / trail.length * 0.8; g.beginPath(); g.arc(p[0], p[1], 2, 0, TAU); g.fill(); });
    g.globalAlpha = 1;
  }
  function near(a, b, k) { return a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k; }
  function city(dt, s, flap, t) {
    /* the way takes its time: a slow machine sees fewer pictures, not a faster flight */
    T += dt; var at = moment(T);
    try { eng.render(at, t, 0); } catch (e) { land(); return; }
    words(at);
    var small = Math.min(W, H), into = smooth(0, 1.6, T), home = smooth(LONG - 5.2, LONG - 0.7, T), q = home > 0 ? eng.monitor(at) : null;
    var sx = steer ? steer[0] : 0, sy = steer ? steer[1] : 0, free = into * (1 - home);
    var x = W * 0.5 + (Math.sin(s * 0.62) * 0.14 + sx * 0.24) * W * free, y = H * 0.56 + (Math.sin(s * 0.93 + 1) * 0.07 + sy * 0.17) * H * free, size = small * 0.105;
    if (q) { var mx = (q[0][0] + q[2][0]) / 2, my = q[2][1] + (q[2][1] - q[0][1]) * 0.10; x = mix(x, mx, home); y = mix(y, my, home); size = mix(size, Math.min(size, Math.max(5, (q[2][0] - q[0][0]) * 0.10)), home); }
    x = mix(me.sx, x, into); y = mix(me.sy, y, into);
    var vx = (x - me.x) / Math.max(dt, 0.004), vy = (y - me.y) / Math.max(dt, 0.004), ease = 1 - Math.exp(-dt * 5);
    me.x = x; me.y = y; me.s += (size - me.s) * ease;
    if (spin) { spin += dt / 0.95; if (spin >= 1) spin = 0; } /* a click is a barrel roll */
    me.yaw = near(me.yaw, clamp(-vx / small * 0.9, -0.7, 0.7), ease); me.pitch = near(me.pitch, clamp(-vy / small * 0.8, -0.5, 0.5) - 0.06, ease);
    me.bank = mix(me.bank || me.from.roll, clamp(vx / small * 1.5, -0.95, 0.95), ease); me.roll = me.bank + smooth(0, 1, spin) * TAU; me.tilt += (0.46 - me.tilt) * ease;
    paint(g, me, 1, flap, light);
    if (T >= LONG + 0.5) land();
  }
  function land() {
    if (!box || phase === 'desk') return;
    var far = phase === 'sky'; phase = 'desk';
    if (!far && !(eng && ready)) box.classList.add('plane-high');
    if (eng && ready) box.classList.add('plane-high');
    root.classList.add('in-depth'); box.classList.add('plane-landed');
    var card = document.createElement('div'); card.className = 'plane-card';
    card.innerHTML = '<h2></h2><p></p><div><a class="btn btn-primary"></a><button type="button" class="btn btn-ghost"></button></div>';
    card.children[0].textContent = TEXT.done; card.children[1].textContent = TEXT.sub;
    var a = card.querySelector('a'), b = card.querySelector('button'); a.href = mail.href; a.textContent = TEXT.write; b.textContent = TEXT.back;
    b.addEventListener('click', close); box.appendChild(card); a.focus({ preventScroll: true });
    /* the letter opens by itself; where the browser wants a click for that, the button is there */
    setTimeout(function () { if (box && phase === 'desk') a.click(); }, 1100);
  }
  function desk(t) { if (eng && ready) { try { eng.render(1.05, t, 0); } catch (e) { eng = null; } }
    if (T > LONG && me.s < 40) paint(g, me, 1, 0, light); }
  function close() {
    if (!box) return;
    var old = box, e = eng, back = was; cancelAnimationFrame(frameRaf); box = eng = null; phase = ''; hold = null; fold = 0; over = false; clock = 0;
    paper.classList.remove('plane-gone'); old.classList.add('plane-out');
    setTimeout(function () { old.remove(); if (e) e.end(); }, 420);
    if (end) { end(); end = null; }
    if (back && back.focus && back !== document.body) back.focus({ preventScroll: true });
    run();
  }
  window.addEventListener('resize', size);
  document.addEventListener('ra:motion', function () { if (box) close(); paper.hidden = !on(); run(); });
  document.addEventListener('keydown', function (e) {
    if (!box) return;
    if (e.key === 'Escape') { e.preventDefault(); close(); }
    else if (e.key === 'Tab') { e.preventDefault(); var all = [].filter.call(box.querySelectorAll('a, button'), function (q) { return q.offsetParent; }), i = all.indexOf(document.activeElement); if (all.length) all[(i + (e.shiftKey ? all.length - 1 : 1)) % all.length].focus(); }
  });
  window.raSecrets.plane = { state: function () { return { phase: phase || '', at: box && phase === 'sky' ? moment(T) : null }; }, sheet: paint };
})();
