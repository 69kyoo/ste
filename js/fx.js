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

  /* ---- Boot -------------------------------------------------------------- */
  var hero = document.querySelector('section.hero');
  if (hero) field(hero);
})();
