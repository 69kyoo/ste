/* The held logo: a black hole opens under it and eats the page as it stands on
   the screen, letter by letter; then nothing; then a big bang puts everything
   back where it was. Three parts: a small WebGL2 renderer of a Schwarzschild
   black hole (window.raHole.engine, also used by js/lost.js on the 404 page), a
   camera that takes the visible page apart into pieces, and the director. */
(function () {
  'use strict';
  var root = document.documentElement, TAU = Math.PI * 2;
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function ss(a, b, v) { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); }

  /* ==== The renderer ========================================================
     Lengths are in Schwarzschild radii (rs). The camera is far away, so every
     pixel is one parallel light ray, bent step by step on its way past the hole.
     The disk circles in a plane tilted towards the viewer; right side comes
     nearer, so it is the bright one. */
  var ELEV = 0.17, ROLL = -0.2; /* tilt of the disk: seen from slightly above, a bit askew */
  var QUAD = '#version 300 es\nvoid main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}';
  var HEAD = '#version 300 es\nprecision highp float;precision highp int;\n';
  var NOISE = [
    'float hash(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}',
    'float noise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);',
    ' return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),',
    '  mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}'
  ].join('\n');
  /* Where something at depth z (rs, negative = behind the hole) and offset p
     appears once its light has been bent around the hole */
  var LENS = [
    'vec2 lens(vec2 p,float z){',
    ' if(z>=0.)return p;',
    ' float b=max(length(p),1e-3),e=-8.*z,t=.5*(b+sqrt(b*b+e));',
    ' t=.5*(b+sqrt(b*b+e*(1.+1.5/max(t,1.5))));',
    ' return p*(t/b);}'
  ].join('\n');
  var HOLE = HEAD + [
    'uniform vec2 uC,uRes,uE;uniform float uRs,uPx,uT,uDisk,uFeed,uOut,uNeb;',
    'layout(location=0) out vec4 oA;layout(location=1) out vec4 oB;',
    'const float D=8.,SE=' + Math.sin(ELEV).toFixed(5) + ',CE=' + Math.cos(ELEV).toFixed(5) + ';',
    'const vec3 N=vec3(0.,CE,-SE),V=vec3(0.,SE,CE);',
    NOISE,
    'float fbm(vec3 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*noise(p);p=p*2.03+7.1;a*=.5;}return s;}',
    'vec3 fire(float k){',
    ' vec3 c=mix(vec3(.42,.055,.012),vec3(1.,.33,.09),smoothstep(.15,.62,k));',
    ' c=mix(c,vec3(1.,.63,.34),smoothstep(.55,.95,k));',
    ' return mix(c,vec3(1.,.9,.76),smoothstep(.95,1.55,k));}',
    /* light and thickness of the disk where a ray meets it */
    'vec4 disk(vec3 h,vec3 d){',
    ' float r=length(h);if(r<2.3||r>uOut)return vec4(0);',
    ' float a=atan(dot(h,V),h.x),om=5.2/pow(r,1.5),dens=0.;',
    /* the gas shears: two copies of the pattern take turns, so it never winds up */
    ' for(int i=0;i<2;i++){float P=5.,ph=fract(uT/P+float(i)*.5),w=1.-abs(ph*2.-1.),an=a-om*(ph-.5)*P;',
    '  vec3 q=vec3(cos(an)*2.1,sin(an)*2.1,r*2.7+float(i)*17.);',
    '  float n=fbm(q+vec3(0,0,uT*.05)),f=fbm(q*vec3(2.6,2.6,3.1)+3.);',
    '  dens+=w*(.25+1.5*smoothstep(.28,.72,n)*(.45+1.1*f));}',
    ' float edge=smoothstep(2.35,3.15,r)*pow(1.-smoothstep(3.6,uOut,r),1.35);',
    ' vec3 v=-sin(a)*vec3(1,0,0)+cos(a)*V;',
    ' float beta=sqrt(.5/(r-1.)),g=sqrt(1.-1.5/r)/(1.-beta*dot(v,-d));', /* doppler and gravity */
    ' float k=pow(3.1/r,.7)*g*(1.12+.3*uFeed);',
    ' float I=pow(g,2.4)*pow(3.1/r,1.5)*dens*edge*(1.9+1.5*uFeed);',
    ' return vec4(fire(k)*I,clamp(dens*edge*1.15,0.,.96))*uDisk;}',
    'void main(){',
    ' vec2 px=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)*uPx;',
    ' oA=vec4(0,0,0,1);oB=vec4(0);',
    ' if(uRs>.05){',
    '  vec2 q=(px-uC)/uRs;q=vec2(dot(q,uE),dot(q,vec2(-uE.y,uE.x)));',
    '  float b=length(q);vec2 far=-q/max(b,.01)*D*tan(min(2./b+2.945/(b*b),1.4)),off=far;',
    '  if(b<13.){',
    '   vec3 p=vec3(q,sqrt(256.-b*b)),v=vec3(0,0,-1);float h2=b*b,tr=1.;vec3 c=vec3(0);bool in_=false,out_=false;',
    '   float d0=dot(p,N);',
    '   for(int i=0;i<130;i++){',
    '    float r2=dot(p,p),r=sqrt(r2);',
    '    if(r<1.02){in_=true;break;}',
    '    if(r>16.2&&dot(p,v)>0.){out_=true;break;}',
    '    float s=clamp(.13*(r-.55),.05,1.2);',
    '    v-=1.5*h2*p/(r2*r2*r)*s*.5;vec3 n=p+v*s;float n2=dot(n,n);v-=1.5*h2*n/(n2*n2*sqrt(n2))*s*.5;',
    '    float d1=dot(n,N);',
    '    if(d0*d1<0.&&tr>.02){vec4 k=disk(mix(p,n,d0/(d0-d1)),normalize(v));c+=tr*k.rgb;tr*=1.-k.a;}',
    '    d0=d1;p=n;',
    '   }',
    '   if(!out_)tr=0.;',
    '   vec2 e=v.xy/max(-v.z,.04);vec2 near=p.xy+e*(D+p.z)-q;',
    '   if(!out_||v.z>-.04)near=normalize(v.xy+1e-4)*60.;',
    '   off=mix(near,far,smoothstep(9.5,12.5,b));oA=vec4(c,tr);',
    '  }',
    '  off=clamp(off,-90.,90.);',
    '  off=off.x*uE+off.y*vec2(-uE.y,uE.x);oB.xy=off;',
    ' }',
    ' if(uNeb>0.){vec2 s=(px+oB.xy*uRs)/620.;float w=fbm(vec3(s,uT*.004+2.));',
    '  float band=exp(-pow((s.y-.55+.42*s.x-.9*w),2.)*2.6);oB.z=uNeb*(band*pow(fbm(vec3(s*2.3+w,5.)),1.5)*1.5+.12*w);}',
    '}'
  ].join('\n');
  /* the room behind: the page's own background and the stars, seen through the lens */
  var BACK = HEAD + [
    'uniform sampler2D uMap,uBase;uniform vec2 uC,uSize;uniform float uRs,uDpr,uEat,uGrow,uHas,uRing,uRingA,uStars,uT;',
    'out vec4 o;', NOISE,
    'float star(vec2 p,float cell,float keep,float id,float sz){vec2 i=floor(p/cell);float s=0.;',
    ' float h=hash(vec3(i,id));if(h>keep)return 0.;',
    ' vec2 c=(i+.15+.7*vec2(hash(vec3(i,id+3.)),hash(vec3(i,id+5.))))*cell;',
    ' float l=h/keep,tw=.8+.2*sin(uT*(.6+l*1.7)+l*40.);return exp(-dot(p-c,p-c)/(sz*sz))*(.25+.75*l*l)*tw;}',
    'void main(){',
    ' vec2 px=vec2(gl_FragCoord.x/uDpr,uSize.y-gl_FragCoord.y/uDpr),dc=px-uC;float dl=length(dc);',
    ' vec4 m=texture(uMap,gl_FragCoord.xy/(uSize*uDpr));',
    ' vec2 off=m.xy*uRs;',
    ' float w=(dl-uRing)/(38.+uRing*.06),ring=uRingA*exp(-w*w);',
    ' off-=dc/max(dl,1.)*ring*46.*w;',
    ' vec2 s=px+off;',
    ' float d=length(s-uC),keep=uGrow>.5?1.-smoothstep(uEat-160.,uEat,dl):smoothstep(uEat-260.,uEat+40.,d);keep*=uHas;',
    ' vec3 c=vec3(0);',
    ' if(keep>0.)c=keep*texture(uBase,s/uSize).rgb;',
    ' if(keep<1.){',
    /* crowded light near the ring is averaged instead of flickering */
    '  vec2 fx=dFdx(s),fy=dFdy(s);float sq=clamp(2.2/(1.+uDpr*max(length(fx),length(fy))),0.,1.);',
    '  vec3 q=vec3(.0205,.0195,.0225);',
    '  q+=uStars*sq*(star(s,46.,.34,1.,.75)*vec3(1.,.93,.85)*.75+star(s+13.,83.,.3,2.,1.05)*vec3(1.,.84,.68)+star(s+31.,190.,.3,4.,1.6)*vec3(1.,.95,.9)*1.2);',
    '  q+=uStars*m.z*vec3(.17,.085,.05);',
    '  c+=(1.-keep)*q;}',
    ' c+=ring*vec3(1.,.66,.4)*.55;',
    ' if(uStars>0.||ring>.001)c+=(hash(vec3(gl_FragCoord.xy,1.))-.5)/255.;',
    ' o=vec4(c,1);}'
  ].join('\n');
  /* disk and shadow over everything behind them; bloom, the point and the flash */
  var FRONT = HEAD + [
    'uniform sampler2D uA,uGlow;uniform vec2 uC,uSize;uniform float uDpr,uSpark,uSparkR,uFlash,uGain;out vec4 o;',
    'void main(){vec2 uv=gl_FragCoord.xy/(uSize*uDpr);vec4 a=texture(uA,uv);',
    ' vec2 px=vec2(gl_FragCoord.x/uDpr,uSize.y-gl_FragCoord.y/uDpr);',
    ' vec3 c=a.rgb+texture(uGlow,uv).rgb*mix(.035,.13,a.a);',
    ' float d=length(px-uC)/max(uSparkR,.1);c+=uSpark*vec3(1.,.62,.36)*(exp(-d*d*5.)*2.4+.22/(1.+d*d*3.)*exp(-d*.32));',
    ' c+=uSpark*vec3(1.,.95,.88)*exp(-d*d*34.)*3.;',
    ' c*=uGain;c=c*(1.+c*vec3(.16,.13,.11))/(1.+c);c=clamp(c*1.12,0.,1.);float al=1.-a.a*(1.-0.);',
    ' o=vec4(c,al);float f=length(px-uC)/length(uSize);f=uFlash*mix(1.,.3,smoothstep(0.,.6,f));o=mix(o,vec4(mix(vec3(1.,.95,.87),vec3(1.,.66,.4),smoothstep(.45,1.,1.-f)*.8),1.),f);}'
  ].join('\n');
  var DOWN = HEAD + 'uniform sampler2D uA;uniform vec2 uH;out vec4 o;void main(){vec2 u=gl_FragCoord.xy*uH*2.;' +
    'o=vec4(min((texture(uA,u)*4.+texture(uA,u+uH)+texture(uA,u-uH)+texture(uA,u+vec2(uH.x,-uH.y))+texture(uA,u-vec2(uH.x,-uH.y))).rgb/8.,vec3(24.)),1);}';
  var UP = HEAD + 'uniform sampler2D uA;uniform vec2 uH;out vec4 o;void main(){vec2 u=gl_FragCoord.xy*.5*uH;vec2 h=uH*.75;' +
    'o=vec4((texture(uA,u+vec2(-h.x*2.,0))+texture(uA,u+vec2(h.x*2.,0))+texture(uA,u+vec2(0,h.y*2.))+texture(uA,u-vec2(0,h.y*2.))' +
    '+2.*(texture(uA,u+h)+texture(uA,u-h)+texture(uA,u+vec2(h.x,-h.y))+texture(uA,u+vec2(-h.x,h.y)))).rgb/12.,1);}';

  function engine(canvas) {
    var gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true });
    if (!gl) return null;
    if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) return null;
    var dead = false, bad = false;
    function program(vs, fs) {
      var p = gl.createProgram();
      [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].forEach(function (s) {
        var sh = gl.createShader(s[0]); gl.shaderSource(sh, s[1]); gl.compileShader(sh); gl.attachShader(p, sh); p[s[0]] = sh;
      });
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
        if (!gl.isContextLost() && window.console) console.warn('hole:', gl.getShaderInfoLog(p[gl.VERTEX_SHADER]) || gl.getShaderInfoLog(p[gl.FRAGMENT_SHADER]) || gl.getProgramInfoLog(p));
        bad = true;
      }
      var u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0;
      for (var i = 0; i < n; i++) { var a = gl.getActiveUniform(p, i); u[a.name] = [gl.getUniformLocation(p, a.name), a.type]; }
      return { p: p, u: u };
    }
    /* sets the uniforms it knows and ignores the rest */
    function use(pr, vals) {
      gl.useProgram(pr.p);
      var unit = 0;
      for (var k in vals) {
        var u = pr.u[k], v = vals[k];
        if (!u) continue;
        if (u[1] === gl.SAMPLER_2D) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, v); gl.uniform1i(u[0], unit++); }
        else if (u[1] === gl.FLOAT_VEC2) gl.uniform2f(u[0], v[0], v[1]);
        else if (u[1] === gl.FLOAT_VEC3) gl.uniform3f(u[0], v[0], v[1], v[2]);
        else if (u[1] === gl.FLOAT_VEC4) gl.uniform4f(u[0], v[0], v[1], v[2], v[3]);
        else gl.uniform1f(u[0], v);
      }
    }
    var empty = gl.createVertexArray();
    function full() { gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    function texture(src, wrap) {
      var t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      if (src) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, src);
      else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach(function (f) { gl.texParameteri(gl.TEXTURE_2D, f, gl.LINEAR); });
      [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(function (f) { gl.texParameteri(gl.TEXTURE_2D, f, wrap || gl.CLAMP_TO_EDGE); });
      return t;
    }
    function target(w, h, n) {
      var o = { w: w, h: h, t: [], f: gl.createFramebuffer() };
      gl.bindFramebuffer(gl.FRAMEBUFFER, o.f);
      for (var i = 0; i < n; i++) {
        var t = texture(null);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0);
        o.t.push(t);
      }
      return o;
    }
    function drop(o) { if (o) { o.t.forEach(function (t) { gl.deleteTexture(t); }); gl.deleteFramebuffer(o.f); } }
    var pHole = program(QUAD, HOLE), pBack = program(QUAD, BACK), pFront = program(QUAD, FRONT), pDown = program(QUAD, DOWN), pUp = program(QUAD, UP);
    if (bad) return null;
    var none = texture(null), base = null;
    var W = 1, H = 1, dpr = 1, rt = null, glow = [], scale = 0;
    var fixed = false, SC = [1, 0.8, 0.64, 0.5, 0.4, 0.3, 0.22], lvl = 0, slow = 0, quick = 0, lastT = 0;
    function buffers(s) {
      drop(rt); glow.forEach(drop); glow = [];
      var w = Math.max(16, Math.round(W * s)), h = Math.max(16, Math.round(H * s));
      rt = target(w, h, 2);
      /* the glow is as wide on a slow machine as on a fast one */
      for (var i = 0; i < 5; i++) { w = Math.max(2, w >> 1); h = Math.max(2, h >> 1); glow.push(target(w, h, 1)); }
      scale = s;
    }
    function lost(e) { if (e) e.preventDefault(); if (!dead) { dead = true; api.lost(); } }
    canvas.addEventListener('webglcontextlost', lost);
    var api = {
      gl: gl, lens: LENS, noise: NOISE, head: HEAD, elev: ELEV, roll: ROLL, lost: function () {},
      program: program, use: use, texture: texture,
      get bad() { return bad; }, get level() { return lvl; },
      set level(v) { lvl = v; fixed = true; },
      resize: function (w, h, r) {
        W = w; H = h; dpr = r; scale = 0;
        canvas.width = Math.max(2, Math.round(w * r)); canvas.height = Math.max(2, Math.round(h * r));
      },
      /* the picture the hole bends, as big as the canvas */
      base: function (c) { if (base) gl.deleteTexture(base); base = c ? texture(c, gl.MIRRORED_REPEAT) : null; },
      rest: function () { lastT = 0; },
      /* s: x, y, rs (px), t (s), disk, feed, out, stars, eat, grow, ring, ringA, spark, sparkR, flash, gain
         draw(side): what flies around: -1 behind the hole, 1 in front, 0 its glow only */
      render: function (s, now, draw) {
        if (dead || gl.isContextLost()) return;
        var dt = lastT ? now - lastT : 0; lastT = now;
        if (dt > 0 && !fixed) { /* fewer rays when frames come slowly, more again when there is room */
          if (dt > 26) { quick = 0; if (++slow > 5 || dt > 90) { slow = 0; lvl = Math.min(SC.length - 1, lvl + (dt > 350 ? 3 : 1)); } }
          else { slow = Math.max(0, slow - 0.5); if (++quick > 240 && lvl > 0) { quick = -900; lvl--; } }
        }
        var want = Math.min(dpr, Math.sqrt(1.5e6 / (W * H))) * SC[lvl];
        if (want !== scale) buffers(want);
        var e = [Math.cos(ROLL), Math.sin(ROLL)], c = [s.x, s.y], size = [W, H];
        gl.disable(gl.BLEND);
        gl.bindFramebuffer(gl.FRAMEBUFFER, rt.f); gl.viewport(0, 0, rt.w, rt.h);
        gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
        use(pHole, { uC: c, uRes: [rt.w, rt.h], uE: e, uRs: s.rs, uPx: W / rt.w, uT: s.t, uDisk: s.disk || 0, uFeed: s.feed || 0, uOut: s.out || 9, uNeb: s.stars || 0 });
        full();
        gl.enable(gl.BLEND);
        if (draw) { /* hot matter shines too: only its light is added */
          gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.NONE]);
          gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE);
          draw(0);
        }
        gl.disable(gl.BLEND);
        var from = rt, i;
        for (i = 0; i < glow.length; i++) {
          gl.bindFramebuffer(gl.FRAMEBUFFER, glow[i].f); gl.viewport(0, 0, glow[i].w, glow[i].h);
          use(pDown, { uA: from.t[0], uH: [0.5 / glow[i].w, 0.5 / glow[i].h] }); full();
          from = glow[i];
        }
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
        for (i = glow.length - 1; i > 0; i--) {
          gl.bindFramebuffer(gl.FRAMEBUFFER, glow[i - 1].f); gl.viewport(0, 0, glow[i - 1].w, glow[i - 1].h);
          use(pUp, { uA: glow[i].t[0], uH: [1 / glow[i].w, 1 / glow[i].h] }); full();
        }
        gl.disable(gl.BLEND);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height);
        use(pBack, { uMap: rt.t[1], uBase: base || none, uHas: base ? 1 : 0, uC: c, uSize: size, uDpr: dpr, uRs: s.rs, uEat: s.eat || 0, uGrow: s.grow ? 1 : 0,
          uRing: s.ring || 0, uRingA: s.ringA || 0, uStars: s.stars || 0, uT: s.t });
        full();
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        if (draw) draw(-1);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        use(pFront, { uA: rt.t[0], uGlow: glow[0].t[0], uC: c, uSize: size, uDpr: dpr, uSpark: s.spark || 0, uSparkR: s.sparkR || 1, uFlash: s.flash || 0, uGain: s.gain === undefined ? 1 : s.gain });
        full();
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        if (draw) draw(1);
      },
      end: function () {
        dead = true;
        var x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); /* phones allow only a few contexts */
      }
    };
    return api;
  }
  window.raHole = { engine: engine };

  /* ==== The camera ==========================================================
     Walks through what is visible in paint order and redraws every letter, box,
     line and picture into a texture, each with its place on the screen. */
  function parts(s) { /* splits at the commas outside brackets */
    var out = [], d = 0, a = 0;
    for (var i = 0; i < s.length; i++) {
      if (s[i] === '(') d++; else if (s[i] === ')') d--;
      else if (s[i] === ',' && !d) { out.push(s.slice(a, i).trim()); a = i + 1; }
    }
    out.push(s.slice(a).trim());
    return out;
  }
  function len(v, full) { return /%$/.test(v) ? parseFloat(v) / 100 * full : parseFloat(v) || 0; }
  function solid(c) { return c && c !== 'transparent' && !/,\s*0\)$/.test(c); }
  function path(g, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }
  function stops(gr, list, full) {
    var at = [], i, j;
    list.forEach(function (s) {
      var m = /^(.*?[a-z)])((?:\s+-?[\d.]+(?:%|px))*)$/i.exec(s);
      if (!m) return;
      var where = m[2].trim() ? m[2].trim().split(/\s+/) : [null];
      where.forEach(function (w) { at.push([m[1], w === null ? null : len(w, full) / full]); });
    });
    if (!at.length) return;
    if (at[0][1] === null) at[0][1] = 0;
    if (at[at.length - 1][1] === null) at[at.length - 1][1] = 1;
    for (i = 1; i < at.length; i++) if (at[i][1] === null) {
      for (j = i; at[j][1] === null;) j++;
      for (var k = i; k < j; k++) at[k][1] = at[i - 1][1] + (at[j][1] - at[i - 1][1]) * (k - i + 1) / (j - i + 1);
    }
    /* canvas fades through black where CSS does not: "transparent" borrows its neighbour's colour */
    at.forEach(function (s, n) {
      var c = s[0];
      if (c === 'transparent' || c === 'rgba(0, 0, 0, 0)') {
        var o = (at[n + 1] || at[n - 1] || s)[0], m = /rgba?\(([^,]+),([^,]+),([^,)]+)/.exec(solid(o) ? o : (at[n - 1] || s)[0]);
        c = m ? 'rgba(' + m[1] + ',' + m[2] + ',' + m[3] + ',0)' : c;
      }
      gr.addColorStop(clamp(s[1], 0, 1), c);
    });
  }
  /* one CSS gradient layer as a canvas paint for the box x, y, w, h */
  function gradient(g, css, x, y, w, h) {
    var m = /^(linear|radial)-gradient\((.*)\)$/.exec(css);
    if (!m) return null;
    var a = parts(m[2]), gr, r;
    if (m[1] === 'linear') {
      var ang = 180, dir = /^(-?[\d.]+)deg$/.exec(a[0]);
      if (dir) { ang = +dir[1]; a.shift(); }
      else if (/^to /.test(a[0])) { ang = { 'to top': 0, 'to right': 90, 'to bottom': 180, 'to left': 270 }[a[0]]; a.shift(); }
      ang *= Math.PI / 180;
      var sx = Math.sin(ang), sy = -Math.cos(ang), l = Math.abs(w * sx) + Math.abs(h * sy);
      gr = g.createLinearGradient(x + w / 2 - sx * l / 2, y + h / 2 - sy * l / 2, x + w / 2 + sx * l / 2, y + h / 2 + sy * l / 2);
      stops(gr, a, l);
      return { fill: gr };
    }
    var cx = 0.5, cy = 0.5, rx = w / 2, ry = h / 2, at = /at ([\d.]+)% ([\d.]+)%/.exec(a[0]), size = /^([\d.]+)% ([\d.]+)%/.exec(a[0]);
    if (at) { cx = at[1] / 100; cy = at[2] / 100; }
    if (size) { rx = w * size[1] / 100; ry = h * size[2] / 100; }
    if (/closest|at |^[\d.]+%/.test(a[0])) a.shift();
    r = rx || 1;
    gr = g.createRadialGradient(0, 0, 0, 0, 0, r);
    stops(gr, a, r);
    return { fill: gr, move: [x + cx * w, y + cy * h, ry / r] };
  }
  function shadows(css) {
    if (!css || css === 'none') return [];
    return parts(css).map(function (s) {
      var c = /rgba?\([^)]*\)|#\w+/.exec(s), n = s.replace(c ? c[0] : '', '').match(/-?[\d.]+px/g) || [];
      return { c: c ? c[0] : '#000', x: parseFloat(n[0]) || 0, y: parseFloat(n[1]) || 0, b: parseFloat(n[2]) || 0, s: parseFloat(n[3]) || 0, inset: /inset/.test(s) };
    });
  }

  function shoot(W, H, scale, big) {
    var list = [], g = document.createElement('canvas').getContext('2d'), group = 0, slide = false;
    var fonts = {}, hidden = document.querySelectorAll('.fx-decoding');
    /* a title that is just decoding itself is drawn as the plain title */
    Array.prototype.forEach.call(hidden, function (e) { e.classList.remove('fx-decoding'); });
    function snap(v) { return Math.round(v * scale) / scale; }
    /* tile > 0: broken into pieces that size, each going its own way;
       otherwise cut into slices that stay together */
    function add(x0, y0, x1, y1, clip, tile, draw) {
      x0 = Math.max(x0, clip[0]); y0 = Math.max(y0, clip[1]); x1 = Math.min(x1, clip[2]); y1 = Math.min(y1, clip[3]);
      if (x1 - x0 < 0.2 || y1 - y0 < 0.2) return;
      var a = Math.floor(x0 * scale + 0.01), b = Math.floor(y0 * scale + 0.01), c = Math.ceil(x1 * scale - 0.01), d = Math.ceil(y1 * scale - 0.01);
      var cut = Math.max(8, Math.round((tile || 56) * scale)), seed = Math.random(), id = group++, nx, ny;
      nx = Math.max(1, Math.round((c - a) / cut)); ny = Math.max(1, Math.round((d - b) / cut));
      for (var j = 0; j < ny; j++) for (var i = 0; i < nx; i++) {
        var px = a + Math.round((c - a) * i / nx), qx = a + Math.round((c - a) * (i + 1) / nx), py = b + Math.round((d - b) * j / ny), qy = b + Math.round((d - b) * (j + 1) / ny);
        list.push({ x: px, y: py, w: qx - px, h: qy - py, id: id, draw: draw, clip: clip, slide: slide, loose: !!tile, seed: tile ? Math.random() : seed,
          mx: tile ? (px + qx) / 2 : (a + c) / 2, my: tile ? (py + qy) / 2 : (b + d) / 2 });
      }
    }
    function inside(clip, x0, y0, x1, y1) { return x1 > clip[0] && x0 < clip[2] && y1 > clip[1] && y0 < clip[3]; }
    function meet(c, x0, y0, x1, y1) { var o = [Math.max(c[0], x0), Math.max(c[1], y0), Math.min(c[2], x1), Math.min(c[3], y1)]; o.round = c.round; return o; }
    function clipTo(c, clip) {
      c.beginPath(); c.rect(clip[0], clip[1], clip[2] - clip[0], clip[3] - clip[1]); c.clip();
      if (clip.round) { c.beginPath(); path(c, clip.round[0], clip.round[1], clip.round[2], clip.round[3], clip.round[4]); c.clip(); }
    }
    /* backgrounds, borders and shadows of an element or pseudo-element */
    function boxOf(cs, x, y, w, h, op, clip, tile, extra) {
      var x1 = snap(x + w), y1 = snap(y + h); x = snap(x); y = snap(y); w = x1 - x; h = y1 - y;
      var bc = cs.backgroundColor, text = /text/.test(cs.webkitBackgroundClip || cs.backgroundClip || '');
      var imgs = cs.backgroundImage === 'none' ? [] : parts(cs.backgroundImage), sizes = parts(cs.backgroundSize), pos = parts(cs.backgroundPosition), clips = parts(cs.webkitBackgroundClip || cs.backgroundClip || '');
      var sh = shadows(cs.boxShadow), r = len(cs.borderTopLeftRadius, w);
      var b = ['Top', 'Right', 'Bottom', 'Left'].map(function (n) {
        var bw = cs['border' + n + 'Style'] === 'none' ? 0 : parseFloat(cs['border' + n + 'Width']) || 0;
        return { w: bw ? Math.max(1, Math.floor(bw * scale)) / scale : 0, c: cs['border' + n + 'Color'] };
      });
      var line = b.some(function (s) { return s.w && solid(s.c); }), layers = [];
      imgs.forEach(function (im, i) {
        if ((text && clips[i % clips.length] === 'text') || im === 'none') return;
        var sz = (sizes[i % sizes.length] || 'auto').split(' '), ps = (pos[i % pos.length] || '0% 0%').split(' ');
        var lw = sz[0] === 'auto' || !sz[0] ? w : len(sz[0], w), lh = sz[1] === 'auto' || !sz[1] ? h : len(sz[1], h);
        if (lw < 0.5 || lh < 0.5) return;
        layers.unshift({ im: im, x: x + len(ps[0], w - lw), y: y + len(ps[1], h - lh), w: lw, h: lh });
      });
      if (!solid(bc) && !line && !layers.length && !sh.length && !extra) return;
      var grow = sh.reduce(function (m, s) { return Math.max(m, s.b + s.s + Math.max(Math.abs(s.x), Math.abs(s.y))); }, 0);
      add(x - grow, y - grow, x1 + grow, y1 + grow, clip, tile, function (c) {
        c.globalAlpha = op;
        sh.forEach(function (s) {
          if (s.inset) return;
          c.save();
          c.beginPath(); c.rect(x - 200, y - 200, w + 400, h + 400); path(c, x, y, w, h, r); c.clip('evenodd');
          c.beginPath();
          if (s.b) { c.shadowColor = s.c; c.shadowBlur = s.b * scale; c.shadowOffsetX = 5000 + s.x * scale; c.shadowOffsetY = s.y * scale; c.fillStyle = '#000'; path(c, x - s.s - 5000 / scale, y - s.s, w + s.s * 2, h + s.s * 2, r + s.s); }
          else { c.fillStyle = s.c; path(c, x - s.s + s.x, y - s.s + s.y, w + s.s * 2, h + s.s * 2, r + s.s); }
          c.fill(); c.restore();
        });
        if (solid(bc)) { c.beginPath(); path(c, x, y, w, h, r); c.fillStyle = bc; c.fill(); }
        layers.forEach(function (l) {
          c.save();
          c.beginPath(); path(c, x, y, w, h, r); c.clip();
          if (/^repeating/.test(l.im)) { c.fillStyle = 'rgba(0,0,0,.18)'; for (var k = y1 - 1; k >= y; k -= 3) c.fillRect(x, k, w, 1); }
          else {
            var p = gradient(c, l.im, l.x, l.y, l.w, l.h);
            if (p) {
              c.beginPath(); c.rect(snap(l.x), snap(l.y), l.w, Math.max(l.h, 1 / scale)); c.clip();
              if (p.move) { c.translate(p.move[0], p.move[1]); c.scale(1, p.move[2]); }
              c.fillStyle = p.fill; c.fillRect(-9999, -9999, 19998, 19998);
            }
          }
          c.restore();
        });
        if (extra) extra(c);
        if (line) {
          var same = b.every(function (s) { return s.w === b[0].w && s.c === b[0].c; });
          if (same) { c.beginPath(); path(c, x, y, w, h, r); path(c, x + b[0].w, y + b[0].w, w - b[0].w * 2, h - b[0].w * 2, Math.max(0, r - b[0].w)); c.fillStyle = b[0].c; c.fill('evenodd'); }
          else {
            if (b[0].w) { c.fillStyle = b[0].c; c.fillRect(x, y, w, b[0].w); }
            if (b[2].w) { c.fillStyle = b[2].c; c.fillRect(x, y1 - b[2].w, w, b[2].w); }
            if (b[3].w) { c.fillStyle = b[3].c; c.fillRect(x, y, b[3].w, h); }
            if (b[1].w) { c.fillStyle = b[1].c; c.fillRect(x1 - b[1].w, y, b[1].w, h); }
          }
        }
      });
    }
    function ascent(font, size) {
      if (!fonts[font]) { g.font = font; var m = g.measureText('M'); fonts[font] = snap(m.fontBoundingBoxAscent || size * 0.95); }
      return fonts[font];
    }
    function letter(ch, x, base, font, fill, st, op, clip, hair) {
      g.font = font;
      var m = g.measureText(ch), pad = 1.5 + (hair || 0), sh = shadows(st.textShadow), far = sh.reduce(function (a, s) { return Math.max(a, s.x + s.b, s.y + s.b); }, 0);
      base = snap(base);
      add(x - m.actualBoundingBoxLeft - pad, base - m.actualBoundingBoxAscent - pad, x + m.actualBoundingBoxRight + pad + far, base + m.actualBoundingBoxDescent + pad + far, clip, 0, function (c) {
        c.globalAlpha = op; c.font = font; c.textBaseline = 'alphabetic';
        if ('textRendering' in c) c.textRendering = 'optimizeLegibility';
        if (hair) { c.strokeStyle = st.webkitTextStrokeColor; c.lineWidth = hair; c.lineJoin = 'miter'; c.strokeText(ch, x, base); return; }
        sh.slice().reverse().forEach(function (s) { c.fillStyle = s.c; c.fillText(ch, x + s.x, base + s.y); });
        c.fillStyle = typeof fill === 'function' ? fill(c) : fill;
        c.fillText(ch, x, base);
      });
    }
    function text(n, el, st, op, clip) {
      var v = n.nodeValue, range = document.createRange(), size = parseFloat(st.fontSize), font = st.fontStyle + ' ' + st.fontWeight + ' ' + st.fontSize + ' ' + st.fontFamily;
      var hair = parseFloat(st.webkitTextStrokeWidth) || 0, fill = st.webkitTextFillColor || st.color;
      if (!solid(fill)) {
        if (hair && solid(st.webkitTextStrokeColor)) fill = '';
        else if (/text/.test(st.webkitBackgroundClip || st.backgroundClip || '')) { /* light running through the letters */
          var i = parts(st.webkitBackgroundClip || st.backgroundClip).indexOf('text'), r = el.getBoundingClientRect(), im = parts(st.backgroundImage)[Math.max(i, 0)];
          var sz = parts(st.backgroundSize), ps = parts(st.backgroundPosition), lw = len(sz[i % sz.length].split(' ')[0], r.width), lx = r.left + len(ps[i % ps.length].split(' ')[0], r.width - lw);
          fill = function (c) { var p = gradient(c, im, lx, r.top, lw, r.height); return p ? p.fill : '#f2efe9'; };
        } else return;
      } else hair = 0;
      range.selectNodeContents(n);
      var all = range.getBoundingClientRect();
      if (!all.width || !inside(clip, all.left - 20, all.top - 20, all.right + 20, all.bottom + 20)) return;
      var up = ascent(font, size), re = st.letterSpacing === 'normal' ? /f[fijlt]+|[\ud800-\udbff][\udc00-\udfff]|\S/g : /[\ud800-\udbff][\udc00-\udfff]|\S/g, m;
      while ((m = re.exec(v))) {
        range.setStart(n, m.index); range.setEnd(n, m.index + m[0].length);
        var q = range.getBoundingClientRect();
        if (!q.width || !inside(clip, q.left - 4, q.top, q.right + 4, q.bottom)) continue;
        letter(st.textTransform === 'uppercase' ? m[0].toLocaleUpperCase(el.closest('[lang]').lang) : m[0], q.left, q.top + up, font, fill, st, op, clip, hair);
      }
    }
    /* ::before and ::after have no box to ask for: worked out from their styles */
    function pseudo(el, which, r, op, clip) {
      var cs = getComputedStyle(el, which), ct = cs.content;
      if (!ct || ct === 'none' || ct === 'normal' || cs.display === 'none') return;
      op *= parseFloat(cs.opacity);
      if (op < 0.01) return;
      var w = parseFloat(cs.width) || 0, h = parseFloat(cs.height) || 0, x, y, m = /^"([^"]+)"/.exec(ct);
      if (m) {
        var font = cs.fontStyle + ' ' + cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily, range = document.createRange(), at;
        range.selectNodeContents(el); at = range.getBoundingClientRect();
        g.font = font;
        var gap = parseFloat(cs.letterSpacing) || 0, wide = 0;
        Array.from(m[1]).forEach(function (ch) { wide += g.measureText(ch).width + gap; });
        x = which === '::before' ? r.left + parseFloat(getComputedStyle(el).paddingLeft) : r.right - wide;
        Array.from(m[1]).forEach(function (ch) { letter(ch, x, at.top + ascent(font, parseFloat(cs.fontSize)) + (which === '::before' ? 1 : 0), font, cs.color, cs, op, clip, 0); x += g.measureText(ch).width + gap; });
        return;
      }
      if (cs.position === 'absolute') {
        var pb = getComputedStyle(el);
        x = r.left + (parseFloat(pb.borderLeftWidth) || 0) + parseFloat(cs.left); y = r.top + (parseFloat(pb.borderTopWidth) || 0) + parseFloat(cs.top);
      } else { /* the line after a label */
        var tail = document.createRange(), last = el.lastChild;
        while (last && last.nodeType === 1 && last.classList.contains('fx-layer')) last = last.previousSibling;
        if (!last) return;
        tail.selectNodeContents(last); x = tail.getBoundingClientRect().right + (parseFloat(getComputedStyle(el).columnGap) || 0); y = r.top + (r.height - h) / 2;
      }
      if (cs.transform !== 'none') {
        var t = new DOMMatrix(cs.transform), cx = x + parseFloat(cs.transformOrigin), cy = y + parseFloat(cs.transformOrigin.split(' ')[1]);
        x = cx + (x - cx) * t.a + t.e; y = cy + (y - cy) * t.d + t.f; w *= t.a; h *= t.d;
        if (Math.abs(t.b) > 0.01) { /* the bars of the open menu's cross */
          add(cx - w, cy - w, cx + w, cy + w, clip, 0, function (c) { c.globalAlpha = op; c.translate(cx + t.e, cy + t.f); c.rotate(Math.atan2(t.b, t.a)); c.fillStyle = cs.backgroundColor; c.fillRect(-8, -h / 2, 16, 1.5); });
          return;
        }
      }
      if (w > 0.3 && h > 0.3 && inside(clip, x - 30, y - 30, x + w + 30, y + h + 30)) boxOf(cs, x, y, w, h, op, clip, w * h > 40000 ? 58 : 0);
    }
    function picture(el, cs, op, clip) {
      var r = el.getBoundingClientRect(), nw = el.naturalWidth || el.width, nh = el.naturalHeight || el.height;
      if (!nw || el.complete === false || !inside(clip, r.left, r.top, r.right, r.bottom)) return;
      var x = snap(r.left), y = snap(r.top), rw = snap(r.right) - x, rh = snap(r.bottom) - y;
      var c = document.createElement('canvas'), w = c.width = Math.max(1, Math.round(rw * scale)), h = c.height = Math.max(1, Math.round(rh * scale)), k = c.getContext('2d');
      var f = cs.objectFit === 'cover' ? Math.max(w / nw, h / nh) : 0, dw = f ? nw * f : w, dh = f ? nh * f : h;
      k.imageSmoothingQuality = 'medium';
      if (root.classList.contains('pixel')) { /* 8-bit mode */
        var s = document.createElement('canvas'); s.width = Math.ceil(w / 9 / scale); s.height = Math.ceil(h / 9 / scale);
        s.getContext('2d').drawImage(el, (s.width - s.width * dw / w) / 2, (s.height - s.height * dh / h) / 2, s.width * dw / w, s.height * dh / h);
        k.imageSmoothingEnabled = false; k.drawImage(s, 0, 0, w, h);
      } else k.drawImage(el, (w - dw) / 2, (h - dh) / 2, dw, dh);
      var mask = cs.webkitMaskImage || cs.maskImage;
      if (mask && mask !== 'none') { var p = gradient(k, mask, 0, 0, w, h); if (p) { k.globalCompositeOperation = 'destination-in'; k.fillStyle = p.fill; k.fillRect(0, 0, w, h); } }
      add(x, y, x + rw, y + rh, clip, clamp(Math.sqrt(rw * rh / 260), 20, 46), function (t) { t.globalAlpha = op; t.drawImage(c, x, y, rw, rh); });
    }
    function icon(el, cs, op, clip) {
      var r = el.getBoundingClientRect(), vb = el.viewBox && el.viewBox.baseVal;
      if (!r.width || !vb || !vb.width) return;
      add(r.left, r.top, r.right, r.bottom, clip, 0, function (c) {
        c.globalAlpha = op; c.translate(snap(r.left), snap(r.top)); c.scale(r.width / vb.width, r.height / vb.height);
        c.strokeStyle = cs.stroke; c.lineWidth = parseFloat(cs.strokeWidth); c.lineJoin = c.lineCap = 'round';
        Array.prototype.forEach.call(el.querySelectorAll('path'), function (p) { c.stroke(new Path2D(p.getAttribute('d'))); });
      });
    }
    function walk(el, op, clip) {
      if (el.matches('.visually-hidden, .fx-layer, .fx-field, script, wbr, .menu-icon-none')) return;
      var cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden') return;
      var r = el.getBoundingClientRect();
      op *= parseFloat(cs.opacity);
      if (op < 0.01 || (r.width && !inside([-400, -400, W + 400, H + 400], r.left, r.top, r.right, r.bottom))) return;
      if (el.tagName === 'IMG' || el.tagName === 'CANVAS') { picture(el, cs, op, clip); return; }
      if (el.tagName === 'svg') { icon(el, cs, op, clip); return; }
      var cut = /^inset\((.*)\)$/.exec(cs.clipPath || '');
      if (cut) { cut = cut[1].split(' '); clip = meet(clip, r.left + len(cut[3] || cut[1] || cut[0], r.width), r.top + len(cut[0], r.height), r.right - len(cut[1] || cut[0], r.width), r.bottom - len(cut[2] || cut[0], r.height)); }
      if (el.classList.contains('site-header')) frosted(cs, r);
      else if (cs.display !== 'inline' || cs.backgroundImage !== 'none' || solid(cs.backgroundColor) || parseFloat(cs.borderTopWidth)) {
        if (el !== document.body && inside(clip, r.left - 30, r.top - 30, r.right + 30, r.bottom + 30)) boxOf(cs, r.left, r.top, r.width, r.height, op, clip, r.width * r.height > 40000 ? 58 : 0);
      }
      if (/hidden|clip/.test(cs.overflowX + cs.overflowY)) {
        var bt = parseFloat(cs.borderTopWidth) || 0, all = cs.overflowY !== 'visible', wide = el.classList.contains('marquee') ? 300 : 0;
        clip = meet(clip, r.left + bt - wide, all ? r.top + bt : -1e4, r.right - bt + wide, all ? r.bottom - bt : 1e5);
        if (all && parseFloat(cs.borderTopLeftRadius) > 4) clip.round = [r.left + bt, r.top + bt, r.width - bt * 2, r.height - bt * 2, parseFloat(cs.borderTopLeftRadius) - bt];
        if (wide) slide = true;
      }
      if (!el.classList.contains('hero')) pseudo(el, '::before', r, op, clip); /* its glow belongs to the background */
      var kids = Array.prototype.map.call(el.childNodes, function (n, i) {
        var z = 0;
        if (n.nodeType === 1) { var k = getComputedStyle(n); z = k.position === 'static' ? 0 : parseInt(k.zIndex, 10) || 0; }
        return { n: n, i: i, z: z };
      }).sort(function (a, b) { return a.z - b.z || a.i - b.i; });
      kids.forEach(function (k) {
        if (k.n.nodeType === 3) { if (/\S/.test(k.n.nodeValue)) text(k.n, el, cs, op, clip); }
        else if (k.n.nodeType === 1) walk(k.n, op, clip);
      });
      pseudo(el, '::after', r, op, clip);
      if (el.classList.contains('marquee')) slide = false;
    }
    /* the header is frosted glass: what is under it now, blurred */
    function frosted(cs, r) {
      var pad = 40, c = document.createElement('canvas'), w = c.width = Math.round((W + pad * 2) * scale), h = c.height = Math.round((r.bottom + pad * 2) * scale), k = c.getContext('2d');
      k.setTransform(scale, 0, 0, scale, pad * scale, pad * scale);
      k.drawImage(base, 0, 0, W, H);
      list.forEach(function (p) { if (p.y < (r.bottom + pad) * scale) paint(k, p, pad * scale, pad * scale, 0); });
      var out = document.createElement('canvas'), o = out.getContext('2d'); out.width = w; out.height = h;
      if (typeof o.filter === 'string') { o.filter = 'saturate(140%) blur(' + 14 * scale + 'px)'; o.drawImage(c, 0, 0); }
      else {
        var s = document.createElement('canvas'), q = 18 * scale; s.width = Math.ceil(w / q); s.height = Math.ceil(h / q);
        s.getContext('2d').drawImage(c, 0, 0, s.width, s.height); o.imageSmoothingQuality = 'high'; o.drawImage(s, 0, 0, w, h);
      }
      boxOfHeader(cs, r, out, pad);
    }
    function boxOfHeader(cs, r, under, pad) {
      var glass = cs.backgroundColor;
      add(0, r.top, W, r.bottom, [0, 0, W, H], 64, function (c) {
        c.drawImage(under, -pad, -pad, under.width / scale, under.height / scale);
        c.fillStyle = glass; c.fillRect(0, r.top, W, r.height);
        c.fillStyle = cs.borderBottomColor; c.fillRect(0, r.bottom - 1, W, 1);
      });
    }
    function paint(c, p, ax, ay, m) { /* piece p with its page origin at ax, ay, and m pixels around it */
      c.save();
      c.setTransform(1, 0, 0, 1, 0, 0); c.beginPath(); c.rect(ax + p.x - m, ay + p.y - m, p.w + m * 2, p.h + m * 2); c.clip();
      c.setTransform(scale, 0, 0, scale, ax, ay);
      clipTo(c, p.clip); p.draw(c); c.restore();
    }

    /* the background: what stays when everything on it is gone */
    var base = document.createElement('canvas'); base.width = Math.round(W * scale); base.height = Math.round(H * scale);
    var bg = base.getContext('2d'), hero = document.querySelector('.hero'), dots = document.querySelector('.lv-bg'), light = document.querySelector('.lv-light.on');
    bg.fillStyle = getComputedStyle(document.body).backgroundColor; bg.fillRect(0, 0, base.width, base.height);
    bg.setTransform(scale, 0, 0, scale, 0, 0);
    if (dots && dots.width) { bg.globalAlpha = parseFloat(getComputedStyle(dots).opacity) || 0; bg.drawImage(dots, 0, 0, W, H); bg.globalAlpha = 1; }
    if (hero) {
      var hr = hero.getBoundingClientRect(), hs = getComputedStyle(hero, '::before'), field = hero.querySelector('.fx-field');
      if (hr.bottom > 0) {
        var hw = parseFloat(hs.width), hh = parseFloat(hs.height), hx = hr.left + parseFloat(hs.left), hy = hr.top + parseFloat(hs.top), halo = gradient(bg, hs.backgroundImage, hx, hy, hw, hh);
        if (halo && halo.move) { bg.save(); bg.translate(halo.move[0], halo.move[1]); bg.scale(1, halo.move[2]); bg.fillStyle = halo.fill; bg.fillRect(-hw / 2, -hw / 2, hw, hw); bg.restore(); }
        if (field && field.width) {
          var fc = document.createElement('canvas'), fk = fc.getContext('2d'); fc.width = field.width; fc.height = field.height;
          fk.drawImage(field, 0, 0);
          var fade = fk.createLinearGradient(0, 0, 0, fc.height); fade.addColorStop(0.7, '#000'); fade.addColorStop(1, 'rgba(0,0,0,0)');
          fk.globalCompositeOperation = 'destination-in'; fk.fillStyle = fade; fk.fillRect(0, 0, fc.width, fc.height);
          var fr = field.getBoundingClientRect(); bg.drawImage(fc, fr.left, fr.top, fr.width, fr.height);
        }
      }
    }
    if (light) {
      var lr = light.getBoundingClientRect(), lx = lr.left + lr.width / 2, ly = lr.top + lr.height / 2, lg = bg.createRadialGradient(lx, ly, 0, lx, ly, 280 * 0.62);
      lg.addColorStop(0, 'rgba(240,160,106,.09)'); lg.addColorStop(1, 'rgba(240,160,106,0)');
      bg.globalAlpha = parseFloat(getComputedStyle(light).opacity); bg.globalCompositeOperation = 'screen'; bg.fillStyle = lg; bg.fillRect(0, 0, W, H);
      bg.globalAlpha = 1; bg.globalCompositeOperation = 'source-over';
    }
    var view = [0, 0, W, H];
    ['main', '.site-footer', '.zoom', '.site-header', '.lv-progress'].forEach(function (q) { var el = document.querySelector(q); if (el) walk(el, 1, view); });
    Array.prototype.forEach.call(hidden, function (e) { if (e.querySelector('.fx-layer')) e.classList.add('fx-decoding'); });

    /* everything side by side in one texture */
    var AW = Math.min(big, 4096), x = 1, y = 1, row = 0;
    list.slice().sort(function (a, b) { return b.h - a.h; }).forEach(function (p) {
      if (x + p.w + 3 > AW) { x = 1; y += row + 3; row = 0; }
      p.u = x; p.v = y; x += p.w + 3; row = Math.max(row, p.h);
    });
    var AH = y + row + 1;
    if (AH > big && scale > 0.6) return shoot(W, H, scale * 0.7, big);
    var atlas = document.createElement('canvas'); atlas.width = AW; atlas.height = Math.max(2, Math.min(AH, big));
    var ag = atlas.getContext('2d'), data = new Float32Array(list.length * 12);
    list.forEach(function (p, i) {
      paint(ag, p, p.u - p.x, p.v - p.y, 1);
      data.set([p.x / scale, p.y / scale, p.w / scale, p.h / scale, p.u / AW, p.v / atlas.height, p.w / AW, p.h / atlas.height, p.seed, (p.slide ? 1 : 0) + (p.loose ? 2 : 0), p.mx / scale, p.my / scale], i * 12);
    });
    return { base: base, atlas: atlas, data: data, n: list.length };
  }

  /* ==== The show ============================================================ */
  /* seconds: first piece lets go, last one lets go, how long a fall takes, silence, collapse, bang, back in place */
  var GO = 0.55, SPAN = 3.7, FALL = 1.5, QUIET = 7.0, SHRINK = 8.9, BANG = 9.6, HOME = BANG + 2.9;
  var FLY = HEAD + [
    'layout(location=0) in vec2 aG;layout(location=1) in vec4 aR;layout(location=2) in vec4 aUv;layout(location=3) in vec4 aM;',
    'uniform vec2 uSize,uC0,uC1,uC,uE;uniform float uT,uRs,uRad,uMax,uBang,uSlide,uSide;',
    'out vec2 vUv;out vec4 vK;out vec3 vG;', /* depth, heat, alpha, redness */
    'const float SE=' + Math.sin(ELEV).toFixed(5) + ',CE=' + Math.cos(ELEV).toFixed(5) + ';',
    LENS,
    'vec2 centre(float t){return mix(uC0,uC1,smoothstep(.45,4.3,t));}',
    /* the pull before letting go: things lean and stretch towards the hole */
    'vec2 tide(vec2 p,float t){vec2 d=centre(t)-p;float l=max(length(d),1.),m=uRad*mix(.12,1.,smoothstep(.2,5.,t))*smoothstep(.2,.9,t);return p+d/l*min(m*m*5./(l+m*2.),l*.35);}',
    'void main(){',
    ' vec2 p=aR.xy+aG*aR.zw,mid=aM.zw;vG=vec3(aG,0);if(mod(aM.y,2.)>.5){p.x+=uSlide;mid.x+=uSlide;}',
    ' vUv=aUv.xy+aG*aUv.zw;vK=vec4(0,0,1,0);vec2 o=p;float sd=aM.x;',
    ' if(uBang<0.){',
    '  vec2 ab=uC1-uC0;float h=clamp(dot(p-uC0,ab)/max(dot(ab,ab),1.),0.,1.);',
    '  float d=length(p-uC0-ab*h)+.45*h*length(ab),t0=' + GO + '+' + SPAN + '*pow(min(d/uMax,1.),.85)+sd*.75,t=min(uT,t0);',
    '  vec2 q=tide(p,t);o=q;',
    '  float s=uT-t0;',
    '  if(s>0.){',
    '   vec2 rel=q-centre(t0);float r0=max(length(rel),1.),tf=' + FALL + '*(.62+.85*min(r0/uMax,1.)),x=s*s/(s+.42)/tf,u=max(1.-x,0.);',
    '   float r=max(r0*pow(u,.64),uRs*.3+.01),k=log(r0/r),a=atan(dot(rel,vec2(-uE.y,uE.x)),dot(rel,uE))+k*(1.15+.35*sd);',
    '   float f=smoothstep(.1,1.5,k)*(1.-smoothstep(5.*uRs,16.*uRs,r)),X=r*cos(a),Y=r*sin(a),up=mix(1.,SE,f),z=Y*sqrt(max(1.-up*up,0.));',
    '   vec2 v=lens(vec2(X,Y*up)/max(uRs,.5),z/max(uRs,.5))*max(uRs,.5);',
    '   o=uC+v.x*uE+v.y*vec2(-uE.y,uE.x);',
    '   float R=r/max(uRs,.5);vG.z=smoothstep(.0,.12,k);vK=vec4(z,1.-smoothstep(3.,11.,R),smoothstep(1.05,1.9,R)*step(.0001,u),1.-smoothstep(1.2,3.4,R));',
    '  }',
    ' }else{',
    '  float s=uBang-sd*.22-.12*length(mid-uC1)/uMax;vec2 rel=mid-uC1;',
    '  float q=s<=0.?1.:exp(-2.55*s)*cos(2.55*s)*(1.-smoothstep(1.9,2.5,s)),e=1.-q,w=fract(sd*7.31),j=clamp(q,0.,1.);',
    '  float an=q*(w-.5)*2.2,tb=q*(sd-.5)*9.;',
    '  vec2 c=mat2(cos(an),sin(an),-sin(an),cos(an))*rel*e,l=p-mid;',
    '  float tilt=cos(q*(w-.3)*8.);l*=vec2(mix(1.,tilt,min(j*3.,1.)),1.)*(1.-.75*j);',
    '  l=mat2(cos(tb),sin(tb),-sin(tb),cos(tb))*l;',
    '  vec2 dir=normalize(c+1e-3);l+=dir*dot(l,dir)*j*j*5.;', /* thrown out: long streaks first */
    '  float zoom=1./(1.-.62*fract(sd*13.7)*sin(min(j,1.)*3.14159));',
    '  o=uC1+c*zoom+l*zoom;vG.z=min(j*40.,1.);vK=vec4(1,smoothstep(.02,.75,j),s<=0.?0.:smoothstep(1.,.93,j),0);',
    ' }',
    ' vG.z*=step(1.5,aM.y);gl_Position=vec4(o.x/uSize.x*2.-1.,1.-o.y/uSize.y*2.,0,1);',
    '}'
  ].join('\n');
  var PIECE = HEAD + [
    'in vec2 vUv;in vec4 vK;in vec3 vG;uniform sampler2D uA;uniform float uSide,uBang;out vec4 o;',
    'void main(){if(vK.z<.004||(uSide<0.&&vK.x>=0.)||(uSide>0.&&vK.x<0.))discard;',
    ' vec4 t=texture(uA,vUv);',
    ' if(vG.z>0.){vec2 e=min(vG.xy,1.-vG.xy)/max(fwidth(vG.xy),1e-4);t*=mix(1.,clamp(min(e.x,e.y)+.1,0.,1.),vG.z);}',
    ' if(t.a<.003)discard;',
    ' float l=max(max(t.r,t.g),t.b),h=vK.y;',
    ' vec3 hot=mix(vec3(1.,.42,.13),vec3(1.,.8,.56),clamp(l*1.1-vK.w*.8,0.,1.));',
    ' vec3 glow=hot*(.22*t.a+l)*h*(1.-.75*vK.w);',
    ' if(uSide==0.){o=vec4(glow*vK.z*(uBang<0.?1.5:.9)*h,0.);return;}',
    ' vec3 c=mix(t.rgb,t.rgb*vec3(1.,.55,.35),clamp(h*.8+vK.w,0.,1.))*(1.-vK.w*.7)+glow*.9;',
    ' o=vec4(c,t.a*(1.-.55*h))*vK.z;}'
  ].join('\n');
  /* sparks: crumbs circling down during the fall, a cloud of embers at the bang */
  var DUST = HEAD + [
    'uniform vec2 uSize,uC,uE;uniform float uT,uRs,uMax,uBang,uSide,uDpr,uFeed;out vec4 vC;', NOISE, LENS,
    'const float SE=' + Math.sin(ELEV).toFixed(5) + ',CE=' + Math.cos(ELEV).toFixed(5) + ';',
    'void main(){float id=float(gl_VertexID);vec4 h=vec4(hash(vec3(id,1,2)),hash(vec3(id,3,4)),hash(vec3(id,5,6)),hash(vec3(id,7,8)));',
    ' vec2 p;float a=0.,z=0.,sz=1.;vec3 c=vec3(1.,.6,.32);',
    ' if(uBang<0.){',
    '  float u=fract(uT*(.16+.2*h.y)+h.x),R=mix(17.,2.2,pow(u,1.5)),an=h.z*6.2832+14./pow(R,.75)*(1.+.3*h.w)+uT*.3;',
    '  float Y=sin(an)*R;z=Y*CE;vec2 v=lens(vec2(cos(an)*R,Y*SE+(h.w-.5)*.5),z)*uRs;p=uC+v.x*uE+v.y*vec2(-uE.y,uE.x);',
    '  a=smoothstep(0.,.25,u)*smoothstep(2.2,3.2,R)*uFeed*.75*h.y;sz=.8+1.3*h.w;c=mix(vec3(1.,.42,.16),vec3(1.,.8,.55),u);',
    ' }else{',
    '  float s=uBang,an=h.x*6.2832,sp=mix(.15,1.25,pow(h.y,.6)),d=1.-exp(-s*(1.3+h.z)*1.1);',
    '  p=uC+vec2(cos(an),sin(an))*sp*uMax*1.15*d*(1.+.4*h.w);z=1.;',
    '  a=exp(-s*(1.1+1.5*h.w))*smoothstep(0.,.05,s)*1.1;sz=1.+2.6*h.w*h.w;c=mix(vec3(1.,.45,.18),vec3(1.,.93,.82),exp(-s*1.6)*h.z+.2);',
    ' }',
    ' if((uSide<0.&&z>=0.)||(uSide>0.&&z<0.))a=0.;',
    ' vC=vec4(c*a,0.);gl_PointSize=a>0.?sz*2.2*uDpr:0.;',
    ' gl_Position=a>0.?vec4(p.x/uSize.x*2.-1.,1.-p.y/uSize.y*2.,0,1):vec4(2,2,0,1);}'
  ].join('\n');
  var DOT = HEAD + 'in vec4 vC;out vec4 o;void main(){vec2 d=gl_PointCoord*2.-1.;o=vC*exp(-dot(d,d)*3.5);}';

  function show(opts) {
    var EN = opts.en, quick = null;
    var box = document.createElement('div');
    box.className = 'hole'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-label', EN ? 'A black hole is eating the page' : 'Egy fekete lyuk megeszi az oldalt');
    box.innerHTML = '<canvas aria-hidden="true"></canvas><p class="hole-cap" role="status"></p><button type="button" class="hole-skip">' + (EN ? 'Skip' : 'Kihagyom') + ' <kbd>Esc</kbd></button>';
    var canvas = box.firstChild, cap = box.children[1], button = box.lastChild;
    var eng = engine(canvas);
    if (eng && opts.level !== undefined) eng.level = opts.level;
    if (!eng) return false;
    var gl = eng.gl, fly = eng.program(FLY, PIECE), dust = eng.program(DUST, DOT);
    if (eng.bad) { eng.end(); return false; }
    var W = 1, H = 1, dpr = 1, RAD = 1, MAX = 1, C0, C1 = [0, 0], shot = null, reborn = false, over = false, raf = 0;
    var T = 0, last = 0, line = '', was = document.activeElement, eaten = [], tex = null, half = 0, mark = 0;
    var track = document.querySelector('.marquee-track');

    /* the grid every piece is bent on */
    var N = 6, grid = [], vao = gl.createVertexArray(), inst = gl.createBuffer(), plain = gl.createVertexArray();
    for (var j = 0; j < N; j++) for (var i = 0; i < N; i++) [[0, 0], [1, 0], [0, 1], [0, 1], [1, 0], [1, 1]].forEach(function (c) { grid.push((i + c[0]) / N, (j + c[1]) / N); });
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(grid), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, inst);
    for (i = 1; i < 4; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, (i - 1) * 16); gl.vertexAttribDivisor(i, 1); }
    gl.bindVertexArray(null);

    function slideNow() { return track ? parseFloat((/translate3d\((-?[\d.]+)px/.exec(track.style.transform) || [0, 0])[1]) : 0; }
    function size() {
      W = box.clientWidth; H = box.clientHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(9e6 / (W * H)));
      RAD = Math.min(H * 0.066, W * 0.068); MAX = Math.hypot(W, H) * 0.62;
      C1 = [W / 2, H * 0.47];
      if (!C0) C0 = [opts.x === undefined ? W / 2 : opts.x, opts.y === undefined ? H / 2 : opts.y];
      eng.resize(W, H, dpr);
    }
    /* the journey under the footer rests while it is covered: it has to draw the
       frame we copy, in the same animation frame, just before us */
    function woken() {
      if (!root.classList.contains('in-space') || !root.classList.contains('in-depth')) return true;
      root.classList.remove('in-depth'); return false;
    }
    function take() {
      if (over) return;
      shot = shoot(W, H, dpr, gl.getParameter(gl.MAX_TEXTURE_SIZE));
      root.classList.add('in-depth');
      half = track ? track.scrollWidth / 2 : 0; mark = slideNow();
      eng.base(shot.base);
      if (tex) gl.deleteTexture(tex);
      tex = eng.texture(shot.atlas);
      gl.bindBuffer(gl.ARRAY_BUFFER, inst); gl.bufferData(gl.ARRAY_BUFFER, shot.data, gl.STATIC_DRAW);
      shot.base = shot.atlas = null;
      /* when how much arrives: the disk feeds on it */
      eaten = [];
      var ab = [C1[0] - C0[0], C1[1] - C0[1]], l2 = Math.max(1, ab[0] * ab[0] + ab[1] * ab[1]);
      for (var i = 0; i < shot.n; i++) {
        var o = i * 12, px = shot.data[o + 10], py = shot.data[o + 11], h = clamp(((px - C0[0]) * ab[0] + (py - C0[1]) * ab[1]) / l2, 0, 1);
        var d = Math.hypot(px - C0[0] - ab[0] * h, py - C0[1] - ab[1] * h) + 0.45 * h * Math.sqrt(l2);
        var b = Math.floor((GO + SPAN * Math.pow(Math.min(d / MAX, 1), 0.85) + shot.data[o + 8] * 0.75 + FALL * (0.62 + 0.85 * Math.min(d / MAX, 1))) * 5);
        eaten[b] = (eaten[b] || 0) + 1;
      }
    }
    function feeding(t) {
      var s = 0, top = shot.n * 0.045 + 6;
      for (var b = 0; b < eaten.length; b++) if (eaten[b]) { var x = (t - (b + 0.5) / 5) / 0.38; s += eaten[b] * Math.exp(-x * x) * 0.6; }
      return clamp(s / top, 0, 1.15);
    }
    function say(s) {
      if (s === line) return;
      line = s; cap.classList.remove('hole-on');
      if (s) { cap.textContent = s; void cap.offsetWidth; cap.classList.add('hole-on'); }
    }
    function state() {
      var t = T, s = { t: t, x: C1[0], y: C1[1], rs: 0, stars: 1, disk: 1, feed: 0, gain: 1 };
      if (t < BANG) {
        var k = ss(0.45, 4.3, t); s.x = C0[0] + (C1[0] - C0[0]) * k; s.y = C0[1] + (C1[1] - C0[1]) * k;
        s.feed = feeding(t);
        var shrink = ss(SHRINK, BANG - 0.12, t); shrink *= shrink;
        s.rs = RAD * (0.11 * ss(0.12, 0.7, t) + 0.89 * ss(0.8, 5.6, t)) * (1 + 0.05 * s.feed) * (1 - shrink);
        if (t > BANG - 0.12) s.rs = 0;
        s.disk = ss(0.5, 2.2, t) * (0.8 + 0.2 * ss(QUIET + 1, QUIET - 0.5, t));
        s.feed += 1.6 * shrink;
        s.stars = ss(0.5, 4.5, t);
        s.eat = -300 + (MAX * 2 + 700) * Math.pow(ss(0.4, 6.4, t), 1.25);
        /* the first spark at the logo; the last one before the bang */
        var dot = Math.exp(-Math.pow((t - 0.5) / 0.3, 2)) * ss(0, 0.15, t), end = ss(SHRINK + 0.35, BANG - 0.1, t);
        s.spark = dot * 0.9 + end * 0.9; s.sparkR = dot > end ? 26 : 34 - 22 * end;
      } else {
        var b = t - BANG;
        s.stars = 1 - ss(0.3, 1.6, b); s.grow = true;
        s.ring = MAX * 1.75 * (1 - Math.exp(-b * 1.55)); s.eat = s.ring * 1.12; s.ringA = Math.exp(-b * 1.9) * ss(0, 0.06, b);
        if (b > 2.1) { s.eat = 1e5; s.ringA = 0; }
        /* one soft flash, slow enough to be kind to the eyes */
        s.flash = 0.8 * ss(0, 0.16, b) * Math.exp(-Math.max(0, b - 0.16) * 3.4) * (1 - ss(1.1, 1.5, b));
        s.spark = 2.2 * Math.exp(-b * 3.6) * (1 - ss(1.4, 2, b)); s.sparkR = 40 + 420 * b;
      }
      return s;
    }
    function draw(s) {
      var bang = T < BANG ? -1 : T - BANG, e = [Math.cos(ROLL), Math.sin(ROLL)], dx = half ? ((slideNow() - mark) % half - half) % half : 0;
      return function (side) {
        if (side && !(T > BANG - 0.12 && T < BANG)) {
          eng.use(fly, { uA: tex, uSize: [W, H], uC0: C0, uC1: C1, uC: [s.x, s.y], uE: e, uT: T, uRs: s.rs, uRad: RAD, uMax: MAX, uBang: bang, uSlide: dx, uSide: side });
          gl.bindVertexArray(vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, N * N * 6, shot.n);
        } else if (!side && T > GO && T < HOME - 0.6) {
          eng.use(fly, { uA: tex, uSize: [W, H], uC0: C0, uC1: C1, uC: [s.x, s.y], uE: e, uT: T, uRs: s.rs, uRad: RAD, uMax: MAX, uBang: bang, uSlide: dx, uSide: 0 });
          gl.bindVertexArray(vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, N * N * 6, shot.n);
        }
        if (side && T > 0.8 && (T < BANG || T < HOME - 0.4)) {
          gl.blendFunc(gl.ONE, gl.ONE);
          eng.use(dust, { uSize: [W, H], uC: [s.x, s.y], uE: e, uT: T, uRs: s.rs, uMax: MAX, uBang: bang, uSide: side, uDpr: dpr, uFeed: Math.min(1, s.feed * 1.4) * (s.rs > 2 ? 1 : 0) });
          gl.bindVertexArray(plain); gl.drawArrays(gl.POINTS, 0, bang < 0 ? 700 : 1800);
        }
      };
    }
    function frame(now) {
      if (over) return;
      if (!root.classList.contains('fx')) { finish(true); return; } /* motion was switched off */
      raf = requestAnimationFrame(frame);
      if (!shot) { size(); take(); if (opts.clock) T = opts.clock(); }
      /* a slow machine sees a slower film, not a shorter one */
      T = opts.clock ? opts.clock() : T + (last ? Math.min(now - last, 200) / 1000 : 0); last = now;
      if (T >= BANG - 0.09 && !reborn && woken()) { reborn = true; take(); } /* the page may have moved on meanwhile */
      if (T >= HOME) { T = HOME; }
      say(T > QUIET + 0.15 && T < QUIET + 1.75 ? (EN ? 'Well. That was the website.' : 'Hát, ennyi volt az oldal.') : T >= QUIET + 1.75 && T < BANG - 0.25 ? (EN ? 'Or was it?' : 'Vagy mégsem?') : '');
      var s = state();
      eng.render(s, now, draw(s));
      if (!box.classList.contains('hole-in')) box.classList.add('hole-in');
      if (T >= HOME && !opts.clock) finish(false);
    }
    /* hard: at once; otherwise the last frame, which is the page, melts into the page */
    function finish(hard) {
      if (over) return;
      over = true;
      cancelAnimationFrame(raf);
      document.removeEventListener('keydown', key, true); document.removeEventListener('ra:motion', motion); document.removeEventListener('visibilitychange', wake); window.removeEventListener('resize', resized);
      if (was && was.focus && was !== document.body) was.focus({ preventScroll: true }); else if (document.activeElement && box.contains(document.activeElement)) document.activeElement.blur();
      function gone() { if (box.parentNode) box.parentNode.removeChild(box); eng.end(); opts.done(); }
      if (hard) { gone(); return; }
      box.classList.add('hole-out'); setTimeout(gone, 320);
    }
    function skip() { finish(false); }
    function key(e) {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); skip(); }
      else if (e.key === 'Tab') { e.preventDefault(); button.focus(); }
      else if (/^(Arrow|Page|Home|End| )/.test(e.key) && e.target !== button) e.preventDefault();
    }
    function motion() { if (!root.classList.contains('fx')) finish(true); }
    function wake() { last = 0; eng.rest(); }
    function resized() {
      if (!shot || over) return;
      clearTimeout(quick);
      quick = setTimeout(function () { if (over) return; size(); if (reborn || T < GO) { woken(); requestAnimationFrame(take); } }, 60);
    }
    eng.lost = function () { finish(true); };
    document.body.appendChild(box);
    if (getComputedStyle(box).position !== 'fixed') { over = true; box.remove(); eng.end(); return false; }
    button.addEventListener('click', skip);
    ['wheel', 'touchmove', 'contextmenu'].forEach(function (n) { box.addEventListener(n, function (e) { e.preventDefault(); }, { passive: false }); });
    document.addEventListener('keydown', key, true);
    document.addEventListener('ra:motion', motion);
    document.addEventListener('visibilitychange', wake);
    window.addEventListener('resize', resized);
    button.focus({ preventScroll: true });
    woken();
    raf = requestAnimationFrame(frame);
    return true;
  }
  if (window.raSecrets) window.raSecrets.hole = show;
})();
