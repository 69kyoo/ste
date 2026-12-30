/* The engine of the endless zoom-out (js/zoom.js starts it near the footer)
   and of the hidden way in at the top (js/inner.js).
   Raw WebGL2: a flight from the monitor in a rendered room, through the window
   and up over Debrecen; then Earth, the Solar System, the Milky Way, the cosmic
   web and the multiverse, whose light is one pixel of this very page.
   raCosmos(canvas) returns null where the journey cannot run. */
(function () {
  'use strict';
  var BASE = '/assets/cosmos/', V = 'b84d40ab22'; /* V: fingerprint of the assets, see tests/tools/stamp.mjs */
  var T = Math.tan(31 * Math.PI / 180); /* half view of the longer side */
  var SW = 0.72, SH = 0.405, MON = [0, 3.86, 1.17]; /* the monitor, in metres */

  /* ---- Small maths --------------------------------------------------------- */
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function smooth(a, b, v) { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); }
  function mix(a, b, f) { return a + (b - a) * f; }
  function add(a, b, k) { k = k == null ? 1 : k; return [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]; }
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function mul(a, k) { return [a[0] * k, a[1] * k, a[2] * k]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function len(a) { return Math.sqrt(dot(a, a)); }
  function norm(a) { return mul(a, 1 / (len(a) || 1)); }
  function mixv(a, b, f) { return [mix(a[0], b[0], f), mix(a[1], b[1], f), mix(a[2], b[2], f)]; }
  /* camera basis as three columns: right, up, back */
  function look(fwd, up) { var b = norm(mul(fwd, -1)), r = norm(cross(up, b)); return [r, cross(b, r), b]; }
  function flat(m) { return m[0].concat(m[1], m[2]); }
  function apply(m, v) { return add(add(mul(m[0], v[0]), m[1], v[1]), m[2], v[2]); }
  function times(a, b) { return [apply(a, b[0]), apply(a, b[1]), apply(a, b[2])]; }
  function transpose(m) { return [[m[0][0], m[1][0], m[2][0]], [m[0][1], m[1][1], m[2][1]], [m[0][2], m[1][2], m[2][2]]]; }
  function random(seed) {
    return function () {
      seed = (seed + 0x6D2B79F5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ---- Shaders ------------------------------------------------------------- */
  var HEAD = '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;\n';
  var FULL = 'out vec2 p;uniform vec2 asp;void main(){vec2 q=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);p=q*asp;gl_Position=vec4(q,0.,1.);}';
  /* everything is lit in display values; the last pass maps c to 1-exp(-c) */
  var INV = 'vec3 inv(vec3 c){return -log(1.-min(c,vec3(.985)));}';
  var NOISE = 'uniform sampler2D noise;float h1(vec2 q){return fract(sin(dot(q,vec2(12.9898,78.233)))*43758.5453);}' +
    'float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);vec2 u=i.xy+vec2(37.,239.)*i.z+f.xy;vec2 g=textureLod(noise,(u+.5)/256.,0.).yx;return mix(g.x,g.y,f.z);}' +
    'float fbm(vec3 x){return n3(x)*.5+n3(x*2.03+7.1)*.25+n3(x*4.1+3.7)*.125+n3(x*8.3+1.3)*.0625;}';
  var GLSL = {
    /* a rendered still, unfolded into space by its depth */
    still: ['in vec2 a;out vec2 uv;out float cut;uniform sampler2D dep;uniform mat3 rk,rc;uniform vec3 dc;uniform float dm,near;uniform vec2 asp;' +
      'float D(vec2 t){return texelFetch(dep,ivec2(clamp(t,0.,.9999)*320.),0).r*dm;}' +
      'void main(){uv=a;float d=D(a),e=1.4/320.;float lo=min(min(D(a+vec2(e,0)),D(a-vec2(e,0))),min(D(a+vec2(0,e)),D(a-vec2(0,e))));float hi=max(max(D(a+vec2(e,0)),D(a-vec2(e,0))),max(D(a+vec2(0,e)),D(a-vec2(0,e))));' +
      'cut=max(hi-d,d-lo)*length(dc);vec3 w=rk*vec3((a.x*2.-1.)*' + T + ',(1.-a.y*2.)*' + T + ',-1.)+dc*d;vec3 v=w*rc;' +
      'gl_Position=vec4(v.x/(' + T + '*asp.x),v.y/(' + T + '*asp.y),-v.z-2.*near*max(d,1e-7),-v.z);}',
      INV + 'in vec2 uv;in float cut;out vec4 o;uniform sampler2D img;uniform sampler2D dep;uniform mat3 rk;uniform vec3 dc,kc;uniform float dm,a,edge,gain,snow,lit;' +
      'vec3 P(vec2 t){float d=texelFetch(dep,ivec2(clamp(t,0.,.9999)*320.),0).r;return rk*vec3((t.x*2.-1.)*' + T + ',(1.-t.y*2.)*' + T + ',-1.)/max(d*dm,1e-7);}' +
      'vec3 white(vec3 c){float e=1./320.;vec3 A=P(uv),x1=P(uv+vec2(e,0.))-A,x2=A-P(uv-vec2(e,0.)),y1=P(uv+vec2(0.,e))-A,y2=A-P(uv-vec2(0.,e));vec3 x=dot(x1,x1)<dot(x2,x2)?x1:x2,y=dot(y1,y1)<dot(y2,y2)?y1:y2;vec3 n=normalize(cross(y,x));' +
      'float up=smoothstep(.45,.8,abs(n.z))*smoothstep(1e-5,2e-5,texelFetch(dep,ivec2(uv*320.),0).r*dm);float l=dot(c,vec3(.3,.59,.11));float lamp=smoothstep(.62,.9,max(c.r,max(c.g,c.b)));vec3 s=mix(vec3(l),c,.35)*vec3(.94,1.,1.1);s=1.-pow(1.-min(s,.97),vec3(mix(1.15,2.1,lit)));s+=(1.-s)*vec3(.065,.08,.12)*(1.-lit);vec3 W=A+kc;if(abs(W.x)<2.3&&W.y>.2&&W.y<4.6&&W.z>-.3&&W.z<3.3)up=0.;return mix(c,s,up*snow*(1.-lamp));}' +
      'void main(){vec2 q=min(uv,1.-uv);float w=a;if(edge>1.5)w*=smoothstep(0.,.3,min(q.x,q.y));else if(edge>0.){w*=smoothstep(0.,.07,min(q.x,q.y));w*=1.-smoothstep(.02,.07,cut);if(w<.004)discard;}gl_FragDepth=edge<.5||edge>1.5?(cut>.06?.999999:gl_FragCoord.z):gl_FragCoord.z;' +
      'vec3 c=texture(img,uv).rgb;if(snow>0.)c=white(c);o=vec4(inv(c)*gain,1.)*w;}'],
    /* the monitor: this page, and its background on the rest of the panel */
    screen: ['out vec2 q;uniform mat3 rc;uniform vec3 pos;uniform vec2 asp;void main(){q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vec3 v=(pos+vec3(q.x*' + SW / 2 + ',0.,q.y*' + SH / 2 + '))*rc;gl_Position=vec4(v.x/(' + T + '*asp.x),v.y/(' + T + '*asp.y),0.,-v.z);}',
      INV + 'in vec2 q;out vec4 o;uniform sampler2D page;uniform vec2 fit;uniform float a;void main(){vec2 u=q/fit;vec3 c=vec3(.0471,.0471,.051);vec2 m=1.-abs(u);' +
      'float w=fwidth(u.x)+fwidth(u.y);c=mix(c,texture(page,u*vec2(.5,-.5)+.5).rgb,step(0.,min(m.x,m.y)));o=vec4(inv(c),1.)*a;}'],
    /* this page from up close: every pixel is three lamps */
    pixel: [FULL, INV + 'in vec2 p;out vec4 o;uniform sampler2D page;uniform vec2 size,at,c;uniform float s,a;uniform vec2 view;' +
      'void main(){vec2 f=vec2(gl_FragCoord.x,view.y-gl_FragCoord.y)/view*size;vec2 q=at+(f-c)/s;vec2 px=1./size;vec3 col=s>1.6?mix(textureLod(page,q*px,0.).rgb,texelFetch(page,ivec2(clamp(q,vec2(0.),size-1.)),0).rgb,smoothstep(1.6,4.,s)):textureLod(page,q*px,0.).rgb;' +
      'if(any(lessThan(q,vec2(0.)))||any(greaterThan(q,size)))col=vec3(.0471,.0471,.051);vec3 e=inv(col);float k=smoothstep(5.,16.,s);if(k>0.){vec2 g=fract(q);float t=g.x*3.;int i=int(t);vec2 b=abs(vec2(fract(t),g.y)-.5)-vec2(.27,.38);float r=.1,aa=1.5/s;float d=length(max(b+r,0.))-r+min(max(b.x+r,b.y+r),0.);' +
      'float m=1.-smoothstep(-aa*2.,aa*2.+.05,d);float glow=exp(-max(d,0.)*7.)*.16;vec3 z=vec3(0.);z[i]=e[i]*(m*(3.2-1.3*length(b+.3))+glow);z+=e*.03;e=mix(e,z,k);}o=vec4(e,1.)*a;}'],
    /* cloud deck over the town, marched as a slab */
    cloud: [FULL, NOISE + 'in vec2 p;out vec4 o;uniform mat3 rc;uniform vec3 pos,sky;uniform float a,t,far;' +
      'float den(vec3 q){float h=(q.z-3.4)/1.5;if(h<0.||h>1.)return 0.;vec3 u=q*vec3(.62,.62,.95)+vec3(t*.012,0.,0.);float c=fbm(u*.45)*1.07;float d=fbm(u*1.9+3.);return max(0.,c*.95+d*.42-.56-.35*abs(h*2.-.8)*.5)*6.;}' +
      'void main(){vec3 rd=normalize(rc*vec3(p*' + T + ',-1.));vec4 s=vec4(0.);float g0=pos.z/max(-rd.z,1e-3);' +
      'if(rd.z<0.){vec2 g=pos.xy+rd.xy*g0;float r=length(g);float v=fbm(vec3(g*1.3,1.));v*=v*fbm(vec3(g*6.,4.))*5.;s=vec4(vec3(1.,.5,.2)*(1.1*exp(-r*r*.035)*v+.5*exp(-r*.12)*v*v)*sky.z,1.)*far;if(sky.x+sky.y>0.){float q=n3(vec3(floor(g*1.6+.4*n3(vec3(g*2.,2.))),5.));vec3 f=mix(vec3(.05,.10,.03),vec3(.26,.22,.11),q*q)*(.8+.5*fbm(vec3(g*9.,2.)));f=mix(f,vec3(.03,.07,.03),smoothstep(.5,.62,fbm(vec3(g*.35,8.))));f=mix(f,vec3(.27,.25,.23),.7*exp(-r*r*.06));s.rgb+=f*(sky.x*2.6+sky.y*vec3(1.4,.62,.34))*far;}}' +
      'float ta=(4.9-pos.z)/rd.z,tb=(3.4-pos.z)/rd.z;float t0=max(0.,min(ta,tb)),t1=max(ta,tb);if(abs(rd.z)<1e-3||t1<0.){o=s*a;return;}t1=min(t1,t0+26.);float n=18.,dt=(t1-t0)/n;float tr=1.;vec3 L=vec3(0.);float j=h1(gl_FragCoord.xy+fract(t)*61.);' +
      'for(float i=0.;i<n;i++){vec3 q=pos+rd*(t0+(i+j)*dt);float d=den(q);if(d>.002){float u=den(q+vec3(.18,-.1,.32));float h=(q.z-3.4)/1.5;float w=1.-exp(-d*dt*2.4);vec3 c=vec3(.16,.21,.34)*(.25+1.5*h*exp(-u*.7))+vec3(1.,.47,.17)*exp(-length(q.xy)*.2)*(1.-h)*(1.-h)*.62*sky.z;c=mix(c,vec3(.17,.23,.32)+vec3(1.,.95,.87)*1.7*exp(-u*2.4),sky.x);c=mix(c,vec3(.10,.07,.13)+vec3(1.,.50,.22)*1.35*exp(-u*2.),sky.y);L+=tr*w*c;tr*=1.-w;if(tr<.02)break;}}' +
      'o=vec4(L+s.rgb*tr,1.-tr*(1.-s.a))*a;}'],
    /* Earth, Moon, Sun and the planets; positions relative to the camera */
    space: [FULL, NOISE + 'in vec2 p;out vec4 o;uniform mat3 rc;uniform vec4 B[11];uniform vec3 sun,npole;uniform sampler2D day,nc,eur,moon;uniform float t,a,vis,orb,pw,ex;uniform vec3 sunp;' +
      'const float PI=3.14159265;' +
      'vec3 earth(vec3 n,vec3 rd,float px){float la=asin(clamp(n.z,-1.,1.)),lo=atan(n.y,n.x);vec2 uv=vec2(lo/(2.*PI)+.5,.5-la/PI);float l=max(0.,log2(px*2048./6.283));vec2 v=vec2(uv.x,clamp(uv.y,.002,.998)*.5);' +
      'vec3 D=textureLod(day,uv,l).rgb;float N=textureLod(nc,v,l).r;vec2 cu=vec2(v.x+t*.00006,v.y+.5);float C=textureLod(nc,cu,l).r;' +
      'vec2 e=vec2((degrees(lo)+25.04)/90.,(69.08-degrees(la))/45.);vec2 q=min(e,1.-e);float m=smoothstep(0.,.12,min(q.x,q.y));if(m>0.){float le=max(0.,log2(px*4096./6.283));vec2 w=vec2(clamp(e.x,.002,.998)/3.,clamp(e.y,.002,.998));D=mix(D,textureLod(eur,w,le).rgb,m);N=mix(N,textureLod(eur,w+vec2(1./3.,0.),le).r,m);}' +
      'float s=dot(n,sun),nv=max(0.,-dot(n,rd));float dl=smoothstep(-.06,.32,s);D=pow(D,vec3(1.25));float sea=smoothstep(.02,.12,D.b-D.r);vec3 h=normalize(sun-rd);float sp=pow(max(0.,dot(n,h)),90.)*sea*dl;' +
      'vec3 warm=mix(vec3(1.,.42,.16),vec3(1.),smoothstep(.0,.38,s));vec3 c=D*1.9*dl*warm+vec3(1.,.8,.55)*sp*1.6+D*vec3(.010,.016,.034);' +
      'float cd=fbm(n*90.)*.6+fbm(n*230.)*.5;C=clamp(C*(1.05+(cd-.5)*.9*smoothstep(.02,.002,px)),0.,1.);float ng=smoothstep(.06,-.14,s);float gr=mix(1.,.35+1.9*pow(n3(n*2600.),2.)+1.2*n3(n*900.),smoothstep(.006,.0012,px));' +
      'c+=vec3(1.,.60,.27)*(pow(N,1.25)*3.4*gr+N*.35)*ng*(1.-C*.75);c=mix(c,vec3(.95,.97,1.)*(dl*warm*1.25+vec3(.012,.017,.032)),C*.92);' +
      'float f=pow(1.-nv,3.2);vec3 at=mix(vec3(1.,.38,.12),vec3(.28,.55,1.),smoothstep(-.02,.3,s));c+=at*f*smoothstep(-.18,.25,s)*1.35+vec3(.05,.1,.2)*f*.35;return c;}' +
      'vec3 gas(vec3 n,float k){float la=n.z;float w=fbm(vec3(n.xy*3.,la*9.)+k)*.5+n3(vec3(n.xy*7.,la*26.))*.25;float b=sin(la*(k<6.?26.:19.)+w*4.2);float b2=sin(la*61.+w*7.);vec3 c=k<6.?mix(vec3(.74,.5,.34),vec3(.98,.9,.78),b*.5+.5)*(.88+.12*b2):mix(vec3(.82,.68,.46),vec3(.98,.9,.7),b*.35+.6);' +
      'if(k<6.){vec2 s=vec2(atan(n.y,n.x)+1.9,(la+.36)*2.1);c=mix(c,vec3(.85,.33,.18),exp(-dot(s,s)*26.)*.9);}return pow(c,vec3(1.,1.35,1.9));}' +
      'void main(){vec3 rd=normalize(rc*vec3(p*' + T + ',-1.));vec4 r=vec4(0.);float px=pw;' +
      /* Sun and its corona */
      'vec3 cs=sunp;float ds=length(cs);vec3 sd=cs/ds;float an=acos(clamp(dot(rd,sd),-1.,1.));float ar=asin(min(1.,B[0].w/ds));float q=an/max(ar,px*.35);' +
      'vec3 sx=normalize(cross(sd,npole)),sy=cross(sx,sd);float az=atan(dot(rd,sy),dot(rd,sx));float ray=.72+.55*n3(vec3(cos(az)*4.,sin(az)*4.,log(q+1.)*2.-t*.05))+.25*n3(vec3(cos(az)*13.,sin(az)*13.,t*.04));' +
      'vec3 g=vec3(1.,.62,.32)*(1.5*exp(-(q-1.)*1.15)*ray+.42/(1.+pow(max(0.,q-1.)*.55,1.75))*ray)*step(1.,q)+vec3(1.,.8,.6)*.00035/(an*an+.0006);' +
      'if(q<1.){vec3 n=normalize(rd*(sqrt(max(0.,1.-q*q)))*-1.+(rd-sd)/max(ar,1e-5));float mu=sqrt(1.-q*q);float gn=fbm(n*9.+t*.05)*.8+fbm(n*26.-t*.03)*.6;g=mix(vec3(1.,.38,.08),vec3(1.,.86,.62),pow(mu,.6))*(2.2+3.2*gn*gn)*(.45+.75*mu);}' +
      /* the plane of the orbits */
      'if(orb>0.){float dn=dot(rd,npole);float tt=dot(sunp,npole)/dn;if(tt>0.){vec3 h=rd*tt-sunp;float R=length(h);float w=max(fwidth(R),1e-4);float L=0.;float rs[8]=float[8](118.,214.,400.,590.,1010.,1500.,2050.,2560.);for(int i=0;i<8;i++){L+=(1.-smoothstep(0.,1.6,abs(R-rs[i])/w))*(i==2?1.6:.75);}' +
      'float an2=atan(dot(h,sy),dot(h,cross(npole,sy)));g+=vec3(1.,.72,.5)*L*.26*orb*smoothstep(4200.,1500.,R);float bz=smoothstep(690.,760.,R)*smoothstep(900.,830.,R);if(bz>0.){vec2 c=vec2(R*.33,an2*170.);float z=h1(floor(c));vec2 f=fract(c)-.5;g+=vec3(.8,.7,.6)*bz*orb*step(.72,z)*smoothstep(.45,.05,length(f))*.4;}}}' +
      /* spheres, nearest first */
      'float bt=1e9;int hit=-1;float cov=0.;for(int i=1;i<11;i++){vec3 c=B[i].xyz;float R=B[i].w,b=dot(c,rd);if(b<0.&&i!=1)continue;vec3 e=c-rd*b;float d=length(e),w=px*max(b,0.);float k=clamp((R-d)/max(w,1e-6)+.5,0.,1.);' +
      'if(i>2){float mn=max(R,w*1.1);g+=(i<5?vec3(1.,.8,.6):vec3(.95,.85,.75))*exp(-pow(d/(mn*2.2),2.))*.5*smoothstep(12.,2.,R/max(w,1e-6))*orb;}' +
      'if(k>0.&&b<bt){bt=b;hit=i;cov=k;}}' +
      /* rings of Saturn */
      'vec3 rn=normalize(npole+vec3(.32,.22,.1));vec3 sc=B[8].xyz;float rt=dot(sc,rn)/dot(rd,rn);vec4 ring=vec4(0.);if(rt>0.){vec3 h=rd*rt-sc;float R=length(h)/B[8].w;if(R>1.2&&R<2.35){float z=n3(vec3(R*42.,3.,1.))*.6+n3(vec3(R*130.,7.,2.))*.4;float al=smoothstep(1.2,1.35,R)*smoothstep(2.35,2.27,R)*(1.-.92*smoothstep(1.93,1.95,R)*smoothstep(2.05,2.03,R))*(.35+z*.9);vec3 l=normalize(sunp-rd*rt);float sh=length(h+l*dot(-h,l))<B[8].w&&dot(-h,l)>0.?.06:1.;ring=vec4(vec3(.95,.82,.62)*al*.95*sh,al*.85);}}' +
      'if(hit>0){vec3 c=B[hit].xyz;float R=B[hit].w,b=dot(c,rd);vec3 e=c-rd*b;float d=min(length(e),R*.99999);vec3 n=normalize(rd*(b-sqrt(R*R-d*d))-c);vec3 l=normalize(sunp-c);if(hit>2)l=normalize(l-1.15*normalize(c)+.55*normalize(cross(npole,c)));float s=max(0.,dot(n,l));vec3 k;float dist=b-sqrt(R*R-d*d);' +
      'if(hit==1){k=earth(n,rd,px*dist/max(.12,-dot(n,rd)));}else if(hit==2){vec2 u=vec2(atan(n.y,n.x)/6.2832+.5,.5-asin(clamp(n.z,-1.,1.))/PI);k=vec3(1.,.96,.9)*pow(textureLod(moon,u,0.).r,1.3)*1.9*smoothstep(0.,.35,s)*(.6+.4*s)+.004;}' +
      'else if(hit==7||hit==8){vec3 m=vec3(dot(n,normalize(cross(rn,vec3(1.,0.,0.)))),dot(n,cross(rn,normalize(cross(rn,vec3(1.,0.,0.))))),dot(n,rn));k=gas(m,hit==7?5.:8.)*(s*1.35+.015);}' +
      'else{vec3 bc=hit==3?vec3(.55,.5,.46):hit==4?vec3(.95,.83,.6):hit==5?vec3(.8,.38,.2):hit==9?vec3(.55,.82,.88):hit==10?vec3(.25,.42,.95):vec3(.6);k=bc*(.6+.7*fbm(n*(hit>8?2.:7.)))*(s*1.4+.012);}' +
      'if(hit!=8||rt>bt)r=vec4(k,1.)*cov;else r=vec4(k,1.)*cov;if(ring.a>0.&&rt<bt)r=ring+r*(1.-ring.a);else if(ring.a>0.)r=r+ring*(1.-r.a);}else r=ring;' +
      /* the thin shell of air */
      'vec3 ec=B[1].xyz;float eb=dot(ec,rd);vec3 ee=rd*eb-ec;float ed=length(ee);float al=max(0.,ed-1.);float aw=clamp((ed-1.)/max(px*eb,1e-6)+.5,0.,1.);if(eb>0.&&aw>0.&&hit!=2){vec3 en=ee/ed;float s=dot(en,sun);float w=min(px*eb*.6,.05);float H=.0105+w;vec3 k=mix(vec3(1.,.34,.08),vec3(.3,.58,1.),smoothstep(-.05,.28,s)+al*9.);float f=exp(-al/H)*smoothstep(-.32,.12,s)*(.0105+w*.35)/H*1.9;f+=exp(-al/.045)*.09*smoothstep(-.2,.4,s);r.rgb+=k*f*aw;r.rgb+=vec3(.12,.3,.14)*exp(-pow((al-.016)/.005,2.))*.10*smoothstep(.1,-.2,s)*smoothstep(.004,.001,px*eb);r.rgb+=0.;}' +
      'o=vec4(r.rgb+g*(1.-r.a)*mix(1.,vis,smoothstep(60.,6.,q))*ex,r.a)*a;}'],
    /* points of light: size, colour and place from the buffer */
    stars: ['layout(location=0) in vec4 a;layout(location=1) in vec4 c;out vec3 k;uniform mat3 rc;uniform vec3 pos;uniform vec2 asp;uniform float scale,size,gain,inf,mn,flat_,maxs;' +
      'void main(){vec3 w=a.xyz;if(inf<.5){w*=scale;w.z*=flat_;w-=pos;}vec3 v=w*rc;float d=-v.z;gl_Position=d>0.?vec4(v.x/(' + T + '*asp.x),v.y/(' + T + '*asp.y),0.,d):vec4(2.,2.,2.,1.);' +
      'float s=inf>.5?size*(.6+a.w):size*(.5+a.w)*scale/max(d,1e-6);float m=max(s,mn);gl_PointSize=min(m,maxs);float f=inf>.5?1.:min(1.,s/mn);f=inf>.5?1.:mix(f,1.,.12)*smoothstep(0.,1.,min(1.,maxs*1.6/m));k=c.rgb*gain*f;}',
      'in vec3 k;out vec4 o;uniform float a;void main(){vec2 q=gl_PointCoord*2.-1.;float r=dot(q,q);if(r>1.)discard;o=vec4(k*(exp(-r*5.)+.6*exp(-r*30.))*a,0.);}'],
    /* falling snow: three depths of flakes on a cylinder around the camera */
    flakes: [FULL, 'in vec2 p;out vec4 o;uniform mat3 rc;uniform float a,t,go;uniform vec3 tint;float h(vec2 q){return fract(sin(dot(q,vec2(12.9898,78.233)))*43758.5453);}' +
      'void main(){vec3 rd=rc*normalize(vec3(p*' + T + ',-1.));vec3 L=vec3(0.);for(float i=0.;i<6.;i++){float r=1.6+i*i*.9+i;float th=atan(rd.x,rd.y);float z=rd.z/max(.12,length(rd.xy))*r;vec2 u=vec2(th*r*2.2,z*2.2+t*(1.5+.25*i)+go*(2.+i));u.x+=.35*sin(u.y*.7+i*3.+t*.6);vec2 c=floor(u),f=fract(u)-.5;' +
      'float k=h(c+i*17.);vec2 of=vec2(h(c+3.1+i),h(c+7.7+i))-.5;float d=length(f-of*.6);float s=.035+.075*h(c+1.3);L+=step(.52,k)*smoothstep(s,s*.15,d)*(.35+.65*h(c+9.))*exp(-i*.14);}o=vec4(L*tint*a*smoothstep(1.,.75,abs(rd.z)),0.);}'],
    /* one burst per instance; every spark follows from its number */
    spark: ['uniform mat3 rc;uniform vec3 pos;uniform vec2 asp;uniform float t,view;uniform vec3 at;uniform vec4 look_;out vec3 k;float h(float q){return fract(sin(q*12.9898)*43758.5453);}' +
      'void main(){float id=float(gl_VertexID/14),tail=float(gl_VertexID%14);float s=look_.x;vec3 w=at;float T0=1.1,f;float tt=t-tail*.02;if(tt<T0){float u=clamp(tt/T0,0.,1.);w.z*=1.-(1.-u)*(1.-u);w.xy+=(1.-u)*vec2(h(s)-.5,h(s+1.)-.5)*30.;f=id<3.&&tt>0.?1.6*(1.-tail/14.):0.;k=vec3(1.,.7,.35)*f;}' +
      'else{float q=tt-T0;float z=h(id*1.7+s)*2.-1.,an=h(id*3.1+s)*6.2832;vec3 d=vec3(sqrt(1.-z*z)*vec2(cos(an),sin(an)),z);float R=look_.y*(.82+.25*h(id+s*3.));if(look_.w>.5)R*=.55+.45*step(.5,h(id*9.));w+=d*R*(1.-exp(-q*2.3));w.z-=q*q*4.5;float die=1.5+1.1*h(id*5.+s);f=smoothstep(die,die*.35,q)*(1.-tail/14.);f*=q>die*.55?.5+h(id+floor(t*14.))*1.:1.;vec3 c=.5+.5*cos(6.2832*(look_.z+vec3(0.,.33,.67)));if(look_.w>.5&&h(id*9.)>.5)c=vec3(1.,.95,.85);k=mix(vec3(1.,.93,.8)*2.,c*1.25,smoothstep(0.,.35,q))*f;k*=1.+2.*exp(-q*9.);}' +
      'vec3 v=(w-pos)*rc;gl_Position=v.z<-.1?vec4(v.x/(' + T + '*asp.x),v.y/(' + T + '*asp.y),0.,-v.z):vec4(2.,2.,2.,1.);float px=view*1.5/max(-v.z,1.);k*=min(1.,.12+px/2.6);gl_PointSize=clamp(px,2.2,9.)*(1.-.045*tail);if(f<=0.)gl_Position=vec4(2.,2.,2.,1.);}',
      'in vec3 k;out vec4 o;uniform float a;void main(){vec2 q=gl_PointCoord*2.-1.;float r=dot(q,q);if(r>1.)discard;o=vec4(k*exp(-r*3.)*a,0.);}'],
    /* the Milky Way: light and dust marched through a slab */
    galaxy: [FULL, NOISE + 'in vec2 p;out vec4 o;uniform mat3 rc;uniform vec3 pos;uniform sampler2D gal;uniform float a,ex,pw,dust,pan;uniform vec3 core;' +
      /* the band as seen from within: star clouds, the bulge, dark rifts of dust */
      'vec3 band(vec3 d){float b=d.z,x=acos(clamp(dot(d,core),-1.,1.));vec3 w=vec3(fbm(d*3.1),fbm(d*3.1+5.),fbm(d*3.1+9.))-.47;float B=exp(-x*x*2.2),bb=b+w.x*.10;float g=exp(-abs(bb)/(.085+.12*B))*(.42+1.5*B)+.9*exp(-(x*x*1.1+b*b*9.)*2.6);' +
      'float c=fbm(d*7.+w*2.5),f=fbm(d*23.+w*6.);float cl=.35+1.5*c*c*2.2+.5*(f-.45);' +
      'float k=fbm(d*vec3(5.,5.,8.5)+w*3.4+2.),m=fbm(d*vec3(17.,17.,26.)+w*7.);float core_=exp(-bb*bb/(.0045+.010*B));float dk=smoothstep(.34,.66,k*.72+m*.42-.17+.27*core_);dk*=exp(-abs(bb)/.17);dk+=.35*smoothstep(.45,.62,m)*exp(-abs(bb)/.12);dk=min(dk,1.25);' +
      'vec3 col=mix(vec3(.62,.72,1.),vec3(1.12,.88,.66),clamp(B*1.25+.12+w.y,0.,1.))*g*max(cl,0.);float h=smoothstep(.64,.80,fbm(d*8.5+20.))*exp(-abs(bb)/.07);col+=vec3(1.,.22,.34)*h*.9;' +
      'float gr=n3(d*210.)*n3(d*330.+4.);col*=.62+1.7*gr*gr*3.;return col*exp(-dk*vec3(2.0,2.5,3.1))*.56;}' +
      'vec4 G(vec2 q,float l){vec2 u=clamp(q*.5+.5,.003,.997)*.5;return vec4(textureLod(gal,u,l).r,textureLod(gal,u+vec2(.5,0.),l).r,textureLod(gal,u+vec2(0.,.5),l).r,textureLod(gal,u+.5,l).r);}' +
      'void main(){vec3 rd=normalize(rc*vec3(p*' + T + ',-1.));vec3 P=vec3(0.);if(pan>0.)P=band(rd);if(pan>.999){o=vec4(P,0.)*a;return;}float H=.17;float ta=(H-pos.z)/rd.z,tb=(-H-pos.z)/rd.z;float t0=max(0.,min(ta,tb)),t1=max(ta,tb);if(t1<0.){o=vec4(P,0.)*a;return;}t1=min(t1,t0+2.6);' +
      'float n=24.,j=h1(gl_FragCoord.xy);vec3 L=vec3(0.);vec3 tr=vec3(1.);float tp=clamp(-pos.z/rd.z,t0,t1);float m=clamp((tp-t0)/max(t1-t0,1e-6),0.,1.);m=m<=0.?0.:m>=1.?1.:clamp(m,.25,.75);for(float i=0.;i<n;i++){float f=(i+j)/n,s=f-m;float g0=s<0.?tp-t0:t1-tp,mm=s<0.?m:1.-m;float y=abs(s)/max(mm,1e-3);float tt=tp+sign(s)*g0*y*y;float dt=g0*2.*y/max(mm,1e-3)/n;if(abs(pos.z)<H){tt=t0+(t1-t0)*f*f;dt=(t1-t0)*2.*f/n;}float bl=dt*abs(rd.z)*.45;vec4 th=sqrt(vec4(.013,.0075,.010,.0)*vec4(.013,.0075,.010,.0)+bl*bl);vec3 q=pos+rd*tt;float r=length(q.xy);if(r>1.)continue;float z=abs(q.z);' +
      'float lod=clamp(log2(tt*pw*620.),0.,5.);vec4 g=G(q.xy,lod);g*=g;float a1=n3(q*vec3(24.,24.,40.)),a2=n3(q*vec3(71.,71.,90.)+5.),a3=n3(q*vec3(190.,190.,210.)+2.);float a4=n3(q*430.);float cr=smoothstep(1.2,.25,tt);float nz=(.35+.75*a1+.5*a2)*mix(1.,.25+3.2*a3*a4,cr),nz2=(.25+.7*a2+.75*a3+.3*a1)*mix(1.,.4+2.4*a2*a1*1.6,cr);float hb=.075*exp(-r*r*22.)+.016;' +
      'vec3 e=vec3(.55,.72,1.15)*g.x*1.2*nz*nz*exp(-z/th.x)/(2.*th.x)+vec3(1.25,.84,.48)*g.y*(1.1+2.2*g.y)*exp(-z/hb)/(2.*hb)*.72+vec3(1.1,.20,.34)*g.w*.8*exp(-z/th.z)/(2.*th.z);float dd=g.z*3.4*nz2*exp(-z/th.y)/(2.*th.y)*dust;' +
      'L+=tr*e*dt*ex;tr*=exp(-dd*dt*vec3(.8,1.25,1.85)*1.25);}o=vec4(mix(L,P,pan),(1.-dot(tr,vec3(.333)))*(1.-pan))*a;}'],
    /* the cosmic web, one point per simulated clump of matter */
    web: ['layout(location=0) in vec3 a;layout(location=1) in float c;out vec4 k;out float big;flat out vec4 g;uniform mat3 rc;uniform vec3 pos;uniform vec2 asp;uniform float size,mn,maxs,fog,haze;' +
      'void main(){vec3 w=a-pos;vec3 v=w*rc;float d=-v.z;gl_Position=d>0.?vec4(v.x/(' + T + '*asp.x),v.y/(' + T + '*asp.y),0.,d):vec4(2.,2.,2.,1.);float s=size*(1.5-.75*c)/max(d,1e-5);gl_PointSize=clamp(s,mn,maxs);float f=min(1.,s*s/(mn*mn));f=max(f,.10);' +
      'vec3 lo=vec3(.20,.13,.62),mi=vec3(.95,.28,.52),hi=vec3(1.25,.92,.58);vec3 q=mix(lo,mi,smoothstep(.12,.55,c));q=mix(q,hi,smoothstep(.5,.95,c));k=vec4(q*(.34+.62*c*c)*f*exp(-length(w)*fog)*smoothstep(1.,.93,length(a)),smoothstep(0.,1.,maxs*1.4/max(s,1e-4)));' +
      'big=smoothstep(9.,20.,s)*(1.-haze);float h=fract(sin(dot(a,vec3(127.1,311.7,74.7)))*43758.5);g=vec4(h*6.283,.25+.75*fract(h*57.),fract(h*131.),fract(h*17.)*6.283);}',
      'in vec4 k;in float big;flat in vec4 g;out vec4 o;uniform float a;void main(){vec2 q=gl_PointCoord*2.-1.;float r=dot(q,q);if(r>1.)discard;vec3 c=k.rgb*(exp(-r*4.)*.55+exp(-r*26.)*.9);' +
      'if(big>0.){vec2 u=mat2(cos(g.x),sin(g.x),-sin(g.x),cos(g.x))*q;u.y/=g.y;float R=length(u);float w=smoothstep(1.,.55,length(q));float an=atan(u.y,u.x);float sp=.35+.65*pow(.5+.5*cos(2.*an+log(R+.03)*(g.z>.5?5.:-5.)+g.w),1.7);vec3 b=vec3(.55,.7,1.)*exp(-R*4.2)*sp*(g.z<.22?0.:1.7)+vec3(1.,.75,.48)*exp(-R*(g.z<.22?6.:13.))*1.9;c=mix(c,b*w*(g.z*7.>5.2?1.:g.z<.05?.9:.0),big);}o=vec4(c*k.a*a,0.);}'],
    /* universes as soap bubbles: thin-film colours on ray-traced spheres */
    bubble: ['layout(location=0) in vec4 a;layout(location=1) in vec4 c;out vec2 q;flat out vec4 S,C;flat out float fd;uniform mat3 rc;uniform vec3 pos;uniform vec2 asp;' +
      'void main(){q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vec3 w=(a.xyz-pos)*rc;S=vec4(w,a.w);C=c;float d=length(w),R=a.w;fd=smoothstep(.05,1.1,(d-R)/R);if(d<R*1.02||w.z>R){gl_Position=vec4(2.,2.,2.,1.);return;}vec3 n=w/d;float h=sqrt(d*d-R*R)*R/d,dd=(d*d-R*R)/d;vec3 x=normalize(cross(n,vec3(0.,1.,.001))),y=cross(x,n);vec3 v=n*dd+(x*q.x+y*q.y)*h*1.06;q*=1.06;gl_Position=vec4(v.x/(' + T + '*asp.x),v.y/(' + T + '*asp.y),0.,-v.z);}',
      NOISE + 'in vec2 q;flat in vec4 S,C;flat in float fd;out vec4 o;uniform mat3 rc;uniform vec2 asp,view;uniform float a,t,pw;' +
      'vec3 film(float c,float d){vec3 l=vec3(650.,532.,450.);vec3 f=sin(6.2832*1.33*d*c/l);f*=f;return mix(vec3(dot(f,vec3(.33))),f,.62)*vec3(1.05,.88,1.12);}' +
      'void main(){vec2 s=(gl_FragCoord.xy/view*2.-1.)*asp;vec3 rd=normalize(vec3(s*' + T + ',-1.));float b=dot(S.xyz,rd);vec3 e=S.xyz-rd*b;float d=length(e),R=S.w,w=pw*b;float cv=clamp((R-d)/w+.5,0.,1.);if(cv<=0.)discard;d=min(d,R*.9999);float h=sqrt(R*R-d*d);vec3 n=(rd*(b-h)-S.xyz)/R,m=(rd*(b+h)-S.xyz)/R;vec3 N=rc*n,M=rc*m;float mu=h/R;' +
      'float sm=smoothstep(3.,40.,R/w);vec3 z=N*1.6+C.w*20.;float fl=fbm(z+vec3(0.,t*.05,0.)+1.6*fbm(z*1.1-t*.03));float th=mix(330.,250.+620.*fl+130.*N.z,sm);float th2=250.+620.*fbm(M*1.6+C.w*20.+vec3(t*.04,0.,0.))+130.*M.z;' +
      'float F=.05+.95*pow(1.-mu,3.4);float ct=sqrt(1.-(1.-mu*mu)/1.77);vec3 c=film(ct,th)*F*1.15+film(ct,th2)*F*.4;vec3 r1=reflect(rc*rd,N);float sky=pow(max(0.,dot(r1,normalize(vec3(.4,-.5,.75)))),38.)*2.4+pow(max(0.,dot(r1,normalize(vec3(-.7,-.2,.3)))),12.)*.35;vec3 r2=reflect(rc*rd,-M);sky+=pow(max(0.,dot(r2,normalize(vec3(.4,-.5,.75)))),50.)*.9;c+=vec3(1.,.95,.9)*sky*(.3+film(ct,th))*.7;' +
      /* the cosmos inside: filaments between the two walls */
      'vec3 I=vec3(0.);if(sm>0.){for(float i=1.;i<4.;i++){vec3 u=mix(N,M,i*.25);float r=length(u);float f1=abs(fbm(u*3.1+C.w*31.)-.47),f2=abs(fbm(u*3.1+C.w*31.+9.)-.47);float fil=exp(-(f1+f2)*26.);I+=(C.rgb*fil*.62+mix(C.rgb,vec3(1.,.9,.75),.6)*pow(fil,4.)*.8)*(1.-r*r)*.62;}}I+=C.rgb*mu*mix(.22,.05,sm);' +
      'o=vec4((c*mix(vec3(1.),C.rgb*1.4,.35)+I)*a*cv*fd*mix(.45,1.,exp(-max(0.,b-6.)*.012)),.0);}'],
    down: [FULL, 'in vec2 p;out vec4 o;uniform sampler2D s;uniform vec2 px;uniform float first;vec3 S(vec2 u){vec3 c=min(textureLod(s,u,0.).rgb,vec3(24.));return c;}void main(){vec2 u=gl_FragCoord.xy*px;vec2 d=px*.5;vec3 c=S(u)*4.+S(u-d)+S(u+d)+S(u+vec2(d.x,-d.y))+S(u-vec2(d.x,-d.y));c/=8.;if(first>0.){float l=max(c.r,max(c.g,c.b));c*=smoothstep(.35,1.7,l);}o=vec4(c,1.);}'],
    up: [FULL, 'in vec2 p;out vec4 o;uniform sampler2D s;uniform vec2 px,d;void main(){vec2 u=gl_FragCoord.xy*px;vec3 c=textureLod(s,u+vec2(-d.x*2.,0.),0.).rgb+textureLod(s,u+vec2(d.x*2.,0.),0.).rgb+textureLod(s,u+vec2(0.,d.y*2.),0.).rgb+textureLod(s,u-vec2(0.,d.y*2.),0.).rgb+2.*(textureLod(s,u+d,0.).rgb+textureLod(s,u-d,0.).rgb+textureLod(s,u+vec2(d.x,-d.y),0.).rgb+textureLod(s,u-vec2(d.x,-d.y),0.).rgb);o=vec4(c/12.,1.);}'],
    post: [FULL, 'in vec2 p;out vec4 o;uniform sampler2D s,b;uniform vec2 view;uniform float fx,warp,t,bl;void main(){vec2 u=gl_FragCoord.xy/view;vec2 d=u-.5;float r2=dot(d,d);vec3 c;float k=warp*fx*r2;if(k>.0004){c=vec3(0.);vec3 w=vec3(0.);for(float i=0.;i<7.;i++){float f=i/6.;vec3 m=vec3(smoothstep(.7,0.,f),1.-abs(f*2.-1.),smoothstep(.3,1.,f))+.08;c+=textureLod(s,.5+d*(1.-k*(f-.35)),0.).rgb*m;w+=m;}c/=w;}else c=textureLod(s,u,0.).rgb;' +
      'c+=textureLod(b,u,0.).rgb*bl*fx;c*=mix(1.,1.-1.05*r2,fx);c=1.-exp(-max(c,0.));float g=fract(sin(dot(gl_FragCoord.xy+fract(t)*91.,vec2(12.9898,78.233)))*43758.5453);c+=(g-.5)*(.022*fx+.004);o=vec4(c,1.);}']
  };

  /* ---- The way in: scrolling up from the top of the page (js/inner.js) ------- */
  /* Invented lines for the rain of code. Nothing here is, or may be, taken from
     the site itself: tests/inner.spec.mjs compares them with every file. */
  var CODE = [
    'const secret = "nice try";', 'while (curious) { fall(deeper); }', 'if (you.canReadThis) you.fall(tooSlowly);',
    'universe.on("bang", () => time.start());', 'let coffee = Infinity; // still not enough', 'return reality.map(dream => dream.come(true));',
    'await sleep(8 * HOURS); // TODO: never', 'function gravity(you) { return down; }', '// itt nincs semmi latnivalo xd',
    'try { understand(everything); } catch { smile(); }', 'const pi = 3.14159265358979; // eleg lesz', 'for (const star of sky) star.twinkle();',
    'if (rabbitHole.depth > 9000) wave("hello");', 'git commit -m "it works, do not ask why"', 'let there = "light";',
    'export default wonder;', 'photons.forEach(p => p.hit(yourEyes));', 'const answer = 42;',
    'switch (mood) { case "night": ship(it); }', 'debug(life, { verbose: false });', 'new Universe({ seed: "you" }).run();',
    'assert(cat.isAlive() !== cat.isAlive());', 'mind.blow({ radius: "all of it" });', '/* a forraskod masik kastelyban van */',
    'electron.where(); // probably', 'delete doubts[0];', 'import { magic } from "elsewhere";', 'do { zoom(in_); } while (true);',
    'const up = -down; // relativity', 'space.time.fold(here, now);', 'print("hello, tiny world")', 'sudo make me smaller'
  ];
  var INNER = {
    /* lines of text in space; near the end their letters turn into bits */
    lines: ['layout(location=0) in vec4 a;layout(location=1) in vec4 b;out vec2 uv;flat out vec3 k;uniform vec2 asp;uniform float go,roll;' +
      'void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1);float z=mod(a.z-go,26.);vec3 w;vec2 e=(q-.5)*vec2(b.y,b.y/28.);if(b.z<.5)w=vec3(a.xy+e,-z);else w=vec3(a.x,a.y+e.y,-z+e.x*(a.x<0.?-1.:1.));' +
      'float c=cos(roll),s=sin(roll);w.xy=mat2(c,s,-s,c)*w.xy;uv=vec2(q.x,(b.x+1.-q.y)/32.);k=vec3(smoothstep(.5,1.8,z)*exp(-z*.13)*smoothstep(26.,20.,z),b.w,b.x);gl_Position=w.z<-.05?vec4(w.x/(' + T + '*asp.x),w.y/(' + T + '*asp.y),0.,-w.z):vec4(2.,2.,2.,1.);}',
      'in vec2 uv;flat in vec3 k;out vec4 o;uniform sampler2D txt;uniform float a,t,bits;float h(vec2 q){return fract(sin(dot(q,vec2(12.9898,78.233)))*43758.5453);}' +
      'void main(){float c=floor(uv.x*56.);float f=step(h(vec2(c,k.z+k.y*9.)),bits*1.02);vec2 u=vec2(uv.x*.5+.5*f,uv.y);vec4 s=texture(txt,u);float fl=f>0.?.35+.9*step(.5,h(vec2(c+k.y*40.,floor(t*7.+k.y*9.)))):1.;vec3 q=s.rgb*fl*(1.+bits);float hot=smoothstep(.02,0.,abs(fract(k.y+t*.13)-uv.x));o=vec4((q*1.5+q*hot*4.)*k.x*a,0.);}'],
    /* metal layers of a chip, each three times finer than the one above it */
    chip: [FULL, NOISE + 'in vec2 p;out vec4 o;uniform mat3 rc;uniform vec3 pos;uniform float a,t,pw,k0,city;' +
      'void main(){vec3 rd=rc*normalize(vec3(p*' + T + ',-1.));vec3 L=vec3(0.);float tr=1.;if(rd.z<-.02){for(float i=0.;i<7.;i++){float k=k0+i,h=pow(3.,-k),P=h*.62;if(h>pos.z*1.02)continue;float near=smoothstep(.02,.45,(pos.z-h)/pos.z);bool ax=mod(k,2.)>.5;' +
      'for(float j=0.;j<3.;j++){float z=h*(1.-.09*j),d=(z-pos.z)/rd.z;vec2 g=pos.xy+rd.xy*d;if(ax)g=g.yx;float u=g.x/P,id=floor(u),x=abs(fract(u)-.5);float v=g.y/P*.21+h1(vec2(id,k))*9.;float cell=floor(v),r=h1(vec2(id*1.7+k*13.,cell));float w=d*pw/P/max(-rd.z,.25);' +
      'float W=.17+.13*h1(vec2(id,k+3.));float on=step(.26,r);float en=min(fract(v),1.-fract(v))/.21;float m=smoothstep(W+w,W-w,x)*on*smoothstep(0.,w+.02,en-.12);float pad=smoothstep(.36+w,.36-w,max(x,abs(en-.4)))*on*step(.8,h1(vec2(cell,id+k)));m=max(m,pad);' +
      'float avg=smoothstep(.25,.9,w);m=mix(m,.33,avg);float edge=smoothstep(.10,.0,W-x)*(1.-avg);vec3 c=ax?vec3(.95,.52,.27):vec3(.42,.52,.72);c=mix(c,vec3(1.,.74,.42),pad*.8);float sh=j<.5?.13+.55*edge+.10*n3(vec3(g/P*2.,k)):.045;' +
      'float ph=fract(g.y/P*.045*(r>.6?1.:-1.)-t*(.10+.25*r)+r*7.);float pu=exp(-ph*26.)*step(.45,h1(vec2(id,k*5.)));vec3 e=(r>.5?vec3(1.,.55,.2):vec3(.55,.75,1.))*pu*3.2*(j<.5?1.:.4);e+=vec3(1.,.6,.25)*step(.86,h1(vec2(cell*3.+floor(en*3.),id)))*city*.9;e=mix(e,vec3(1.,.58,.26)*(.10+.12*city),avg);' +
      'float fog=exp(-(d/pos.z-1.)*.55);m*=near;L+=tr*m*(c*sh+e)*fog*pow(.88,i);tr*=1.-m*.96;if(tr<.02)break;}if(tr<.02)break;}L+=tr*vec3(.10,.045,.02);}else L=vec3(.01);o=vec4(L*1.35,1.)*a;}'],
    /* atoms and the bonds between them, as shaded discs and strips with depth */
    atom: ['layout(location=0) in vec4 a;layout(location=1) in vec4 b;out vec2 q;flat out vec4 S;flat out vec3 K;out vec3 V;uniform mat3 rc;uniform vec3 pos;uniform vec2 asp;uniform float bond,t;' +
      'vec3 jig(vec3 w){return w+.016*sin(t*vec3(5.1,6.3,4.7)+w.zxy*17.);}void main(){q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vec3 w=(jig(a.xyz)-pos)*rc;float keep=dot(a.xyz,a.xyz)<.001?1.:0.;float sm=max(keep,smoothstep(.35,1.3,length(w)));K=vec3(keep,length(w),a.w);' +
      'if(bond<.5){float R=.235*sm;S=vec4(w,R);V=w+vec3(q*R*1.25,0.);}else{vec3 e=(jig(b.xyz)-pos)*rc;vec3 c=(w+e)*.5;float s2=smoothstep(.35,1.3,length(c));float R=.055*s2;vec3 y=normalize(cross(e-w,c));S=vec4(y,R);V=mix(w,e,q.x*.5+.5)+y*q.y*R;}' +
      'gl_Position=V.z<-.02?vec4(V.x/(' + T + '*asp.x),V.y/(' + T + '*asp.y),0.,-V.z):vec4(2.,2.,2.,1.);if(sm<.01)gl_Position=vec4(2.,2.,2.,1.);}',
      'in vec2 q;flat in vec4 S;flat in vec3 K;in vec3 V;out vec4 o;uniform float bond,a,t,glow;void main(){vec3 n;float z=V.z;if(bond<.5){vec3 rd=normalize(V);float b=dot(S.xyz,rd);float d2=dot(S.xyz,S.xyz)-b*b;if(d2>S.w*S.w)discard;vec3 h=rd*(b-sqrt(S.w*S.w-d2));n=(h-S.xyz)/S.w;z=h.z;}else{n=normalize(S.xyz*q.y+vec3(0.,0.,1.)*sqrt(max(0.,1.-q.y*q.y)));}' +
      'vec3 l=normalize(vec3(.5,.7,.6)),v=normalize(-V);float df=max(0.,dot(n,l)),fr=pow(1.-max(0.,dot(n,v)),3.),sp=pow(max(0.,dot(n,normalize(l+v))),60.);vec3 c=bond<.5?vec3(.20,.34,.62):vec3(.30,.33,.40);c=c*(.06+.85*df)+vec3(.35,.6,1.)*fr*.55+sp*1.2;c+=vec3(1.,.45,.15)*max(0.,dot(n,-normalize(vec3(.2,.8,.1))))*.16;' +
      'if(K.x>.5&&bond<.5)c=vec3(1.,.5,.18)*(.5+1.5*max(0.,dot(n,v)))*(1.2+.3*sin(t*3.))+sp;c*=mix(exp(-K.y*.21),1.,K.x*.6);gl_FragDepth=clamp(1.-.05/max(-z,.05),0.,1.);o=vec4(c,1.)*a;}'],
    /* where the electrons probably are, and the nucleus in the middle */
    orbital: [FULL, NOISE + 'in vec2 p;out vec4 o;uniform mat3 rc;uniform vec3 pos;uniform float a,t,pw;' +
      'void main(){vec3 rd=rc*normalize(vec3(p*' + T + ',-1.));float b=-dot(pos,rd),d2=max(0.,dot(pos,pos)-b*b),R=5.;vec3 L=vec3(0.);if(d2<R*R){float h=sqrt(R*R-d2),t0=max(0.,b-h),t1=b+h,n=30.,j=h1(gl_FragCoord.xy);' +
      'for(float i=0.;i<n;i++){float f=(i+j)/n,s=f*2.-1.;float tt=mix(t0,t1,f),dt=(t1-t0)/n;if(b>0.){float q=s*abs(s);float A=s<0.?b-t0:t1-b;tt=b+q*A;dt=2.*abs(s)*A*2./n;}vec3 q=pos+rd*tt;float r=length(q)+1e-4;float e=exp(-r*.92);' +
      'float x1=(3.*q.z*q.z-r*r)*.55,x2=q.x*q.y*1.9,x3=(q.x*q.x-q.y*q.y)*.95,x4=q.z*1.1;float ps=(x1*cos(t*.55)+x2*sin(t*.41)+x3*cos(t*.33+1.)+x4*.5*sin(t*.7))*e;float g=ps*ps;vec3 u=q;float dots=n3(u*34.+t*.6);dots=pow(dots,5.)*7.+.28;' +
      'vec3 c=ps>0.?vec3(1.,.46,.17):vec3(.22,.48,1.);L+=c*g*dots*dt*1.35;L+=vec3(.6,.4,.9)*exp(-r*2.6)*.10*dt;}}float dn=sqrt(d2);float D=length(pos);if(b>0.){float w=.0032;L+=vec3(1.,.72,.45)*(w*w*8./(d2+w*w*.35))*.35+vec3(1.,.8,.6)*exp(-dn/(.02*D+.004))*.8;}o=vec4(L,0.)*a;}'],
    /* space itself, boiling at the smallest scale there is */
    froth: [FULL, NOISE + 'in vec2 p;out vec4 o;uniform float a,t,z,pw;vec2 h2(vec2 q){return fract(sin(vec2(dot(q,vec2(127.1,311.7)),dot(q,vec2(269.5,183.3))))*43758.5453);}' +
      'vec3 film(float d){vec3 f=sin(6.2832*d/vec3(650.,532.,450.));f*=f;return mix(vec3(dot(f,vec3(.33))),f,.75);}' +
      'void main(){vec3 L=vec3(0.);float A=h1(vec2(3.,7.))*6.;for(float i=0.;i<5.;i++){float f=fract(z*.5+i/5.),s=exp((1.-f)*4.6)*.75;float an=i*2.1+z*.25;vec2 q=mat2(cos(an),sin(an),-sin(an),cos(an))*p*s+i*17.3;q+=.22*vec2(n3(vec3(q*1.3,t*.7+i)),n3(vec3(q*1.3+9.,t*.7+i)));vec2 c=floor(q),e=fract(q);float d1=9.,d2=9.;vec2 id=c,dv=e;' +
      'for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),r=h2(c+g);r=.5+.42*sin(t*(1.1+r.yx)+6.2832*r);vec2 v=g+r-e;float d=dot(v,v);if(d<d1){d2=d1;d1=d;id=c+g;dv=v;}else if(d<d2)d2=d;}' +
      'float w=sqrt(d2)-sqrt(d1);float r=sqrt(d1);float wall=exp(-w*13.)*1.1+exp(-w*60.)*1.3;float hh=h1(id+i);vec3 fi=film(260.+520.*n3(vec3(q*.9,t*.25+i))+260.*r+hh*200.);float hi=exp(-dot(dv+vec2(.16,-.2),dv+vec2(.16,-.2))*70.);float W=smoothstep(0.,.3,f)*smoothstep(1.,.62,f);L+=(fi*wall+fi*r*r*.35+hi*.8*step(.3,hh))*W*.62;}' +
      'o=vec4(L*vec3(1.05,.86,1.1)*mix(1.25,.7,min(1.,dot(p,p)))*a,a);}']
  };

  /* ---- Debrecen as it is right now ----------------------------------------------- */
  /* how high the Sun stands over the city, in degrees */
  function sunHeight(now) {
    var D = Math.PI / 180, n = now / 864e5 - 10957.5, g = (357.528 + 0.9856003 * n) * D, l = (280.46 + 0.9856474 * n + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * D, e = 23.439 * D;
    var ra = Math.atan2(Math.cos(e) * Math.sin(l), Math.cos(l)), de = Math.asin(Math.sin(e) * Math.sin(l)), h = (280.46061837 + 360.98564736629 * n + 21.63) * D - ra, la = 47.53 * D;
    return Math.asin(Math.sin(la) * Math.sin(de) + Math.cos(la) * Math.cos(de) * Math.cos(h)) / D;
  }
  function season(now) {
    var d = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Budapest', month: 'numeric', day: 'numeric' }).formatToParts(now), v = {};
    d.forEach(function (q) { v[q.type] = +q.value; });
    var feast = v.month === 8 && v.day === 20, h = sunHeight(now);
    /* on the evening of the national day it is evening all day, so nobody misses the fireworks */
    return { light: feast || h < -5 ? 'k' : h > 7 ? 'd' : 's', snow: v.month === 12, fireworks: feast };
  }

  window.raCosmos = function (canvas, opts) {
    /* without a graphics card this would stutter: such visitors keep the plain footer */
    var gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true });
    if (!gl || !('DecompressionStream' in window) || !window.createImageBitmap) return null;
    if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) return null;
    gl.getExtension('OES_texture_float_linear');

    /* ---- Programs: compiled together, checked when first used ---------------- */
    var progs = {}, failed = false;
    var SRC = opts && opts.inner ? Object.assign({}, GLSL, INNER) : GLSL;
    Object.keys(SRC).forEach(function (k) {
      var pr = gl.createProgram(), sh = SRC[k].map(function (src, i) {
        var s = gl.createShader(i ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER);
        gl.shaderSource(s, HEAD + src); gl.compileShader(s); gl.attachShader(pr, s); return s;
      });
      if (k === 'still') gl.bindAttribLocation(pr, 0, 'a');
      gl.linkProgram(pr);
      progs[k] = { p: pr, sh: sh, u: null };
    });
    var cur = null, unit = 0;
    function use(k) {
      cur = progs[k]; unit = 0;
      gl.useProgram(cur.p);
      if (cur.u) return;
      cur.u = {};
      if (!gl.getProgramParameter(cur.p, gl.LINK_STATUS)) {
        failed = true;
        if (!gl.isContextLost()) throw new Error('cosmos ' + k + ': ' + cur.sh.map(function (s) { return gl.getShaderInfoLog(s); }).join(' ') + gl.getProgramInfoLog(cur.p));
      }
      for (var i = 0, n = gl.getProgramParameter(cur.p, gl.ACTIVE_UNIFORMS) || 0; i < n; i++) {
        var q = gl.getActiveUniform(cur.p, i), nm = q.name.replace(/\[0\]$/, '');
        cur.u[nm] = { l: gl.getUniformLocation(cur.p, q.name), t: q.type };
      }
    }
    function set(vals) {
      for (var k in vals) {
        var u = cur.u[k], v = vals[k];
        if (!u) continue;
        if (u.t === gl.SAMPLER_2D) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, v); gl.uniform1i(u.l, unit++); }
        else if (u.t === gl.FLOAT_MAT3) gl.uniformMatrix3fv(u.l, false, flat(v));
        else if (u.t === gl.FLOAT) gl.uniform1f(u.l, v);
        else if (u.t === gl.FLOAT_VEC2) gl.uniform2fv(u.l, v);
        else if (u.t === gl.FLOAT_VEC3) gl.uniform3fv(u.l, v);
        else gl.uniform4fv(u.l, v);
      }
    }
    var none = gl.createVertexArray();
    function full() { gl.bindVertexArray(none); gl.drawArrays(gl.TRIANGLES, 0, 3); }

    /* ---- Textures and buffers ------------------------------------------------ */
    function tex(min, wrap) {
      var x = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, x);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, min === gl.NEAREST ? min : gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap || gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap || gl.CLAMP_TO_EDGE);
      return x;
    }
    function buffer(data, attrs, stride, div) {
      var v = gl.createVertexArray(), b = gl.createBuffer();
      gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      attrs.forEach(function (q, i) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, q[0], q[1], q[2], stride, q[3]); if (div) gl.vertexAttribDivisor(i, 1); });
      gl.bindVertexArray(null);
      return v;
    }
    var noise = tex(gl.LINEAR, gl.REPEAT);
    (function () {
      var r = random(9), a = new Uint8Array(65536), o = new Uint8Array(65536 * 4), x, y;
      for (x = 0; x < 65536; x++) a[x] = r() * 256;
      for (y = 0; y < 256; y++) for (x = 0; x < 256; x++) { var i = y * 256 + x; o[i * 4] = a[i]; o[i * 4 + 1] = a[((y - 239) & 255) * 256 + ((x - 37) & 255)]; o[i * 4 + 3] = 255; }
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, o);
    })();
    var page = tex(gl.LINEAR_MIPMAP_LINEAR);
    var GN = 320, grid = gl.createVertexArray();
    (function () {
      var v = new Float32Array((GN + 1) * (GN + 1) * 2), f = new Uint32Array(GN * GN * 6), i = 0, x, y;
      for (y = 0; y <= GN; y++) for (x = 0; x <= GN; x++) { v[i++] = x / GN; v[i++] = y / GN; }
      for (i = 0, y = 0; y < GN; y++) for (x = 0; x < GN; x++) { var q = y * (GN + 1) + x; f[i++] = q; f[i++] = q + 1; f[i++] = q + GN + 1; f[i++] = q + 1; f[i++] = q + GN + 2; f[i++] = q + GN + 1; }
      gl.bindVertexArray(grid);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, f, gl.STATIC_DRAW);
      gl.bindVertexArray(null);
    })();
    var TONES = [[0.62, 0.74, 1], [0.8, 0.88, 1], [1, 0.97, 0.92], [1, 0.84, 0.62], [1, 0.66, 0.4]];
    function starfield(n, seed, place) {
      var r = random(seed), o = new Float32Array(n * 8);
      for (var i = 0; i < n; i++) {
        var p = place(r), c = TONES[Math.floor(r() * 5)], m = p[4] == null ? 0.25 + Math.pow(r(), 5) * 2.2 : p[4];
        o.set([p[0], p[1], p[2], p[3], c[0] * m, c[1] * m, c[2] * m, 1], i * 8);
      }
      return { v: buffer(o, [[4, gl.FLOAT, false, 0], [4, gl.FLOAT, false, 16]], 32), n: n };
    }
    function dir(r) { var z = r() * 2 - 1, a = r() * 6.2832, q = Math.sqrt(1 - z * z); return [q * Math.cos(a), q * Math.sin(a), z]; }
    var sky = starfield(5200, 77, function (r) { var d = dir(r); if (r() < 0.55) { d[2] *= 0.22; d = norm(d); } var b = Math.pow(r(), 9); return [d[0], d[1], d[2], b * 1.6, 0.16 + 0.5 * r() * r() + b * 2.4]; });
    var ember = starfield(1, 1, function () { return [0, 0, 0, 0, 1]; });
    var SPAN = 9; /* e-folds of distance the passing stars cover */
    var pass = starfield(15000, 12, function (r) { var d = mul(dir(r), Math.pow(r(), 0.4)); return [d[0], d[1], d[2], Math.pow(r(), 6) * 1.6, 0.35 + Math.pow(r(), 6) * 2]; });

    /* ---- The camera of every scene ------------------------------------------- */
    var DEG = Math.PI / 180, LA = 47.53 * DEG, LO = 21.63 * DEG;
    var home = [Math.cos(LA) * Math.cos(LO), Math.cos(LA) * Math.sin(LO), Math.sin(LA)];
    var east = [-Math.sin(LO), Math.cos(LO), 0], north = cross(home, east);
    /* a little after sunset in Debrecen */
    var sun = norm(add(add(mul(east, -1), home, -0.13), north, -0.22)), AU = 400;
    var ecl = norm(sub([0, 0.39, 0.92], mul(sun, dot([0, 0.39, 0.92], sun))));
    var side = cross(ecl, sun);
    function spaceCam(u) { /* u 0..1: from low orbit to beyond Neptune */
      var D = 1 + 0.10 * Math.exp(u * Math.log(5600 / 0.10));
      var w = smooth(0.16, 0.5, u), n = norm(add(mul(home, 1 - w), norm(add(add(mul(sun, -1), ecl, 0.10 * (1 - smooth(0.5, 0.7, u))), side, 0.12)), w * 1.0001));
      n = norm(add(n, ecl, 0.85 * smooth(0.85, 1, u)));
      var pos = mul(n, D), target = mul(sun, AU * smooth(0.52, 0.86, u));
      var f = norm(sub(target, pos));
      var tilt = smooth(-0.02, 0.1, u) * (1 - smooth(0.13, 0.36, u));
      f = norm(add(f, norm(add(mul(east, -1), north, 0.25)), tilt * 0.86));
      f = norm(add(f, sun, 0.16 * smooth(0.3, 0.42, u) * (1 - smooth(0.5, 0.7, u))));
      return { pos: pos, r: look(f, norm(mixv(mixv(north, home, tilt), ecl, smooth(0.2, 0.5, u)))), D: D };
    }
    function at(u, off) { /* a planet the camera will pass closely */
      var c = spaceCam(u); return add(c.pos, add(mul(c.r[0], off[0]), mul(c.r[1], off[1])));
    }
    function orbit(r, ph) { return add(mul(sun, AU), add(mul(side, Math.cos(ph)), cross(ecl, side), Math.sin(ph) * -1), r); }
    var EARTHP = Math.PI / 2;
    function phaseOf(p) { var h = sub(p, mul(sun, AU)); return Math.atan2(-dot(h, cross(ecl, side)), dot(h, side)); }
    function near(r, u0, off) { /* where the path crosses the orbit of radius r */
      var u = u0; for (; u < 0.98; u += 0.002) if (len(sub(spaceCam(u).pos, mul(sun, AU))) > r) break;
      return at(u, off);
    }
    var bodies = [[0, 0, 0, 22], [0, 0, 0, 1], at(0.335, [1.05, 0.32]).concat(0.273), orbit(118, 0.6).concat(1.6), orbit(214, 2.6).concat(2.6),
      near(590, 0.5, [16, 0]).concat(2.2), orbit(2560, 5.2).concat(9), near(1010, 0.5, [-40, 3]).concat(11.2), near(1500, 0.5, [52, -9]).concat(9.4), orbit(2050, 0.4).concat(6.5), orbit(2560, 2.9).concat(6.5)];
    bodies[6] = orbit(590, 9).concat(0.001);

    function orbitCam(az, el, D, target) { var p = [Math.cos(az) * Math.cos(el) * D, Math.sin(az) * Math.cos(el) * D, Math.sin(el) * D]; return { pos: add(p, target), r: look(mul(p, -1), [0, 0, 1]), D: D }; }
    var SUNG = [0.5 * Math.cos(2.5), 0.5 * Math.sin(2.5), 0.004];
    function galaxyCam(u) {
      var D = 0.004 * Math.exp(u * Math.log(620)), w = smooth(0.42, 0.95, u);
      var c = orbitCam(2.25 + u * 1.25, mix(0.12, 0.98, smooth(0.22, 0.95, u)), D, mixv(SUNG, [0, 0, 0], w));
      return c;
    }
    function webCam(u) { return orbitCam(0.5 + u * 1.5, 0.35 + 0.25 * Math.sin(u * 3), 0.010 * Math.exp(u * Math.log(210)), [0, 0, 0]); }
    function multiCam(u) { return orbitCam(2.0 + u * 1.1, 0.6 - u * 0.25, 2.1 * Math.exp(u * Math.log(260)), [0, 0, 0]); }

    var HUE = [[1, 0.62, 0.36], [0.42, 0.62, 1], [0.78, 0.45, 1], [0.35, 0.9, 0.75], [1, 0.8, 0.42], [1, 0.4, 0.52]];
    var multi = (function () {
      var r = random(41), all = [[0, 0, 0, 1.02]], cols = [[1, 0.72, 0.5, 0.31]], tries = 0;
      while (all.length < 330 && tries++ < 60000) {
        var k = all.length < 12 ? 3.4 + r() * 4 : Math.exp(1.0 + r() * 3.6), d = mul(dir(r), k), s = Math.min(k * 0.42, 0.35 + Math.pow(r(), 2.2) * 3.4) * (k > 14 ? 1.25 : 1);
        if (all.some(function (o) { return len(sub(o, d)) < o[3] + s + 0.05; })) continue;
        all.push(d.concat(s)); cols.push(HUE[Math.floor(r() * 6)].concat(r()));
      }
      var o = new Float32Array(all.length * 8);
      all.forEach(function (b, i) { o.set(b, i * 8); o.set(cols[i], i * 8 + 4); });
      return { v: buffer(o, [[4, gl.FLOAT, false, 0], [4, gl.FLOAT, false, 16]], 32, 1), n: all.length };
    })();
    var foam = starfield(9000, 5, function (r) { var k = 26 * Math.pow(r(), 0.4) + 18 * r(), d = mul(dir(r), k); return [d[0], d[1], d[2], r(), 0.5 + r() * 1.6]; });

    /* Every scene keeps the sky of the one before: frames are chained by rotation */
    var chain = {};
    function link() {
      var a = spaceCam(0.97).r; chain.space = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
      chain.galaxy = times(a, transpose(galaxyCam(0.0).r));
      chain.web = times(times(chain.galaxy, galaxyCam(1).r), transpose(webCam(0).r));
      chain.multi = times(times(chain.web, webCam(1).r), transpose(multiCam(0).r));
    }
    link();

    /* ---- Loading -------------------------------------------------------------- */
    var stills = [], deps = [], meta = null, web = null, img = {}, dust = null, got = {}, dead = false, onload = function () {};
    var now = season(new Date()), DAY = now.light === 'd' ? 1 : 0, DUSK = now.light === 's' ? 1 : 0;
    var ORDER = ['journey', 'k0', 'k1', 'k2', 'k3', 'k4', 'k5', 'k6', 'k7', 'k8', 'k9', 'k10', 'nc', 'day', 'europe', 'moon', 'galaxy'];
    function get(name, ext) { return fetch(BASE + name + ext + '?v=' + V).then(function (r) { if (!r.ok) throw new Error(name + ' ' + r.status); return r; }); }
    function picture(name) {
      return get(name.replace(/^k(?=\d)/, now.light), '.webp').then(function (r) { return r.blob(); })
        .then(function (b) { return createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); })
        .then(function (b) {
          var x = tex(gl.LINEAR_MIPMAP_LINEAR), k = /^k(\d+)$/.exec(name);
          if (name === 'day') gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
          if (name === 'nc') gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
          gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, b); gl.generateMipmap(gl.TEXTURE_2D);
          if (k) stills[+k[1]] = x; else img[name] = x;
          if (name === 'galaxy') galaxyStars(b);
          if (b.close) b.close();
        });
    }
    function journey() {
      return get('journey', '.bin').then(function (r) { return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); }).then(function (a) {
        var hl = new DataView(a).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(a, 4, hl))), n = h.n, o = 4 + hl;
        h.k.forEach(function (k, i) {
          var b = new Uint8Array(a, o, n * n * 2), q = new Int32Array(n * n), f = new Float32Array(n * n); o += n * n * 2;
          for (var j = 0; j < n * n; j++) {
            var z = b[j] | (b[j + n * n] << 8), e = z & 1 ? -((z + 1) >> 1) : z >> 1, x = j % n, y = (j - x) / n;
            q[j] = e + (x && y ? q[j - 1] + q[j - n] - q[j - n - 1] : x ? q[j - 1] : y ? q[j - n] : 0);
            f[j] = q[j] / 4095;
          }
          deps[i] = tex(gl.NEAREST);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, n, n, 0, gl.RED, gl.FLOAT, f);
          k.r = [k.r.slice(0, 3), k.r.slice(3, 6), k.r.slice(6, 9)];
          var d = sub(k.c, MON); k.x = Math.log(len(d)); k.d = norm(d);
        });
        /* smooth tangents for the flight, over the logarithm of the distance */
        h.k.forEach(function (k, i) {
          var p = h.k[Math.max(0, i - 1)], q = h.k[Math.min(h.k.length - 1, i + 1)], w = 1 / (q.x - p.x);
          k.td = mul(sub(q.d, p.d), w); k.tf = mul(sub(q.r[2], p.r[2]), w); k.tu = mul(sub(q.r[1], p.r[1]), w);
          if (!i) { k.td = k.tf = k.tu = [0, 0, 0]; }
        });
        var X = new Uint16Array(a.slice(o, o + h.p * 6)), C = new Uint8Array(a, o + h.p * 6, h.p), v = new ArrayBuffer(h.p * 8), s = new Uint16Array(v), c = new Uint8Array(v);
        for (var j = 0; j < h.p; j++) { s[j * 4] = X[j] - 32768; s[j * 4 + 1] = X[j + h.p] - 32768; s[j * 4 + 2] = X[j + 2 * h.p] - 32768; c[j * 8 + 6] = C[j]; }
        web = { v: buffer(v, [[3, gl.SHORT, true, 0], [1, gl.UNSIGNED_BYTE, true, 6]], 8), n: h.p };
        meta = h;
      });
    }
    /* stars strewn where the map of the galaxy is bright */
    function galaxyStars(b) {
      var c = document.createElement('canvas'); c.width = c.height = 512;
      var g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(b, 0, 0, 512, 512);
      var d = g.getImageData(0, 0, 512, 512).data;
      dust = starfield(26000, 31, function (r) {
        for (var i = 0; i < 60; i++) {
          var x = r(), y = r(), a = (y * 256 | 0) * 512 + (x * 256 | 0), blue = d[a * 4] / 255, old = d[(a + 256) * 4] / 255;
          if (r() < blue * blue * 1.6 + old * old * old) break;
        }
        var R = Math.hypot(x - 0.5, y - 0.5) * 2;
        return [x * 2 - 1, y * 2 - 1, (r() + r() + r() - 1.5) * (0.014 + 0.10 * Math.exp(-R * R * 30)), Math.pow(r(), 8) * 1.5, 0.16 + Math.pow(r(), 7) * 1.9];
      });
    }
    function load() {
      /* three at a time, in the order of the journey */
      var q = ORDER.slice();
      function next() {
        var n = q.shift();
        if (!n || dead) return;
        return (n === 'journey' ? journey() : picture(n)).then(function () { got[n] = true; onload(); return next(); });
      }
      return Promise.all([next(), next(), next(), next()]);
    }
    function has(from, to) { for (var i = from; i < to; i++) if (!got[ORDER[i]]) return false; return true; }

    /* ---- Frame buffers --------------------------------------------------------- */
    var W = 1, H = 1, asp = [1, 1], fb = null, chainB = [], vw = 1, vh = 1, scale = 1, cssW = 1, cssH = 1;
    function target(w, h) {
      var x = tex(gl.LINEAR), f = gl.createFramebuffer();
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, x, 0);
      return { x: x, f: f, w: w, h: h };
    }
    function drop(b) { gl.deleteTexture(b.x); gl.deleteFramebuffer(b.f); if (b.d) gl.deleteRenderbuffer(b.d); }
    function buffers(s) {
      var w = Math.max(2, Math.round(W * s)), h = Math.max(2, Math.round(H * s));
      if (fb && fb.w === w && fb.h === h) return;
      if (fb) { drop(fb); chainB.forEach(drop); }
      fb = target(w, h);
      fb.d = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, fb.d); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, fb.d);
      chainB = [];
      for (var i = 0; i < 6 && Math.min(w, h) > 12; i++) { w = Math.max(2, w >> 1); h = Math.max(2, h >> 1); chainB.push(target(w, h)); }
      vw = fb.w; vh = fb.h;
    }
    function add1() { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); }
    function over() { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); }
    var time = 0;
    function px() { return 2 * T / Math.max(vw, vh); }
    function points(s, o) {
      use('stars'); add1();
      set({ asp: asp, mn: 1.5 * Math.max(1, Math.max(vw, vh) / 1500), maxs: 40, flat_: 1, inf: 0, scale: 1, pos: [0, 0, 0], a: 1, gain: 1 }); set(o);
      gl.bindVertexArray(s.v); gl.drawArrays(gl.POINTS, o.from || 0, o.n || s.n);
    }
    function backdrop(r, a) { if (a > 0.004) points(sky, { rc: r, inf: 1, size: Math.max(1.5, 1.8 * Math.max(vw, vh) / 1400), a: a * 1.5 }); }
    /* the endless field of passing stars; z: e-folds travelled */
    function passing(r, pos, z, a, squash) {
      if (a < 0.004) return;
      for (var i = 0; i < 4; i++) {
        var f = z / SPAN + i * 0.25; f -= Math.floor(f);
        var s = Math.exp((1 - f) * SPAN * 0.6) * 1.6, n = norm(pos);
        points(pass, { rc: r, pos: n, scale: s, from: i * 3750, n: 3750, size: Math.max(vw, vh) * 0.0042 / s * Math.pow(s, 0.45), maxs: 12, a: 1.7 * a * smooth(0, 0.18, f) * smooth(1, 0.8, f), flat_: squash == null ? 1 : squash });
      }
    }

    /* ---- Scenes ---------------------------------------------------------------- */
    function flightX(u) { var x0 = Math.log(start()); return mix(x0, Math.log(7000), u); }
    function start() { var a = W / H, m = SW / SH; return a >= 1 ? Math.min(SW, SH * a) / (2 * T) : (a > m ? SW / a : SH) / (2 * T); }
    function flightCam(x) {
      var k = meta.k, i = 0, n = k.length;
      if (x <= k[0].x) return { pos: add(MON, k[0].d, Math.exp(x)), r: k[0].r, i: 0, f: 0 };
      while (i < n - 2 && k[i + 1].x < x) i++;
      var A = k[i], B = k[i + 1], h = B.x - A.x, f = Math.min(1, (x - A.x) / h), f2 = f * f, f3 = f2 * f;
      function her(a, ta, b, tb) { return add(add(add(mul(a, 2 * f3 - 3 * f2 + 1), ta, (f3 - 2 * f2 + f) * h), b, 3 * f2 - 2 * f3), tb, (f3 - f2) * h); }
      var back = norm(her(A.r[2], A.tf, B.r[2], B.tf)), up = her(A.r[1], A.tu, B.r[1], B.tu);
      return { pos: add(MON, norm(her(A.d, A.td, B.d, B.td)), Math.exp(x)), r: look(mul(back, -1), up), i: i, f: f };
    }
    function still(i, c, a, edge, near) {
      var k = meta.k[i], q = i;
      if (!stills[i]) return;
      use('still');
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); if (edge !== 1) gl.clear(gl.DEPTH_BUFFER_BIT); over();
      set({ img: stills[q], dep: deps[i], rk: k.r, rc: c.r, dc: sub(k.c, c.pos), dm: k.m, near: near, asp: asp, a: a, edge: edge, gain: 1, kc: k.c, snow: now.snow && i > 2 ? 0.92 : 0, lit: DAY ? 1 : DUSK ? 0.6 : 0 });
      gl.bindVertexArray(grid); gl.drawElements(gl.TRIANGLES, GN * GN * 6, gl.UNSIGNED_INT, 0);
      gl.disable(gl.DEPTH_TEST);
    }
    function flight(u, a) {
      var x = flightX(u), c = flightCam(x), d = Math.exp(x);
      var near = 0.05 * Math.max(0.2, 1 / Math.max(meta.k[c.i].m, meta.k[c.i + 1].m));
      still(c.i + 1, c, a, x > meta.k[c.i + 1].x ? 2 : 0, near);
      if (c.f < 0.97) still(c.i, c, 1 - (c.i === 4 ? smooth(0.12, 0.6, c.f) : smooth(0.35, 0.97, c.f)), 1, near * 1.04); /* the nearer still wins where both show the same surface */
      if (d < 60) {
        var A = W / H, m = SW / SH;
        use('screen'); over();
        set({ page: page, rc: c.r, pos: sub(MON, c.pos), asp: asp, fit: A > m ? [1, m / A] : [A / m, 1], a: 1 - smooth(20, 60, d) });
        gl.bindVertexArray(none); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
    }
    /* what is in the air over the city: d metres from the monitor */
    function weather(u, a) {
      var c = flightCam(flightX(u)), d = Math.exp(flightX(u)), i;
      if (now.snow) {
        use('flakes'); add1();
        set({ rc: c.r, asp: asp, t: time, go: Math.log(d) * 1.2, tint: DAY ? [0.75, 0.78, 0.85] : DUSK ? [0.8, 0.62, 0.55] : [0.5, 0.52, 0.62], a: a * smooth(5, 11, d) * (1 - smooth(900, 3000, d)) }); full();
      }
      if (now.fireworks && d > 14) {
        use('spark'); add1(); set({ rc: c.r, pos: c.pos, asp: asp, view: Math.max(vw, vh), a: a * smooth(14, 40, d) * (1 - smooth(3500, 6500, d)) * 2.6 });
        gl.bindVertexArray(none);
        for (i = 0; i < 9; i++) { /* over the square and the Great Church, in metres of the room */
          var L = 4.2, q = time / L + i * 0.377, n = Math.floor(q), r = random(n * 31 + i * 977 + 5);
          set({ t: (q - n) * L, at: [5 + r() * 150, -40 + r() * 230, 25 + r() * 100], look_: [n * 7.3 + i, 34 + r() * 48, r(), r() < 0.35 ? 1 : 0] });
          gl.drawArrays(gl.POINTS, 0, 150 * 14);
        }
      }
    }
    function clouds(u, a) { /* u 0..1: from 2 to 260 km */
      var h = 2.0 * Math.exp(u * Math.log(150)), tilt = 0.12 + 0.5 * smooth(0.45, 1, u);
      use('cloud'); over();
      set({ noise: noise, rc: look([tilt * 0.2, tilt, -1], [0, 1, 0.3]), pos: [0, -h * tilt * 0.75, h], asp: asp, a: a, t: time, far: smooth(0.45, 0.66, u), sky: [DAY, DUSK, DAY ? 0 : DUSK ? 0.35 : 1] });
      full();
    }
    function space(u, a) {
      var c = spaceCam(u), S = sub(mul(sun, AU), c.pos), n = [], i;
      backdrop(c.r, a);
      for (i = 0; i < 11; i++) { var b = i ? sub(bodies[i], c.pos) : S; n.push(b[0], b[1], b[2], bodies[i][3]); }
      /* how much of the Sun shows past the Earth */
      var sd = norm(S), eb = -dot(c.pos, sd), miss = len(add(c.pos, sd, eb)), vis = eb > 0 ? smooth(0.97, 1.05 + 22 / AU * eb, miss) : 1;
      vis = mix(1, vis, Math.min(1, Math.pow(len(S) / (22 * Math.max(eb, 0.01)), 2))); /* a small Earth hides little */
      /* by day the Earth starts out lit over Debrecen; evening falls on the way out */
      var lamp = DAY || DUSK ? norm(mixv(norm(add(add(mul(east, -1), home, DAY ? 0.75 : 0.1), north, -0.3)), sun, smooth(0.12, 0.42, u))) : sun;
      use('space'); over();
      set({ noise: noise, rc: c.r, B: n, sun: lamp, sunp: S, npole: ecl, day: img.day, nc: img.nc, eur: img.europe, moon: img.moon, t: time, asp: asp, a: a, vis: vis,
        orb: smooth(0.6, 0.76, u), pw: px(), ex: mix(0.75, 1, smooth(0.45, 0.8, u)) });
      full();
    }
    function galaxy(u, a, z) {
      var c = galaxyCam(u), wr = times(chain.galaxy, c.r);
      backdrop(wr, a * (1 - smooth(0.2, 0.7, u)));
      passing(wr, apply(chain.galaxy, norm(sub(c.pos, mixv(SUNG, [0, 0, 0], smooth(0.42, 0.95, u))))), z, a * (1 - smooth(0.4, 0.75, u)));
      var g = a * smooth(0.0, 0.3, u);
      if (!img.galaxy) return;
      use('galaxy'); over();
      set({ noise: noise, rc: c.r, pos: c.pos, gal: img.galaxy, asp: asp, a: g, pw: px(), pan: 1 - smooth(0.42, 0.68, u), core: norm(mul(SUNG, -1)), dust: mix(1.6, 1, smooth(0.45, 0.8, u)), ex: 1 }); full();
      points(ember, { rc: c.r, pos: sub(c.pos, SUNG), size: 1e4, maxs: 9 * Math.max(vw, vh) / 1400, gain: 9, a: a * (1 - smooth(0.75, 0.95, u)) });
      if (dust) points(dust, { rc: c.r, pos: c.pos, size: Math.max(vw, vh) * 0.0013, a: g * mix(1.5, 1, smooth(0.6, 0.9, u)) * smooth(0.3, 0.55, u), maxs: 9 });
    }
    function webs(u, a) {
      var c = webCam(u);
      use('web'); add1();
      set({ rc: c.r, pos: c.pos, asp: asp, size: Math.max(vw, vh) * 0.0062, mn: 1.35 * Math.max(1, Math.max(vw, vh) / 1500), maxs: Math.max(vw, vh) * 0.05, fog: mix(1.5, 0.55, smooth(0.5, 0.95, u)), a: a * mix(1.5, 0.8, smooth(0.35, 0.9, u)) });
      gl.bindVertexArray(web.v); gl.drawArrays(gl.POINTS, 0, web.n);
      /* gas between the galaxies */
      set({ size: Math.max(vw, vh) * 0.05, maxs: Math.max(vw, vh) * 0.07, a: a * 0.05 * smooth(0.25, 0.6, u), haze: 1 }); gl.drawArrays(gl.POINTS, 0, web.n >> 2); set({ haze: 0 });
    }
    function bubbles(c, a, n) {
      use('bubble'); add1();
      set({ noise: noise, rc: c.r, pos: c.pos, asp: asp, view: [vw, vh], a: a, t: time, pw: px() });
      gl.bindVertexArray(multi.v); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
    }
    function multiverse(u, a) {
      var c = multiCam(u);
      if (u < 0.35) { /* our own cosmos still shows inside its bubble */
        use('web'); add1();
        set({ rc: c.r, pos: c.pos, asp: asp, size: Math.max(vw, vh) * 0.0062, mn: 1.35 * Math.max(1, Math.max(vw, vh) / 1500), maxs: 40, fog: 0, a: a * 0.8 * (1 - smooth(0.12, 0.35, u)) * mix(1, 0.6, smooth(0, 0.2, u)) });
        gl.bindVertexArray(web.v); gl.drawArrays(gl.POINTS, 0, web.n);
      }
      points(foam, { rc: c.r, pos: c.pos, size: Math.max(vw, vh) * 0.10, a: a * smooth(0.12, 0.5, u) * 0.5, maxs: 5 });
      bubbles(c, a * smooth(-0.02, 0.05, u), multi.n);
    }
    var dotAt = [0, 0], PMAX = 1;
    function pixel(u, a) { /* u 0: one pixel fills the view, 1: the page */
      var S = Math.exp((1 - u) * Math.log(PMAX)), k = PMAX > 1 ? (S - 1) / (PMAX - 1) : 0;
      var d = [Math.floor(dotAt[0]) + 0.5, Math.floor(dotAt[1]) + 0.5];
      use('pixel'); over();
      set({ page: page, size: [W, H], at: d, c: [mix(d[0], W / 2, k), mix(d[1], H / 2, k)], s: S, view: [vw, vh], asp: asp, a: a }); full();
    }

    /* ---- The way in ------------------------------------------------------------- */
    var IN = 9.6, SWIFT = 1.5, FROM = 19.0; /* length; speed of the way home; where it joins the way out */
    var IT = { pixel: [0, 2.05], code: [1.75, 3.85], chip: [3.45, 6.1], atom: [5.65, 7.6], orbital: [7.2, 8.8], froth: [8.35, 9.6] };
    var ISTOPS = [[0, 'page'], [0.75, 'pixel'], [2.0, 'code'], [3.75, 'chip'], [6.0, 'atom'], [7.5, 'orbital'], [8.65, 'froth']];
    var IPOW = [[0.3, -2], [0.9, -4], [2, -5], [3.7, -5.5], [6, -8.6], [7.4, -9.6], [8.7, -14], [9.5, -35]];
    var inner = null;
    function innards() {
      var r = random(23), i, x, c = document.createElement('canvas'), g; c.width = 2048; c.height = 1024; g = c.getContext('2d');
      g.font = '500 29px "JetBrains Mono", ui-monospace, monospace'; g.textBaseline = 'middle';
      var KEY = /^(const|let|while|if|return|await|for|of|function|try|catch|export|default|switch|case|new|import|from|do|delete|true|sudo|git)$/;
      CODE.forEach(function (l, row) {
        var rest = l, at = 0, cut = l.search(/\/\/|\/\*/), y = row * 32 + 17;
        (rest.match(/"[^"]*"?|\w+|\s+|[^\w\s"]/g) || []).forEach(function (w) {
          g.fillStyle = cut >= 0 && at >= cut ? '#7c8896' : w[0] === '"' ? '#a8d08a' : KEY.test(w) ? '#f0a06a' : /^[\d.]+$/.test(w) ? '#e8c27a' : /^\w/.test(w) ? '#d8e2f0' : '#8fa3bd';
          for (i = 0; i < w.length; i++) g.fillText(w[i], (at + i) * 18.2857 + 1, y);
          at += w.length;
        });
        for (i = 0; i < l.length; i++) { if (l[i] === ' ') continue; g.fillStyle = r() < 0.3 ? '#f0a06a' : '#9fc0f0'; g.fillText(r() < 0.5 ? '0' : '1', 1024 + i * 18.2857 + 1, y); }
      });
      var txt = tex(gl.LINEAR_MIPMAP_LINEAR); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D);
      var n = 330, o = new Float32Array(n * 8);
      for (i = 0; i < n; i++) {
        var wall = r() < 0.5, w = 4.4 + r() * 4.2;
        x = wall ? (r() < 0.5 ? -1 : 1) * (1.5 + r() * 2.6) : (r() - 0.42) * 9;
        var y = wall ? (r() - 0.5) * 6 : (r() < 0.5 ? -1 : 1) * (0.5 + r() * 3.8);
        o.set([x, y, r() * 26, 0, Math.floor(r() * 32), w, wall ? 1 : 0, r()], i * 8);
      }
      var A = [[4, gl.FLOAT, false, 0], [4, gl.FLOAT, false, 16]];
      /* the diamond lattice of silicon, seen along its open channels */
      var at = [], bd = [], B = [[0, 0, 0], [0, 2, 2], [2, 0, 2], [2, 2, 0]], N = [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]], q = 0.5, X = 7;
      var ez = norm([1, 1, 0]), ex = [0, 0, 1], ey = cross(ez, ex);
      function put(v) { v = mul(v, q); return [dot(v, ex), dot(v, ey), dot(v, ez)]; }
      for (var a = -X; a <= X; a++) for (var b = -X; b <= X; b++) for (var d = -X; d <= X; d++) B.forEach(function (e) {
        var p = [a * 4 + e[0], b * 4 + e[1], d * 4 + e[2]], P = put(p);
        if (Math.hypot(P[0], P[1]) > 5.6 || Math.abs(P[2]) > 11) return;
        at.push(P[0], P[1], P[2], r(), 0, 0, 0, 0);
        N.forEach(function (m) { var Q = put(add(p, m)); bd.push(P[0], P[1], P[2], 1, Q[0], Q[1], Q[2], 0); });
        var Z = put(add(p, N[0])); at.push(Z[0], Z[1], Z[2], r(), 0, 0, 0, 0);
      });
      inner = { txt: txt, lines: buffer(o, A, 32, 1), n: n, atoms: buffer(new Float32Array(at), A, 32, 1), na: at.length / 8, bonds: buffer(new Float32Array(bd), A, 32, 1), nb: bd.length / 8 };
    }
    function fade(r, s, i, o) { return smooth(r[0], r[0] + i, s) * (1 - smooth(r[1] - o, r[1], s)); }
    function dive(s) {
      var u, a, D, c;
      if (!inner) innards();
      if (s < IT.pixel[1]) { /* into one lamp of one pixel: the full stop of the title */
        u = seg(IT.pixel, s); var top_ = Math.max(W, H) * 7, S = Math.exp((u * 0.75 + u * u * 0.25) * Math.log(top_)), k = (S - 1) / (top_ - 1), k2 = 1 - Math.pow(1 - Math.min(1, k * top_ / 60), 2);
        var d = [Math.floor(dotAt[0]) + 1 / 6, Math.floor(dotAt[1]) + 0.5];
        use('pixel'); over();
        set({ page: page, size: [W, H], at: d, c: [mix(d[0], W / 2, k2), mix(d[1], H / 2, k2)], s: S, view: [vw, vh], asp: asp, a: 1 - smooth(IT.pixel[1] - 0.4, IT.pixel[1], s) }); full();
      }
      if (s > IT.code[0] && s < IT.code[1]) {
        u = seg(IT.code, s);
        use('lines'); add1();
        set({ txt: inner.txt, asp: asp, go: s * 12 + time * 0.8, roll: 0.16 * Math.sin(u * 4 - 0.6), a: fade(IT.code, s, 0.35, 0.45), t: time, bits: smooth(0.45, 0.85, u) });
        gl.bindVertexArray(inner.lines); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, inner.n);
      }
      if (s > IT.chip[0] && s < IT.chip[1]) {
        u = seg(IT.chip, s); D = 1.9 * Math.exp(-u * Math.log(2600)); var tilt = mix(1.02, 0.10, smooth(0.05, 0.95, u)), az = 0.5 + u * 1.7;
        var pos = [Math.sin(tilt) * Math.cos(az) * D, Math.sin(tilt) * Math.sin(az) * D, Math.cos(tilt) * D];
        use('chip'); over();
        set({ noise: noise, rc: look(mul(pos, -1), [0, 0, 1]), pos: pos, asp: asp, a: fade(IT.chip, s, 0.45, 0.45), t: time, pw: px(), k0: Math.max(0, Math.floor(-Math.log(pos[2]) / Math.log(3))), city: 1 - smooth(0.25, 0.7, u) }); full();
      }
      if (s > IT.atom[0] && s < IT.atom[1]) {
        u = seg(IT.atom, s); a = fade(IT.atom, s, 0.45, 0.4); D = 10.5 * Math.exp(-u * u * Math.log(26)) ;
        c = norm([0.30 * smooth(0.25, 0.8, u) + 0.10, 0.02 + 0.22 * smooth(0.3, 0.9, u), 1]);
        c = { pos: mul(c, D), r: look(mul(c, -1), norm([Math.sin(u * 0.9), Math.cos(u * 0.9), 0])) };
        use('atom'); over(); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS); gl.clear(gl.DEPTH_BUFFER_BIT);
        set({ rc: c.r, pos: c.pos, asp: asp, a: a, t: time, bond: 0 }); gl.bindVertexArray(inner.atoms); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, inner.na);
        set({ bond: 1 }); gl.bindVertexArray(inner.bonds); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, inner.nb);
        gl.disable(gl.DEPTH_TEST);
      }
      if (s > IT.orbital[0] && s < IT.orbital[1]) {
        u = seg(IT.orbital, s); D = 7.5 * Math.exp(-Math.pow(u, 2.1) * Math.log(1500));
        c = norm([Math.cos(u * 1.4 + 0.4), Math.sin(u * 1.4 + 0.4), 0.42]);
        use('orbital'); add1();
        set({ noise: noise, rc: look(mul(c, -1), [0, 0, 1]), pos: mul(c, D), asp: asp, a: fade(IT.orbital, s, 0.45, 0.35), t: time, pw: px() }); full();
      }
      if (s > IT.froth[0]) {
        u = seg(IT.froth, s);
        use('froth'); over();
        set({ noise: noise, asp: asp, a: smooth(0, 0.35, u) * (1 - smooth(0.6, 1, u)), t: time, z: u * 1.9 + time * 0.02, pw: px() }); full();
        if (u > 0.45) multiverse(seg0(K.multi, FROM + (IN - s) * SWIFT), smooth(0.45, 0.95, u));
      }
    }
    function seg0(r, t) { return (t - r[0]) / (r[1] - r[0]); }

    /* ---- Timeline, in heights of the window ------------------------------------- */
    var K = { hold: 0.4, fly: 6.0, clouds: [5.35, 7.35], space: [6.85, 11.9], galaxy: [11.4, 14.5], web: [14.0, 16.7], multi: [16.4, 19.4], pixel: [19.05, 20.5], end: 20.65 };
    var STOPS = [[0, 'page'], [1.05, 'room'], [3.2, 'city'], [6.6, 'earth'], [9.0, 'solar'], [11.95, 'galaxy'], [14.45, 'web'], [16.05, 'universe'], [16.95, 'multiverse'], [19.4, 'page']];
    /* metres from the screen, as powers of ten, along the way */
    var POW = [[0.4, -0.3], [3, 1.1], [6, 3.8], [7.2, 5.5], [8.3, 7.2], [9.4, 9.5], [11.7, 13], [12.9, 18], [14.5, 21.2], [16.5, 27], [19.4, 40]];
    function seg(r, t) { return clamp((t - r[0]) / (r[1] - r[0]), 0, 1); }
    function draw(t, tm) {
      time = tm / 1000;
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb.f); gl.viewport(0, 0, vw, vh); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
      gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
      if (t < 0) { dive(-t); return; }
      if (t < K.hold) { pixel(1, 1); }
      else if (t < K.fly + 0.75) flight((t - K.hold) / (K.fly - K.hold), 1 - smooth(K.fly + 0.2, K.fly + 0.75, t));
      if (t > K.hold + 1 && t < K.fly + 0.75) weather((t - K.hold) / (K.fly - K.hold), 1 - smooth(K.fly - 0.2, K.fly + 0.6, t));
      if (t > K.space[0] && t < K.space[1]) space(seg(K.space, t), t > K.clouds[1] ? 1 - smooth(K.space[1] - 0.5, K.space[1], t) : 1);
      if (t > K.clouds[0] && t < K.clouds[1]) clouds(seg(K.clouds, t), smooth(K.clouds[0], K.clouds[0] + 0.25, t) * (1 - smooth(K.space[0] + 0.02, K.clouds[1], t)));
      if (t > K.galaxy[0] && t < K.galaxy[1]) galaxy(seg(K.galaxy, t), smooth(K.galaxy[0], K.galaxy[0] + 0.45, t) * (1 - smooth(K.galaxy[1] - 0.45, K.galaxy[1], t)), (t - K.galaxy[0]) * 4.2);
      if (t > K.web[0] && t < K.web[1]) webs(seg(K.web, t), smooth(K.web[0], K.web[0] + 0.5, t) * (t > K.multi[0] ? 1 - smooth(K.multi[0], K.web[1], t) : 1));
      if (t > K.multi[0] && t < K.multi[1]) multiverse(seg(K.multi, t), smooth(K.multi[0], K.web[1], t) * (1 - smooth(K.pixel[0] + 0.1, K.multi[1], t)));
      if (t > K.pixel[0]) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); pixel(smooth(0, 1, seg(K.pixel, t)) * 0.6 + seg(K.pixel, t) * 0.4, smooth(K.pixel[0], K.pixel[0] + 0.3, t)); }
    }
    /* how "filmic" the last pass is: the page itself must stay exactly the page */
    function effect(t) { return t < 0 ? smooth(0.12, 0.9, -t) : smooth(K.hold, K.hold + 0.7, t) * (1 - smooth(K.end - 0.75, K.end - 0.2, t)); }

    function present(fx, warp, tm, bl) {
      var i, s, d;
      gl.disable(gl.BLEND);
      if (fx > 0) {
        use('down');
        for (i = 0; i < chainB.length; i++) {
          s = i ? chainB[i - 1] : fb; d = chainB[i]; unit = 0;
          gl.bindFramebuffer(gl.FRAMEBUFFER, d.f); gl.viewport(0, 0, d.w, d.h); set({ s: s.x, px: [1 / d.w, 1 / d.h], first: i ? 0 : 1, asp: asp }); full();
        }
        use('up'); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
        for (i = chainB.length - 1; i > 0; i--) {
          s = chainB[i]; d = chainB[i - 1]; unit = 0;
          gl.bindFramebuffer(gl.FRAMEBUFFER, d.f); gl.viewport(0, 0, d.w, d.h); set({ s: s.x, px: [1 / d.w, 1 / d.h], d: [0.5 / s.w, 0.5 / s.h], asp: asp }); full();
        }
        gl.disable(gl.BLEND);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H);
      use('post'); set({ s: fb.x, b: chainB[0].x, view: [W, H], fx: fx, warp: warp, bl: bl, t: tm / 1000, asp: asp }); full();
    }

    /* ---- Outside view ------------------------------------------------------------ */
    var slow = 0, quick = 0, lastT = 0, SC = [1, 0.8, 0.64, 0.5, 0.4, 0.3, 0.22], lvl = 0;
    canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); if (!dead) { dead = true; api.lost(); } });
    var api = {
      loop: K.end, stops: STOPS, lost: function () {},
      load: function (cb) { onload = cb; return load(); },
      /* how far the journey can go with what has arrived */
      limit: function () { return !has(0, 4) ? 0.1 : !has(0, 8) ? 1.4 : !has(0, 12) ? 3.2 : !has(0, 16) ? 6.2 : !has(0, 17) ? 10.8 : 1e9; },
      power: function (t) { for (var i = 1; i < POW.length - 1 && POW[i][0] < t; i++); return mix(POW[i - 1][1], POW[i][1], (t - POW[i - 1][0]) / (POW[i][0] - POW[i - 1][0])); },
      resize: function (w, h, dpr) {
        cssW = w; cssH = h; W = canvas.width = Math.max(2, Math.round(w * dpr)); H = canvas.height = Math.max(2, Math.round(h * dpr));
        asp = W > H ? [1, H / W] : [W / H, 1]; PMAX = Math.max(W, H) * 1.15; scale = 0; if (!lvl && W * H > 2.5e6) lvl = 1;
      },
      page: function (c, dx, dy) {
        gl.bindTexture(gl.TEXTURE_2D, page); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D);
        dotAt = [dx * W / cssW, dy * H / cssH];
      },
      light: now, sunHeight: sunHeight,
      /* the monitor on the screen at t, as four corners in CSS pixels; null while it is no place to click */
      monitor: function (t) {
        if (!meta || t < K.hold + 0.45 || t > 3.1) return null;
        var c = flightCam(flightX((t - K.hold) / (K.fly - K.hold)));
        var q = [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(function (e) {
          var w = sub(add(MON, [e[0] * SW / 2, 0, e[1] * SH / 2]), c.pos), z = -dot(w, c.r[2]);
          return z > 0.05 ? [(dot(w, c.r[0]) / z / (T * asp[0]) * 0.5 + 0.5) * cssW, (0.5 - dot(w, c.r[1]) / z / (T * asp[1]) * 0.5) * cssH] : null;
        });
        return q.every(Boolean) ? q : null;
      },
      /* the way in: s runs from the page through the smallest things to the
         multiverse, and home from there by the way out, backwards */
      fall: IN + FROM / SWIFT,
      along: function (s) {
        var t = s < IN ? -s : Math.max(0, FROM - (s - IN) * SWIFT), id = 'page', list = s < IN ? ISTOPS : STOPS, at = s < IN ? s : t, p = 0, i;
        list.forEach(function (q) { if (at >= q[0]) id = q[1]; });
        if (s >= IN && t > K.multi[0] + 0.55) id = 'multiverse';
        if (s < IN) { for (i = 1; i < IPOW.length - 1 && IPOW[i][0] < s; i++); p = mix(IPOW[i - 1][1], IPOW[i][1], clamp((s - IPOW[i - 1][0]) / (IPOW[i][0] - IPOW[i - 1][0]), 0, 1)); } else p = api.power(t);
        return { t: t, id: id, power: p };
      },
      reach: function () { return has(0, ORDER.length) ? 1e9 : IN - 0.35; },
      end: function () { dead = true; var x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); },
      rest: function () { lastT = 0; }, /* frames stopped: the next gap says nothing about speed */
      render: function (t, tm, speed) {
        if (dead || gl.isContextLost()) return;
        /* fewer pixels when frames come slowly, more again when there is room */
        var dt = lastT ? tm - lastT : 0; lastT = tm;
        if (dt > 0) {
          if (dt > 26) { quick = 0; if (++slow > 5 || dt > 90) { slow = 0; lvl = Math.min(SC.length - 1, lvl + (dt > 350 ? 3 : 1)); } } else { slow = Math.max(0, slow - 0.5); if (++quick > 240 && lvl > 0) { quick = -900; lvl--; } }
        }
        var fx = effect(t), s = fx < 0.02 ? 1 : SC[lvl];
        if (s !== scale) { scale = s; buffers(s); }
        draw(t, tm); present(fx, Math.min(0.10, Math.abs(speed) * 0.05), tm, t < 0 ? 0.5 : mix(0.32, 0.55, smooth(5.5, 6.5, t)));
        if (failed) dead = true;
      },
      debug: { set level(v) { lvl = v; slow = quick = -1e9; scale = 0; }, get level() { return lvl; }, gl: gl }
    };
    return api;
  };
})();
