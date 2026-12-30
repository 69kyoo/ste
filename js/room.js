/* The room behind the monitor of the endless journey: a rendered panorama the
   visitor can look around in. Every group of lights was rendered on its own, so
   each lamp has a working switch: the full picture is multiplied by the share of
   the lights that are still on. The posters, the hands of the clock, the record
   and the monitor are drawn live. Loaded by js/secrets.js with css/room.css. */
(function () {
  'use strict';
  var BASE = '/assets/room/', V = 'b5b9d4c3df'; /* V: fingerprint of the assets, see tests/tools/stamp.mjs */
  var root = document.documentElement, PI = Math.PI;
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function mix(a, b, t) { return a + (b - a) * t; }

  /* ---- The furniture, in metres: x to the right, y towards the desk, z up ---- */
  var EYE = [0, 2, 1.3], SCREEN = [0, 3.86, 1.17], SW = 0.72, SH = 0.405, PW = 0.56, PH = 0.784;
  var KH = 1.5, KL = [2.994, 267.494, 17.879, 14.797, 2.063]; /* how the pictures were packed: see dec() in the shader */
  var LAMP = 4; /* the desk lamp is stronger here than on the journey: it has a job to do */
  var LIGHTS = ['lamp', 'strip', 'fairy', 'floor'];
  var THINGS = [
    { id: 'monitor', at: [0, 3.86, 1.17], label: [0, 3.86, 1.41], box: [[-0.37, 0.37, 3.85, 3.9, 0.95, 1.385]] },
    { id: 'lamp', at: [-0.68, 3.95, 1.24], label: [-0.7, 3.95, 1.4], box: [[-0.95, -0.55, 3.8, 4.15, 0.76, 1.42]] },
    { id: 'speakers', at: [0.56, 3.88, 0.9], label: [0.56, 3.88, 1.06], box: [[0.47, 0.65, 3.87, 4.07, 0.76, 1.05], [-0.65, -0.47, 3.87, 4.07, 0.76, 1.05]] },
    { id: 'strip', at: [1.05, 4.35, 1.69], label: [1.05, 4.35, 1.6], box: [[0.33, 1.77, 4.18, 4.46, 1.56, 1.76], [1.18, 1.44, 3.63, 4.14, 0, 0.5]] },
    { id: 'fairy', at: [0, 4.3, 2.84], label: [0, 4.3, 2.74], box: [[-2.15, 2.15, 4.2, 4.45, 2.68, 3.02], [-2.15, -2.05, 0.4, 4.4, 2.68, 3.02], [2.05, 2.15, 0.4, 4.4, 2.68, 3.02], [-2.1, 2.1, 0.35, 0.5, 2.78, 3.12]] },
    { id: 'vendordeb', poster: 0, at: [2.12, 3.12, 1.62] },
    { id: 'afterhours', poster: 1, at: [2.12, 2.32, 1.62] },
    { id: 'record', at: [1.915, 2.7, 0.74], label: [1.915, 2.7, 0.9], box: [[1.72, 2.12, 2.42, 2.94, 0.6, 0.8]] },
    { id: 'floor', at: [-1.72, 0.68, 1.55], label: [-1.72, 0.68, 1.82], box: [[-1.95, -1.5, 0.45, 0.91, 0, 1.76]] },
    { id: '8bit', poster: 2, at: [-2.12, 1.55, 1.62] },
    { id: 'udvar', poster: 3, at: [-2.12, 2.35, 1.62] }
  ];
  THINGS.forEach(function (o) {
    if (o.poster === undefined) return;
    var x = o.at[0], y = o.at[1], z = o.at[2];
    o.side = x > 0 ? 1 : -1;
    o.label = [x, y, z - PH / 2 - 0.06];
    o.box = [[Math.min(x, x + o.side * 0.03), Math.max(x, x + o.side * 0.03), y - PW / 2 - 0.02, y + PW / 2 + 0.02, z - PH / 2 - 0.02, z + PH / 2 + 0.12]];
  });
  var GAMES = {
    afterhours: { name: 'AfterHours: Debrecen', url: 'https://ps2.vendordeb.hu/', here: true, crop: 0.692 },
    vendordeb: { name: 'VENDORDEB', url: 'https://vendordeb.hu/', here: true, crop: 0.7 },
    '8bit': { name: 'Debrecen 8 Bit', url: 'https://8bit.richardatkari.hu/', crop: 0.52, trim: 0.088 },
    udvar: { name: 'Apex Udvar', url: 'https://game.richardatkari.hu/', crop: 0.62 }
  };
  function words(en) {
    return en ? {
      title: 'The room behind the screen', wait: 'Come on in, just finding the light switch…', back: 'Back to the journey', room: 'Back to the room',
      hint: 'Drag to look around · click whatever you like', touch: 'Drag to look around · tap whatever you like',
      monitor: 'Monitor', lamp: 'Desk lamp', speakers: 'Speakers', strip: 'LED strips', fairy: 'Fairy lights', record: 'Record player', floor: 'Floor lamp', poster: 'Poster: ',
      on: 'on', off: 'off', things: 'Things in the room', desk: 'Pick a game', deskLabel: 'The desktop of the monitor', tab: 'new tab', here: 'plays right here',
      quit: 'Leave the game', loading: 'starting…', play: 'Play it', opens: ' (opens in a new tab)', start: 'Start ', slow: 'Taking its time? ', open: 'Open it in a new tab',
      games: {
        '8bit': ['Browser game · 2D', 'A top-down pixel art walk around Kossuth tér and the Nagytemplom in Debrecen.'],
        udvar: ['Multiplayer · 2D and 3D', 'A multiplayer browser action game: one world in two views, 2D and 3D, where players see each other in real time.'],
        vendordeb: ['Simulation · 3D', 'The main square of Debrecen, modelled and open to explore in the browser. Made for desktop; the interface is in Hungarian.'],
        afterhours: ['Drifting game · 3D', 'Night-time drifting through Debrecen with a PS2-era look.']
      }
    } : {
      title: 'A szoba a képernyő mögött', wait: 'Gyere be, csak megkeresem a villanykapcsolót…', back: 'Vissza az utazáshoz', room: 'Vissza a szobába',
      hint: 'Húzd az egeret, és nézz körül · kattints bármire', touch: 'Húzd az ujjad, és nézz körül · bökj rá bármire',
      monitor: 'Monitor', lamp: 'Asztali lámpa', speakers: 'Hangfalak', strip: 'LED-szalagok', fairy: 'Fényfüzér', record: 'Lemezjátszó', floor: 'Állólámpa', poster: 'Plakát: ',
      on: 'ég', off: 'nem ég', things: 'Amihez hozzányúlhatsz', desk: 'Na, melyikkel játszol?', deskLabel: 'A monitor asztala', tab: 'új lapon', here: 'itt helyben indul',
      quit: 'Kilépés a játékból', loading: 'indul…', play: 'Kipróbálom', opens: ' (új lapon nyílik)', start: 'Indítás: ', slow: 'Nem akar elindulni? ', open: 'Megnyitom új lapon',
      games: {
        '8bit': ['Böngészős játék · 2D', 'Felülnézetes, pixel art séta a debreceni Kossuth téren és a Nagytemplom körül.'],
        udvar: ['Többjátékos · 2D és 3D', 'Többjátékos böngészős akciójáték: egy világ két nézetben, 2D-ben és 3D-ben, és valós időben látjátok egymást.'],
        vendordeb: ['Szimuláció · 3D', 'Debrecen főtere lemodellezve, a böngészőben bejárva. Számítógépre készült.'],
        afterhours: ['Driftelős játék · 3D', 'Éjszakai driftelés Debrecen utcáin, PS2-es hangulatban.']
      }
    };
  }

  /* ---- The picture ------------------------------------------------------------ */
  var VERT = '#version 300 es\nout vec2 p;void main(){p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2))*2.-1.;gl_Position=vec4(p,0.,1.);}';
  var FRAG = '#version 300 es\nprecision highp float;precision highp sampler2D;in vec2 p;out vec4 o;' +
    'uniform sampler2D hi,l0,l1,l2,l3,l4,lut,posters,page;uniform mat3 cam;uniform vec2 tan2,shift;uniform vec4 w,lod,hot,hot2;' +
    'uniform vec3 clock;uniform float t,beat,spin,px,K0,K1[5],eye;uniform vec3 pq[4];const vec3 E=vec3(0.,2.,1.3);const float PI=3.14159265;' +
    'vec3 dec(vec3 e,float k){return -log(1.-min(pow(e,vec3(2.2)),vec3(.9965)))/k;}' +
    'vec3 S(sampler2D s,vec2 u,float l,float k){return dec(textureLod(s,u,l).rgb,k);}' +
    'vec3 lin(vec3 c){return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c));}' +
    /* the very same film curve the journey was developed with, kept in a table */
    'vec3 tone(vec3 c){c=clamp(log2(c/.01+1.)/11.6442,0.,1.)*31.;float b=min(floor(c.b),30.);vec2 u=vec2((c.r+.5)/1024.,(c.g+.5)/32.);' +
    'return mix(texture(lut,u+vec2(b/32.,0.)).rgb,texture(lut,u+vec2((b+1.)/32.,0.)).rgb,c.b-b);}' +
    'float hash(vec2 q){return fract(sin(dot(q,vec2(12.9898,78.233)))*43758.5453);}' +
    'float noi(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}' +
    'float quad(vec2 q,vec2 h,float e){vec2 d=(h-abs(q))/e+.5;return clamp(min(d.x,d.y),0.,1.);}' +
    'float hand(vec2 q,float a,float l,float r,float e){vec2 d=vec2(sin(a),cos(a));float s=clamp(dot(q,d),-.018,l);return clamp((r-length(q-d*s))/e+.5,0.,1.);}' +
    'void main(){vec3 d=normalize(cam*vec3(p*tan2+shift,-1.));vec2 u=vec2(.5+atan(d.x,d.y)/(2.*PI),.5-asin(clamp(d.z,-1.,1.))/PI);' +
    'vec3 c=S(hi,u,lod.x,K0),b=S(l0,u,lod.y,K1[0]),a1=S(l1,u,lod.y,K1[1]),a2=S(l2,u,lod.y,K1[2]),a3=S(l3,u,lod.y,K1[3]),a4=S(l4,u,lod.y,K1[4]);' +
    /* the bulbs of the string do not quite agree on how bright to be */
    'float tw=1.+.07*sin(t*1.9+atan(d.x,d.y)*17.)+.05*sin(t*1.1-atan(d.x,d.y)*31.);' +
    'vec3 s=b+a1+a2+a3+a4+2e-4,on=b+a1*w.x+a2*w.y*(1.+.22*beat)+a3*w.z*tw+a4*w.w+2e-4;vec3 g=on/s;' +
    /* four posters, sharp however close one gets */
    'for(int i=0;i<4;i++){float sd=pq[i].x>0.?1.:-1.,k=pq[i].x/d.x;if(k>0.){vec3 h=E+d*k;vec2 q=vec2((h.y-pq[i].y)*-sd,h.z-pq[i].z);float e=k*px*1.2,m=quad(q,vec2(.28,.392),e);' +
    'if(m>0.){vec2 v=clamp(vec2(q.x/.56+.5,.5-q.y/.784),.001,.999);vec3 im=lin(textureLod(posters,vec2((v.x+float(i))*.25,v.y),lod.z).rgb);c=mix(c,c*(im*1.22+.004),m);}}}' +
    'if(d.z<0.){float k=(.7298-E.z)/d.z;vec3 h=E+d*k;vec2 q=h.xy-vec2(1.915,2.725);float r=length(q);if(r<.06){float cs=cos(spin),sn=sin(spin);vec2 z=mat2(cs,sn,-sn,cs)*q;float e=k*px*2.;' +
    'float m=clamp((.05-r)/e+.5,0.,1.)*clamp((r-.004)/e+.5,0.,1.),ink=max(quad(z-vec2(0.,.024),vec2(.026,.0045),e),max(quad(z-vec2(-.004,-.022),vec2(.018,.0022),e),quad(z-vec2(.004,-.030),vec2(.014,.0018),e)));' +
    'ink=max(ink,clamp((.0012-abs(r-.045))/e+.5,0.,1.));c=mix(c,c*mix(vec3(1.),vec3(.07,.06,.06),ink),m);}}' +
    /* the clock shows the time of the visitor */
    'if(d.y<0.){float k=(.319-E.y)/d.y;vec3 h=E+d*k;vec2 q=vec2(1.74-h.x,h.z-1.98);if(length(q)<.15){float e=k*px;float m=max(hand(q,clock.x,.078,.0055,e),hand(q,clock.y,.118,.0038,e));c*=1.-.93*m;m=max(hand(q,clock.z,.124,.0014,e),clamp((.007-length(q))/e+.5,0.,1.));c=mix(c,c*vec3(.95,.22,.06),m);}}' +
    'c*=g;vec4 scr=vec4(0.);' +
    /* the monitor shows the page the visitor came from, in its own colours */
    'if(d.y>0.){float k=(3.86-E.y)/d.y;vec3 h=E+d*k;vec2 q=h.xz-vec2(0.,1.17);float m=quad(q,vec2(.36,.2025),k*px);if(m>0.){vec2 v=vec2(q.x/.72+.5,.5-q.y/.405);scr=vec4(textureLod(page,v,lod.w).rgb,m);}' +
    /* the coffee is still hot */
    'k=(3.62-E.y)/d.y;h=E+d*k;q=vec2(h.x+.42,h.z-.868);if(q.y>0.&&q.y<.26&&abs(q.x)<.1){float y=q.y/.26,x=q.x+.022*sin(q.y*26.-t*.9)*y+.03*(noi(vec2(q.y*9.-t*.35,3.))-.5)*y;' +
    'float f=noi(vec2(x*70.,q.y*20.-t*.8))*.6+noi(vec2(x*150.+4.,q.y*42.-t*1.3))*.4;f=smoothstep(.36,.85,f)*exp(-x*x/(.00016+.0011*y))*smoothstep(0.,.12,y)*pow(1.-y,1.4);c+=vec3(.055,.045,.038)*f*(.15+dot(g,vec3(.28)));}}' +
    /* what the pointer is on gets a little more light */
    'vec3 q=hot.xyz-E;float near=length(q);vec2 hh=vec2(length(cross(d,q/near))*near,dot(d,q));float gl=hh.y>0.?exp(-pow(hh.x/max(hot.w,.02),2.)*1.1):0.;c*=1.+.55*hot2.x*gl;c+=hot2.x*gl*vec3(.010,.0055,.0028);' +
    'c*=1.6818*eye;vec2 z=p*.5;c*=1.-.34*dot(z,z);' +
    'c=mix(tone(c),scr.rgb*(1.-.12*dot(z,z)),scr.a);o=vec4(c+(hash(gl_FragCoord.xy+fract(t)*61.)-.5)/160.,1.);}';

  function engine(canvas) {
    var gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true });
    if (!gl) return null;
    var units = ['hi', 'l0', 'l1', 'l2', 'l3', 'l4', 'lut', 'posters', 'page'], at = {}, size = {}, prog = gl.createProgram();
    [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]].forEach(function (s) { var sh = gl.createShader(s[0]); gl.shaderSource(sh, s[1]); gl.compileShader(sh); gl.attachShader(prog, sh); });
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { if (window.console && !gl.isContextLost()) console.warn('room', gl.getProgramInfoLog(prog), gl.getShaderInfoLog(gl.getAttachedShaders(prog)[1])); return null; }
    gl.useProgram(prog); gl.bindVertexArray(gl.createVertexArray());
    function loc(n) { return at[n] || (at[n] = gl.getUniformLocation(prog, n)); }
    units.forEach(function (n, i) { gl.uniform1i(loc(n), i); });
    return {
      gl: gl, max: gl.getParameter(gl.MAX_TEXTURE_SIZE), loc: loc, size: size,
      image: function (name, img, mips, wrap) {
        if (gl.isContextLost()) return;
        var tex = gl.createTexture(); size[name] = [img.naturalWidth || img.width, img.naturalHeight || img.height];
        gl.activeTexture(gl.TEXTURE0 + units.indexOf(name)); gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, img);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap ? gl.REPEAT : gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
        if (mips) gl.generateMipmap(gl.TEXTURE_2D);
      },
      draw: function () { gl.viewport(0, 0, canvas.width, canvas.height); gl.drawArrays(gl.TRIANGLES, 0, 3); },
      end: function () { var x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); }
    };
  }
  function fetchImage(url) {
    return new Promise(function (ok, no) {
      var i = new Image(); i.decoding = 'async';
      i.onload = function () { if (i.decode) i.decode().then(function () { ok(i); }, function () { ok(i); }); else ok(i); };
      i.onerror = function () { no(new Error(url)); };
      i.src = url;
    });
  }

  /* The four posters are printed here, from the screenshots of the page */
  function printPosters(images, text) {
    var w = 800, h = 1120, c = document.createElement('canvas'), g = c.getContext('2d'), order = THINGS.filter(function (o) { return o.poster !== undefined; });
    c.width = w * 4; c.height = h;
    order.forEach(function (o) {
      var x = o.poster * w, game = GAMES[o.id], img = images[o.id], m = 52, iw = w - m * 2, ih = 790, name = game.name, size = 118;
      g.fillStyle = '#efe8db'; g.fillRect(x, 0, w, h);
      if (img) { var top = img.naturalHeight * (game.trim || 0), tall = img.naturalHeight - top * 2, cut = tall * iw / ih, left = clamp(img.naturalWidth * game.crop - cut / 2, 0, img.naturalWidth - cut); g.drawImage(img, left, top, cut, tall, x + m, m, iw, ih); }
      g.fillStyle = '#1b1613'; g.textBaseline = 'alphabetic';
      do { size -= 2; g.font = size + 'px "Instrument Serif", Georgia, serif'; } while (g.measureText(name).width > iw && size > 40);
      g.fillText(name, x + m - 3, 958);
      g.fillStyle = '#b4572a'; g.fillRect(x + m, 1012, 44, 5);
      g.fillStyle = '#5d5249'; g.font = '25px "JetBrains Mono", monospace'; g.fillText(text.games[o.id][0], x + m, 1062);
    });
    return c;
  }
  /* The monitor shows the page, as the journey left it */
  function shootPage() {
    var c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 1600; c.height = 900;
    g.fillStyle = '#0c0c0d'; g.fillRect(0, 0, 1600, 900);
    try {
      var w = window.innerWidth, h = window.innerHeight, s = window.raZoom.copy(w, h, Math.min(window.devicePixelRatio || 1, 2)).canvas;
      var k = Math.min(1600 / s.width, 900 / s.height); /* whole, as on the monitor of the journey */
      g.drawImage(s, (1600 - s.width * k) / 2, (900 - s.height * k) / 2, s.width * k, s.height * k);
    } catch (e) {
      g.fillStyle = '#f0a06a'; g.font = '150px "Instrument Serif", Georgia, serif'; g.textAlign = 'center'; g.fillText('Richard Atkari', 800, 490);
    }
    return c;
  }

  /* ---- Sounds: nothing is made before the first click -------------------------- */
  function sounds() {
    var AC = window.AudioContext || window.webkitAudioContext, ac = null, out, noise, music = null, api;
    function start() {
      if (ac || !AC) return ac;
      try { ac = new AC(); } catch (e) { AC = null; return null; }
      out = ac.createDynamicsCompressor(); out.threshold.value = -14; out.ratio.value = 4; out.connect(ac.destination);
      noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
      for (var d = noise.getChannelData(0), i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      return ac;
    }
    function env(g, t, a, v, d) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
    function hiss(t, to, type, f, q, v, d) {
      var s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain();
      s.buffer = noise; b.type = type; b.frequency.value = f; b.Q.value = q; env(g, t, 0.001, v, d);
      s.connect(b); b.connect(g); g.connect(to); s.start(t, Math.random()); s.stop(t + d + 0.1);
    }
    function tone(t, to, type, f, f2, v, a, d) {
      var s = ac.createOscillator(), g = ac.createGain();
      s.type = type; s.frequency.setValueAtTime(f, t); if (f2) s.frequency.exponentialRampToValueAtTime(f2, t + d * 0.6); env(g, t, a, v, d);
      s.connect(g); g.connect(to); s.start(t); s.stop(t + a + d + 0.1);
    }
    /* A small endless tune: warm seventh chords, a lazy beat, a worn record */
    var CHORDS = [[38, 53, 57, 60, 64], [43, 53, 57, 59, 64], [36, 52, 55, 59, 62], [45, 52, 55, 60, 67], [41, 52, 57, 60, 64], [40, 50, 55, 59, 62], [38, 53, 57, 60, 65], [43, 53, 56, 59, 63]];
    var SCALE = [72, 74, 76, 79, 81, 84];
    function hz(n) { return 440 * Math.pow(2, (n - 69) / 12); }
    function play() {
      var bus = ac.createGain(), low = ac.createBiquadFilter(), pan = ac.createStereoPanner ? ac.createStereoPanner() : ac.createGain(), step = 0, next = ac.currentTime + 0.08, last = 3, len = 60 / 74 / 4;
      var echo = ac.createDelay(1), back = ac.createGain(); echo.delayTime.value = len * 3; back.gain.value = 0.32;
      low.type = 'lowpass'; low.frequency.value = 2600; low.Q.value = 0.4;
      bus.gain.setValueAtTime(0.0001, ac.currentTime); bus.gain.exponentialRampToValueAtTime(1.15, ac.currentTime + 1.2);
      low.connect(bus); echo.connect(back); back.connect(echo); echo.connect(low); bus.connect(pan); pan.connect(out);
      var dust = ac.createBufferSource(), db = ac.createBuffer(1, ac.sampleRate * 4, ac.sampleRate), dd = db.getChannelData(0), dg = ac.createGain(), i;
      for (i = 0; i < dd.length; i++) dd[i] = (Math.random() * 2 - 1) * 0.02 + (Math.random() < 0.00012 ? (Math.random() - 0.5) * 1.6 : 0);
      dust.buffer = db; dust.loop = true; dg.gain.value = 0.16; dust.connect(dg); dg.connect(bus); dust.start();
      var beats = [];
      function sched() {
        if (ac.state !== 'running') { next = Math.max(next, ac.currentTime + 0.08); return; }
        if (next < ac.currentTime) next = ac.currentTime + 0.05; /* a sleeping tab does not play catch-up */
        while (next < ac.currentTime + 0.35) {
          var s = step % 16, bar = Math.floor(step / 16), c = CHORDS[bar % 8], t = next + (s % 2 ? len * 0.22 : 0);
          if (s === 0 || s === 10) c.slice(1).forEach(function (n, k) {
            var v = s ? 0.028 : 0.05, at = t + k * 0.014 + Math.random() * 0.006;
            tone(at, low, 'sine', hz(n), 0, v, 0.012, s ? 1.1 : 2.7); tone(at, low, 'triangle', hz(n) * 1.003, 0, v * 0.35, 0.02, s ? 0.7 : 1.6); tone(at, low, 'sine', hz(n + 24), 0, v * 0.12, 0.003, 0.28);
          });
          if (s === 0 || s === 7 || s === 10) tone(t, low, 'sine', hz(c[0]), 0, s === 7 ? 0.13 : 0.22, 0.015, s ? 0.5 : 0.9);
          if (s === 0 || s === 9 || (s === 6 && bar % 2)) { tone(t, bus, 'sine', 118, 44, 0.42, 0.002, 0.24); beats.push(t); }
          if (s === 4 || s === 12) { hiss(t, low, 'bandpass', 1700, 0.8, 0.26, 0.15); tone(t, low, 'triangle', 190, 140, 0.09, 0.001, 0.1); }
          if (s % 2 === 0 || Math.random() < 0.18) hiss(t, bus, 'highpass', 7600, 0.7, s % 4 ? 0.028 : 0.016, 0.045);
          if (bar % 4 > 0 && s % 2 === 0 && Math.random() < 0.24) { last = clamp(last + Math.floor(Math.random() * 3) - 1, 0, SCALE.length - 1); tone(t, low, 'sine', hz(SCALE[last]), 0, 0.045, 0.01, 0.55); tone(t, echo, 'sine', hz(SCALE[last]), 0, 0.03, 0.01, 0.4); }
          step++; next += len;
        }
      }
      sched();
      var id = setInterval(sched, 90);
      return {
        pan: pan.pan,
        beat: function () { var now = ac.currentTime; while (beats.length > 1 && beats[1] <= now) beats.shift(); return beats.length && beats[0] <= now ? Math.exp(-(now - beats[0]) * 7) : 0; },
        stop: function () { clearInterval(id); bus.gain.cancelScheduledValues(ac.currentTime); bus.gain.setTargetAtTime(0, ac.currentTime, 0.12); setTimeout(function () { try { dust.stop(); bus.disconnect(); pan.disconnect(); } catch (e) { /* closed meanwhile */ } }, 700); }
      };
    }
    function wake() { if (start() && ac.state === 'suspended') ac.resume().catch(function () {}); return ac; }
    api = {
      /* a switch: the snap of the spring and the knock of the housing */
      click: function (on) { if (!wake()) return; var t = ac.currentTime + 0.01; hiss(t, out, 'bandpass', on ? 3400 : 2500, 1.4, 0.22, 0.018); tone(t, out, 'sine', on ? 340 : 250, 120, 0.16, 0.001, 0.045); hiss(t + 0.028, out, 'bandpass', on ? 2300 : 1700, 2, 0.09, 0.014); },
      music: function (on) { if (on && !music && wake()) music = play(); else if (!on && music) { music.stop(); music = null; } return !!music; },
      playing: function () { return !!music; }, beat: function () { return music ? music.beat() : 0; },
      turn: function (p) { if (music && music.pan) music.pan.value = p; },
      hush: function (on) { if (ac && ac.state !== 'closed') { if (on) ac.suspend(); else ac.resume(); } },
      end: function () { if (music) music.stop(); music = null; if (ac) { var a = ac; ac = null; AC = null; setTimeout(function () { a.close(); }, 500); } }
    };
    return api;
  }

  /* ---- The visit ----------------------------------------------------------------- */
  window.raSecrets.room = function (opts) {
    opts = opts || {};
    var T = words(opts.en), canvas = document.createElement('canvas'), eng = engine(canvas);
    if (!eng) return false;
    var gl = eng.gl, touch = window.matchMedia('(hover: none)').matches, sound = sounds(), shut = false, was = document.activeElement;
    var W = 1, H = 1, A = [1, 1], state = 'load', timers = [], raf = 0, lastT = 0, SC = [1, 0.8, 0.64, 0.5, 0.36, 0.26], lvl = 0, slow = 0, quick = 0;
    /* the picture: heading, tilt, half width of the view, shift of the lens */
    var v = { yaw: 0, pitch: Math.atan2(-0.15, 1.86), tan: Math.tan(31 * PI / 180), sx: 0, sy: 0 }, zoom = 1, home = { yaw: 0, pitch: -0.05 };
    var spin = 0, spinV = 0, vy = 0, vp = 0, idle = 0, flight = null, keys = {}, hover = null, hotK = 0, hotAt = THINGS[0], eye = 1;
    var light = { lamp: 1, strip: 1, fairy: 1, floor: 1 }, glow = { lamp: 1 / LAMP, strip: 1, fairy: 1, floor: 1 };

    /* -- markup -- */
    var box = document.createElement('div');
    box.className = 'room'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', T.title);
    canvas.className = 'room-canvas'; canvas.setAttribute('aria-hidden', 'true');
    box.innerHTML = '<div class="room-spots" role="group" aria-label="' + T.things + '"></div><div class="room-desk" role="group" aria-label="' + T.deskLabel + '" hidden></div>' +
      '<div class="room-card" role="group" aria-labelledby="room-card-name" hidden></div><p class="room-hint">' + (touch ? T.touch : T.hint) + '</p><p class="room-wait" role="status">' + T.wait + '</p>' +
      '<button type="button" class="btn btn-ghost room-back"></button>';
    box.insertBefore(canvas, box.firstChild);
    var spots = box.querySelector('.room-spots'), desk = box.querySelector('.room-desk'), card = box.querySelector('.room-card'), back = box.querySelector('.room-back');
    back.textContent = T.back;
    THINGS.forEach(function (o) {
      var b = o.el = document.createElement('button');
      b.type = 'button'; b.className = 'room-spot'; b.dataset.thing = o.id;
      b.innerHTML = '<span class="room-tag"><span></span></span>';
      b.firstChild.firstChild.textContent = o.poster !== undefined ? T.poster + GAMES[o.id].name : T[o.id];
      if (LIGHTS.indexOf(o.id) >= 0) b.setAttribute('aria-pressed', 'true');
      if (o.id === 'speakers' || o.id === 'record') b.setAttribute('aria-pressed', 'false');
      b.addEventListener('click', function () { use(o); });
      b.addEventListener('focus', function () { if (b.matches(':focus-visible') && state === 'room') { look(o); point(o); } });
      b.addEventListener('blur', function () { if (hover === o) point(null); });
      b.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse' && !drag) point(o); });
      spots.appendChild(b);
    });

    /* -- the room takes over: nothing behind it can be reached -- */
    var inert = Array.prototype.filter.call(document.body.children, function (e) { return !e.inert && !/^(SCRIPT|STYLE)$/.test(e.tagName); });
    document.body.appendChild(box);
    inert.forEach(function (e) { e.inert = true; });
    back.focus({ preventScroll: true });

    /* -- geometry -- */
    function camera() {
      var cy = Math.cos(v.yaw), sy = Math.sin(v.yaw), cp = Math.cos(v.pitch), sp = Math.sin(v.pitch);
      /* columns: right, up, backwards */
      return [cy, -sy, 0, -sy * sp, -cy * sp, cp, -sy * cp, -cy * cp, -sp];
    }
    function project(P) {
      var m = camera(), x = P[0] - EYE[0], y = P[1] - EYE[1], z = P[2] - EYE[2];
      var a = m[0] * x + m[1] * y + m[2] * z, b = m[3] * x + m[4] * y + m[5] * z, c = -(m[6] * x + m[7] * y + m[8] * z);
      if (c < 0.05) return null;
      return [((a / c - v.sx) / (A[0] * v.tan) * 0.5 + 0.5) * W, (0.5 - (b / c - v.sy) / (A[1] * v.tan) * 0.5) * H];
    }
    function pick(px, py) {
      var m = camera(), a = (px / W * 2 - 1) * A[0] * v.tan + v.sx, b = (1 - py / H * 2) * A[1] * v.tan + v.sy, best = 1e9, found = null;
      var d = [0, 1, 2].map(function (i) { return m[i] * a + m[3 + i] * b - m[6 + i]; });
      THINGS.forEach(function (o) {
        o.box.forEach(function (q) {
          var lo = 0, hi = 1e9;
          for (var i = 0; i < 3; i++) { var u = (q[i * 2] - EYE[i]) / d[i], w = (q[i * 2 + 1] - EYE[i]) / d[i]; lo = Math.max(lo, Math.min(u, w)); hi = Math.min(hi, Math.max(u, w)); }
          if (lo <= hi && lo < best) { best = lo; found = o; }
        });
      });
      return found;
    }
    function wide() { return (W > H ? 0.88 : 0.78) * zoom; }
    function level(px) { return Math.max(0, Math.log2(px)); }
    /* the monitor on the screen: small enough to leave its frame and the button in sight */
    function screenSize(game) {
      var top = game ? 68 : 40, low = game ? 26 : 96, w = Math.min(W * (game ? 0.965 : 0.9), (H - top - low) * 16 / 9);
      return { w: w, h: w * 9 / 16, y: top + (H - top - low) / 2 };
    }
    function goal(where) {
      var r, n;
      if (where === 'monitor' || where === 'game') {
        r = screenSize(where === 'game'); n = SW / (SCREEN[1] - EYE[1]) / 2 * W / r.w / A[0];
        return { yaw: 0, pitch: 0, tan: n, sx: 0, sy: (SCREEN[2] - EYE[2]) / (SCREEN[1] - EYE[1]) - (1 - r.y / H * 2) * A[1] * n };
      }
      /* a poster, looked at straight, with room for its card beside or below it */
      var far = 2.12, flat = W > 760 || W > H, x = -where.side * (where.at[1] - EYE[1]) / far, y = (where.at[2] - EYE[2]) / far;
      n = Math.max((PH + 0.3) / far / 2 / (A[1] * (flat ? 0.94 : 0.5)), (PW + 0.1) / far / 2 / (A[0] * (flat ? 0.46 : 0.9)));
      return { yaw: where.side * PI / 2, pitch: 0, tan: n, sx: x + (flat ? 0.36 * A[0] * n : 0), sy: y - (flat ? 0 : 0.43 * A[1] * n) };
    }
    function turnTo(yaw) { return v.yaw + Math.atan2(Math.sin(yaw - v.yaw), Math.cos(yaw - v.yaw)); }
    function fly(to, ms, then) {
      vy = vp = 0;
      flight = { a: { yaw: v.yaw, pitch: v.pitch, tan: v.tan, sx: v.sx, sy: v.sy }, b: { yaw: turnTo(to.yaw), pitch: to.pitch, tan: to.tan, sx: to.sx || 0, sy: to.sy || 0 }, t: 0, ms: ms, then: then };
      run();
    }
    function look(o) { var x = o.at[0] - EYE[0], y = o.at[1] - EYE[1], z = o.at[2] - EYE[2]; fly({ yaw: Math.atan2(x, y), pitch: Math.atan2(z, Math.hypot(x, y)) * 0.55 - 0.04, tan: wide() }, 700); }
    var LOW = 1.05, HIGH = 1.0;

    /* -- what can be done -- */
    function point(o) {
      if (hover === o) return;
      if (hover) hover.el.classList.remove('is-hot');
      hover = o;
      if (o) { hotAt = o; o.el.classList.add('is-hot'); }
      box.classList.toggle('room-over', !!o);
    }
    function use(o) {
      if (state !== 'room') return;
      hint();
      if (light[o.id] !== undefined) {
        light[o.id] = light[o.id] ? 0 : 1; sound.click(light[o.id]);
        o.el.setAttribute('aria-pressed', String(!!light[o.id]));
      } else if (o.id === 'speakers' || o.id === 'record') {
        var on = !sound.playing(); sound.click(on); on = sound.music(on);
        THINGS.forEach(function (q) { if (q.id === 'speakers' || q.id === 'record') q.el.setAttribute('aria-pressed', String(on)); });
      } else if (o.id === 'monitor') { sound.click(1); toDesk(); } else toPoster(o);
    }
    function set(s) { state = s; box.dataset.state = s; spots.inert = s !== 'room'; back.textContent = s === 'room' || s === 'load' ? T.back : s === 'game' ? T.quit : T.room; }
    var from = null;
    function leave(o) { from = o; home = { yaw: v.yaw, pitch: v.pitch }; if (Math.abs(v.sx) + Math.abs(v.sy) > 1e-3) home = { yaw: 0, pitch: -0.05 }; point(null); drag = null; }
    function toRoom() {
      desk.hidden = true; desk.textContent = ''; card.hidden = true; set('room');
      fly({ yaw: home.yaw, pitch: home.pitch, tan: wide() }, 900);
      if (from) from.el.focus({ preventScroll: true });
      from = null;
    }

    /* -- a poster and its card -- */
    var shown = null;
    function toPoster(o) {
      leave(o); shown = o; set('poster');
      var g = GAMES[o.id], w = T.games[o.id];
      card.innerHTML = '<p class="room-meta"></p><h2 id="room-card-name"></h2><p class="room-line"></p><a class="btn btn-primary" target="_blank" rel="noopener"></a>';
      card.children[0].textContent = w[0]; card.children[1].textContent = g.name; card.children[2].textContent = w[1];
      var a = card.children[3]; a.href = g.url; a.innerHTML = T.play + ' <span class="arrow" aria-hidden="true">↗</span><span class="visually-hidden">' + T.opens + '</span>';
      fly(goal(o), 1100, function () { if (state !== 'poster') return; card.hidden = false; a.focus({ preventScroll: true }); });
    }

    /* -- the desktop on the monitor -- */
    function place() {
      if (state !== 'desk' && state !== 'game') return;
      var r = screenSize(state === 'game'), own = W < 620; /* on a phone the monitor is too small: its screen steps forward */
      var x = (W - r.w) / 2, y = r.y - r.h / 2, w = r.w, h = r.h;
      if (own && state === 'game') { x = 0; y = 60; w = W; h = H - 60; } else if (own) { w = W - 24; x = 12; h = Math.min(H - 130, 440); y = 30 + (H - 130 - h) / 2; }
      box.classList.toggle('room-own', own);
      desk.style.cssText = 'left:' + x.toFixed(2) + 'px;top:' + y.toFixed(2) + 'px;width:' + w.toFixed(2) + 'px;height:' + h.toFixed(2) + 'px';
    }
    function clockText() { var d = new Date(); return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
    function toDesk() {
      leave(THINGS[0]); set('desk');
      desk.innerHTML = '<div class="room-wall"><p class="room-ask"></p><ul class="room-icons"></ul><p class="room-bar" aria-hidden="true"><b>RA</b><span class="room-time"></span></p></div>';
      desk.querySelector('.room-ask').textContent = T.desk; desk.querySelector('.room-time').textContent = clockText();
      var list = desk.querySelector('ul');
      ['afterhours', 'vendordeb', '8bit', 'udvar'].forEach(function (id) {
        var g = GAMES[id], li = document.createElement('li'), a = document.createElement(g.here ? 'button' : 'a');
        a.className = 'room-icon'; a.dataset.game = id;
        a.innerHTML = '<img src="/assets/img/' + id + '-640.webp" alt="" style="object-position:' + g.crop * 100 + '% 50%"><strong></strong><small></small>';
        a.children[1].textContent = g.name; a.children[2].textContent = g.here ? T.here : T.tab + ' ↗';
        if (g.here) { a.type = 'button'; a.addEventListener('click', function () { toGame(id); }); } else { a.href = g.url; a.target = '_blank'; a.rel = 'noopener'; }
        li.appendChild(a); list.appendChild(li);
      });
      fly(goal('monitor'), 1300, function () { if (state !== 'desk') return; place(); desk.hidden = false; list.querySelector('button').focus({ preventScroll: true }); });
    }
    /* Inside the game's frame Escape belongs to the game: the way out is the button above it */
    var resume = false, frameEl = null;
    function toGame(id) {
      var g = GAMES[id];
      sound.click(1); resume = sound.playing();
      set('game'); desk.innerHTML = ''; desk.hidden = true;
      if (resume) sound.music(false);
      fly(goal('game'), 700, function () {
        if (state !== 'game') return;
        place(); desk.hidden = false;
        var wait = document.createElement('p'); wait.className = 'room-boot'; wait.setAttribute('role', 'status');
        wait.innerHTML = '<strong></strong><span>' + T.loading + '</span><a target="_blank" rel="noopener"></a>'; wait.firstChild.textContent = g.name;
        wait.lastChild.href = g.url; wait.lastChild.textContent = T.slow + T.open;
        frameEl = document.createElement('iframe');
        frameEl.title = g.name; frameEl.allow = 'fullscreen; gamepad; autoplay';
        frameEl.addEventListener('load', function () { if (!frameEl) return; frameEl.classList.add('is-on'); wait.remove(); if (document.activeElement === back || document.activeElement === document.body) frameEl.focus({ preventScroll: true }); });
        frameEl.src = g.url;
        desk.appendChild(wait); desk.appendChild(frameEl); back.focus({ preventScroll: true });
      });
    }
    function stepBack() {
      if (state === 'game') {
        frameEl = null; desk.textContent = '';
        if (resume) sound.music(true);
        var h = home; toDesk(); home = h;
      } else if (state === 'desk' || state === 'poster') toRoom();
      else close();
    }
    back.addEventListener('click', stepBack);

    /* -- hands -- */
    var drag = null, fingers = {}, pinch = 0;
    function hint() { box.classList.add('room-known'); }
    function per() { return 2 * v.tan * A[0] / W; } /* radians a pixel is worth, near the middle */
    box.addEventListener('pointerdown', function (e) {
      if (state !== 'room' || (e.pointerType === 'mouse' && e.button) || e.target === back) return;
      fingers[e.pointerId] = [e.clientX, e.clientY];
      var ids = Object.keys(fingers);
      if (ids.length === 2) { pinch = apart(ids) / zoom; drag = null; return; }
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: e.timeStamp, far: 0, spot: e.target.closest('.room-spot') };
      vy = vp = 0; if (flight && !flight.then) flight = null;
    });
    function apart(ids) { var a = fingers[ids[0]], b = fingers[ids[1]]; return 1 / Math.max(20, Math.hypot(a[0] - b[0], a[1] - b[1])); }
    window.addEventListener('pointermove', onMove);
    function onMove(e) {
      if (state !== 'room') return;
      if (fingers[e.pointerId]) fingers[e.pointerId] = [e.clientX, e.clientY];
      var ids = Object.keys(fingers);
      if (ids.length === 2 && pinch) { zoom = clamp(apart(ids) / pinch, 0.42, 1.12); flight = null; return; }
      if (drag && drag.id === e.pointerId) {
        var dx = e.clientX - drag.x, dy = e.clientY - drag.y, dt = Math.max(4, e.timeStamp - drag.t), k = per();
        drag.far = Math.max(drag.far, Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0));
        if (drag.far < 6) return;
        if (!box.classList.contains('room-drag')) { box.classList.add('room-drag'); hint(); point(null); }
        v.yaw -= dx * k; v.pitch = clamp(v.pitch + dy * k, -LOW, HIGH); idle = 0;
        vy = mix(vy, -dx * k / dt, 0.5); vp = mix(vp, dy * k / dt, 0.5);
        drag.x = e.clientX; drag.y = e.clientY; drag.t = e.timeStamp;
      } else if (e.pointerType === 'mouse' && !drag) {
        var s = e.target.closest && e.target.closest('.room-spot');
        if (e.target === back) point(null); else if (!s) point(pick(e.clientX, e.clientY));
      }
    }
    function onUp(e) {
      delete fingers[e.pointerId];
      if (Object.keys(fingers).length < 2) pinch = 0;
      if (!drag || drag.id !== e.pointerId) return;
      var d = drag; drag = null; box.classList.remove('room-drag');
      if (e.timeStamp - d.t > 90) vy = vp = 0; /* held still before letting go */
      if (d.far >= 6) { if (d.spot) swallow = Date.now(); return; }
      vy = vp = 0;
      if (e.type === 'pointerup' && state === 'room' && !d.spot) { var o = pick(e.clientX, e.clientY); if (o) use(o); }
    }
    var swallow = 0; /* a drag that began on a dot is not a click on it */
    box.addEventListener('click', function (e) { if (Date.now() - swallow < 80 && e.target.closest('.room-spot')) { e.stopPropagation(); e.preventDefault(); } }, true);
    ['pointerup', 'pointercancel'].forEach(function (n) { window.addEventListener(n, onUp); });
    box.addEventListener('contextmenu', function (e) { if (touch) e.preventDefault(); });
    box.addEventListener('wheel', function (e) {
      if (e.target.closest('iframe')) return;
      e.preventDefault();
      if (state !== 'room') return;
      zoom = clamp(zoom * Math.exp(clamp(e.deltaY * (e.deltaMode === 1 ? 32 : 1), -120, 120) * 0.0014), 0.42, 1.12); idle = 0; hint();
      if (flight && !flight.then) flight = null;
    }, { passive: false });
    function onKey(e) {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); stepBack(); return; }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (/^(Arrow|Page|Home|End)/.test(e.key)) {
        e.preventDefault();
        if (state !== 'room') { if (state === 'desk') walk(/Right|Down/.test(e.key) ? 1 : /Left|Up/.test(e.key) ? -1 : 0); return; }
        keys[e.key] = 1; hint(); if (flight && !flight.then) flight = null;
      } else if (state === 'room' && /^[+=-]$/.test(e.key)) { zoom = clamp(zoom * (e.key === '-' ? 1.12 : 1 / 1.12), 0.42, 1.12); } else if (e.key === ' ' && !e.target.closest('button')) e.preventDefault();
    }
    function walk(by) { var all = Array.prototype.slice.call(desk.querySelectorAll('.room-icon')), i = all.indexOf(document.activeElement); if (by && all.length) all[(i + by + all.length) % all.length].focus({ preventScroll: true }); }
    function offKey(e) { delete keys[e.key]; }
    function blur() { keys = {}; }
    document.addEventListener('keydown', onKey, true); document.addEventListener('keyup', offKey, true); window.addEventListener('blur', blur);

    /* -- frames -- */
    function resize() {
      W = box.clientWidth || 1; H = box.clientHeight || 1; A = W > H ? [1, H / W] : [W / H, 1];
      pixels();
      if (state === 'desk' || state === 'game' || state === 'poster') {
        var g = goal(state === 'poster' ? shown : state === 'desk' ? 'monitor' : 'game');
        if (flight) { g.yaw = flight.b.yaw; flight.b = g; } else { v.pitch = g.pitch; v.tan = g.tan; v.sx = g.sx; v.sy = g.sy; }
        if (!desk.hidden) place();
      }
      run();
    }
    function pixels() { var d = Math.min(window.devicePixelRatio || 1, 2) * SC[lvl]; canvas.width = Math.max(2, Math.round(W * d)); canvas.height = Math.max(2, Math.round(H * d)); }
    function run() { if (!raf && !shut && state !== 'load' && !document.hidden) raf = requestAnimationFrame(frame); }
    function frame(t) {
      raf = 0;
      if (shut) return;
      if (gl.isContextLost()) { close(); return; }
      var real = lastT ? t - lastT : 16, dt = clamp(real, 0, 100); lastT = t;
      /* fewer pixels when frames come slowly, more again when there is room */
      if (real > 28) { quick = 0; if (++slow > 5 || real > 120) { slow = 0; if (lvl < SC.length - 1) { lvl = Math.min(SC.length - 1, lvl + (real > 350 ? 2 : 1)); pixels(); } } } else { slow = Math.max(0, slow - 0.5); if (++quick > 300 && lvl > 0) { quick = -900; lvl--; pixels(); } }
      if (flight) {
        flight.t += Math.min(real, 250) / flight.ms;
        var f = flight, k = clamp(f.t, 0, 1); k = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(2 - 2 * k, 3) / 2;
        ['yaw', 'pitch', 'sx', 'sy'].forEach(function (n) { v[n] = mix(f.a[n], f.b[n], k); });
        v.tan = Math.exp(mix(Math.log(f.a.tan), Math.log(f.b.tan), k));
        if (f.t >= 1) { flight = null; if (f.then) f.then(); }
      } else if (state === 'room') {
        var ax = (keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0), ay = (keys.ArrowUp || keys.PageUp ? 1 : 0) - (keys.ArrowDown || keys.PageDown ? 1 : 0);
        if (ax || ay) { idle = 0; vy = mix(vy, ax * 0.0017, 1 - Math.exp(-dt / 90)); vp = mix(vp, ay * 0.0011, 1 - Math.exp(-dt / 90)); }
        if (!drag) {
          v.yaw += vy * dt; v.pitch += vp * dt;
          if (!ax) vy *= Math.exp(-dt / 380); if (!ay) vp *= Math.exp(-dt / 300);
          /* the neck has its limits, softly */
          if (v.pitch > HIGH || v.pitch < -LOW) { v.pitch = clamp(v.pitch, -LOW, HIGH); vp = 0; }
          idle += dt;
          var s = clamp((idle - 1200) / 2500, 0, 1) * dt / 1000;
          v.yaw += Math.cos(t / 5200) * 0.006 * s; v.pitch += Math.cos(t / 3900 + 1) * 0.0035 * s;
        }
        v.tan = mix(v.tan, wide(), 1 - Math.exp(-dt / 120)); v.sx *= Math.exp(-dt / 90); v.sy *= Math.exp(-dt / 90);
      }
      LIGHTS.forEach(function (n) { glow[n] += (light[n] - glow[n]) * (1 - Math.exp(-dt / (light[n] ? 95 : 70))); if (Math.abs(glow[n] - light[n]) < 0.002) glow[n] = light[n]; });
      spinV += ((sound.playing() ? 3.49 : 0) - spinV) * (1 - Math.exp(-dt / 600)); spin = (spin + spinV * dt / 1000) % (PI * 2);
      sound.turn(clamp(-Math.sin(v.yaw) * 0.55, -0.55, 0.55));
      hotK += ((hover && state === 'room' ? 1 : 0) - hotK) * (1 - Math.exp(-dt / 110));
      /* eyes get used to the dark, and slowly */
      var dark = 1 - glow.floor * 0.5 - glow.strip * 0.2 - glow.fairy * 0.14 - glow.lamp * 0.16;
      eye += (1 + 1.7 * Math.pow(Math.max(0, dark), 1.4) - eye) * (1 - Math.exp(-dt / 900));
      paint(t);
      /* a still picture around a running game: leave the machine to the game */
      if (state !== 'game' || flight || frameEl === null) run(); else lastT = 0;
    }
    function u(n) { return eng.loc(n); }
    function paint(t) {
      var now = new Date(), s = now.getSeconds() + now.getMilliseconds() / 1000, m = now.getMinutes() + s / 60, h = now.getHours() % 12 + m / 60, tick = Math.floor(s) + Math.min(1, (s % 1) * 9);
      var a = 2 * v.tan * A[0] / canvas.width; /* one pixel, in radians */
      gl.uniformMatrix3fv(u('cam'), false, camera()); gl.uniform2f(u('tan2'), A[0] * v.tan, A[1] * v.tan); gl.uniform2f(u('shift'), v.sx, v.sy);
      gl.uniform4f(u('w'), glow.lamp * LAMP, glow.strip, glow.fairy, glow.floor);
      gl.uniform4f(u('lod'), level(a / (2 * PI / eng.size.hi[0])), level(a / (2 * PI / eng.size.l0[0])), level(2.3 * a / (PW / (eng.size.posters[0] / 4))), level(1.86 * a / (SW / eng.size.page[0])));
      gl.uniform3f(u('clock'), h / 12 * PI * 2, m / 60 * PI * 2, tick / 60 * PI * 2);
      gl.uniform1f(u('t'), t / 1000 % 3600); gl.uniform1f(u('beat'), sound.beat()); gl.uniform1f(u('spin'), spin); gl.uniform1f(u('px'), a); gl.uniform1f(u('K0'), KH); gl.uniform1fv(u('K1'), KL);
      gl.uniform1f(u('eye'), eye); gl.uniform4f(u('hot'), hotAt.at[0], hotAt.at[1], hotAt.at[2], hotAt.poster !== undefined ? 0.42 : hotAt.id === 'monitor' ? 0.34 : hotAt.id === 'fairy' ? 1.3 : hotAt.id === 'strip' ? 0.5 : 0.24); gl.uniform4f(u('hot2'), hotK, 0, 0, 0);
      eng.draw();
      if (state === 'room' || flight) THINGS.forEach(function (o) {
        var q = project(o.label), ok = q && q[0] > 14 && q[0] < W - 14 && q[1] > 14 && q[1] < H - 14;
        if (o.ok !== ok) { o.ok = ok; o.el.classList.toggle('is-away', !ok); }
        if (ok) { o.el.style.transform = 'translate(' + q[0].toFixed(1) + 'px,' + q[1].toFixed(1) + 'px)'; var side = q[0] > W - 110 ? 'end' : q[0] < 110 ? 'start' : ''; if (o.edge !== side) { o.edge = side; o.el.dataset.edge = side; } }
      });
    }

    /* -- the end -- */
    function close() {
      if (shut) return;
      shut = true; cancelAnimationFrame(raf); timers.forEach(clearTimeout);
      document.removeEventListener('keydown', onKey, true); document.removeEventListener('keyup', offKey, true); window.removeEventListener('blur', blur);
      window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); window.removeEventListener('pointercancel', onUp);
      window.removeEventListener('resize', resize); document.removeEventListener('visibilitychange', onHide); document.removeEventListener('ra:motion', onMotion);
      sound.end(); desk.textContent = '';
      root.classList.remove('room-on'); box.classList.add('room-out'); box.classList.remove('is-ready');
      inert.forEach(function (e) { e.inert = false; });
      if (was && was.focus && was !== document.body && was.isConnected) was.focus({ preventScroll: true });
      setTimeout(function () { box.remove(); eng.end(); if (opts.done) opts.done(); }, 420);
    }
    function onHide() { lastT = 0; if (document.hidden) { keys = {}; sound.hush(true); } else { sound.hush(false); run(); } }
    function onMotion() { if (!root.classList.contains('fx')) close(); }
    window.addEventListener('resize', resize); document.addEventListener('visibilitychange', onHide); document.addEventListener('ra:motion', onMotion);
    canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); close(); });

    /* -- the pictures arrive -- */
    set('load'); resize();
    timers.push(setTimeout(function () { box.classList.add('is-slow'); }, 350));
    var small = eng.max < 6144 || Math.min(window.screen.width, window.screen.height) < 700, get = {};
    function asset(n) { return fetchImage(BASE + n + '.webp?v=' + V); }
    var fonts = document.fonts && document.fonts.load ? Promise.all(['40px "Instrument Serif"', '20px "JetBrains Mono"'].map(function (f) { return document.fonts.load(f, 'Ő'); })).catch(function () {}) : null;
    Promise.all([asset(small ? 'room-4k' : 'room-6k'), asset('base'), asset('lamp'), asset('strip'), asset('fairy'), asset('floor'), asset('lut'), fonts].concat(['vendordeb', 'afterhours', '8bit', 'udvar'].map(function (id) {
      return fetchImage('/assets/img/' + id + '-1200.webp').then(function (i) { get[id] = i; }, function () {}); /* a poster without its picture still has its name */
    }))).then(function (all) {
      if (shut) return;
      eng.image('hi', all[0], true, true);
      ['l0', 'l1', 'l2', 'l3', 'l4'].forEach(function (n, i) { eng.image(n, all[i + 1], true, true); });
      eng.image('lut', all[6]); eng.image('posters', printPosters(get, T), true); eng.image('page', shootPage(), true);
      THINGS.filter(function (o) { return o.poster !== undefined; }).forEach(function (o) { gl.uniform3f(u('pq[' + o.poster + ']'), o.at[0], o.at[1], o.at[2]); });
      set('room'); lastT = 0; paint(0);
      box.classList.add('is-ready');
      timers.push(setTimeout(function () { if (!shut) root.classList.add('room-on'); }, 700));
      fly({ yaw: home.yaw, pitch: home.pitch, tan: wide() }, 2600);
    }).catch(function () { close(); });
    return true;
  };
})();
