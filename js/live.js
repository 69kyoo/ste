/* Live layer: everything below the hero that reacts to scroll and pointer,
   plus the quiet ambient motion, the boot screen and the 8-bit easter egg.
   Loaded after fx.js (uses window.raFx). Every node it adds is decorative
   and aria-hidden, except the pixel-mode status message. */
(function () {
  'use strict';
  var root = document.documentElement;
  var FX = window.raFx || { decode: function () {}, motionOK: function () { return false; }, pointerFine: function () { return false; } };
  var EN = root.lang === 'en';

  function $$(q, r) { return Array.prototype.slice.call((r || document).querySelectorAll(q)); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function deco(el) { el.setAttribute('aria-hidden', 'true'); return el; }
  function on() { return root.classList.contains('fx'); }
  function safely(fn) { try { fn(); } catch (e) { /* one broken piece never stops the rest */ } }

  /* ---- 8-bit mode: Konami code or five clicks on a portrait ------------- */
  function pixelMode() {
    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'px-defs'); deco(svg); svg.setAttribute('focusable', 'false');
    svg.innerHTML = '<filter id="px-filter" x="0" y="0"><feFlood x="4" y="4" height="2" width="2"/><feComposite width="9" height="9"/><feTile result="a"/><feComposite in="SourceGraphic" in2="a" operator="in"/><feMorphology operator="dilate" radius="4.5"/></filter>';
    document.body.appendChild(svg);
    var hide = 0, audio = null;
    /* the live region exists (empty) before anything is announced in it */
    var toast = document.createElement('div');
    toast.className = 'px-toast';
    toast.setAttribute('role', 'status');
    document.body.appendChild(toast);

    function chip(up) {
      try {
        var A = window.AudioContext || window.webkitAudioContext;
        if (!A) return;
        audio = audio || new A();
        var notes = up ? [523, 659, 784, 1047] : [784, 659, 523, 392];
        notes.forEach(function (f, n) {
          var o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + n * 0.075;
          o.type = 'square'; o.frequency.value = f;
          g.gain.setValueAtTime(0.05, t);
          g.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
          o.connect(g); g.connect(audio.destination);
          o.start(t); o.stop(t + 0.08);
        });
      } catch (e) { /* sound is a bonus */ }
    }
    function toggle() {
      var lit = root.classList.toggle('pixel');
      chip(lit);
      toast.innerHTML = lit
        ? (EN ? '8-bit mode on' : '8 bites mód bekapcsolva') + '<small>' + (EN ? 'Same code again, or Esc, switches it off.' : 'Ugyanez a kód vagy az Esc kikapcsolja.') + '</small>'
        : (EN ? '8-bit mode off' : '8 bites mód kikapcsolva');
      toast.classList.add('show');
      clearTimeout(hide);
      hide = setTimeout(function () { toast.classList.remove('show'); }, 2600);
    }
    var CODE = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'], k = 0;
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { if (!e.defaultPrevented && root.classList.contains('pixel')) toggle(); return; }
      if (e.repeat || /^(Shift|Control|Alt|Meta|CapsLock)$/.test(e.key)) return;
      var key = e.key && e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (key === CODE[k]) k++;
      else if (key === 'ArrowUp') k = k >= 2 && CODE[k] === 'ArrowDown' ? 2 : 1;
      else k = 0;
      if (k === CODE.length) { k = 0; toggle(); }
    });
    $$('.hero-portrait, .about-portrait').forEach(function (fig) {
      var clicks = [];
      fig.addEventListener('click', function () {
        var now = Date.now();
        clicks = clicks.filter(function (t) { return now - t < 3000; });
        clicks.push(now);
        if (clicks.length >= 5) { clicks = []; toggle(); }
      });
    });
  }

  /* ---- Footer switch: pause or resume all motion (WCAG 2.2.2) ----------- */
  function motionSwitch() {
    var btn = document.querySelector('.motion-toggle');
    if (!btn) return;
    var loadedCalm = false;
    try { loadedCalm = localStorage.getItem('motion') === 'off'; } catch (e) { /* storage blocked */ }
    function label(paused) {
      btn.dataset.paused = paused ? 'true' : 'false';
      btn.textContent = paused ? btn.getAttribute('data-resume') : btn.getAttribute('data-pause');
    }
    label(loadedCalm);
    btn.addEventListener('click', function () {
      var pause = btn.dataset.paused !== 'true';
      try { if (pause) localStorage.setItem('motion', 'off'); else localStorage.removeItem('motion'); } catch (e) { /* session only */ }
      label(pause);
      if (pause) {
        root.classList.remove('fx', 'boot');
        document.dispatchEvent(new Event('ra:motion'));
        document.dispatchEvent(new Event('ra:booted'));
      } else if (loadedCalm || !FX.motionOK()) {
        location.reload();
      } else {
        root.classList.add('fx');
        document.dispatchEvent(new Event('ra:motion'));
      }
    });
  }

  safely(pixelMode);
  safely(motionSwitch);

  function booted() { root.classList.remove('boot'); document.dispatchEvent(new Event('ra:booted')); }
  if (!on()) { booted(); return; }

  var fine = FX.pointerFine();
  var vw = window.innerWidth, vh = window.innerHeight;
  var hero = document.querySelector('section.hero');

  /* ---- Boot screen: once per session (flag set by js/lang.js) ----------- */
  function boot() {
    if (!root.classList.contains('boot')) return;
    /* too late: the CSS failsafe has already shown the page, never cover it again */
    if (window.performance && performance.now() > 2500) { booted(); return; }
    var lines = [
      '&gt; ssh richardatkari.hu',
      '&gt; ' + (EN ? 'loading fonts ........' : 'betűtípusok .........') + ' <b>ok</b>',
      '&gt; ' + (EN ? 'mounting canvas ......' : 'canvas csatolása ....') + ' <b>ok</b>',
      '&gt; ' + (EN ? 'decoding identity ....' : 'identitás dekódolása.') + ' <b>ok</b>'
    ];
    var el = deco(document.createElement('div'));
    el.className = 'boot-screen';
    el.innerHTML = '<div class="boot-half boot-top"></div><div class="boot-half boot-bot"></div><ul class="boot-log"></ul><span class="boot-pct">0%</span>';
    document.body.appendChild(el);
    root.classList.remove('boot');
    var log = el.querySelector('.boot-log'), pct = el.querySelector('.boot-pct');
    var i = 0, t0 = 0, TOTAL = 900;
    var opened = false;
    function finish() {
      if (opened) return;
      opened = true;
      el.classList.add('open');
      setTimeout(booted, 120);
      setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 900);
    }
    function tick(now) {
      try {
        if (!t0) t0 = now;
        var k = Math.min(1, (now - t0) / TOTAL);
        pct.textContent = Math.round(k * 100) + '%';
        while (i < lines.length && k >= i / lines.length) {
          var li = document.createElement('li'); li.innerHTML = lines[i++]; log.appendChild(li);
        }
        if (k < 1) { requestAnimationFrame(tick); return; }
        var big = document.createElement('li');
        big.className = 'boot-title';
        big.innerHTML = 'Designing the <i>codes.</i>';
        log.appendChild(big);
        setTimeout(finish, 380);
      } catch (e) { if (el.parentNode) el.parentNode.removeChild(el); booted(); }
    }
    requestAnimationFrame(tick);
    /* A background tab never runs rAF: never leave the curtain closed. */
    setTimeout(function () { if (el.parentNode) finish(); }, 2500);
  }
  safely(boot);
  setTimeout(function () { if (root.classList.contains('boot')) booted(); }, 3000);

  /* ---- Decorative layers -------------------------------------------------- */
  var bar = deco(document.createElement('div')); bar.className = 'lv-progress';
  document.body.appendChild(bar);

  var bg = deco(document.createElement('canvas')); bg.className = 'lv-bg';
  document.body.appendChild(bg);
  var ctx = bg.getContext && bg.getContext('2d'), dpr = 1;
  function sizeBg() {
    vw = window.innerWidth; vh = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    bg.width = Math.round(vw * dpr); bg.height = Math.round(vh * dpr);
  }
  sizeBg();
  window.addEventListener('resize', sizeBg);

  var light = null, lx = vw / 2, ly = vh / 2, tx = lx, ty = ly, pointer = false;
  if (fine) {
    light = deco(document.createElement('div')); light.className = 'lv-light';
    document.body.appendChild(light);
    window.addEventListener('pointermove', function (e) { tx = e.clientX; ty = e.clientY; pointer = true; light.classList.add('on'); }, { passive: true });
    document.documentElement.addEventListener('pointerleave', function () { pointer = false; light.classList.remove('on'); });
  }

  var sweep = deco(document.createElement('div')); sweep.className = 'lv-sweep';
  document.body.appendChild(sweep);
  function runSweep() { sweep.classList.remove('run'); void sweep.offsetWidth; sweep.classList.add('run'); }

  var secs = ['work', 'about', 'skills', 'contact'].map(function (id, n) {
    var s = document.getElementById(id);
    if (!s) return null;
    var num = deco(document.createElement('span'));
    num.className = 'lv-num';
    num.textContent = '0' + (n + 1);
    s.insertBefore(num, s.firstChild);
    return { el: s, num: num, prev: s.getBoundingClientRect().top };
  }).filter(Boolean);

  /* ---- Headings: rise and decode as they enter ---------------------------- */
  var heads = $$('.section-head h2, #contact-title');
  heads.forEach(function (h) { h.classList.add('lv-h'); });
  function showHead(h) {
    if (h.classList.contains('lv-on')) return;
    h.classList.add('lv-on');
    FX.decode(h, h.id === 'contact-title' ? 1700 : 1200);
  }
  var small = $$('.skill-group h3, .project h3');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        io.unobserve(e.target);
        if (e.target.classList.contains('lv-h')) showHead(e.target);
        else FX.decode(e.target, 700);
      });
    }, { threshold: 0.4 });
    heads.concat(small).forEach(function (h) { io.observe(h); });
  } else heads.forEach(function (h) { h.classList.add('lv-on'); });

  /* A fast jump (End key, anchor) can pass a heading without it ever
     intersecting: anything above the viewport is settled on scroll. */
  function settle() {
    for (var h = 0; h < heads.length; h++) {
      if (!heads[h].classList.contains('lv-on') && heads[h].getBoundingClientRect().bottom < 0) heads[h].classList.add('lv-on');
    }
  }
  window.addEventListener('scroll', settle, { passive: true });

  /* ---- The e-mail's light only runs while it is on screen ---------------- */
  var mail = document.querySelector('.contact-mail');
  if (mail && 'IntersectionObserver' in window) {
    new IntersectionObserver(function (es) {
      mail.classList.toggle('lv-vis', es[es.length - 1].isIntersecting);
    }).observe(mail);
  }

  /* ---- Lists build up one item at a time (CSS reads --i) ----------------- */
  $$('.skill-group, .facts .chips').forEach(function (g) {
    $$('li', g).forEach(function (li, i) { li.style.setProperty('--i', i); });
  });

  /* ---- About text lights up word by word with the scroll ------------------ */
  var paras = $$('.prose p').map(function (p) {
    var words = [];
    (function walk(node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (n) {
        if (n.nodeType === 3) {
          var frag = document.createDocumentFragment();
          n.nodeValue.split(/(\s+)/).forEach(function (s) {
            if (!s) return;
            if (/^\s+$/.test(s)) { frag.appendChild(document.createTextNode(s)); return; }
            var w = document.createElement('span'); w.className = 'lv-w'; w.textContent = s;
            frag.appendChild(w); words.push(w);
          });
          n.parentNode.replaceChild(frag, n);
        } else if (n.nodeType === 1) walk(n);
      });
    })(p);
    p.classList.add('lv-words');
    return { el: p, words: words, lit: -1 };
  });

  /* ---- Pointer toys (fine pointers only) ----------------------------------- */
  var medias = $$('.project-media');
  if (fine) {
    $$('.project').forEach(function (card) {
      var m = card.querySelector('.project-media');
      if (!m) return;
      card.addEventListener('pointermove', function (e) {
        var r = m.getBoundingClientRect();
        var px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5;
        m.style.setProperty('--ry', (px * 7).toFixed(2) + 'deg');
        m.style.setProperty('--rx', (-py * 5).toFixed(2) + 'deg');
        m.style.setProperty('--mx', (px * -14).toFixed(1) + 'px');
      });
      card.addEventListener('pointerleave', function () {
        m.style.removeProperty('--rx'); m.style.removeProperty('--ry'); m.style.removeProperty('--mx');
      });
    });

    var portrait = document.querySelector('.hero-portrait');
    if (hero && portrait) {
      hero.addEventListener('pointermove', function (e) {
        var r = hero.getBoundingClientRect();
        portrait.style.setProperty('--hx', (((e.clientX - r.left) / r.width - 0.5) * -16).toFixed(1) + 'px');
        portrait.style.setProperty('--hy', (((e.clientY - r.top) / r.height - 0.5) * -10).toFixed(1) + 'px');
      });
      hero.addEventListener('pointerleave', function () { portrait.style.removeProperty('--hx'); portrait.style.removeProperty('--hy'); });
    }

    $$('.btn, .nav-mail, .contact-mail').forEach(function (b) {
      b.classList.add('lv-mag');
      var pull = b.classList.contains('contact-mail') ? 0.18 : 0.3;
      b.addEventListener('pointermove', function (e) {
        if (!on()) return;
        var r = b.getBoundingClientRect();
        b.style.setProperty('--gx', ((e.clientX - r.left - r.width / 2) * pull).toFixed(1) + 'px');
        b.style.setProperty('--gy', ((e.clientY - r.top - r.height / 2) * pull * 1.3).toFixed(1) + 'px');
      });
      b.addEventListener('pointerleave', function () { b.style.removeProperty('--gx'); b.style.removeProperty('--gy'); });
    });

    $$('#menu a, .site-footer a').forEach(function (a) {
      a.addEventListener('pointerenter', function () { if (on()) FX.decode(a, 420); });
    });
  }

  /* ---- Ambient: a small label flickers into code every few seconds ------- */
  var pool = $$('.label, .project-meta, .skill-group h3, .kicker, .brand-name, .facts dt, .credential');
  function visibleNow(el) { var r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < vh && r.width > 0; }
  (function ambient() {
    if (on() && !document.hidden) {
      var vis = pool.filter(visibleNow);
      if (vis.length) FX.decode(vis[Math.floor(Math.random() * vis.length)], 480);
    }
    setTimeout(ambient, 1800 + Math.random() * 2200);
  })();

  /* ---- Page-wide dot field --------------------------------------------- */
  function drawBg(t, sy) {
    if (!ctx) return;
    var heroH = hero ? hero.offsetHeight : vh;
    var op = clamp((sy - heroH * 0.35) / (heroH * 0.45), 0, 1);
    bg.style.opacity = op;
    if (op === 0) return;
    var G = 30, off = -(sy * 0.25) % G, px = root.classList.contains('pixel');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, vw, vh);
    ctx.fillStyle = 'rgba(242,239,233,.06)';
    ctx.beginPath();
    var hot = [];
    for (var y = off; y < vh + G; y += G) {
      for (var x = G / 2; x < vw; x += G) {
        var wave = Math.sin(x * 0.006 + (y - off + sy * 0.25) * 0.004 - t * 0.0005);
        wave = wave > 0 ? Math.pow(wave, 10) : 0;
        var near = 0;
        if (pointer) { var dx = x - lx, dy = y - ly; near = clamp(1 - Math.sqrt(dx * dx + dy * dy) / 220, 0, 1); }
        var k = wave * 0.35 + near * 0.6;
        if (k > 0.03) hot.push(x, y, k);
        else if (px) ctx.rect(x - 1.5, y - 1.5, 3, 3);
        else { ctx.moveTo(x + 1, y); ctx.arc(x, y, 1, 0, 6.283); }
      }
    }
    ctx.fill();
    for (var i = 0; i < hot.length; i += 3) {
      var rr = 1 + hot[i + 2] * 1.4;
      ctx.fillStyle = 'rgba(240,160,106,' + (0.06 + hot[i + 2] * 0.6).toFixed(3) + ')';
      if (px) { rr = Math.round(rr + 1); ctx.fillRect(hot[i] - rr, hot[i + 1] - rr, rr * 2, rr * 2); }
      else { ctx.beginPath(); ctx.arc(hot[i], hot[i + 1], rr, 0, 6.283); ctx.fill(); }
    }
  }

  /* ---- One loop for everything scroll- and time-driven --------------------
     All geometry is read first, then everything is written, so a frame never
     forces an extra layout. Pieces off screen are skipped. */
  var track = document.querySelector('.marquee-track'), mx = 0, half = 0, trackOn = false;
  if (track && 'IntersectionObserver' in window) {
    new IntersectionObserver(function (es) { trackOn = es[es.length - 1].isIntersecting; }).observe(track.parentNode);
  } else trackOn = !!track;
  var lastY = window.scrollY, vel = 0, lastBg = -1000, dirty = true;
  /* geometry only changes with scroll or resize: everything else skips it */
  window.addEventListener('scroll', function () { dirty = true; }, { passive: true });
  window.addEventListener('resize', function () { dirty = true; half = 0; });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { half = 0; });
  var lastT = 0, foot = document.querySelector('.site-footer');
  function frame(t) {
    requestAnimationFrame(frame);
    if (!on()) return;
    try {
      /* read */
      var sy = window.scrollY;
      /* the journey after the footer (js/zoom.js) has no end: progress stops at the footer */
      var max = (foot ? foot.offsetTop + foot.offsetHeight : document.documentElement.scrollHeight) - vh;
      var geo = dirty;
      dirty = false;
      var mRects = geo ? medias.map(function (m) { return m.getBoundingClientRect(); }) : null;
      var pRects = geo ? paras.map(function (p) { return p.el.getBoundingClientRect(); }) : null;
      var sRects = geo ? secs.map(function (s) { return s.el.getBoundingClientRect(); }) : null;
      if (trackOn && !half) half = track.scrollWidth / 2;

      /* write (speeds are per 60 Hz frame, scaled to the real frame time) */
      var step = lastT ? clamp((t - lastT) / 16.7, 0.25, 4) : 1;
      lastT = t;
      vel += ((sy - lastY) - vel) * 0.15; lastY = sy;
      bar.style.transform = 'scaleX(' + (max > 0 ? clamp(sy / max, 0, 1) : 0).toFixed(4) + ')';
      if (light && pointer) {
        var ease = 1 - Math.pow(0.88, step);
        lx += (tx - lx) * ease; ly += (ty - ly) * ease;
        light.style.transform = 'translate3d(' + lx.toFixed(1) + 'px,' + ly.toFixed(1) + 'px,0)';
      }
      if (t - lastBg >= 32 && !root.classList.contains('in-space') && !root.classList.contains('in-depth')) { lastBg = t; drawBg(t, sy); } /* ~30 fps is plenty for a slow drift */
      if (trackOn && half) {
        mx -= (0.55 + Math.min(Math.abs(vel), 60) * 0.35) * step;
        if (mx <= -half) mx += half;
        track.style.transform = 'translate3d(' + mx.toFixed(1) + 'px,0,0)';
      }
      for (var m = 0; geo && m < medias.length; m++) {
        var r = mRects[m];
        if (r.bottom < 0 || r.top > vh) continue;
        medias[m].style.setProperty('--py', ((r.top + r.height / 2 - vh / 2) / vh * -40).toFixed(1) + 'px');
      }
      for (var p = 0; geo && p < paras.length; p++) {
        var pr = pRects[p], n = paras[p].words.length;
        var lit = Math.round(clamp((vh * 0.88 - pr.top) / (pr.height + vh * 0.3), 0, 1) * n);
        if (lit === paras[p].lit) continue;
        paras[p].lit = lit;
        for (var w = 0; w < n; w++) paras[p].words[w].classList.toggle('lit', w < lit);
      }
      for (var q = 0; geo && q < secs.length; q++) {
        var s = secs[q], sr = sRects[q];
        if (s.prev > vh * 0.55 && sr.top <= vh * 0.55 && sr.bottom > 0) runSweep();
        if (sr.top < vh * 0.9) s.num.classList.add('on');
        s.prev = sr.top;
        if (sr.bottom > 0 && sr.top < vh) s.num.style.setProperty('--ny', (sr.top * -0.22).toFixed(1) + 'px');
      }
    } catch (e) { /* keep the loop alive */ }
  }
  requestAnimationFrame(frame);
})();
