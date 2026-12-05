/*!
 * liquid-portrait.js — liquid cursor reveal between two images (vanilla WebGL, no dependencies)
 *
 * Usage: upload next to your index.html and add, right before </body>:
 *   <script src="liquid-portrait.js" defer></script>
 *
 * It finds your hero portrait (richardatkari1.png) in the page, lays a WebGL canvas exactly over it,
 * and reveals richardatkari2.png under the cursor with a liquid, trailing distortion.
 * The original <img> stays in the DOM (SEO, alt text, no-JS / no-WebGL fallback).
 */
(function () {
  'use strict';

  /* ---------- config: change these if your filenames differ ---------- */
  var CONFIG = {
    baseMatch: 'richardatkari1',   // substring of the src of the image shown by default
    revealSrc: 'richardatkari2.png', // image revealed under the cursor (relative to the page)
    brush: 0.21,        // brush radius as a fraction of the image's shorter side
    lingerMs: 2200,     // how long the liquid trail lasts after the cursor stops
    distortion: 0.12,   // how strongly the picture bends around the trail
    hintSweep: true     // one gentle automatic sweep on first view, so touch users see it
  };

  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  function ready(fn) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn);
    else fn();
  }

  ready(function () {
    if (location.protocol === 'file:') {
      console.warn('liquid-portrait: browsers block WebGL textures for files opened from disk (file://). ' +
        'Upload the site, or preview it through a local server (e.g. "python -m http.server" or VS Code Live Server).');
    }
    var base = null;
    var imgs = document.images;
    for (var i = 0; i < imgs.length; i++) {
      if ((imgs[i].getAttribute('src') || '').indexOf(CONFIG.baseMatch) !== -1) { base = imgs[i]; break; }
    }
    if (!base) return;

    var revealUrl = new URL(CONFIG.revealSrc, document.baseURI).href;
    var settle = new Promise(function (res) {
      var anims = base.getAnimations ? base.getAnimations() : [];
      var done = Promise.all(anims.map(function (a) { return a.finished.catch(function () {}); }));
      done.then(res); setTimeout(res, 3500);           // never wait longer than 3.5 s
    });
    Promise.all([loadImage(base.currentSrc || base.src), loadImage(revealUrl), settle])
      .then(function (r) { init(base, r[0], r[1]); })
      .catch(function () { /* leave the plain <img> untouched */ });
  });

  function loadImage(src) {
    return new Promise(function (res, rej) {
      var im = new Image();
      im.crossOrigin = 'anonymous';
      im.onload = function () { res(im); };
      im.onerror = rej;
      im.src = src;
    });
  }

  function init(base, imgA, imgB) {
    var parent = base.offsetParent || base.parentElement;
    if (parent && getComputedStyle(parent).position === 'static') parent.style.position = 'relative';

    var canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    canvas.className = 'lq';
    var cs = canvas.style;
    cs.position = 'absolute';
    cs.pointerEvents = 'none';         // the page's headline sits above the portrait, so listen on document instead
    base.insertAdjacentElement('afterend', canvas);

    var gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
    if (!gl) { canvas.remove(); return; }

    /* ---------- shaders ---------- */
    var VS = 'attribute vec2 p;varying vec2 vUv;void main(){vUv=p*0.5+0.5;gl_Position=vec4(p,0.0,1.0);}';
    var FS = [
      'precision mediump float;',
      'varying vec2 vUv;',
      'uniform sampler2D uA,uB,uM;',
      'uniform vec2 uView,uImgA,uImgB,uTexel;',
      'uniform float uTime,uDist;',
      'vec2 cover(vec2 uv,vec2 view,vec2 img){',
      '  float vr=view.x/view.y, ir=img.x/img.y;',
      '  vec2 s = vr>ir ? vec2(1.0,ir/vr) : vec2(vr/ir,1.0);',
      '  vec2 o = vec2(0.5,1.0);',              // anchor: horizontally centred, top-aligned (uv.y is up)
      '  return (uv-o)*s+o;',
      '}',
      'void main(){',
      '  float m  = texture2D(uM,vUv).r;',
      '  float gx = texture2D(uM,vUv+vec2(uTexel.x,0.0)).r - texture2D(uM,vUv-vec2(uTexel.x,0.0)).r;',
      '  float gy = texture2D(uM,vUv+vec2(0.0,uTexel.y)).r - texture2D(uM,vUv-vec2(0.0,uTexel.y)).r;',
      '  vec2 g = vec2(gx,gy);',
      '  vec2 wob = vec2(sin(vUv.y*14.0+uTime*2.2), cos(vUv.x*12.0+uTime*1.9))*0.006*m;',
      '  vec2 d = -g*uDist + wob;',
      '  float r = smoothstep(0.30,0.62, m + length(g)*0.6);',
      '  vec2 ua = cover(vUv+d*0.6,uView,uImgA);',
      '  vec2 ub = cover(vUv-d,uView,uImgB);',
      '  vec4 A = texture2D(uA,ua);',
      '  vec4 B = vec4(texture2D(uB,ub+g*0.014).r, texture2D(uB,ub).g, texture2D(uB,ub-g*0.014).b, texture2D(uB,ub).a);',
      '  vec4 c = mix(A,B,r);',
      '  float edge = smoothstep(0.30,0.50,m)*(1.0-smoothstep(0.50,0.78,m));',
      '  c.rgb += edge*0.07*c.a;',
      '  gl_FragColor = c;',
      '}'
    ].join('\n');

    function sh(type, src) {
      var s = gl.createShader(type);
      gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    }
    var prog;
    try {
      prog = gl.createProgram();
      gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS));
      gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    } catch (e) { canvas.remove(); return; }
    gl.useProgram(prog);

    var buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    function U(n) { return gl.getUniformLocation(prog, n); }
    var uView = U('uView'), uImgA = U('uImgA'), uImgB = U('uImgB'), uTexel = U('uTexel'),
        uTime = U('uTime'), uDist = U('uDist');

    function makeTex(unit) {
      var t = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      return t;
    }
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    makeTex(0); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, imgA);
    makeTex(1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, imgB);
    makeTex(2); // mask, filled below
    gl.uniform1i(U('uA'), 0); gl.uniform1i(U('uB'), 1); gl.uniform1i(U('uM'), 2);
    gl.uniform2f(uImgA, imgA.naturalWidth, imgA.naturalHeight);
    gl.uniform2f(uImgB, imgB.naturalWidth, imgB.naturalHeight);
    gl.uniform1f(uDist, CONFIG.distortion);

    /* ---------- trail mask (2D canvas -> texture) ---------- */
    var mask = document.createElement('canvas');
    var mctx = mask.getContext('2d');
    var mw = 256, mh = 256;

    function sizeMask(w, h) {
      mw = 256;
      mh = Math.max(64, Math.min(512, Math.round(256 * h / Math.max(w, 1))));
      mask.width = mw; mask.height = mh;
      mctx.fillStyle = '#000'; mctx.fillRect(0, 0, mw, mh);
      gl.uniform2f(uTexel, 1.5 / mw, 1.5 / mh);
    }

    /* ---------- layout sync: keep the canvas exactly over the <img> ---------- */
    var cw = 0, ch = 0, last = { l: -1, t: -1, w: -1, h: -1 };
    function syncLayout() {
      var l = base.offsetLeft, t = base.offsetTop, w = base.offsetWidth, h = base.offsetHeight;
      if (l !== last.l || t !== last.t || w !== last.w || h !== last.h) {
        last = { l: l, t: t, w: w, h: h };
        cs.left = l + 'px'; cs.top = t + 'px'; cs.width = w + 'px'; cs.height = h + 'px';
        var dpr = Math.min(window.devicePixelRatio || 1, 2);
        var nw = Math.max(1, Math.round(w * dpr)), nh = Math.max(1, Math.round(h * dpr));
        if (nw !== cw || nh !== ch) {
          cw = canvas.width = nw; ch = canvas.height = nh;
          gl.viewport(0, 0, cw, ch);
          gl.uniform2f(uView, cw, ch);
          sizeMask(w, h);
        }
        needsDraw = true;
      }
    }

    /* ---------- pointer handling ---------- */
    var px = null, py = null, energyUntil = 0, needsDraw = true, visible = true, started = false;

    function stamp(x, y, strength) {
      var r = CONFIG.brush * Math.min(mw, mh) * (0.8 + strength * 0.8);
      var g = mctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(255,255,255,0.9)');
      g.addColorStop(0.5, 'rgba(255,255,255,0.45)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      mctx.fillStyle = g;
      mctx.beginPath(); mctx.arc(x, y, r, 0, 6.2832); mctx.fill();
    }

    function moveTo(cx, cy) {
      var rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      var x = (cx - rect.left) / rect.width * mw;
      var y = (cy - rect.top) / rect.height * mh;
      if (px === null) { px = x; py = y; }
      var dx = x - px, dy = y - py, dist = Math.hypot(dx, dy);
      var steps = Math.max(1, Math.ceil(dist / (mw * 0.012)));
      var speed = Math.min(1, dist / (mw * 0.12));
      for (var s = 1; s <= steps; s++) stamp(px + dx * s / steps, py + dy * s / steps, speed);
      px = x; py = y;
      energyUntil = performance.now() + CONFIG.lingerMs;
      needsDraw = true; started = true;
    }

    function inside(e) {
      var r = canvas.getBoundingClientRect();
      return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    }
    document.addEventListener('pointermove', function (e) {
      if (!visible) return;
      if (inside(e)) moveTo(e.clientX, e.clientY); else px = null;
    }, { passive: true });
    document.addEventListener('pointerdown', function (e) {
      px = null; if (visible && inside(e)) moveTo(e.clientX, e.clientY);
    }, { passive: true });

    /* ---------- hint sweep (once, when first visible) ---------- */
    var hinted = !CONFIG.hintSweep, hintStart = 0;
    function runHint(now) {
      if (hinted) return;
      if (!hintStart) hintStart = now;
      var t = (now - hintStart) / 1400;
      if (t >= 1 || started) { hinted = true; return; }
      var rect = canvas.getBoundingClientRect();
      moveTo(rect.left + rect.width * (0.2 + 0.6 * t),
             rect.top + rect.height * (0.55 + 0.12 * Math.sin(t * 6.283)));
    }

    /* ---------- render loop ---------- */
    var raf = 0, t0 = performance.now(), maskTex = null, hiddenBase = false;

    function frame(now) {
      raf = 0;
      syncLayout();
      if (visible) runHint(now);
      var active = now < energyUntil;

      if (active || needsDraw) {
        if (active) {
          mctx.fillStyle = 'rgba(0,0,0,0.05)';
          mctx.fillRect(0, 0, mw, mh);
        } else {
          mctx.fillStyle = '#000'; mctx.fillRect(0, 0, mw, mh); // fully settle
        }
        gl.activeTexture(gl.TEXTURE2);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, mask);
        gl.uniform1f(uTime, (now - t0) / 1000);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        needsDraw = active;
        if (!hiddenBase) { base.style.visibility = 'hidden'; hiddenBase = true; }
      }
      schedule();
    }
    function schedule() { if (!raf && visible && !document.hidden) raf = requestAnimationFrame(frame); }

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (en) {
        visible = en[0].isIntersecting; if (visible) schedule();
      }, { threshold: 0.01 }).observe(canvas);
    }
    document.addEventListener('visibilitychange', schedule);
    if ('ResizeObserver' in window) new ResizeObserver(function () { needsDraw = true; schedule(); }).observe(base);
    window.addEventListener('resize', function () { needsDraw = true; schedule(); });

    canvas.addEventListener('webglcontextlost', function (e) {
      e.preventDefault(); cancelAnimationFrame(raf); raf = 0;
      base.style.visibility = ''; canvas.style.display = 'none';
    });

    syncLayout();
    needsDraw = true;
    schedule();
  }
})();
