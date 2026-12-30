/* Lights out: after forty quiet seconds (js/secrets.js counts them) the tube
   over the page flickers and dies, and the mouse becomes a torch. In the dark
   there are things on the page that nobody sees by day: glow paint that lights
   up in the beam and keeps shining for a while after it.
   One WebGL canvas lies over the live page. Its alpha is the darkness, so the
   beam is a hole through which the real page shows. All drawings and letters
   are vector strokes of our own, inked once into textures. */
(function () {
  'use strict';
  var root = document.documentElement;
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function mix(a, b, k) { return a + (b - a) * k; }
  function ease(k) { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); }
  function rnd(a, b) { return a + Math.random() * (b - a); }

  /* ---- The hand: letters as single strokes, 20 units tall ------------------- */
  var ABC = {
    A: [14, 'M1 20L7 0L13 20M3.5 13L10.8 12.4'], B: [12, 'M2 0L2 20M2 0C12 0 12 9 2 9.5C14 9 14 20 2 20'], C: [13, 'M12 3C8 -2 1 2 1 10C1 18 8 22 12 17'],
    D: [14, 'M2 0L2 20M2 0C16 0 16 20 2 20'], E: [11, 'M10 0L2 0L2 20L10 20M2 10L8.5 9.6'], F: [10, 'M10 0L2 0L2 20M2 10L8 9.6'], G: [14, 'M12 3C8 -2 1 2 1 10C1 19 8 22 12.5 17L12.5 11L8 11'],
    H: [13, 'M2 0L2 20M11 0L11 20M2 10L11 9.6'], I: [5, 'M2.5 0L2.5 20'], J: [10, 'M8.5 0L8.5 14C8.5 21 2 21 1 16'], K: [12, 'M2 0L2 20M11 0L2 11M5 8L11.5 20'], L: [10, 'M2 0L2 20L10 20'],
    M: [16, 'M1.5 20L3 0L8 12L13 0L14.5 20'], N: [13, 'M2 20L2 0L11 20L11 0'], O: [14, 'M7 0C-1 0 -1 20 7 20C15 20 15 0 6.6 0'], P: [12, 'M2 20L2 0C14 -1 14 11 2 11'], Q: [15, 'M7 0C-1 0 -1 20 7 20C15 20 15 0 6.6 0M9 14L14 21'],
    R: [13, 'M2 20L2 0C14 -1 14 10 2 10.5M6 10.5L12 20'], S: [12, 'M11 2.5C7 -2 1 0 1.5 5C2 10 11 9 11 15C11 21 3 21.5 .8 17'], T: [12, 'M0 0L12 0M6 0L6 20'], U: [13, 'M2 0L2 13C2 22 11 22 11 13L11 0'],
    V: [13, 'M1 0L6.5 20L12 0'], W: [18, 'M1 0L5 20L9 6L13 20L17 0'], X: [12, 'M1 0L11 20M11 0L1 20'], Y: [12, 'M1 0L6 10L11 0M6 10L6 20'], Z: [12, 'M1 0L11 0L1 20L11 20'],
    '.': [5, 'M2 19L2.8 20'], ',': [5, 'M3 18L1.6 23'], '!': [5, 'M2.5 0L2.5 13M2.2 19L2.8 20'], '?': [11, 'M1 4C2 -2 10 -1 10 4C10 9 5.5 8 5.5 14M5.2 19L5.8 20'], '\'': [4, 'M2 0L1.6 5'], '"': [8, 'M2 0L1.8 5M6 0L5.8 5'], ':': [5, 'M2 7L2.8 8M2 18L2.8 19'], ' ': [7, '']
  };
  var MARK = { 'Á': 'A1', 'É': 'E1', 'Í': 'I1', 'Ó': 'O1', 'Ú': 'U1', 'Ö': 'O2', 'Ü': 'U2', 'Ő': 'O3', 'Ű': 'U3' };
  var ACUTE = { 1: 'M-1 -4L3 -8', 2: 'M-3 -5L-2.6 -5.8M3 -5L3.4 -5.8', 3: 'M-4 -4L-1 -8M1 -4L4 -8' };
  function glyph(ch) { var m = MARK[ch]; return { g: ABC[m ? m[0] : ch] || ABC[' '], m: m && ACUTE[m[1]] }; }
  function width(s) { var w = 0; for (var i = 0; i < s.length; i++) w += glyph(s[i]).g[0] + 4.5; return w - 4.5; }

  /* strokes are sampled once and wobble a little differently every time */
  var probe = null, seen = {};
  function sample(d) {
    if (seen[d]) return seen[d];
    probe = probe || document.createElementNS('http://www.w3.org/2000/svg', 'path');
    return (seen[d] = d.split(/(?=M)/).filter(function (s) { return /\S/.test(s); }).map(function (sub) {
      probe.setAttribute('d', sub);
      var len = probe.getTotalLength(), n = Math.max(1, Math.ceil(len / 2.2)), pts = [];
      for (var i = 0; i <= n; i++) { var p = probe.getPointAtLength(len * i / n); pts.push(p.x, p.y); }
      return pts;
    }));
  }
  function ink(g, d, col, w, wob) {
    w = w || 2.4; wob = wob == null ? 0.7 : wob;
    g.strokeStyle = col; g.lineCap = 'round';
    sample(d).forEach(function (p) {
      var a = rnd(0, 7), b = rnd(0, 7), n = p.length / 2, x0 = 0, y0 = 0;
      for (var i = 0; i < n; i++) {
        var x = p[i * 2] + Math.sin(i * 0.21 + a) * wob * 0.6 + Math.sin(i * 0.57 + b) * wob * 0.35;
        var y = p[i * 2 + 1] + Math.sin(i * 0.19 + b) * wob * 0.6 + Math.sin(i * 0.63 + a) * wob * 0.35;
        if (i) {
          var end = Math.min(i, n - i) / 3; /* a brush lands and lifts */
          g.lineWidth = w * (0.62 + 0.38 * clamp(end, 0, 1)) * (0.92 + 0.2 * Math.sin(i * 0.33 + a));
          g.beginPath(); g.moveTo(x0, y0); g.lineTo(x, y); g.stroke();
        }
        x0 = x; y0 = y;
      }
    });
  }
  function wash(g, d, col, a) { g.globalAlpha = a; g.fillStyle = col; g.fill(new Path2D(d)); g.globalAlpha = 1; }
  function hatch(g, d, col, gap, a, w) {
    g.save(); g.clip(new Path2D(d)); g.globalAlpha = a;
    for (var x = -300; x < 320; x += gap) ink(g, 'M' + (x + rnd(-1, 1)) + ' 280L' + (x + 200) + ' 0', col, w || 1.5, 0.9);
    g.restore();
  }
  function ring(x, y, r) { var k = r * 0.5523; return 'M' + x + ' ' + (y - r) + 'C' + (x + k) + ' ' + (y - r) + ' ' + (x + r) + ' ' + (y - k) + ' ' + (x + r) + ' ' + y + 'C' + (x + r) + ' ' + (y + k) + ' ' + (x + k) + ' ' + (y + r) + ' ' + x + ' ' + (y + r) + 'C' + (x - k) + ' ' + (y + r) + ' ' + (x - r) + ' ' + (y + k) + ' ' + (x - r) + ' ' + y + 'C' + (x - r) + ' ' + (y - k) + ' ' + (x - k) + ' ' + (y - r) + ' ' + x + ' ' + (y - r); }
  function dot(g, x, y, r, col) { g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
  function star(g, x, y, r, col) {
    dot(g, x, y, r * 0.42, col);
    ink(g, 'M' + (x - r) + ' ' + y + 'L' + (x + r) + ' ' + y + 'M' + x + ' ' + (y - r) + 'L' + x + ' ' + (y + r), col, r * 0.3, 0.1);
  }
  function write(g, s, x, y, k, col, w) {
    for (var i = 0; i < s.length; i++) {
      var c = glyph(s[i]);
      if (c.g[1]) {
        g.save(); g.translate(x, y + rnd(-0.9, 0.9) * k); g.scale(k, k); g.rotate(rnd(-0.035, 0.035));
        ink(g, c.g[1], col, w || 2.5, 0.4);
        if (c.m) { g.translate(c.g[0] / 2, 0); ink(g, c.m, col, w || 2.5, 0.2); }
        g.restore();
      }
      x += (c.g[0] + 4.5) * k;
    }
  }

  /* ---- The paint ---------------------------------------------------------------- */
  var MINT = '#86ffbd', SKY = '#86d0ff', PINK = '#ff97c0', CLAY = '#ffb07c', CHALK = '#f4efe4', LILA = '#c4b2ff';
  var HEAD = 'M42 62C36 44 35 26 39 12C48 18 56 27 60 34C70 31 82 31 92 34C96 27 104 18 113 12C117 26 116 44 110 62C108 82 92 92 76 92C60 92 44 82 42 62';
  var BODY = 'M55 88C40 104 31 128 33 156C34 166 44 171 58 171L97 171C111 171 118 165 119 154C120 128 111 104 97 88';
  var SHIP = 'M20 58C30 38 170 38 180 58C176 76 130 85 100 85C70 85 24 76 20 58';
  var CONE = 'M74 88L38 238C60 247 140 247 162 238L126 88Z';
  var COW = 'M20 24C32 17 58 17 70 23C74 33 72 44 65 46L27 46C18 44 16 33 20 24';
  var CAR = 'M206 62L187 62C187 43 153 43 153 62L75 62C75 43 41 43 41 62L15 62C10 56 12 45 26 41L57 36L79 18C84 14 90 13 98 13L132 13C139 13 143 15 148 20L163 36L197 41C207 43 210 50 206 62';
  var TRAM = 'M4 36L6 17C8 9 14 7 20 7L128 7C134 7 140 9 142 17L144 36L4 36';
  var MOUSE = 'M12 27C10 15 24 9 36 11C46 11 56 19 63 27C57 32 42 31 32 31L18 31C14 31 12 30 12 27';
  var PUFF = 'M14 40C2 40 2 24 14 23C14 8 34 5 39 17C52 11 62 28 51 36C50 46 34 48 30 41C26 46 18 46 14 40';
  function tower(g, x) {
    g.save(); g.translate(x, 0);
    wash(g, 'M0 216L0 90L56 90L56 216Z', CHALK, 0.09);
    ink(g, 'M1 216L1 90M55 90L55 216M-3 90L59 90M-2 95L58 95M-2 143L58 143M-1 148L57 148', CHALK, 2.3);
    var cap = 'M4 89C4 70 17 67 19 57C15 50 20 45 28 45C36 45 41 50 37 57C39 67 52 70 52 89';
    wash(g, cap, MINT, 0.2); hatch(g, cap, MINT, 5, 0.55, 1.3); ink(g, cap, MINT, 2.6);
    ink(g, 'M22 45L22 35M34 45L34 35M20 35L36 35M21 35C22 26 34 26 35 35M28 28L28 14', MINT, 2);
    star(g, 28, 10, 5, CLAY);
    var win = 'M19 133L19 113C19 103 37 103 37 113L37 133L19 133';
    ink(g, win, CLAY, 2); ink(g, 'M20 116L36 116M20 122L36 122M20 128L36 128', CLAY, 1.3);
    ink(g, 'M20 192L20 169C20 160 36 160 36 169L36 192L20 192M28 163L28 191M21 177L35 177', SKY, 1.8);
    ink(g, 'M7 154L7 210M49 154L49 210M7 100L7 138M49 100L49 138', CHALK, 1.3);
    g.restore();
  }
  var PART = {
    cat: [150, 176, function (g) {
      wash(g, BODY, MINT, 0.1); wash(g, HEAD, MINT, 0.13);
      hatch(g, 'M34 120L50 112L52 171L34 171ZM100 112L118 120L118 171L100 171Z', MINT, 7, 0.4);
      ink(g, BODY, MINT, 3); ink(g, HEAD, MINT, 3);
      ink(g, 'M47 25C47 33 49 40 52 45M106 25C106 33 104 40 101 45', PINK, 2.2);
      ink(g, 'M69 36L71 47M76 34L76 48M83 36L81 47M44 60L53 62M44 67L52 67M108 60L99 62M108 67L100 67', MINT, 2);
      ink(g, 'M71 70L81 70L76 75L71 70', PINK, 2.6, 0.2);
      ink(g, 'M76 76C76 83 68 84 65 80M76 76C76 83 84 84 87 80', MINT, 2);
      ink(g, 'M55 73L25 67M55 77L26 81M97 73L127 67M97 77L126 81', CHALK, 1.3);
      ink(g, 'M63 122C60 140 60 154 62 165M90 122C93 140 93 154 91 165M50 171C50 159 73 159 73 171M80 171C80 159 103 159 103 171M58 170L58 166M65 170L65 166M88 170L88 166M95 170L95 166', MINT, 2.3);
      ink(g, 'M66 99L70 106L74 99L78 106L82 99L86 106', MINT, 1.8);
    }],
    tail: [54, 70, function (g) { ink(g, 'M4 62C30 68 44 50 36 30C31 16 40 6 48 11', MINT, 8.5, 0.6); }],
    ufo: [200, 250, function (g) {
      var h = g.createLinearGradient(0, 88, 0, 240); h.addColorStop(0, 'rgba(134,208,255,.42)'); h.addColorStop(1, 'rgba(134,208,255,.05)');
      g.fillStyle = h; g.fill(new Path2D(CONE));
      ink(g, 'M74 90L67 119M63 136L56 165M52 182L45 211M41 228L38 238M126 90L133 119M137 136L144 165M148 182L155 211M159 228L162 238', SKY, 2);
      ink(g, 'M38 238C60 248 140 248 162 238', SKY, 2); ink(g, 'M52 238L49 231M66 242L64 234M136 242L138 234M150 239L153 231', MINT, 1.8);
      wash(g, 'M66 45C68 12 132 12 134 45Z', SKY, 0.16); ink(g, 'M66 45C68 12 132 12 134 45', SKY, 2.6);
      ink(g, 'M100 43C88 36 89 22 100 22C111 22 112 36 100 43M100 21L104 12', MINT, 2); dot(g, 104, 11, 2.2, MINT);
      ink(g, 'M95 30L98 34M105 30L102 34', MINT, 3, 0.1);
      wash(g, SHIP, LILA, 0.22); hatch(g, SHIP, LILA, 8, 0.35); ink(g, SHIP, LILA, 3); ink(g, 'M25 61C60 73 140 73 175 61', LILA, 2);
      [[46, 71, CLAY], [73, 77, PINK], [100, 79, MINT], [127, 77, PINK], [154, 71, CLAY]].forEach(function (l) { dot(g, l[0], l[1] - 1.5, 3.6, l[2]); });
    }],
    cow: [96, 64, function (g) {
      wash(g, COW, CHALK, 0.2); ink(g, COW, CHALK, 2.6);
      wash(g, 'M30 21C40 18 46 24 41 31C34 37 26 31 30 21ZM52 45C48 36 58 30 66 35C68 43 62 46 52 45Z', CHALK, 0.85);
      ink(g, 'M27 46L23 60L28 60L32 47M39 47L38 59L43 59L44 47M53 47L55 60L60 60L60 47M63 46L69 58L73 56L69 44', CHALK, 2);
      ink(g, 'M70 24C72 14 86 13 90 20C93 29 90 37 82 37C76 37 72 33 71 30M76 15L73 8M85 14L88 7M71 19L63 15M91 19L96 15', CHALK, 2.2);
      ink(g, 'M78 30C82 27 89 28 90 31', PINK, 1.8); dot(g, 78, 22, 1.6, CHALK); dot(g, 86, 21, 1.6, CHALK);
      ink(g, 'M20 26C11 24 12 36 5 37M4 35L3 41', CHALK, 1.9); ink(g, 'M45 48C46 53 51 53 52 48', PINK, 2);
    }],
    church: [260, 240, function (g) {
      var roof = 'M74 122L130 92L186 122Z';
      wash(g, 'M78 126L182 126L182 206L78 206Z', CHALK, 0.09); wash(g, roof, CHALK, 0.14);
      ink(g, 'M72 122L130 91L188 122L72 122M84 119L130 97L176 119M74 128L186 128', CHALK, 2.4);
      ink(g, ring(130, 111, 5), CLAY, 1.8, 0.2);
      ink(g, 'M88 129L88 204M93 129L93 204M111 129L111 204M116 129L116 204M144 129L144 204M149 129L149 204M167 129L167 204M172 129L172 204', CHALK, 1.7);
      ink(g, 'M121 204L121 178C121 166 139 166 139 178L139 204M130 170L130 204', CLAY, 2.2);
      ink(g, 'M97 158L97 144C97 138 107 138 107 144L107 158L97 158M125 156L125 143C125 137 135 137 135 143L135 156L125 156M153 158L153 144C153 138 163 138 163 144L163 158L153 158', SKY, 1.7);
      ink(g, 'M98 200L98 182C98 175 106 175 106 182L106 200M154 200L154 182C154 175 162 175 162 182L162 200', SKY, 1.6);
      tower(g, 20); tower(g, 184);
      ink(g, 'M80 205L180 205M76 210L184 210M8 216L252 216', CHALK, 2.2);
    }],
    rails: [300, 12, function (g) { ink(g, 'M2 3L298 3M2 8L298 8', CHALK, 1.5); }],
    tram: [148, 48, function (g) {
      wash(g, TRAM, SKY, 0.18); ink(g, TRAM, SKY, 2.7);
      ink(g, 'M9 24L11 16C12 13 15 12 18 12L24 12L24 24L9 24M29 12L41 12L41 34L29 34L29 12M35 12L35 34M46 12L49 12M59 12L73 12L73 24L59 24L59 12M77 12L89 12L89 34L77 34L77 12M83 12L83 34M99 12L117 12L117 24L99 24L99 12M124 12L130 12C134 12 136 13 137 16L139 24L124 24L124 12', CHALK, 1.6, 0.4);
      ink(g, 'M52 7L52 36M55 7L55 36M93 7L93 36M96 7L96 36', SKY, 1.6); ink(g, 'M6 29L26 29M44 29L51 29M57 29L75 29M98 29L142 29', PINK, 2.6, 0.3);
      ink(g, 'M14 38L36 38M62 38L86 38M106 38L132 38', SKY, 3); ink(g, 'M64 7L72 0L82 0M72 0L78 7', CHALK, 1.4, 0.2); dot(g, 140, 32, 2, CLAY); dot(g, 8, 32, 2, CLAY);
    }],
    car: [220, 84, function (g) {
      wash(g, CAR, CLAY, 0.17); hatch(g, 'M15 50L206 50L206 62L15 62Z', CLAY, 9, 0.4); ink(g, CAR, CLAY, 3);
      ink(g, 'M67 35L85 20L103 19L103 35L67 35M109 19L131 19C135 19 137 20 140 23L152 35L109 35L109 19', SKY, 2);
      ink(g, 'M106 37L105 60M113 42L121 42M60 37L163 37M12 41L8 30L30 31M200 45L207 46M198 50L207 51M14 46L22 45', CLAY, 2);
      ink(g, ring(58, 63, 14) + ring(170, 63, 14), CHALK, 3.6, 0.4);
      ink(g, 'M58 53L58 73M49 58L67 68M49 68L67 58M172 53L168 73M162 59L178 67M161 67L179 59', CHALK, 1.8, 0.3);
      ink(g, 'M118 52C122 44 129 45 128 50M126 56L131 48', CHALK, 0.01);
    }],
    skid: [250, 30, function (g) { ink(g, 'M2 24C60 26 120 12 244 4M8 29C70 31 140 19 247 10', CHALK, 2, 1.1); }],
    puff: [64, 52, function (g) { wash(g, PUFF, CHALK, 0.16); ink(g, PUFF, CHALK, 2.4, 1); ink(g, 'M22 26C24 19 33 20 32 27M40 28C42 24 47 27 45 31', CHALK, 1.6); }],
    stars: [240, 150, function (g) { SKYMAP.forEach(function (p, i) { star(g, p[0], p[1], i % 3 ? 5.5 : 7.5, i % 4 ? CHALK : SKY); }); [[60, 6], [112, 36], [104, 88], [226, 40], [130, 14], [42, 104], [186, 118], [232, 96], [6, 46]].forEach(function (p) { dot(g, p[0], p[1], 1.5, SKY); }); }],
    lines: [240, 150, function (g) { ink(g, 'M20 126L20 84M20 70L22 28M30 21L62 25M75 31L82 42M80 56L70 66M58 73L28 76M69 80L89 121M133 122L148 83M153 67L165 26M171 26L190 68M196 84L210 123M158 75L186 76', SKY, 1.7, 0.5); }],
    off: [70, 106, function (g) { plate(g, 0); }], on: [70, 106, function (g) { plate(g, 1); }],
    mouse0: [76, 38, function (g) { rodent(g, 'M22 31L19 35L25 35M48 31L47 35L53 35'); }],
    mouse1: [76, 38, function (g) { rodent(g, 'M22 31L12 35M27 31L20 36M48 31L58 35M44 31L51 36'); }],
    mouse2: [76, 38, function (g) { rodent(g, 'M22 31L30 36M27 31L34 35M48 31L40 36M44 31L36 35'); }],
    cheese: [64, 44, function (g) {
      var c = 'M4 26L44 6C54 8 60 16 60 26L60 40L4 40L4 26'; wash(g, c, CLAY, 0.24); ink(g, c, CLAY, 2.6); ink(g, 'M4 26L60 26', CLAY, 2);
      ink(g, ring(20, 33, 3.5) + ring(46, 34, 3) + ring(42, 17, 3.4) + 'M34 26C34 31 28 31 28 26', CLAY, 1.8, 0.2);
    }],
    paw: [8, 8, function (g) { dot(g, 4, 5, 1.7, MINT); dot(g, 1.6, 2.6, 0.8, MINT); dot(g, 4, 1.6, 0.8, MINT); dot(g, 6.4, 2.6, 0.8, MINT); }]
  };
  var SKYMAP = [[20, 134], [20, 77], [22, 20], [70, 26], [86, 49], [64, 72], [93, 129], [130, 130], [151, 75], [168, 18], [193, 76], [213, 131]];
  function rodent(g, legs) {
    wash(g, MOUSE, LILA, 0.3); ink(g, legs, LILA, 2); ink(g, MOUSE, LILA, 2.4); ink(g, 'M12 27C4 30 6 18 -4 20C-9 21 -10 26 -13 25', PINK, 1.8);
    wash(g, ring(43, 11, 6.5), PINK, 0.4); ink(g, ring(43, 11, 6.5), LILA, 2, 0.2); dot(g, 63, 27, 1.8, PINK); ink(g, 'M58 26L67 21M58 27L69 27', CHALK, 0.9, 0.2);
  }
  function plate(g, on) {
    var box = 'M12 6C28 4 44 4 58 6C64 7 65 12 65 18L65 84C65 94 62 98 56 98L14 98C7 98 5 94 5 86L5 18C5 10 7 7 12 6';
    wash(g, box, CHALK, 0.08); ink(g, box, CHALK, 3); ink(g, 'M22 24L48 24L48 80L22 80L22 24', CHALK, 2.6);
    if (on) { wash(g, 'M24 26L46 26L46 50L24 50Z', CLAY, 0.6); ink(g, 'M22 52L48 52M26 74L44 74', CHALK, 2.2); } else { wash(g, 'M24 54L46 54L46 78L24 78Z', CHALK, 0.3); ink(g, 'M22 52L48 52M26 30L44 30', CHALK, 2.2); }
    ink(g, 'M33 14L37 14M33 90L37 90', CHALK, 2.4, 0.1);
  }
  var SIGN = {
    hold: 'M17 17C15 14 20 12 22 16C25 22 15 26 11 21C6 13 14 5 23 8C34 12 32 29 19 31C5 32 -1 19 4 9',
    sudo: 'M3 9L14 18L3 27M18 28L32 28', up: 'M17 32L17 4M5 15L17 3L29 15M9 38L25 38', down: 'M17 2L17 30M5 20L17 32L29 20M4 38L9 38M15 38L20 38M26 38L31 38',
    dot: 'M17 16C14 16 14 21 17 21C20 21 20 16 17 16M17 9C4 9 4 28 17 28C30 28 30 9 17 9', tap: 'M17 33L17 17M17 11L17 4M9 14L4 9M25 14L30 9M7 21L1 21M27 21L33 21'
  };
  function note(id, sign, lines, col) {
    var w = 0; lines.forEach(function (l) { w = Math.max(w, width(l)); });
    var h = lines.length * 31 + 6;
    PART[id] = [w + 50, h, function (g) {
      g.save(); g.translate(2, h / 2 - 19); ink(g, SIGN[sign], col, 3, 0.8); g.restore();
      lines.forEach(function (l, i) { write(g, l, 48, 11 + i * 31, 1, col); });
    }];
    return id;
  }

  /* ---- Shaders --------------------------------------------------------------------
     The torch is a real cone in front of a wall, so its spot stretches by itself. */
  var HEAD_GL = '#version 300 es\nprecision highp float;\n';
  var LIB = HEAD_GL + 'uniform vec2 uRes;uniform vec3 uT,uA,uU,uW;uniform float uTan,uOn,uRef,uTime,uDark;uniform sampler2D uCookie,uNoise;' +
    'float cone(vec3 p){vec3 v=p-uT;float k=dot(v,uA);if(k<=1.)return 0.;vec2 q=vec2(dot(v,uU),dot(v,uW))/(k*uTan);float c=texture(uCookie,q*.3125+.5).r;return c*c*uOn;}' +
    'float beam(vec2 p){float f=uRef/length(vec3(p,0.)-uT);return cone(vec3(p,0.))*clamp(f*f,.55,1.5);}';
  var QUAD = HEAD_GL + 'uniform vec2 uRes;out vec2 p;void main(){vec2 q=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);p=vec2(q.x*.5+.5,.5-q.y*.5)*uRes;gl_Position=vec4(q,0,1);}';
  /* reflector: hot spot, uneven rings, a facet pattern and a soft rim */
  var COOKIE = HEAD_GL + 'in vec2 p;out vec4 o;float h(vec2 i){return fract(sin(dot(i,vec2(127.1,311.7)))*43758.5453);}' +
    'float n(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}' +
    'void main(){vec2 q=(p-.5)*3.2;q+=vec2(.018,-.012);float a=atan(q.y,q.x);vec2 d=vec2(cos(a),sin(a));float r=length(q)*(1.+.035*(n(d*1.6+4.)-.5)+.02*(n(d*5.)-.5));' +
    'float hot=exp(-r*r*17.)*.62+exp(-r*r*4.2)*.38;float body=.36*(1.-smoothstep(.2,1.05,r))+.12*(1.-smoothstep(.80,.99,r));' +
    'float g=0.;g+=.10*exp(-pow((r-.33)/.030,2.))*(.35+n(d*2.+9.));g-=.055*exp(-pow((r-.42)/.035,2.));g+=.075*exp(-pow((r-.56)/.028,2.))*(.2+1.1*n(d*2.7+2.));g-=.045*exp(-pow((r-.67)/.05,2.))*n(d*3.);g+=.085*exp(-pow((r-.885)/.045,2.))*(.4+n(d*3.3+5.));' +
    'float peel=.94+.12*n(vec2(a*9.,r*16.))*smoothstep(.1,.5,r);float spill=.055*exp(-max(r-.9,0.)*4.)*(1.-smoothstep(1.2,1.58,r));' +
    'o=vec4(sqrt(clamp((hot+body+g)*peel*(1.-smoothstep(.93,1.04,r))+spill,0.,1.)));}';
  var CHARGE = LIB + 'in vec2 p;out vec4 o;void main(){o=vec4(clamp(beam(p)*2.3-.05,0.,1.));}';
  var SUB = HEAD_GL + 'uniform float uN;out vec4 o;void main(){o=vec4(uN);}';
  var DARK = LIB + 'in vec2 p;out vec4 o;uniform float uTube,uWarm;uniform vec4 uPic[8];uniform float uSoft[8];' +
    'void main(){vec4 z=texture(uNoise,p/256.),z2=texture(uNoise,p/61.+.37);float L=beam(p);vec2 dir=normalize(p-uT.xy+1e-3);' +
    /* plaster: the light comes from the hand, so bumps are lit from below */
    'float flat_=0.;for(int i=0;i<8;i++){vec2 e=min(p-uPic[i].xy,uPic[i].zw-p);flat_=max(flat_,smoothstep(0.,uSoft[i],min(e.x,e.y)));}' + /* photos hang in front of the wall */
    'float relief=1.+(1.-flat_)*(1.1*dot(z.gb-.5,dir)+.5*dot(z2.gb-.5,dir));' +
    'float fog=0.;for(int i=0;i<7;i++){float k=(float(i)+z2.a)/7.;fog+=cone(vec3(p,uT.z*k*.8))*(.35+k);}fog/=7.;' +
    'vec3 warm=mix(vec3(1.,.70,.42),vec3(1.,.87,.68),smoothstep(.12,.85,L));' +
    'vec3 c=warm*((L*.17+L*L*.07)*(1.-.45*flat_)*relief+fog*.075+.007*uOn);' +
    'float see=clamp(L*1.55,0.,1.)*(.93+.07*relief)+.028;float a=uDark*(1.-min(see,1.));c*=uDark;' +
    /* the tube over the page: cold while it struggles, its ends stay warm */
    'vec2 t=p-vec2(uRes.x*.5,-6.);float half_=min(uRes.x*.28,300.);t.x-=clamp(t.x,-half_,half_);float tb=exp(-length(t)/70.);vec2 e=vec2(abs(p.x-uRes.x*.5)-half_,p.y+4.);' +
    'c+=vec3(.62,.8,.95)*tb*uTube*.42+vec3(1.,.42,.14)*exp(-length(e)/26.)*uTube*.5;' +
    'c+=uWarm*mix(vec3(.30,.17,.09),vec3(.42,.30,.19),exp(-p.y/uRes.y*1.6))*.46;' +
    'c+=(z2.a-.5)/255.*1.6;c=max(c,0.);a=max(a,max(c.r,max(c.g,c.b)));o=vec4(c,a);}';
  var SPR_V = HEAD_GL + 'uniform vec2 uRes,uPos,uSize,uPiv;uniform float uRot,uFlip;out vec2 uv,p;void main(){uv=vec2(gl_VertexID&1,gl_VertexID>>1);vec2 q=uv*uSize-uPiv;q.x*=uFlip;float c=cos(uRot),s=sin(uRot);p=uPos+vec2(q.x*c-q.y*s,q.x*s+q.y*c);gl_Position=vec4(p.x/uRes.x*2.-1.,1.-p.y/uRes.y*2.,0,1);}';
  var SPR = LIB + 'in vec2 uv,p;out vec4 o;uniform sampler2D uTex,uCharge;uniform vec2 uSize;uniform float uSc,uAlpha,uBase,uEye,uBlink,uSlit;uniform vec2 uGaze;' +
    'void main(){float L=beam(p),g=texture(uCharge,vec2(p.x,uRes.y-p.y)/uRes).r;g=pow(g,1.7)*1.05;' +
    'if(uEye>0.){vec2 q=(uv-.5)*2.6;float open=1.-uBlink;q.y/=max(open,.04);float al=max(length(q-vec2(0,.62)),length(q+vec2(0,.62)))-1.18;float in_=1.-smoothstep(-.05,.05,al);vec2 k=q-uGaze*vec2(.34,.16);float pu=length(k*vec2(1./uSlit,1./.62));' +
    'float iris=in_*smoothstep(.86,1.1,pu)*(.9+.1*sin(atan(k.y,k.x)*17.))*(1.-.35*length(q));vec2 s=k-vec2(-.16,-.2);iris+=in_*.9*exp(-dot(s,s)*90.);float glow=exp(-max(al,0.)*4.)*.22*open*(1.-in_);' +
    'float e=uBase+L*1.2+g*.4;vec3 c=mix(vec3(.55,1.,.5),vec3(.95,1.,.62),clamp(iris,0.,1.))*(iris+glow)*min(e,1.25)*uDark*uAlpha;c=min(c,1.);o=vec4(c,max(in_*uDark*uAlpha*min(1.,e*2.),max(c.r,max(c.g,c.b))));return;}' +
    /* the drawings breathe like hand-drawn film, six pictures a second */
    'float st=floor(uTime*5.);vec2 bo=(texture(uNoise,p/420.+vec2(st*.37,st*.71)).gb-.5)*2.6/uSize;vec4 t=texture(uTex,uv+bo,-.4);vec2 ed=min(uv,1.-uv)*uSize/uSc;float win=smoothstep(0.,14.,min(ed.x,ed.y));vec3 h=win*(textureLod(uTex,uv+bo,3.2).rgb*.55+textureLod(uTex,uv,4.6).rgb*.6);' +
    'float grain=.62+.55*texture(uNoise,p/97.).a;vec3 ph=mix(t.rgb,vec3(.42,1.,.66)*max(t.r,max(t.g,t.b)),.42),hp=mix(h,vec3(.3,1.,.6)*max(h.r,max(h.g,h.b)),.5);float lit=min(L*2.2,1.15),e=max(lit,uBase);' +
    'vec3 c=(t.rgb*e+ph*g*(1.-.75*min(lit,1.)))*grain+h*e*.30+hp*g*.62;float k=uDark*uAlpha;c=min(c*k,1.);o=vec4(c,max(t.a*min(e+g,1.)*k*.8,max(c.r,max(c.g,c.b))));}';
  var DUST_V = LIB + 'uniform float uPx;in vec4 s;out float b;out float soft;void main(){float z=s.z*uT.z*.72;float d=mix(6.,15.,s.w);vec2 q=vec2(s.x*uRes.x*1.1+sin(uTime*.23+s.w*40.)*26.+uTime*d*.55,s.y*uRes.y*1.1-uTime*d*.35+cos(uTime*.31+s.x*50.)*18.);q=mod(q,uRes*1.1)-uRes*.05;' +
    'b=cone(vec3(q,z))*(.35+.65*s.w)*(.75+.25*sin(uTime*(1.1+s.w*1.4)+s.x*60.))*uDark;soft=s.z;gl_PointSize=(1.6+s.w*1.7+s.z*s.z*6.)*uPx;gl_Position=vec4(q.x/uRes.x*2.-1.,1.-q.y/uRes.y*2.,0,b<.012?2.:1.);if(b<.012)gl_Position=vec4(2,2,2,1);}';
  var DUST = HEAD_GL + 'in float b,soft;out vec4 o;void main(){float r=length(gl_PointCoord-.5)*2.;float a=(1.-smoothstep(mix(.1,.55,soft),1.,r))*b*mix(.85,.22,soft*soft);o=vec4(vec3(1.,.86,.68)*a,a);}';

  /* ---- Lights out ------------------------------------------------------------------- */
  /* opts.pin keeps full resolution for pictures of slow test machines */
  function dark(opts) {
    var EN = opts.en, touch = window.matchMedia('(pointer: coarse)').matches;
    var box = document.createElement('div');
    box.className = 'dark'; box.tabIndex = -1;
    box.setAttribute('role', 'dialog'); /* not modal, takes no focus: it starts by itself, and someone may only be listening */
    box.setAttribute('aria-label', EN ? 'The lights are out' : 'Elment a villany');
    var cv = document.createElement('canvas'); cv.setAttribute('aria-hidden', 'true');
    var knob = document.createElement('button'), exit = document.createElement('button'), say = document.createElement('p');
    knob.type = exit.type = 'button'; knob.className = 'dark-switch'; exit.className = 'dark-exit';
    knob.setAttribute('aria-label', EN ? 'The light switch drawn on the wall' : 'A falra rajzolt villanykapcsoló');
    exit.textContent = EN ? 'Lights on' : 'Villany fel';
    say.className = 'visually-hidden'; say.setAttribute('role', 'status');
    box.appendChild(cv); box.appendChild(knob); box.appendChild(exit); box.appendChild(say);

    var gl = null, dead = false;
    try { gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, failIfMajorPerformanceCaveat: true, powerPreference: 'high-performance' }); } catch (e) { /* none */ }
    if (!gl) return false;

    /* -- GL plumbing -- */
    function program(vs, fs) {
      var p = gl.createProgram();
      [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].forEach(function (s) { var o = gl.createShader(s[0]); gl.shaderSource(o, s[1]); gl.compileShader(o); gl.attachShader(p, o); });
      gl.bindAttribLocation(p, 0, 's'); gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'link');
      var u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
      for (var i = 0; i < n; i++) { var a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); }
      gl.useProgram(p);
      [['uCookie', 0], ['uNoise', 1], ['uTex', 2], ['uCharge', 3]].forEach(function (s) { if (u[s[0]]) gl.uniform1i(u[s[0]], s[1]); });
      return { p: p, u: u };
    }
    function texture(w, h, data, wrap) {
      var t = gl.createTexture();
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap || gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap || gl.CLAMP_TO_EDGE);
      return t;
    }
    function target(t) { var f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return f; }
    /* a tile of plaster: height in r, slopes in g and b, grain in a */
    function plaster() {
      var N = 256, h = new Float32Array(N * N), px = new Uint8Array(N * N * 4), x, y;
      [[8, 1], [16, 0.7], [32, 0.5], [64, 0.42], [128, 0.3]].forEach(function (o) {
        var c = o[0], g = [], st = N / c;
        for (var i = 0; i < c * c; i++) g.push(Math.random());
        for (y = 0; y < N; y++) for (x = 0; x < N; x++) {
          var ix = x / st | 0, iy = y / st | 0, fx = ease(x / st - ix), fy = ease(y / st - iy), jx = (ix + 1) % c, jy = (iy + 1) % c;
          h[y * N + x] += o[1] * mix(mix(g[iy * c + ix], g[iy * c + jx], fx), mix(g[jy * c + ix], g[jy * c + jx], fx), fy);
        }
      });
      for (y = 0; y < N; y++) for (x = 0; x < N; x++) {
        var k = (y * N + x) * 4, v = h[y * N + x];
        px[k] = v / 2.92 * 255; px[k + 1] = clamp(128 + (h[y * N + (x + 1) % N] - v) * 420, 0, 255); px[k + 2] = clamp(128 + (h[(y + 1) % N * N + x] - v) * 420, 0, 255); px[k + 3] = Math.random() * 255;
      }
      return texture(N, N, px, gl.REPEAT);
    }

    var P, noise, cookie, charge, chargeFb, cw, ch, vao, dustVao, DUSTS = touch ? 170 : 320;
    try {
      vao = gl.createVertexArray(); gl.bindVertexArray(vao);
      P = { cookie: program(QUAD, COOKIE), charge: program(QUAD, CHARGE), sub: program(QUAD, SUB), dark: program(QUAD, DARK), spr: program(SPR_V, SPR), dust: program(DUST_V, DUST) };
      noise = plaster();
      cookie = texture(512, 512, null);
      var fb = target(cookie);
      gl.viewport(0, 0, 512, 512); gl.useProgram(P.cookie.p); gl.uniform2f(P.cookie.u.uRes, 1, 1); gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.deleteFramebuffer(fb);
      var seeds = new Float32Array(DUSTS * 4); for (var si = 0; si < seeds.length; si++) seeds[si] = Math.random();
      dustVao = gl.createVertexArray(); gl.bindVertexArray(dustVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, seeds, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0); gl.bindVertexArray(vao);
    } catch (e) { free(); return false; }
    function free() { var x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); }

    /* -- What is on the wall -- */
    var ids = EN ? {
      hold: note('n-hold', 'hold', ['HOLD THE LOGO DOWN.', 'THEN HOLD ON TIGHT.'], CLAY),
      sudo: touch ? note('n-sudo', 'tap', ['KNOCK FIVE TIMES', 'ON THE YEAR DOWN BELOW.'], MINT) : note('n-sudo', 'sudo', ['THE MAGIC WORD', 'ISN\'T PLEASE. IT\'S SUDO.'], MINT),
      up: touch ? note('n-up', 'dot', ['THE TITLE ENDS IN A DOT.', 'KEEP A FINGER ON IT.'], SKY) : note('n-up', 'up', ['AT THE VERY TOP', 'THERE IS STILL AN UP.'], SKY),
      down: note('n-down', 'down', ['THE END', 'IS NOT THE END.'], PINK),
      moo: note('n-moo', 'dot', ['MOOO?'], CHALK), nap: 'NOT ON ANY MAP YET', crumb: ['LIGHT OFF,', 'I\'M EATING!']
    } : {
      hold: note('n-hold', 'hold', ['TARTSD NYOMVA A LOGÓT.', 'AZTÁN KAPASZKODJ.'], CLAY),
      sudo: touch ? note('n-sudo', 'tap', ['KOPOGJ ÖTÖT', 'AZ ÉVSZÁMON ODALENT.'], MINT) : note('n-sudo', 'sudo', ['A VARÁZSSZÓ NEM A', 'LÉGYSZI, HANEM A SUDO.'], MINT),
      up: touch ? note('n-up', 'dot', ['PONT VAN A CÍM VÉGÉN.', 'TARTSD RAJTA AZ UJJAD.'], SKY) : note('n-up', 'up', ['A LEGTETEJÉN IS', 'VAN MÉG FÖLFELÉ.'], SKY),
      down: note('n-down', 'down', ['A VÉGE UTÁN', 'IS VAN VALAMI.'], PINK),
      nap: 'MÉG EGY TÉRKÉPEN SINCS', crumb: ['NE VILÁGÍTS,', 'ESZEM!']
    };
    var moo = EN ? 'MOOO?' : 'MÚÚÚ?';
    PART.moo = [width(moo) * 0.8 + 6, 30, function (g) { write(g, moo, 3, 10, 0.8, CHALK); }];
    PART.nap = [width(ids.nap) * 0.62 + 6, 24, function (g) { write(g, ids.nap, 3, 9, 0.62, LILA); }];
    PART.crumb = [Math.max(width(ids.crumb[0]), width(ids.crumb[1])) * 0.7 + 6, 46, function (g) { write(g, ids.crumb[0], 3, 9, 0.7, LILA); write(g, ids.crumb[1], 3, 31, 0.7, LILA); }];

    /* id, size, where it likes to be (0 to 1 of the screen), and how it moves */
    var gaze = [0, 0], blink = 0, nextBlink = 0, slit = 0.4, shine = 0;
    var FIG = {
      knob: { w: 70, h: 106, at: [0.95, 0.5], must: 1, draw: function (t) { put(over ? 'on' : 'off', 0, 0, { base: over ? 0.9 : 0.40 + 0.09 * Math.sin(t * 1.3) }); } },
      cat: { w: 176, h: 178, at: [0.4, 1], must: 1, draw: function (t) {
        put('tail', 116, 160, { px: 4, py: 62, rot: Math.sin(t * 1.1) * 0.13 + Math.sin(t * 2.7) * 0.05 }); put('cat', 0, 0);
        [62, 90].forEach(function (x) { put(null, x, 57, { eye: 1, w: 31, h: 28, base: 0.42 + shine }); });
      } },
      church: { w: 300, h: 272, at: [0.8, 0.95], draw: function (t) {
        put('church', 20, 0); put('rails', 0, 254);
        var k = t * 0.055 % 1, d = k < 0.5 ? ease(k * 2.3 - 0.075) : 1 - ease(k * 2.3 - 1.225);
        put('tram', 1 + d * 150, 216);
      } },
      ufo: { w: 236, h: 252, at: [0.55, 0], draw: function (t) {
        put('ufo', 100, 60 + Math.sin(t * 0.9) * 4, { rot: Math.sin(t * 0.7) * 0.025, px: 100, py: 60 });
        put('cow', 100, 168 + Math.sin(t * 0.8) * 13, { px: 48, py: 32, rot: Math.sin(t * 0.55) * 0.34 }); put('moo', 164, 176 + Math.sin(t * 0.8 + 0.5) * 5, { rot: -0.12 });
      } },
      sky: { w: 240, h: 178, at: [0.3, 0], draw: function (t) { put('stars', 0, 0, { base: 0.2 + 0.05 * Math.sin(t * 0.8) }); put('lines', 0, 0); put('nap', 50, 153); } },
      car: { w: 290, h: 128, at: [0.55, 1], draw: function (t) {
        put('skid', 16, 98);
        for (var i = 0; i < 8; i++) { var k = (t * 0.2 + i / 8) % 1; put('puff', 110 - k * 76 + Math.sin(i * 4) * 4, 86 - k * 46 - (i % 2) * k * 16, { px: 32, py: 26, sc: 0.4 + k * 1.2, rot: k * 1.1 + i, a: Math.min(1, ease(k * 5) * (1 - k) * 1.5) }); }
        put('car', 172, 62, { px: 110, py: 42, rot: -0.085 + Math.sin(t * 1.7) * 0.022 });
      } },
      crumb: { w: 76 + PART.crumb[0], h: 52, at: [0.2, 1], draw: function () { put('cheese', 0, 6); put('crumb', 72, 0, { rot: -0.03 }); } }
    };
    ['hold', 'sudo', 'up', 'down'].forEach(function (k, i) {
      var id = ids[k], s = PART[id], tilt = [-0.045, 0.03, -0.025, 0.05][i];
      FIG[id] = { w: s[0], h: s[1], text: 1, at: [[0.2, 0.15], [0.3, 0.8], [0.6, 0.05], [0.6, 0.9]][i], draw: function () { put(id, s[0] / 2, s[1] / 2, { px: s[0] / 2, py: s[1] / 2, rot: tilt }); } };
    });

    /* -- Free space: a coarse map of the words and pictures under the paint -- */
    var W = 1, H = 1, dpr = 1, wall = [], holes = [], pics = new Float32Array(32), softs = new Float32Array(8).fill(1), CELL = 12;
    function layout() {
      var nx = Math.ceil(W / CELL), ny = Math.ceil(H / CELL), map = new Float32Array(nx * ny), sum = new Float32Array((nx + 1) * (ny + 1));
      var np = 0; pics.fill(0); softs.fill(1);
      function mark(l, t, r, b, v) {
        for (var y = Math.max(0, t / CELL | 0); y < Math.min(ny, Math.ceil(b / CELL)); y++) for (var x = Math.max(0, l / CELL | 0); x < Math.min(nx, Math.ceil(r / CELL)); x++) map[y * nx + x] = Math.max(map[y * nx + x], v);
      }
      Array.prototype.forEach.call(document.querySelectorAll('main img, header img'), function (i) { var r = i.getBoundingClientRect(); if (r.bottom > 0 && r.top < H) {
        mark(r.left, r.top, r.right, r.bottom, 0.1);
        if (np < 8) { var cut = i.closest('.hero-portrait'); pics.set([r.left, r.top, r.right, r.bottom + (cut ? 200 : 0)], np * 4); softs[np++] = cut ? Math.min(150, r.width * 0.3) : 2; }
        if (i.closest('.hero-portrait, .about-portrait')) mark(r.left + r.width * 0.2, r.top, r.right - r.width * 0.1, r.top + r.height * 0.75, 2); /* nobody paints on his face */
      } });
      Array.prototype.forEach.call(document.querySelectorAll('.btn, .nav-mail'), function (b) { var r = b.getBoundingClientRect(); if (r.width && r.bottom > 0 && r.top < H) mark(r.left, r.top, r.right, r.bottom, 1); });
      var walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), n, range = document.createRange();
      while ((n = walk.nextNode())) {
        if (!/\S/.test(n.nodeValue) || box.contains(n) || n.parentElement.closest('script,style,.visually-hidden,.lv-num,.marquee,[hidden]')) continue;
        range.selectNodeContents(n);
        Array.prototype.forEach.call(range.getClientRects(), function (r) { if (r.width > 2 && r.bottom > 0 && r.top < H && r.right > 0 && r.left < W) mark(r.left - 3, r.top, r.right + 3, r.bottom, 1); });
      }
      function total() { for (var y = 0; y < ny; y++) { var row = 0; for (var x = 0; x < nx; x++) { row += map[y * nx + x]; sum[(y + 1) * (nx + 1) + x + 1] = sum[y * (nx + 1) + x + 1] + row; } } }
      function cover(x, y, w, h) {
        var l = clamp(x / CELL | 0, 0, nx), t = clamp(y / CELL | 0, 0, ny), r = clamp(Math.ceil((x + w) / CELL), 0, nx), b = clamp(Math.ceil((y + h) / CELL), 0, ny), q = nx + 1;
        return (sum[b * q + r] - sum[t * q + r] - sum[b * q + l] + sum[t * q + l]) / Math.max(1, (r - l) * (b - t));
      }
      var er = exit.getBoundingClientRect(); mark(er.left - 14, er.top - 10, er.right + 14, H, 9); total();
      var S = clamp(Math.sqrt(W * H) / 850, 0.62, 1.55), small = W < 700;
      var order = small ? ['knob', 'cat', 'n-' + ['hold', 'sudo', 'up', 'down'][Math.random() * 4 | 0], 'ufo', 'crumb', 'sky', 'church', 'car', 'n-hold', 'n-sudo', 'n-up', 'n-down'] : ['knob', 'cat', 'church', 'ufo', 'n-hold', 'n-sudo', 'n-up', 'n-down', 'sky', 'car', 'crumb'];
      wall = [];
      order.forEach(function (id) {
        var f = FIG[id], best = null;
        if (!f || wall.some(function (o) { return o.id === id; })) return;
        [1, 0.86, 0.74, 0.62].some(function (k) {
          var s = S * k * (f.text ? (small ? 1 : 0.72) : id === 'knob' ? (small ? 1 : 0.85) : 1), w = f.w * s, h = f.h * s, pad = 10;
          if (f.text) { s = Math.max(s, 0.55); w = f.w * s; h = f.h * s; }
          for (var y = pad; y <= H - h - pad; y += 14) for (var x = pad; x <= W - w - pad; x += 14) {
            var c = cover(x, y, w, h), far = Math.hypot((x + w / 2) / W - f.at[0], (y + h / 2) / H - f.at[1]);
            var v = c + far * 0.12 + (1 - k) * 0.2;
            if (!best || v < best.v) best = { v: v, c: c, x: x, y: y, s: s };
          }
          return best && best.c < 0.09;
        });
        if (!best || (best.c > (f.text ? 0.2 : 0.27) && !(f.must && best.c < 3))) return;
        wall.push({ id: id, f: f, x: best.x, y: best.y, s: best.s });
        mark(best.x - 6, best.y - 6, best.x + f.w * best.s + 6, best.y + f.h * best.s + 6, 9); total();
      });
      /* places where the mouse feels safe */
      holes = [];
      var home = find('crumb'), ms = mouse.s = S * 0.82;
      if (home) holes.push([home.x - 10 + 30 * home.s, home.y + 2]);
      for (var i = 0; i < 260 && holes.length < 7; i++) {
        var hx = rnd(50, W - 50), hy = rnd(H * 0.12, H - 30);
        if (cover(hx - 34 * ms, hy - 18 * ms, 70 * ms, 40 * ms) < 0.2 && holes.every(function (o) { return Math.hypot(o[0] - hx, o[1] - hy) > Math.min(W, H) * 0.24; })) holes.push([hx, hy]);
      }
      if (!holes.length) holes.push([W * 0.2, H * 0.8]);
      mouse.x = holes[0][0]; mouse.y = holes[0][1]; mouse.to = null;
      var k = find('knob');
      if (k) { knob.hidden = false; knob.style.transform = 'translate(' + k.x + 'px,' + k.y + 'px)'; knob.style.width = 70 * k.s + 'px'; knob.style.height = 104 * k.s + 'px'; } else knob.hidden = true;
    }
    function find(id) { for (var i = 0; i < wall.length; i++) if (wall[i].id === id) return wall[i]; return null; }

    /* -- Inked one by one while the tube is still flickering -- */
    var tex = {}, PAD = 16;
    function scaleOf(id) { var s = 0; wall.forEach(function (o) { if (o.id === id || USES[o.id] && USES[o.id].indexOf(id) >= 0) s = Math.max(s, o.s); }); return /^(mouse|paw)/.test(id) ? mouse.s : s; }
    var USES = { knob: ['off', 'on'], cat: ['cat', 'tail'], church: ['church', 'rails', 'tram'], ufo: ['ufo', 'cow', 'moo'], sky: ['stars', 'lines', 'nap'], car: ['car', 'skid', 'puff'], crumb: ['cheese', 'crumb'] };
    function inkNext() {
      for (var id in PART) {
        var s = scaleOf(id); if (!s) continue;
        s *= Math.min(dpr, 2);
        if (tex[id] && Math.abs(tex[id].s / s - 1) < 0.02) continue;
        var d = PART[id], c = document.createElement('canvas'), g = c.getContext('2d');
        c.width = Math.ceil((d[0] + PAD * 2) * s); c.height = Math.ceil((d[1] + PAD * 2) * s);
        g.scale(s, s); g.translate(PAD, PAD); d[2](g);
        if (tex[id]) gl.deleteTexture(tex[id].t);
        var t = gl.createTexture(); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, t);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        tex[id] = { t: t, s: s, w: c.width / s, h: c.height / s };
        return true;
      }
      return false;
    }
    /* one drawing, in the units of the figure it belongs to */
    var cur = null, NONE = {};
    function put(id, x, y, o) {
      o = o || NONE;
      var t = id && tex[id], u = P.spr.u; if (id && !t) return;
      var k = cur.s * (o.sc || 1), w = t ? t.w : o.w, h = t ? t.h : o.h;
      gl.uniform2f(u.uPos, cur.x + x * cur.s, cur.y + y * cur.s); gl.uniform2f(u.uSize, w * k, h * k);
      if (t) gl.uniform2f(u.uPiv, ((o.px || 0) + PAD) * k, ((o.py || 0) + PAD) * k); else gl.uniform2f(u.uPiv, w * k / 2, h * k / 2);
      gl.uniform1f(u.uSc, k); gl.uniform1f(u.uRot, o.rot || 0); gl.uniform1f(u.uFlip, o.flip || 1); gl.uniform1f(u.uAlpha, o.a == null ? 1 : o.a); gl.uniform1f(u.uBase, o.base || 0); gl.uniform1f(u.uEye, o.eye || 0);
      if (o.eye) { gl.uniform2f(u.uGaze, gaze[0], gaze[1]); gl.uniform1f(u.uBlink, o.blink == null ? blink : o.blink); gl.uniform1f(u.uSlit, o.slit || slit); }
      if (t) { gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, t.t); }
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }

    /* -- The mouse (the other one) cannot stand the light -- */
    var mouse = { x: 0, y: 0, s: 1, dir: 1, to: null, fear: 0, run: 0, ran: 0 }, paws = [];
    function scurry(t, dt) {
      var R = spot.r * 0.86, d = Math.hypot(mouse.x - spot.x, mouse.y - spot.y);
      if (!mouse.to) {
        mouse.fear = d < R && torch > 0.5 ? mouse.fear + dt : 0;
        if (mouse.fear < 0.42) return; /* it freezes first */
        var best = null, bv = -1e9;
        holes.forEach(function (h) {
          var dx = h[0] - mouse.x, dy = h[1] - mouse.y, l = Math.hypot(dx, dy); if (l < 60) return;
          var away = (dx * (mouse.x - spot.x) + dy * (mouse.y - spot.y)) / (l * (d + 1)), v = Math.min(Math.hypot(h[0] - spot.x, h[1] - spot.y), R * 3) / R + away * 1.5 + rnd(0, 0.5);
          if (v > bv) { bv = v; best = h; }
        });
        if (!best) return;
        mouse.to = best; mouse.fear = 0; mouse.ran++; box.dataset.ran = mouse.ran;
      }
      var gx = mouse.to[0] - mouse.x, gy = mouse.to[1] - mouse.y, l = Math.hypot(gx, gy), v = 520 * (0.6 + mouse.s * 0.5) * dt;
      if (l <= v + 1) { mouse.to = null; return; }
      var a = Math.atan2(gy, gx) + Math.sin(t * 9) * 0.5 * clamp(l / 160, 0, 1);
      mouse.x += Math.cos(a) * v; mouse.y += Math.sin(a) * v; mouse.a = a; mouse.dir = Math.cos(a) < 0 ? -1 : 1; mouse.run += v;
      if (mouse.run > 17 * mouse.s) { mouse.run = 0; mouse.leg = 1 - (mouse.leg || 0); paws.push({ x: mouse.x + Math.sin(a) * (mouse.leg ? 5 : -5), y: mouse.y + 12 * mouse.s, a: a + 1.57, t: t }); if (paws.length > 60) paws.shift(); }
    }
    function drawMouse(t) {
      paws.forEach(function (p) { var k = 1 - (t - p.t) / 4.5; if (k > 0) { cur = { x: p.x, y: p.y, s: mouse.s }; put('paw', 0, 0, { px: 4, py: 4, rot: p.a, base: k * k * 0.8, a: Math.min(1, k * 3) }); } });
      cur = mouse;
      var run = !!mouse.to, tilt = run ? Math.sin(mouse.a) * 0.55 * mouse.dir : 0, hop = run ? -Math.abs(Math.sin(t * 24)) * 3 : 0;
      put(run ? 'mouse' + (1 + (t * 14 | 0) % 2) : 'mouse0', 0, hop, { px: 38, py: 20, rot: clamp(tilt, -0.6, 0.6), flip: mouse.dir, base: run ? 0.30 : 0 });
      put(null, 13.5 * mouse.dir, hop + 1.5, { eye: 1, w: 9, h: 9, base: 0.55, slit: 0.34, blink: blink > 0.2 ? 0 : clamp(Math.sin(t * 0.9 + 2) * 60 - 59, 0, 1) });
    }

    /* -- The torch and the hand that holds it -- */
    var aim = { x: 0, y: 0 }, spot = { x: 0, y: 0, r: 200 }, torch = 0, torchOn = false, flips = 0, byHand = -1e9, stopAt = 0, stopI = 0, vx = 0, vy = 0;
    function wander(t, now) {
      /* nobody holds it: it looks around by itself, from drawing to drawing */
      if (!wall.length) return;
      if (!stopAt || now > stopAt) { stopI = (stopI + 1) % wall.length; stopAt = now + 3400; }
      var o = wall[(stopI * 2 + 1) % wall.length], tx = o.x + o.f.w * o.s / 2 + Math.sin(t * 1.3) * spot.r * 0.28, ty = o.y + o.f.h * o.s / 2 + Math.cos(t * 0.9) * spot.r * 0.22, k = 1 - Math.exp(-(now - wasAt) / 750);
      aim.x += (tx - aim.x) * k; aim.y += (ty - aim.y) * k;
    }
    function cone(p, t) {
      var D = H * 1.15 + W * 0.12, tx = spot.x, ty = spot.y, hx = W / 2 + (tx - W / 2) * 0.3 + Math.sin(t * 0.7) * 6, hy = H * 1.08;
      var a = [tx - hx, ty - hy, -D], l = Math.hypot(a[0], a[1], D); a = [a[0] / l, a[1] / l, a[2] / l];
      var roll = 0.25 + Math.sin(t * 0.43) * 0.05 + (tx / W - 0.5) * 0.5, uu = [Math.cos(roll), Math.sin(roll), 0], d = uu[0] * a[0] + uu[1] * a[1];
      uu = [uu[0] - a[0] * d, uu[1] - a[1] * d, -a[2] * d]; var ul = Math.hypot(uu[0], uu[1], uu[2]); uu = [uu[0] / ul, uu[1] / ul, uu[2] / ul];
      var w = [a[1] * uu[2] - a[2] * uu[1], a[2] * uu[0] - a[0] * uu[2], a[0] * uu[1] - a[1] * uu[0]], u = p.u;
      gl.useProgram(p.p);
      gl.uniform2f(u.uRes, W, H); gl.uniform3f(u.uT, hx, hy, D); gl.uniform3fv(u.uA, a); gl.uniform3fv(u.uU, uu); gl.uniform3fv(u.uW, w);
      gl.uniform1f(u.uTan, spot.r / (D * 1.12)); gl.uniform1f(u.uRef, D * 1.16);
      gl.uniform1f(u.uOn, torch * (0.985 + 0.015 * Math.sin(t * 2.3))); if (u.uTime) gl.uniform1f(u.uTime, t); if (u.uDark) gl.uniform1f(u.uDark, depth);
    }

    /* -- The tube: two soft dips about a second apart, never a strobe -- */
    var FALL = [[0, 0], [250, 0], [520, 0.24], [900, 0.05], [1250, 0.05], [1520, 0.32], [1900, 0.10], [2300, 0.10], [3000, 1]], TORCH_AT = 3700, RISE = 1250;
    function fall(ms) { for (var i = 1; i < FALL.length; i++) if (ms < FALL[i][0]) return mix(FALL[i - 1][1], FALL[i][1], ease((ms - FALL[i - 1][0]) / (FALL[i][0] - FALL[i - 1][0]))); return 1; }

    /* -- One picture -- */
    var t0 = performance.now(), wasAt = t0, raf = 0, over = 0, from = 1, depth = 0, debt = 0, SC = [1, 0.8, 0.64, 0.5, 0.4, 0.3], lvl = 0, slow = 0, quick = 0;
    function size() {
      var w = box.clientWidth || window.innerWidth, h = box.clientHeight || window.innerHeight, jump = w !== W || Math.abs(h - H) > 130 || !wall.length;
      W = w; H = h; dpr = Math.min(window.devicePixelRatio || 1, 2);
      spot.r = Math.min(W, H) * 0.23 + 72;
      cv.width = Math.max(1, Math.round(W * dpr * SC[lvl])); cv.height = Math.max(1, Math.round(H * dpr * SC[lvl]));
      var nw = Math.ceil(W / 5), nh = Math.ceil(H / 5);
      if (nw !== cw || nh !== ch) {
        if (charge) { gl.deleteTexture(charge); gl.deleteFramebuffer(chargeFb); }
        cw = nw; ch = nh; charge = texture(cw, ch, null); chargeFb = target(charge); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      }
      if (jump) { paws = []; layout(); }
    }
    function frame(now) {
      raf = requestAnimationFrame(frame);
      var real = now - wasAt, dt = Math.min(real, 100) / 1000, ms = now - t0, t = ms / 1000;
      if (over && now - over >= RISE) { finish(); return; }
      /* a slow machine gets fewer pixels, not fewer pictures */
      if (ms > 1200 && real < 1500 && !opts.pin) {
        if (real > 26) { quick = 0; if (++slow > 6 || real > 90) { slow = 0; if (lvl < SC.length - 1) { lvl++; size(); } } } else { slow = Math.max(0, slow - 0.5); if (++quick > 300 && lvl) { quick = -900; lvl--; size(); } }
      }
      inkNext();

      var up = over ? ease((now - over) / RISE) : 0;
      depth = over ? from * (1 - up) : fall(ms);
      if (!over && ms > TORCH_AT && !flips) { flips = 1; torchOn = true; box.classList.add('dark-on'); }
      torch += ((torchOn && !over ? 1 : 0) - torch) * (1 - Math.exp(-dt * 26));
      if (now - byHand > (touch ? 2600 : Infinity) && !held) wander(t, now);
      /* the hand lags a little, then trembles a little */
      var f = 1 - Math.exp(-dt * 34), g = 1 - Math.exp(-dt * 17);
      vx += (aim.x - vx) * f; vy += (aim.y - vy) * f;
      var sx = Math.sin(t * 1.1) * 3.2 + Math.sin(t * 2.63 + 1) * 1.5 + Math.sin(t * 6.1) * 0.35, sy = Math.cos(t * 0.93) * 2.8 + Math.sin(t * 2.17) * 1.5 + Math.cos(t * 5.3) * 0.35;
      hand.x += (vx - hand.x) * g; hand.y += (vy - hand.y) * g; spot.x = hand.x + sx; spot.y = hand.y + sy;

      var cat = find('cat');
      if (cat) {
        var ex = cat.x + 76 * cat.s, ey = cat.y + 57 * cat.s, dx = spot.x - ex, dy = spot.y - ey, l = Math.hypot(dx, dy) || 1, reach = Math.min(1, l / 170);
        var ge = 1 - Math.exp(-dt * 7), near = clamp(1.25 - l / (spot.r * 1.5), 0, 1) * torch;
        gaze[0] += (dx / l * reach - gaze[0]) * ge; gaze[1] += (dy / l * reach - gaze[1]) * ge;
        slit += ((near > 0.45 ? 0.16 : 0.5) - slit) * ge; shine += (near * 0.5 - shine) * ge;
      }
      if (!nextBlink) nextBlink = t + 5;
      var bk = (t - nextBlink) / 0.24; blink = bk > 0 ? Math.sin(Math.min(1, bk) * Math.PI) : 0; if (bk > 1) nextBlink = t + (Math.random() < 0.25 ? 0.12 : rnd(2, 5.5));
      if (ms > TORCH_AT) scurry(t, dt);

      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, cookie); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, noise);
      /* the paint drinks light here, and loses it evenly: about four seconds in all */
      gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, chargeFb); gl.viewport(0, 0, cw, ch); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      debt += Math.min(real, 1000) / 1000 * 62; var n = debt | 0; debt -= n;
      if (n) { gl.blendEquation(gl.FUNC_REVERSE_SUBTRACT); gl.useProgram(P.sub.p); gl.uniform1f(P.sub.u.uN, n / 255); gl.drawArrays(gl.TRIANGLES, 0, 3); }
      if (torch > 0.02) { gl.blendEquation(gl.MAX); cone(P.charge, t); gl.drawArrays(gl.TRIANGLES, 0, 3); }
      gl.blendEquation(gl.FUNC_ADD); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cv.width, cv.height);
      gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, charge);

      gl.disable(gl.BLEND); cone(P.dark, t);
      gl.uniform1f(P.dark.u.uTube, over ? Math.sin(up * Math.PI) * 0.8 : ms < 3000 ? clamp(ms / 400, 0, 1) * (1 - depth * 0.8) * 0.8 : 0.16 * Math.exp(-(ms - 3000) / 700));
      gl.uniform4fv(P.dark.u['uPic[0]'], pics); gl.uniform1fv(P.dark.u['uSoft[0]'], softs);
      gl.uniform1f(P.dark.u.uWarm, over ? Math.sin(Math.min(1, up * 1.0) * Math.PI) * from : 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (depth > 0.4) {
        var show = depth; depth = ease((show - 0.4) / 0.6);
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); cone(P.spr, t);
        wall.forEach(function (o) { cur = o; o.f.draw(t); });
        drawMouse(t);
        if (torch > 0.02) { gl.blendFunc(gl.ONE, gl.ONE); cone(P.dust, t); gl.uniform1f(P.dust.u.uPx, cv.width / W); gl.bindVertexArray(dustVao); gl.drawArrays(gl.POINTS, 0, DUSTS); gl.bindVertexArray(vao); }
        depth = show;
      }
      wasAt = now;
    }

    /* -- Coming and going -- */
    var back = document.activeElement, hand = { x: 0, y: 0 }, held = null, scroll0 = null, typed = '';
    function leave() {
      if (over || dead) return;
      over = performance.now(); from = depth; box.classList.add('dark-out');
      say.textContent = EN ? 'The lights are back on.' : 'Visszajött a villany.';
    }
    function finish() {
      if (dead) return;
      dead = true; cancelAnimationFrame(raf); clearTimeout(resizing);
      window.removeEventListener('resize', onResize); window.removeEventListener('scroll', onScroll); window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); window.removeEventListener('pointercancel', onUp); document.removeEventListener('ra:motion', onMotion); cv.removeEventListener('webglcontextlost', finish);
      var mine = box.contains(document.activeElement);
      free(); box.remove();
      if (mine && back && back !== document.body && back.focus) back.focus({ preventScroll: true });
      opts.done();
    }
    function onMotion() { if (!root.classList.contains('fx')) finish(); }
    function onScroll() { if (scroll0 != null && Math.abs(window.scrollY - scroll0) > 6) leave(); }
    var resizing = 0;
    function onResize() { clearTimeout(resizing); resizing = setTimeout(size, 120); }
    function point(e) { aim.x = clamp(e.clientX, 0, W); aim.y = clamp(e.clientY, 0, H); byHand = performance.now(); }
    function onMove(e) {
      if (e.pointerType === 'touch' && !held) return;
      if (held && Math.hypot(e.clientX - held.x, e.clientY - held.y) > 12) held.moved = true;
      point(e);
    }
    function onUp(e) {
      if (!held || e.pointerId !== held.id) return;
      var tap = e.type === 'pointerup' && !held.moved && performance.now() - held.t < 450, now = performance.now();
      held = null;
      /* the torch clicks; not faster than a tired strobe would */
      if (tap && !over && flips && now - (onUp.last || 0) > 380) { onUp.last = now; torchOn = !torchOn; box.dataset.torch = torchOn ? 'on' : 'off'; }
    }
    function onKey(e) {
      if (/^(Shift|Control|Alt|AltGraph|Meta|CapsLock|Dead|Unidentified)$/.test(e.key) || e.ctrlKey || e.metaKey || e.altKey) return;
      if (over) {
        /* whoever types the magic word right away must not find the door still closing */
        if (e.key.length === 1) typed = (typed + e.key.toLowerCase()).slice(-4);
        if (typed === 'sudo') finish();
        return;
      }
      if (e.key === 'Tab') { e.preventDefault(); (document.activeElement === exit && !knob.hidden ? knob : exit).focus(); return; }
      if (e.repeat) return;
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') e.preventDefault();
      if (e.key.length === 1) typed = e.key.toLowerCase();
      leave();
    }
    box.addEventListener('pointerdown', function (e) {
      if (over || e.target.closest('button') || e.button || !e.isPrimary) return;
      e.preventDefault(); held = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId, moved: false }; point(e);
    });
    knob.addEventListener('click', leave); exit.addEventListener('click', leave);
    box.addEventListener('wheel', leave, { passive: true });
    cv.addEventListener('webglcontextlost', finish);
    window.addEventListener('resize', onResize); window.addEventListener('scroll', onScroll, { passive: true }); window.addEventListener('keydown', onKey, true);
    window.addEventListener('pointermove', onMove, { passive: true }); window.addEventListener('pointerup', onUp); window.addEventListener('pointercancel', onUp); document.addEventListener('ra:motion', onMotion);

    document.body.appendChild(box);
    try { size(); } catch (e) { finish(); return; }
    aim.x = vx = hand.x = W * (touch ? 0.5 : 0.56); aim.y = vy = hand.y = H * 0.52;
    setTimeout(function () {
      if (dead) return;
      scroll0 = window.scrollY; /* a smooth scroll may still have been on its way */
      say.textContent = EN ? 'The lights went out. You have a torch and there are drawings on the wall. Escape or the Lights on button brings the light back.' : 'Elment a villany. Van egy zseblámpád, a falon pedig rajzok. Az Escape vagy a Villany fel gomb visszakapcsolja.';
    }, 400);
    raf = requestAnimationFrame(frame);
  }
  window.raSecrets.dark = dark;
})();
