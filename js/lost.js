/* 404: the page fell into a black hole. The digits circle it, and the visitor
   flies a small ship home through real gravity: arrows, WASD, or holding the
   pointer where the ship should go. js/hole.js draws the hole. Without motion,
   WebGL2 or script the page is the plain text it always was. */
(function () {
  'use strict';
  var root = document.documentElement, main = document.querySelector('.nf'), me = document.currentScript, TAU = Math.PI * 2;
  var ENGINE = me && me.getAttribute('data-hole');
  function query(q) { try { return !!window.matchMedia(q).matches; } catch (e) { return false; } }
  function calm() { try { return localStorage.getItem('motion') === 'off'; } catch (e) { return false; } }
  if (!main || !ENGINE || !window.WebGL2RenderingContext || query('(forced-colors: active)')) return;
  if (navigator.connection && navigator.connection.saveData) return;
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  /* ---- Words, in both languages: the page does not know who is lost --------- */
  var HINT = query('(pointer: coarse)')
    ? ['Repülj haza!', 'Tartsd az ujjad ott, ahová mennél.', 'Fly home! Hold your finger where you want to go.']
    : ['Repülj haza!', 'Nyilak, WASD, vagy tartsd lenyomva az egeret.', 'Fly home! Arrows, WASD, or hold the mouse button.'];
  var FELL = [
    ['Spagetti lett belőled. Tessék, itt egy új hajó.', 'You are spaghetti now. Here, have a new ship.'],
    ['A fekete lyuk köszöni szépen az uzsonnát.', 'The black hole says thanks for the snack.'],
    ['Kívülről nézve te még mindig zuhansz. Addig is: új hajó.', 'Seen from outside, you are still falling. Meanwhile: a new ship.'],
    ['Befelé egyirányú. Kifelé a főoldal felé van az út.', 'It is one way in. The way out is the home page.'],
    ['Ezt Einstein előre megmondta.', 'Einstein did warn you.'],
    ['Jó hír: a hajókból sosem fogyunk ki.', 'Good news: we never run out of ships.']
  ];

  /* ---- The switch ------------------------------------------------------------ */
  var button = null, game = null, loading = null;
  function label(off) {
    if (!button) {
      button = document.createElement('button'); button.type = 'button'; button.className = 'lost-stop';
      button.addEventListener('click', function () {
        var stop = !!game;
        try { if (stop) localStorage.setItem('motion', 'off'); else localStorage.removeItem('motion'); } catch (e) { /* this visit only */ }
        if (stop) { game.end(); label(true); } else start();
      });
      main.appendChild(button);
    }
    button.innerHTML = off ? 'Animációk folytatása <span lang="en">/ Resume motion</span>' : 'Animációk szüneteltetése <span lang="en">/ Pause motion</span>';
    if (off) button.setAttribute('data-off', ''); else button.removeAttribute('data-off');
  }
  function plain() { root.classList.remove('lost'); }
  function start() {
    if (game || query('(prefers-reduced-motion: reduce)')) return;
    root.classList.add('lost'); /* the text makes room at once, the sky fades in when it is there */
    label(false);
    if (!loading) loading = window.raHole ? Promise.resolve() : new Promise(function (ok, no) {
      var s = document.createElement('script');
      s.src = ENGINE; s.onload = ok; s.onerror = no; document.head.appendChild(s);
    });
    loading.then(function () {
      if (!game && !calm() && !play()) throw 0;
    }).catch(function () { plain(); if (button) { button.remove(); button = null; } });
  }

  /* ---- Pictures -------------------------------------------------------------- */
  function sheet(w, h, draw) { var c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); return c; }
  function digit(ch) {
    return sheet(384, 512, function (g) {
      g.font = '400 560px "Instrument Serif", Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
      var m = g.measureText(ch), h = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent, k = Math.min(440 / h, 330 / m.width);
      g.translate(192, 256 + h * k / 2 - m.actualBoundingBoxDescent * k); g.scale(k, k);
      g.fillStyle = g.strokeStyle = '#fff'; g.lineWidth = 10; g.lineJoin = 'round'; /* a little more body: thin hairlines vanish in flight */
      g.strokeText(ch, 0, 0); g.fillText(ch, 0, 0);
    });
  }
  function craft() { /* nose to the right */
    return sheet(256, 256, function (g) {
      g.translate(128, 128);
      function shape(p, fill) { g.beginPath(); p.forEach(function (c, i) { if (!i) g.moveTo(c[0], c[1]); else if (c.length === 2) g.lineTo(c[0], c[1]); else g.bezierCurveTo.apply(g, c); }); g.closePath(); g.fillStyle = fill; g.fill(); }
      function grad(a, b, c) { var q = g.createLinearGradient(0, -80, 0, 80); q.addColorStop(0, a); q.addColorStop(0.5, b); q.addColorStop(1, c); return q; }
      shape([[-92, -20], [-64, -26], [-64, 26], [-92, 20]], '#3a3532');                                     /* nozzle */
      shape([[-70, -22], [-96, -78], [-66, -80], [-4, -30]], grad('#f7b88a', '#e8915a', '#b8622f'));         /* wings */
      shape([[-70, 22], [-96, 78], [-66, 80], [-4, 30]], grad('#f0a06a', '#d97f48', '#9c4d22'));
      shape([[-72, 0], [-72, -34, -20, -40, 24, -34], [70, -28, 98, -10, 108, 0], [98, 10, 70, 28, 24, 34], [-20, 40, -72, 34, -72, 0]], grad('#ffffff', '#e9e4db', '#8d857b'));
      shape([[-52, -31], [-40, -34], [-40, 34], [-52, 31]], '#f0a06a');
      var w = g.createRadialGradient(44, -8, 2, 40, 0, 26); w.addColorStop(0, '#9fd2e6'); w.addColorStop(0.5, '#2c5061'); w.addColorStop(1, '#121b21');
      g.fillStyle = w; g.beginPath(); g.ellipse(40, 0, 25, 16, 0, 0, TAU); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 4; g.stroke();
      g.strokeStyle = 'rgba(60,50,44,.35)'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(-34, -35); g.lineTo(-34, 35); g.moveTo(6, -35); g.lineTo(6, 35); g.stroke();
    });
  }

  /* ---- Shaders ------------------------------------------------------------------ */
  function shaders(E) {
    var H = E.head;
    return {
      /* a digit is a stack of slices, so it has a thickness; every point of it is
         stretched by the tide and bent by the lens on its own */
      num: E.program(H + 'layout(location=0) in vec2 aG;uniform vec3 uP,uX,uZ;uniform vec2 uC,uSize,uD;uniform float uRs,uTide,uThick;out vec3 vA;out vec3 vB;' + E.lens +
        'void main(){float k=float(gl_InstanceID)/11.;vec2 l=(aG-.5)*uD;vec3 r=uX*l.x+vec3(0,l.y,0)+uZ*(k-.5)*uThick,q=normalize(uP);' +
        'r+=q*dot(r,q)*uTide;vec3 p=uP+r;p.xy*=1./(1.-p.z/34.);vec2 v=lens(p.xy,p.z);vA=vec3(aG,p.z);vB=vec3(k,length(p),dot(q.xy,normalize(uX.xy+1e-4)));' +
        'vec2 o=uC+v*uRs;gl_Position=vec4(o.x/uSize.x*2.-1.,1.-o.y/uSize.y*2.,0,1);}',
      H + 'in vec3 vA;in vec3 vB;uniform sampler2D uA;uniform float uSide,uLit;uniform vec3 uP;out vec4 o;void main(){' +
        'if((uSide<0.&&vA.z>=0.)||(uSide>0.&&vA.z<0.))discard;float a=texture(uA,vA.xy).a;if(a<.01)discard;' +
        'vec2 h=-normalize(uP.xy*vec2(1.,1.)+1e-3)*vec2(1.,1.33)*.016;' + /* towards the hole: that edge catches its light */
        'float rim=clamp(a-texture(uA,vA.xy+h).a,0.,1.),face=step(.99,vB.x),near=1.-smoothstep(4.,9.,vB.y);' +
        'vec3 side=mix(vec3(.16,.06,.025),vec3(.95,.42,.16),pow(vB.x,2.)*.55+.25*uLit);' +
        'vec3 front=mix(vec3(.84,.63,.47),vec3(1.,.95,.88),clamp(.35+uLit*.65+(.5-vA.y)*.35,0.,1.));front=mix(front,vec3(1.,.62,.36),near*.45);front+=vec3(1.,.72,.45)*rim*1.3;' +
        'vec3 c=mix(side,front,face);if(uSide==0.){o=vec4(c*a*face*(.05+rim*.5),0.);return;}o=vec4(c*a,a);}'),
      ship: E.program(H + 'uniform vec2 uAt,uSize,uPull;uniform float uTurn,uBig,uLong;out vec2 vU;void main(){vec2 g=vec2(gl_VertexID&1,(gl_VertexID>>1)&1);vU=g;' +
        'vec2 l=(g-.5)*uBig;l=mat2(cos(uTurn),sin(uTurn),-sin(uTurn),cos(uTurn))*l;float d=dot(l,uPull);l=(l-uPull*d)/sqrt(uLong)+uPull*d*uLong;' +
        'vec2 o=uAt+l;gl_Position=vec4(o.x/uSize.x*2.-1.,1.-o.y/uSize.y*2.,0,1);}',
      H + 'in vec2 vU;uniform sampler2D uA;uniform float uRed;out vec4 o;void main(){vec4 t=texture(uA,vU);t.rgb=mix(t.rgb,t.a*vec3(1.,.42,.14)*(.35+dot(t.rgb,vec3(.5))),uRed);o=t*(1.-smoothstep(.75,1.,uRed));}'),
      dots: E.program(H + 'layout(location=1) in vec4 aP;layout(location=2) in vec4 aC;uniform vec2 uSize;uniform float uDpr;out vec4 vC;void main(){vC=aC;gl_PointSize=aP.z*uDpr;gl_Position=vec4(aP.x/uSize.x*2.-1.,1.-aP.y/uSize.y*2.,0,1);}',
      H + 'in vec4 vC;out vec4 o;void main(){vec2 d=gl_PointCoord*2.-1.;o=vec4(vC.rgb*vC.a*exp(-dot(d,d)*4.),0.);}'),
      door: E.program(H + 'uniform vec2 uAt,uSize;uniform float uBig;out vec2 vU;void main(){vec2 g=vec2(gl_VertexID&1,(gl_VertexID>>1)&1);vU=g*2.-1.;vec2 o=uAt+vU*uBig;gl_Position=vec4(o.x/uSize.x*2.-1.,1.-o.y/uSize.y*2.,0,1);}',
      H + 'in vec2 vU;uniform float uT,uNear;uniform vec3 uTint;out vec4 o;void main(){float r=length(vU),a=atan(vU.y,vU.x);if(r>1.)discard;' +
        'float w=.02,ring=exp(-pow((r-.3-.012*sin(uT*2.))/w,2.))*(.75+.25*sin(a*3.-uT*1.6)),out_=0.;' +
        'for(int i=0;i<2;i++){float p=fract(uT*.32+float(i)*.5);out_+=exp(-pow((r-.3-p*.62)/.012,2.))*(1.-p)*(1.-p)*.8;}' +
        'float core=exp(-r*r*70.)*1.3+exp(-r*r*9.)*.3,ray=exp(-abs(vU.x)*46.)*exp(-abs(vU.y)*3.6)+exp(-abs(vU.y)*46.)*exp(-abs(vU.x)*3.6);' +
        'float f=smoothstep(1.,.6,r);vec3 c=uTint*(ring*1.3+out_+core*.8+ray*.5)+vec3(1.,.95,.88)*exp(-r*r*260.)*1.2;o=vec4(c*f*(.8+.7*uNear),0.);}')
    };
  }

  /* ---- The game ------------------------------------------------------------------ */
  function play() {
    if (!window.raHole) return false;
    var sky = document.createElement('canvas'); sky.className = 'lost-sky'; sky.setAttribute('aria-hidden', 'true');
    var E = window.raHole.engine(sky);
    if (!E) return false;
    var gl = E.gl, P = shaders(E);
    if (E.bad) { E.end(); return false; }
    function el(tag, cls, text) { var e = document.createElement(tag); e.className = cls; if (text) e.textContent = text; return e; }
    var tags = [el('span', 'lost-tag', 'Főoldal'), el('span', 'lost-tag', 'English')], say = el('p', 'lost-say'), time = el('span', 'lost-time'), warp = el('div', 'lost-warp');
    tags.concat(time, warp).forEach(function (e) { e.setAttribute('aria-hidden', 'true'); }); say.setAttribute('role', 'status');
    var added = [sky].concat(tags, say, time, warp);
    added.forEach(function (e) { document.body.appendChild(e); });

    /* drawn much smaller than painted: smooth steps in between */
    function skin(c) { var t = E.texture(c); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); return t; }
    var ship = skin(craft()), nums = null, over = false;
    /* the display face may still be on its way */
    function letters() { if (over) return; nums = { 4: skin(digit('4')), 0: skin(digit('0')) }; }
    if (document.fonts && document.fonts.load) document.fonts.load('400 100px "Instrument Serif"', '40').then(letters, letters); else letters();

    var grid = [], NX = 16, NY = 20, vao = gl.createVertexArray(), none = gl.createVertexArray(), pvao = gl.createVertexArray(), pbuf = gl.createBuffer();
    for (var j = 0; j < NY; j++) for (var i = 0; i < NX; i++) [[0, 0], [1, 0], [0, 1], [0, 1], [1, 0], [1, 1]].forEach(function (c) { grid.push((i + c[0]) / NX, (j + c[1]) / NY); });
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(grid), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(pvao); gl.bindBuffer(gl.ARRAY_BUFFER, pbuf);
    [1, 2].forEach(function (n) { gl.enableVertexAttribArray(n); gl.vertexAttribPointer(n, 4, gl.FLOAT, false, 32, (n - 1) * 16); });
    gl.bindVertexArray(null);

    /* ---- Places ---- */
    var W = 1, H = 1, dpr = 1, rs = 20, cx = 0, cy = 0, side = false, doors = [], scrolls = false, big = 34, calmR = 6.4;
    function size() {
      W = root.clientWidth; H = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(8e6 / (W * H)));
      var first = main.querySelector('h1').getBoundingClientRect(), box = main.getBoundingClientRect(), top = first.top + window.scrollY;
      side = box.width < W * 0.7;
      main.style.setProperty('--text-h', Math.round(box.height - (first.top - box.top)) + 'px');
      /* the hole has the part of the sky without text */
      var x0 = side ? box.right : 0, y1 = side ? H : Math.max(170, top - 6), w = W - x0;
      rs = Math.min(w / 19, y1 / (side ? 14.5 : 13));
      cx = x0 + w * (side ? 0.51 : 0.5); cy = y1 * (side ? 0.5 : 0.53);
      big = clamp(rs * 1.45, 28, 56);
      doors = side ? [{ x: W - Math.max(76, w * 0.1), y: Math.max(78, H * 0.14) }, { x: W - Math.max(76, w * 0.1), y: H - Math.max(86, H * 0.15) }]
        : [{ x: W - Math.min(58, W * 0.13), y: Math.max(38, y1 * 0.13) }, { x: Math.min(58, W * 0.13), y: Math.max(38, y1 * 0.13) }];
      doors[0].href = '/'; doors[1].href = '/en/'; doors[0].tint = [1, 0.62, 0.38]; doors[1].tint = [0.95, 0.84, 0.68];
      doors.forEach(function (d, n) { d.r = clamp(rs * 0.95, 20, 38); tags[n].style.transform = 'translate(' + Math.round(d.x) + 'px,' + Math.round(d.y + d.r + 12) + 'px) translateX(-50%)'; });
      say.style.left = cx + 'px'; say.style.top = (side ? H - Math.max(20, H * 0.05) : y1 - 2) + 'px';
      say.style.maxWidth = side ? Math.round(clamp(w - 260, 230, 420)) + 'px' : '';
      time.style.left = cx + 'px'; time.style.top = Math.round(cy - rs * (side ? 6.6 : 5.9)) + 'px';
      /* the first, round orbit keeps clear of the beacons and the edges */
      calmR = Math.min(6.4, (y1 - 14 - cy + (side ? 0 : 20)) / rs);
      doors.forEach(function (d) { calmR = Math.min(calmR, (Math.hypot(d.x - cx, d.y - cy) - d.r - big * 0.6) / rs); });
      calmR = Math.max(3.9, calmR);
      say.classList.toggle('lost-tight', side ? H < 560 : y1 < 420);
      scrolls = document.documentElement.scrollHeight > H + 2;
      sky.style.touchAction = scrolls ? 'pan-y' : 'none';
      E.resize(W, H, dpr);
    }

    /* ---- The ship: positions and speeds in rs, so every screen plays the same ---- */
    var GM = 210, PUSH = 11, s = null, trail = [], keys = {}, aim = null, fallen = 0, sayT = 0, away = false, played = false; /* beacons only take ships that somebody flies */
    function spawn() {
      played = false;
      var a = side ? 2.6 : 1.9, r = calmR, v = Math.sqrt(GM / r); /* a round orbit: whoever does nothing is safe */
      s = { x: Math.cos(a) * r, y: Math.sin(a) * r, vx: -Math.sin(a) * v, vy: Math.cos(a) * v, turn: a + Math.PI / 2, fall: 0, born: 0, on: 0 };
    }
    function tell(lines, ms) {
      say.textContent = ''; say.classList.remove('lost-gone');
      var b = el('b', '', lines[0]); b.style.fontWeight = 400; say.appendChild(b);
      lines.slice(1).forEach(function (t, n) { var q = el('span', '', t); if (n === lines.length - 2) q.lang = 'en'; say.appendChild(q); });
      clearTimeout(sayT); sayT = setTimeout(function () { say.classList.add('lost-gone'); }, ms);
    }
    function pull(x, y) { var r = Math.hypot(x, y), g = -GM / (r * r * r); return [x * g, y * g, r]; }
    function wish() { /* where the visitor pushes: a direction, and how hard */
      var x = (keys.ArrowRight || keys.d ? 1 : 0) - (keys.ArrowLeft || keys.a ? 1 : 0), y = (keys.ArrowDown || keys.s ? 1 : 0) - (keys.ArrowUp || keys.w ? 1 : 0), l = Math.hypot(x, y);
      if (l) return [x / l * PUSH - s.vx * 0.5, y / l * PUSH - s.vy * 0.5];
      if (!aim) return null;
      var dx = (aim[0] - cx) / rs - s.x, dy = (aim[1] - cy) / rs - s.y, d = Math.hypot(dx, dy);
      if (d < 0.35) return null;
      var v = Math.min(9, d * 2.4), ax = (dx / d * v - s.vx) * 3.2, ay = (dy / d * v - s.vy) * 3.2, n = Math.hypot(ax, ay), k = Math.min(1, PUSH / (n || 1));
      return [ax * k, ay * k];
    }
    function step(dt) {
      s.born += dt;
      if (s.fall) { /* past the point of no return: a last, long spiral */
        s.fall += dt / 1.05;
        var r0 = Math.hypot(s.x, s.y), a = Math.atan2(s.y, s.x) + dt * 3.2 / Math.max(0.35, 1.15 - s.fall) * s.spin, r1 = Math.max(0.9, r0 - dt * 1.9 * (0.4 + s.fall));
        s.x = Math.cos(a) * r1; s.y = Math.sin(a) * r1;
        if (s.fall >= 1) { tell(FELL[fallen++ % FELL.length], 5200); spawn(); }
        return;
      }
      var want = wish(), g = pull(s.x, s.y), ax = g[0], ay = g[1];
      s.on += ((want ? 1 : 0) - s.on) * Math.min(1, dt * 9);
      if (want) { ax += want[0]; ay += want[1]; played = true; }
      /* the edges of the screen push back gently */
      var L = (24 - cx) / rs, R = (W - 24 - cx) / rs, T = (24 - cy) / rs, B = (H - 24 - cy) / rs;
      if (s.x < L) { ax += (L - s.x) * 40; s.vx *= 1 - dt * 2; } if (s.x > R) { ax += (R - s.x) * 40; s.vx *= 1 - dt * 2; }
      if (s.y < T) { ay += (T - s.y) * 40; s.vy *= 1 - dt * 2; } if (s.y > B) { ay += (B - s.y) * 40; s.vy *= 1 - dt * 2; }
      s.vx += ax * dt; s.vy += ay * dt;
      var sp = Math.hypot(s.vx, s.vy); if (sp > 15) { s.vx *= 15 / sp; s.vy *= 15 / sp; }
      s.x += s.vx * dt; s.y += s.vy * dt;
      var to = want && Math.hypot(want[0], want[1]) > 2 ? Math.atan2(want[1], want[0]) : Math.atan2(s.vy, s.vx), d = Math.atan2(Math.sin(to - s.turn), Math.cos(to - s.turn));
      s.turn += d * Math.min(1, dt * 7);
      if (g[2] < 2.75) { s.fall = 0.001; s.spin = s.x * s.vy - s.y * s.vx < 0 ? -1 : 1; aim = null; return; }
      doors.forEach(function (dr) { if (!away && played && Math.hypot(cx + s.x * rs - dr.x, cy + s.y * rs - dr.y) < dr.r + 6) leave(dr); });
    }
    function leave(d) {
      away = true;
      warp.style.left = d.x + 'px'; warp.style.top = d.y + 'px';
      warp.style.setProperty('--full', Math.ceil(Math.hypot(Math.max(d.x, W - d.x), Math.max(d.y, H - d.y)) / 36));
      void warp.offsetWidth; warp.classList.add('lost-open');
      setTimeout(function () { location.href = d.href; }, 880);
    }
    /* back from the browser's cache: the door is closed again */
    function shown(e) { if (e.persisted && away) { away = false; warp.classList.remove('lost-open'); spawn(); frameT = 0; } }

    /* ---- What flies ---- */
    var t0 = 0, puff = 0, orbit = Math.PI / 2 - 0.35, points = [];
    function smoke(dt) {
      if (s.on > 0.25 && !s.fall && !away) for (puff += dt * 130; puff > 1; puff--) {
        var c = Math.cos(s.turn), n = Math.sin(s.turn), q = Math.random() - 0.5, k = Math.random();
        trail.push({ x: s.x * rs - c * big * 0.42 + (s.vx * rs - c * 150) * dt * k, y: s.y * rs - n * big * 0.42 + (s.vy * rs - n * 150) * dt * k, vx: s.vx * rs - c * 150 + -n * q * 70, vy: s.vy * rs - n * 150 + c * q * 70, a: 1, z: 7 + Math.random() * 7 });
      }
      trail = trail.filter(function (p) {
        p.a -= dt * 1.9; var g = pull(p.x / rs, p.y / rs); if (g[2] < 2.4) return false;
        p.vx += g[0] * rs * dt; p.vy += g[1] * rs * dt; p.x += p.vx * dt; p.y += p.vy * dt; return p.a > 0;
      });
      if (trail.length > 220) trail.splice(0, trail.length - 220);
    }
    function collect() {
      points.length = 0;
      trail.forEach(function (p) { points.push(cx + p.x, cy + p.y, p.z * (1.6 - p.a), 0, 1, 0.32 + p.a * 0.5, 0.1 + p.a * p.a * 0.6, p.a * 0.75); });
      if (!s.fall && !away) { /* where gravity takes the ship from here */
        var x = s.x, y = s.y, vx = s.vx, vy = s.vy, h = 0.035;
        for (var k = 1; k <= 48; k++) {
          var g = pull(x, y); if (g[2] < 2.7) break;
          vx += g[0] * h; vy += g[1] * h; x += vx * h; y += vy * h;
          if (k % 3 === 0) points.push(cx + x * rs, cy + y * rs, 5, 0, 1, 0.8, 0.6, 0.62 * (1 - k / 52));
        }
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, pbuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points), gl.DYNAMIC_DRAW);
    }
    var flying = [];
    function digits(dt) {
      /* one ellipse for all three, tilted more than the disk; closer is faster */
      flying = [-1, 0, 1].map(function (n) {
        var a = orbit + n * 0.95, r = 7.3 - 1.25 * Math.cos(a - 0.6), Y = Math.sin(a) * r, tilt = side ? 0.36 : 0.44, yaw = 0.8 * Math.cos(a);
        return { ch: n ? 4 : 0, p: [Math.cos(a) * r, Y * Math.sin(tilt) - Math.cos(a) * r * 0.12, Y * Math.cos(tilt)], x: [Math.cos(yaw), 0, -Math.sin(yaw)], z: [Math.sin(yaw), 0, Math.cos(yaw)], lit: 0.5 - 0.5 * Math.sin(a), tide: 2.2 * Math.pow(3 / r, 3) };
      }).sort(function (a, b) { return a.p[2] - b.p[2]; });
      orbit += dt * 0.34 * Math.pow(7 / (7.3 - 1.25 * Math.cos(orbit - 0.6)), 1.5);
    }
    function draw(sd) {
      if (nums) {
        gl.bindVertexArray(vao);
        flying.forEach(function (f) {
          E.use(P.num, { uA: nums[f.ch], uP: f.p, uX: f.x, uZ: f.z, uC: [cx, cy], uSize: [W, H], uD: [2.75, 3.67], uRs: rs, uTide: f.tide, uThick: 0.55, uSide: sd, uLit: f.lit });
          gl.drawArraysInstanced(gl.TRIANGLES, 0, NX * NY * 6, 12);
        });
      }
      if (sd < 0) return;
      gl.bindVertexArray(pvao); gl.blendFunc(gl.ONE, gl.ONE);
      if (points.length && sd) { E.use(P.dots, { uSize: [W, H], uDpr: dpr }); gl.drawArrays(gl.POINTS, 0, points.length / 8); }
      gl.bindVertexArray(none);
      if (sd) doors.forEach(function (d) {
        E.use(P.door, { uAt: [d.x, d.y], uSize: [W, H], uBig: d.r * 3.1, uT: t0, uTint: d.tint, uNear: clamp(1.6 - Math.hypot(cx + s.x * rs - d.x, cy + s.y * rs - d.y) / 150, 0, 1) });
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      });
      if (sd && !away) {
        var r = Math.hypot(s.x, s.y), f = s.fall;
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        E.use(P.ship, { uA: ship, uAt: [cx + s.x * rs, cy + s.y * rs], uSize: [W, H], uPull: [s.x / r, s.y / r], uTurn: s.turn, uBig: big * Math.min(1, s.born * 2.5) * (1 - f * 0.45),
          uLong: 1 + 1.1 * Math.pow(2.6 / Math.max(r, 2.6), 4) + f * f * 5, uRed: clamp(f * 1.1 + (1 - clamp((r - 2.6) / 2.4, 0, 1)) * 0.35, 0, 1) });
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
    }

    /* ---- The loop ---- */
    var raf = 0, frameT = 0, timeT = 0;
    function frame(now) {
      if (over) return;
      raf = requestAnimationFrame(frame);
      var dt = frameT ? Math.min(0.1, (now - frameT) / 1000) : 0.016; frameT = now;
      if (!W || !H) return;
      t0 += dt;
      for (var k = Math.max(1, Math.ceil(dt / 0.012)), i = 0; i < k; i++) step(dt / k);
      smoke(dt); digits(dt); collect();
      if (now - timeT > 160) { /* clocks run slower down there: gravitational time dilation, no joke */
        timeT = now;
        var r = Math.hypot(s.x, s.y), near = r < 4.6;
        time.classList.toggle('lost-near', near);
        if (near) time.textContent = '1 mp a hajón = ' + (1 / Math.sqrt(1 - 1 / Math.max(r, 1.05))).toFixed(2).replace('.', ',') + ' mp a Földön';
      }
      E.render({ x: cx, y: cy, rs: rs, t: t0, disk: 1, feed: s.fall ? Math.sin(Math.min(1, s.fall) * Math.PI) * 0.5 : 0, stars: 1, out: 8.6 }, now, draw);
      if (!sky.classList.contains('lost-on')) sky.classList.add('lost-on');
    }

    /* ---- Hands ---- */
    function key(e) {
      var k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (!/^(Arrow(Up|Down|Left|Right)|[wasd])$/.test(k)) return;
      if (e.type === 'keyup') { delete keys[k]; return; }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (scrolls && /Up|Down/.test(k)) return; /* the page itself still needs them */
      e.preventDefault(); keys[k] = true;
    }
    function down(e) { if (e.button || !e.isPrimary || (e.target.closest && e.target.closest('a, button'))) return; aim = [e.clientX, e.clientY]; if (e.pointerType === 'mouse') e.preventDefault(); }
    function move(e) { if (aim && e.isPrimary) aim = [e.clientX, e.clientY]; }
    function up() { aim = null; }
    function blur() { aim = null; keys = {}; }
    function wake() { frameT = 0; E.rest(); if (document.hidden) blur(); }
    function menu(e) { if (e.target === sky) e.preventDefault(); }
    var on = [[document, 'keydown', key], [document, 'keyup', key], [document, 'pointerdown', down], [document, 'pointermove', move], [window, 'pointerup', up], [window, 'pointercancel', up],
      [window, 'blur', blur], [window, 'resize', size], [document, 'visibilitychange', wake], [window, 'pageshow', shown], [document, 'contextmenu', menu]];
    on.forEach(function (o) { o[0].addEventListener(o[1], o[2]); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (!over) size(); });

    game = {
      end: function () {
        if (over) return;
        over = true; game = null;
        cancelAnimationFrame(raf); clearTimeout(sayT);
        on.forEach(function (o) { o[0].removeEventListener(o[1], o[2]); });
        added.forEach(function (e) { e.remove(); });
        main.style.removeProperty('--text-h');
        plain(); E.end();
      },
      /* for the tests */
      get ship() { return { x: cx + s.x * rs, y: cy + s.y * rs, falling: !!s.fall, lost: fallen }; },
      get doors() { return doors; }, hole: function () { return { x: cx, y: cy, rs: rs }; },
      put: function (x, y, vx, vy) { s.x = (x - cx) / rs; s.y = (y - cy) / rs; s.vx = vx || 0; s.vy = vy || 0; }, engine: E
    };
    sky.raLost = game;
    E.lost = function () { game && game.end(); if (button) { button.remove(); button = null; } };
    size(); spawn(); tell(HINT, 9000);
    raf = requestAnimationFrame(frame);
    return true;
  }

  /* reduced motion switched on meanwhile, or the footer switch in another tab */
  try { window.matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', function (e) { if (e.matches && game) { game.end(); if (button) { button.remove(); button = null; } } }); } catch (e) { /* old engine */ }
  window.addEventListener('storage', function (e) { if (e.key === 'motion' && e.newValue === 'off' && game) { game.end(); label(true); } });
  if (query('(prefers-reduced-motion: reduce)')) return;
  if (calm()) label(true); else start();
})();
