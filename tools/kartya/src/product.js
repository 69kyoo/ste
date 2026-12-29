// One product: the Blender model, its assembly timeline and part highlighting.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
export const CATS = { check: '#4fd8ff', assembly: '#62e283', polarity: '#ff6f69', quality: '#ffa257' };
const HOT = new THREE.Color('#ff5a14');

/** Light running along the copper traces. */
function glowingTraces(mat, uniforms) {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.fragmentShader = s.fragmentShader
      .replace('void main() {', 'uniform float uTime, uIdle, uPower;\nvoid main() {')
      .replace('#include <emissivemap_fragment>', `
        float trace = texture2D(emissiveMap, vEmissiveMapUv).r;
        float phase = vEmissiveMapUv.x * 22. + sin(vEmissiveMapUv.y * 11.) * 1.6;
        float wave = pow(.5 + .5 * sin(phase - uTime * 2.1), 16.);
        float front = smoothstep(0., .12, uPower * 1.5 - abs(vEmissiveMapUv.x - .5) * 2.);
        totalEmissiveRadiance = trace * (vec3(.16, .95, .5) * wave * uIdle + vec3(.3, 1., .55) * front * uPower * (.35 + wave * 1.5));`);
  };
}

export async function loadProduct(source, data) {
  const gltf = typeof source === 'string' ? await loader.loadAsync(source) : await loader.parseAsync(source, '');
  const root = new THREE.Group();
  root.add(gltf.scene);
  const uniforms = { uTime: { value: 0 }, uIdle: { value: 0.5 }, uPower: { value: 0 } };
  const parts = new Map(), joints = new Map(), patched = new Set();
  const leds = [];

  gltf.scene.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = o.receiveShadow = true;
      const m = o.material;
      if (m.name.startsWith('fx_')) {
        o.castShadow = o.receiveShadow = false;
        if (m.transparent) { m.depthWrite = false; m.blending = THREE.AdditiveBlending; m.side = THREE.DoubleSide; }
      }
      if (m.name.startsWith('pcb_') && !patched.has(m)) {
        patched.add(m);
        m.map.anisotropy = 8;
        glowingTraces(m, uniforms);
      }
    }
    const hit = /^(P|Solder|Smalls)_([A-Z]+\d+|top|bottom)$/.exec(o.name);
    if (!hit || o.parent?.userData.kind) return;
    const [, kind, ref] = hit;
    o.userData.kind = kind;
    const mats = [];
    o.traverse((c) => {
      if (!c.isMesh) return;
      c.material = c.material.clone();
      c.material.userData.own = c.material.emissive.clone().multiplyScalar(c.material.emissiveIntensity);
      c.material.emissiveIntensity = 1;
      if (c.material.name.startsWith('led')) leds.push(c.material);
      mats.push(c.material);
    });
    if (kind === 'Solder') joints.set(o.name, mats);
    else {
      o.userData.ref = kind === 'P' ? ref : 'SMD';
      const box = new THREE.Box3();
      o.traverse((c) => { if (c.isMesh) { c.geometry.computeBoundingBox(); box.union(c.geometry.boundingBox.clone().applyMatrix4(relative(c, o))); } });
      parts.set(kind === 'P' ? ref : o.name, { ref: o.userData.ref, node: o, mats, box, glow: 0 });
    }
  });

  const mixer = new THREE.AnimationMixer(gltf.scene);
  gltf.animations.forEach((c) => { const a = mixer.clipAction(c); a.setLoop(THREE.LoopOnce); a.clampWhenFinished = true; a.play(); });
  const length = Math.max(...gltf.animations.map((c) => c.duration));
  const product = gltf.scene.getObjectByName('Product');
  const brackets = new Map();
  let shown = '';
  const moved = new Map(); // node -> height before it was pulled apart
  const lift = (node, by) => { moved.set(node, node.position.y); node.position.y += by; };
  const tmp = new THREE.Color();

  /** Glowing frame around the footprint, on both faces of the board. */
  function bracket(part) {
    const { min, max } = part.box, pts = [], pad = 0.018;
    for (const y of [0.006, -0.026]) {
      const c = [[min.x - pad, min.z - pad], [max.x + pad, min.z - pad], [max.x + pad, max.z + pad], [min.x - pad, max.z + pad]];
      c.forEach((p, i) => { const q = c[(i + 1) % 4]; pts.push(new THREE.Vector3(p[0], y, p[1]), new THREE.Vector3(q[0], y, q[1])); });
    }
    const l = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts),
      new THREE.LineBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    part.node.add(l);
    return l;
  }

  const api = {
    root, parts, length,
    /** Shows the assembly at a given second; k in 0..1 pulls the parts apart. */
    pose(time, k = 0) {
      if (shown === `${time}/${k}`) return;
      shown = `${time}/${k}`;
      moved.forEach((y, node) => { node.position.y = y; });
      moved.clear();
      mixer.setTime(Math.min(Math.max(time, 0), length - 1e-3));
      if (k > 0) {
        for (const p of parts.values()) {
          const side = p.node.position.y >= 0 ? 1 : -1;
          const far = /^CSAVAR/.test(p.ref) ? 1.02 : /^TALP/.test(p.ref) ? 1.24 : p.ref === 'SMD' ? 0.16 : /^J/.test(p.ref) ? 0.62 : 0.38;
          lift(p.node, side * far * k);
        }
        const s = gltf.scene.getObjectByName('Screw');
        if (s) lift(s, Math.sign(s.position.y) * 0.95 * k);
        for (const [name, by] of [['Case_Top', 1.05], ['Case_Bottom', -0.62]]) { const c = gltf.scene.getObjectByName(name); if (c) lift(c, by * k); }
      }
      for (const [name, at] of data.events.heat) {
        const dt = time - at, heat = dt > -0.25 && dt < 3 ? (dt < 0 ? 1 : Math.exp(-dt * 1.6)) : 0;
        joints.get(name)?.forEach((m) => { m.userData.heat = Math.max(heat, m.userData.frame === time ? m.userData.heat : 0); m.userData.frame = time; });
      }
      for (const mats of joints.values()) for (const m of mats) m.emissive.copy(HOT).multiplyScalar(1.5 * (m.userData.heat || 0));
      const on = THREE.MathUtils.clamp((time - data.events.power) / 1.6, 0, 1);
      uniforms.uPower.value = on;
      leds.forEach((m) => (m.name === 'led_y' ? m.userData.own.setRGB(1, 0.5, 0.06) : m.userData.own.setRGB(0.25, 1, 0.5)).multiplyScalar(0.03 + on * 2.2));
    },
    update(t, dt, { idle, targets, color, selected }) {
      uniforms.uTime.value = t;
      uniforms.uIdle.value += (idle - uniforms.uIdle.value) * Math.min(1, dt * 3);
      const pulse = 0.55 + 0.45 * Math.sin(t * 3.4);
      for (const [name, p] of parts) {
        const sel = selected && (selected === name || selected === p.ref);
        const want = sel ? 1 : targets.includes(p.ref) ? 0.55 : 0;
        p.glow += (want - p.glow) * Math.min(1, dt * 6);
        const hue = tmp.set(sel ? '#fff0dc' : color);
        const power = p.glow < 0.01 ? 0 : p.glow * (sel ? 0.16 : 0.05 + 0.13 * pulse);
        p.mats.forEach((m) => { m.emissive.copy(hue).multiplyScalar(power).add(m.userData.own); });
        if (want && p.ref !== 'SMD' && !brackets.has(name)) brackets.set(name, bracket(p));
        const b = brackets.get(name);
        if (b) { b.visible = p.glow > 0.02; b.material.color.copy(hue); b.material.opacity = Math.min(1, p.glow * 1.5); }
      }
    },
    /** World position just above a part, on the side it is mounted on. */
    anchor(ref, out) {
      const p = parts.get(ref);
      if (!p || p.node.scale.x < 0.5) return null;
      p.box.getCenter(out); out.y = p.box.max.y + 0.05;
      return p.node.localToWorld(out);
    },
    /** +1 while the board shows its top side upwards. */
    facing: () => Math.sign(new THREE.Vector3(0, 1, 0).applyQuaternion(product.getWorldQuaternion(new THREE.Quaternion())).y),
    pick(ray) {
      const h = ray.intersectObject(gltf.scene, true).find((x) => x.object.isMesh && !x.object.material.name.startsWith('fx_'));
      for (let o = h?.object; o; o = o.parent) if (o.userData.ref) return o.userData.ref === 'SMD' ? o.name : o.userData.ref;
      return null;
    },
  };
  return api;
}

function relative(child, ancestor) {
  const m = new THREE.Matrix4();
  for (let o = child; o !== ancestor; o = o.parent) { o.updateMatrix(); m.premultiply(o.matrix); }
  return m;
}
