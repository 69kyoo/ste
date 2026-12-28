// The galaxy: stars, nebulae, core glow, product slots and the "coming soon" holograms.
import * as THREE from 'three';

const TAU = Math.PI * 2;

export function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const gauss = (r) => (r() + r() + r() + r() - 2) / 2;
const armAngle = (r) => Math.log(r / 5) * 2.35;

/** Slot i sits on the first spiral arm, further out with every product. */
export function slotPosition(i) {
  const r = 15 + i * 4.6;
  const a = armAngle(r) + (i % 2 ? Math.PI : 0) + (i % 3) * 0.16;
  return new THREE.Vector3(Math.cos(a) * r, 2.2 + Math.sin(i * 2.1) * 1.4, Math.sin(a) * r);
}

function canvas(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function glowTexture() {
  return canvas(256, 256, (g) => {
    const d = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    [[0, 1], [0.12, 0.62], [0.3, 0.24], [0.6, 0.06], [1, 0]].forEach(([p, a]) => d.addColorStop(p, `rgba(255,255,255,${a})`));
    g.fillStyle = d; g.fillRect(0, 0, 256, 256);
  });
}

function smokeTexture(rnd) {
  const N = 256, lat = 17;
  const grids = [0, 1, 2, 3].map((o) => Array.from({ length: (lat << o) * (lat << o) }, rnd));
  const noise = (o, u, v) => {
    const n = lat << o, f = 4 << o, x = u * f, y = v * f, i = x | 0, j = y | 0;
    const s = (t) => t * t * (3 - 2 * t), a = s(x - i), b = s(y - j), G = grids[o];
    return (G[j * n + i] * (1 - a) + G[j * n + i + 1] * a) * (1 - b) + (G[(j + 1) * n + i] * (1 - a) + G[(j + 1) * n + i + 1] * a) * b;
  };
  return canvas(N, N, (g) => {
    const im = g.createImageData(N, N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const u = x / N, v = y / N, r = Math.hypot(u - 0.5, v - 0.5) * 2;
      let n = 0;
      for (let o = 0; o < 4; o++) n += noise(o, u, v) / (2 << o);
      const a = Math.max(0, n - 0.3) * 2 * Math.max(0, 1 - r) ** 1.4;
      im.data.set([255, 255, 255, Math.min(255, a * 255)], (y * N + x) * 4);
    }
    g.putImageData(im, 0, 0);
  });
}

const starVertex = /* glsl */`
  attribute float aSize; attribute vec3 aColor; attribute float aPhase;
  uniform float uTime, uPx, uSpin;
  varying vec3 vColor; varying float vA;
  void main() {
    vec3 p = position;
    float r = max(length(p.xz), .001);
    float a = uTime * uSpin * 1.4 / (r + 14.);
    p.xz = mat2(cos(a), -sin(a), sin(a), cos(a)) * p.xz;
    vec4 mv = modelViewMatrix * vec4(p, 1.);
    float s = aSize * uPx / max(-mv.z, .1);
    vA = (.72 + .28 * sin(uTime * (1. + aPhase) + aPhase * 40.)) * min(1., s) * smoothstep(1.2, 5., -mv.z);
    vColor = aColor;
    gl_PointSize = clamp(s, 1., 26.);
    gl_Position = projectionMatrix * mv;
  }`;
const starFragment = /* glsl */`
  uniform float uDim; varying vec3 vColor; varying float vA;
  void main() {
    float d = length(gl_PointCoord - .5) * 2.;
    float k = exp(-d * d * 5.) - .007;
    if (k <= 0.) discard;
    gl_FragColor = vec4(vColor * k * vA * uDim, 1.);
  }`;

function stars(count, place, uniforms) {
  const pos = new Float32Array(count * 3), col = new Float32Array(count * 3);
  const size = new Float32Array(count), phase = new Float32Array(count);
  const p = new THREE.Vector3(), c = new THREE.Color();
  for (let i = 0; i < count; i++) {
    size[i] = place(p, c);
    p.toArray(pos, i * 3); c.toArray(col, i * 3);
    phase[i] = Math.random();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
  g.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  g.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
  const m = new THREE.ShaderMaterial({
    vertexShader: starVertex, fragmentShader: starFragment, uniforms,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const o = new THREE.Points(g, m);
  o.frustumCulled = false;
  return o;
}

/** A made-up board shown as a hologram until the real product arrives. */
function hologram(i, uniforms) {
  const r = seeded(100 + i * 17), group = new THREE.Group();
  const w = 1.3 + r() * 1.1, d = 0.7 + r() * 0.6;
  const boxes = [[0, 0, 0, w, 0.03, d]];
  for (let k = 0; k < 16; k++) {
    const bw = 0.06 + r() * 0.26, bd = 0.06 + r() * 0.24, bh = 0.03 + r() * 0.14;
    boxes.push([(r() - 0.5) * (w - bw - 0.08), 0.015 + bh / 2, (r() - 0.5) * (d - bd - 0.08), bw, bh, bd]);
  }
  const color = new THREE.Color().setHSL([0.55, 0.08, 0.76, 0.47, 0.92][i % 5], 0.65, 0.62);
  const fill = new THREE.ShaderMaterial({
    uniforms: { uTime: uniforms.uTime, uColor: { value: color } },
    vertexShader: 'varying vec3 vP, vN, vV; void main(){ vP = position; vN = normalMatrix * normal; vec4 m = modelViewMatrix * vec4(position,1.); vV = -m.xyz; gl_Position = projectionMatrix * m; }',
    fragmentShader: `uniform float uTime; uniform vec3 uColor; varying vec3 vP, vN, vV;
      void main(){ float f = pow(1. - abs(dot(normalize(vN), normalize(vV))), 2.);
        float s = .5 + .5 * sin(vP.y * 260. - uTime * 3.);
        float w = pow(.5 + .5 * sin(vP.x * 2.4 - uTime * 1.1), 12.);
        gl_FragColor = vec4(uColor * (.05 + f * .3 + s * .03 + w * .22), 1.); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const line = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.38, depthWrite: false, blending: THREE.AdditiveBlending });
  for (const [x, y, z, a, b, c] of boxes) {
    const g = new THREE.BoxGeometry(a, b, c);
    const m = new THREE.Mesh(g, fill), e = new THREE.LineSegments(new THREE.EdgesGeometry(g), line);
    m.position.set(x, y, z); e.position.copy(m.position);
    group.add(m, e);
  }
  return group;
}

function orbitRing(radius, color) {
  const g = new THREE.Group();
  const pts = Array.from({ length: 161 }, (_, i) => new THREE.Vector3(Math.cos(i / 160 * TAU) * radius, 0, Math.sin(i / 160 * TAU) * radius));
  const mat = (o) => new THREE.LineBasicMaterial({ color, transparent: true, opacity: o, depthWrite: false, blending: THREE.AdditiveBlending });
  g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), mat(0.4)));
  const ticks = [];
  for (let i = 0; i < 72; i++) {
    const a = i / 72 * TAU, k = i % 6 ? 1.03 : 1.07;
    ticks.push(new THREE.Vector3(Math.cos(a) * radius * 1.015, 0, Math.sin(a) * radius * 1.015), new THREE.Vector3(Math.cos(a) * radius * k, 0, Math.sin(a) * radius * k));
  }
  g.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(ticks), mat(0.22)));
  g.rotation.set(0.14, 0, -0.08);
  return g;
}

export function createGalaxy(scene, { count, slots, lite }) {
  const rnd = seeded(42);
  const uniforms = { uTime: { value: 0 }, uPx: { value: 1 }, uSpin: { value: 1 }, uDim: { value: 1 } };
  const still = { ...uniforms, uSpin: { value: 0 } };
  const root = new THREE.Group();
  scene.add(root);

  root.add(stars(lite ? 3000 : 8000, (p, c) => {
    p.set(gauss(rnd), gauss(rnd), gauss(rnd)).normalize().multiplyScalar(320 + rnd() * 260);
    c.setHSL(rnd() < 0.7 ? 0.6 : 0.09, 0.5 * rnd(), 0.35 + rnd() * 0.5);
    return 0.5 + rnd() ** 6 * 2.6;
  }, still));

  const warm = new THREE.Color('#ffc58a'), blue = new THREE.Color('#6fa8ff'), rose = new THREE.Color('#ff7f9f'), white = new THREE.Color('#fff4e6');
  root.add(stars(lite ? 26000 : 90000, (p, c) => {
    const core = rnd() < 0.2;
    if (core) {
      const r = Math.abs(gauss(rnd)) * 13;
      const a = rnd() * TAU;
      p.set(Math.cos(a) * r, gauss(rnd) * 5 * Math.exp(-r / 7), Math.sin(a) * r);
      c.copy(warm).lerp(white, rnd() * 0.7).multiplyScalar(0.55);
      return 0.045 + rnd() * 0.07;
    }
    const r = 5 + rnd() ** 0.75 * 62;
    const arm = Math.floor(rnd() * 4), main = arm < 2;
    const a = armAngle(r) + (arm % 2) * Math.PI + (main ? 0 : Math.PI / 2) + gauss(rnd) * (main ? 0.75 : 1.2);
    p.set(Math.cos(a) * r, gauss(rnd) * (0.9 + 60 / (r + 20)), Math.sin(a) * r);
    c.copy(warm).lerp(blue, Math.min(1, r / 34 + rnd() * 0.3));
    if (rnd() < 0.07) c.copy(rose);
    c.multiplyScalar(0.35 + rnd() * 0.65);
    return 0.035 + rnd() ** 9 * 0.34;
  }, uniforms));

  const glow = glowTexture(), smoke = smokeTexture(rnd);
  const sprites = [];
  const sprite = (map, color, opacity, size, pos, rot = 0) => {
    const m = new THREE.SpriteMaterial({ map, color, opacity, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, rotation: rot });
    const s = new THREE.Sprite(m);
    s.scale.setScalar(size); s.position.copy(pos);
    s.userData.opacity = opacity;
    root.add(s); sprites.push(s);
    return s;
  };
  const O = new THREE.Vector3();
  for (const [c, o, s] of [['#ffb066', 0.55, 46], ['#fff0d8', 0.8, 13], ['#5a55c8', 0.16, 150]]) sprite(glow, c, o, s, O).userData.core = true;
  const tones = ['#3d5fd0', '#7a3fb8', '#c2476f', '#1f8a9c', '#d0743a'];
  for (let i = 0; i < (lite ? 18 : 46); i++) {
    const r = 9 + rnd() * 50, a = armAngle(r) + (i % 2) * Math.PI + gauss(rnd) * 0.5;
    sprite(smoke, tones[(rnd() * 5) | 0], 0.1 + rnd() * 0.12, 18 + rnd() * 24,
      new THREE.Vector3(Math.cos(a) * r, gauss(rnd) * 2 - 1, Math.sin(a) * r), rnd() * TAU);
  }

  const places = [];
  for (let i = 0; i < slots; i++) {
    const g = new THREE.Group(), body = new THREE.Group();
    g.position.copy(slotPosition(i));
    const ring = orbitRing(1.75, i ? '#7f9cc9' : '#f0a06a');
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: i ? '#4668a8' : '#f0a06a', opacity: 0.22, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    halo.scale.setScalar(5);
    halo.renderOrder = -1;
    g.add(halo, ring, body);
    root.add(g);
    places.push({ group: g, body, ring, halo, spin: i * 1.3, index: i });
  }

  return {
    places, uniforms,
    addHologram(i) { const h = hologram(i, uniforms); h.scale.setScalar(0.85); places[i].body.add(h); },
    /** open: 0 in the galaxy, 1 while a product is being inspected */
    update(t, dt, camera, open, active, height, focus) {
      uniforms.uTime.value = t;
      uniforms.uPx.value = height / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * 0.5;
      uniforms.uDim.value = 1 - open * 0.35;
      // clouds thin out around the camera, otherwise they would wash out the product
      const close = THREE.MathUtils.smoothstep(focus, 6, 34);
      for (const s of sprites) {
        const clear = s.userData.core ? 0.22 + 0.78 * close : THREE.MathUtils.smoothstep(camera.position.distanceTo(s.position), 12, 52) * (0.45 + 0.55 * close);
        s.material.opacity = s.userData.opacity * clear * (1 - open * 0.35);
        s.visible = s.material.opacity > 0.004;
      }
      for (const p of places) {
        const mine = p.index === active;
        const d = camera.position.distanceTo(p.group.position);
        p.group.scale.setScalar(THREE.MathUtils.clamp(d / 11, 1, 4.2));
        p.spin += dt * 0.22;
        const hide = mine ? 1 - open : 1;
        p.ring.visible = p.halo.visible = hide > 0.02;
        p.ring.children.forEach((l, k) => { l.material.opacity = (k ? 0.22 : 0.4) * hide * (mine ? 1.7 : 1); });
        p.halo.material.opacity = 0.22 * hide;
        p.ring.rotation.y = t * 0.08;
        if (mine && open > 0) {
          const a = Math.atan2(Math.sin(p.spin), Math.cos(p.spin));
          p.spin = a * Math.exp(-dt * 5);
          if (open > 0.999 && Math.abs(p.spin) < 1e-3) p.spin = 0;
        }
        p.body.rotation.y = p.spin;
        p.body.rotation.x = 0.3 * hide * (mine ? 1 - open : 1);
        p.body.position.y = Math.sin(t * 0.7 + p.index) * 0.08 * (mine ? 1 - open : 1);
      }
    },
  };
}
