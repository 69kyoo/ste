import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createGalaxy } from './galaxy.js';
import { loadProduct, CATS } from './product.js';
import { $, el, CAT_NAMES, partInfo, table } from './shared.js';
import { createFlat } from './flat.js';

const catalog = JSON.parse($('#catalog').textContent);
const inline = window.KARTYA_INLINE;
const query = new URLSearchParams(location.search);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const coarse = matchMedia('(pointer: coarse)').matches;
const quality = query.get('q');
const lite = quality === 'low' || (!quality && (coarse || (navigator.hardwareConcurrency || 8) < 4));
const N = catalog.slots, products = catalog.products;

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas: $('#stage'), antialias: false, powerPreference: 'high-performance' });
} catch {
  document.documentElement.classList.add('no-gl');
}

/** The board geometry for the 2D view, fetched when it is first opened. */
const maps = new Map();
const loadMap = (p) => {
  if (!maps.has(p.id)) maps.set(p.id, (window.KARTYA_MAPS ? Promise.resolve(window.KARTYA_MAPS[p.id]) : fetch(`products/${p.id}/map.json?v=${p.v}`).then((r) => { if (!r.ok) throw new Error(`map ${r.status}`); return r.json(); })).catch((e) => { maps.delete(p.id); throw e; }));
  return maps.get(p.id);
};
const flatHash = () => { const [, id, n, view] = location.hash.split('/'); const i = products.findIndex((p) => p.id === id); return view === '2d' && i >= 0 ? [i, THREE.MathUtils.clamp((Number.parseInt(n, 10) || 1) - 1, 0, products[i].steps.length - 1)] : null; };

if (renderer) start(); else startFlatOnly();

/** Without WebGL the 2D view still works, opened from the text version. */
function startFlatOnly() {
  let index = 0;
  const main = $('main');
  const flat = createFlat({ products, loadMap, has3d: false, onStep: (i) => history.replaceState(null, '', `#/${products[index].id}/${i + 1}/2d`), onClose: () => { main.inert = false; history.replaceState(null, '', location.pathname + location.search); document.querySelector('.flat-only').focus(); } });
  const open = (i, s) => { index = i; main.inert = true; flat.open(i, s); };
  document.querySelectorAll('.flat-only').forEach((b, i) => { b.hidden = false; b.addEventListener('click', () => open(i, 0)); });
  $('#flat-close').textContent = 'Szöveges leírás';
  if (flatHash()) open(...flatHash());
}

function start() {
  document.documentElement.classList.add('gl');
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#05060b');
  const camera = new THREE.PerspectiveCamera(42, 1, 0.05, 1200);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = !lite;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  // Studio reflections: a dark room with a few soft boxes
  {
    const room = new THREE.Scene(), pm = new THREE.PMREMGenerator(renderer);
    room.background = new THREE.Color(0.10, 0.115, 0.15);
    const lamp = (color, power, w, h, pos) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }));
      m.position.set(...pos); m.lookAt(0, 0, 0); room.add(m);
    };
    lamp('#fff2e0', 10, 8, 4, [-4, 7, 3]);
    lamp('#f4f1ff', 4.5, 9, 3, [2, 3, 8]);
    lamp('#bcd4ff', 5, 2, 7, [8, 3, -3]);
    lamp('#ffb27a', 5, 8, 1, [0, 1.5, -9]);
    lamp('#8fb0ff', 3, 7, 1.4, [0, -7, 4]);
    lamp('#ffffff', 5, 1.4, 5, [-8, 1, 5]);
    scene.environment = pm.fromScene(room, 0.03).texture;
    scene.environmentIntensity = 1.0;
    pm.dispose();
  }
  const sun = new THREE.DirectionalLight('#fff0dc', 2.3);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(2048);
  Object.assign(sun.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2, near: 0.5, far: 8 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.006;
  const under = new THREE.DirectionalLight('#9fc0ff', 1.1);
  scene.add(sun, sun.target, under, under.target);

  const galaxy = createGalaxy(scene, { count: products.length, slots: N, lite });
  const loaded = new Array(N).fill(null);
  for (let i = products.length; i < N; i++) galaxy.addHologram(i);

  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: lite ? 2 : 4 }));
  const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.42, 0.6, 0.88);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.enablePan = false;
  controls.zoomSpeed = 0.9;
  controls.rotateSpeed = 0.7;

  // ---- state
  const state = { mode: 'overview', index: 0, step: 0, time: 0, playing: false, stopAt: 0, follow: true, explode: false, labels: true, selected: null };
  let fly = null, open = 0, explodeK = 0, clock = 0, last = performance.now(), size = [1, 1], shift = [0, 0], ratio = Math.min(devicePixelRatio || 1, lite ? 1.5 : 2);
  const home = () => ({ pos: new THREE.Vector3(2, 47, 76).multiplyScalar(portrait() ? 1.5 : 1), target: new THREE.Vector3(1, 0, portrait() ? 4 : 6) });
  const portrait = () => size[0] < size[1];
  const place = (i) => galaxy.places[i].group.position;
  const data = (i) => products[i];
  const LIMITS = { overview: [9, 170], focus: [1.6, 30], product: [0.35, 11] };

  function goto(pos, target, time = 1.9) {
    controls.enabled = false;
    fly = { t: 0, time: calm ? 0.001 : time, p0: camera.position.clone(), q0: controls.target.clone(), pos, target };
  }

  function focusView(i) {
    const c = place(i), out = c.clone().setY(0).normalize();
    const d = (portrait() ? 8.6 : 5.4);
    return { target: c.clone(), pos: c.clone().addScaledVector(out, d * 0.88).add(new THREE.Vector3(out.z * 1.1, d * 0.42, -out.x * 1.1)) };
  }

  /** Free area next to the instruction panel. */
  function insets() {
    if (state.mode !== 'product') return [0, 0];
    const r = $('#panel').getBoundingClientRect(), b = $('#transport').getBoundingClientRect();
    return size[0] > 860 ? [r.width + 24, b.height] : [0, size[1] - Math.min(r.top, b.top)];
  }

  /** Camera pose the timeline asks for at the current second. */
  const want = { pos: new THREE.Vector3(), target: new THREE.Vector3() };
  function directed() {
    const s = data(state.index).steps[state.step], k = s.cam;
    let i = 0;
    while (i < k.length - 2 && state.time >= k[i + 1][0]) i++;
    const a = k[i], b = k[i + 1] || a;
    let u = b === a ? 1 : THREE.MathUtils.clamp((state.time - a[0]) / (b[0] - a[0]), 0, 1);
    u = u * u * (3 - 2 * u);
    const v = a.map((x, j) => x + (b[j] - x) * u);
    const [ix, iy] = insets();
    const free = Math.max(0.35, (size[0] - ix) / Math.max(1, size[1] - iy));
    const az = THREE.MathUtils.degToRad(v[1]), ele = THREE.MathUtils.degToRad(v[2]);
    const d = v[3] * 0.01 * 1.16 * Math.max(1, 1.62 / free) * (size[1] / Math.max(1, size[1] - iy)) ** 0.6;
    want.target.set(v[4] * 0.01, v[6] * 0.01, -v[5] * 0.01).add(place(state.index));
    want.pos.set(Math.sin(az) * Math.cos(ele), Math.sin(ele), Math.cos(az) * Math.cos(ele)).multiplyScalar(d).add(want.target);
    return want;
  }

  // ---- the 2D view lies over the 3D one and shares its step
  const shield = (on) => { $('main').inert = on; $('.bar-top').inert = on; };
  const flat = createFlat({
    products, loadMap, has3d: true,
    onStep: (i) => { if (state.step !== i) setStep(i, false, true); writeHash(); },
    onClose: (i, ref) => {
      shield(false);
      setStep(i, false, true);
      if (ref) { state.selected = ref; renderChrome(); }
      $('#flat-open').focus();
    },
  });
  function openFlat() { state.playing = false; state.explode = false; shield(true); flat.open(state.index, state.step); }

  // ---- navigation
  function setMode(mode, index = state.index, { step = 0, instant = false, silent = false } = {}) {
    index = (index + N) % N;
    if (mode === 'product' && !products[index]) mode = 'focus';
    const was = state.mode, moved = index !== state.index;
    Object.assign(state, { mode, index, selected: null });
    if (mode !== 'product') { state.playing = false; state.explode = false; }
    document.body.dataset.mode = mode;
    [controls.minDistance, controls.maxDistance] = [0.2, 400];
    if (mode === 'overview') { const h = home(); goto(h.pos, h.target, 2.2); }
    if (mode === 'focus') { const v = focusView(index); goto(v.pos, v.target, was === 'overview' ? 2.4 : 1.9); load(index); }
    if (mode === 'product') {
      load(index);
      if (was !== 'product' || moved) { buildProduct(); }
      state.follow = true;
      setStep(step, !calm, true);
      const d = directed();
      goto(d.pos.clone(), d.target.clone(), 1.6);
    }
    if (instant && fly) fly.time = 0.001;
    renderChrome();
    if (!silent) writeHash();
  }

  function writeHash() {
    const p = products[state.index];
    const h = state.mode === 'product' ? `#/${p.id}/${state.step + 1}${flat.opened ? '/2d' : ''}` : state.mode === 'focus' && p ? `#/${p.id}` : ' ';
    history.replaceState(null, '', h === ' ' ? location.pathname + location.search : h);
  }

  function readHash() {
    const [, id, n] = location.hash.split('/');
    const i = products.findIndex((p) => p.id === id);
    const two = flatHash();
    if (flat.opened && !two) { flat.hide(); shield(false); }
    if (i < 0) return setMode('overview', 0, { instant: true, silent: true });
    if (two) { setMode('product', i, { step: two[1], instant: true, silent: true }); openFlat(); return; }
    const step = Number.parseInt(n, 10);
    if (step >= 1 && step <= products[i].steps.length) setMode('product', i, { step: step - 1, instant: true, silent: true });
    else setMode('focus', i, { instant: true, silent: true });
  }

  // ---- loading, nearest wish first
  const wishes = new Map();
  function load(i) {
    if (!products[i] || wishes.has(i)) return wishes.get(i);
    const p = products[i];
    const src = inline ? Uint8Array.from(atob(inline[p.id]), (c) => c.charCodeAt(0)).buffer : `products/${p.id}/card.glb?v=${p.v}`;
    const job = loadProduct(src, p).then((m) => {
      loaded[i] = m;
      m.pose(p.total);
      galaxy.places[i].body.add(m.root);
      renderer.compile(scene, camera);
      renderChrome();
      document.body.dataset.ready = String(loaded.filter(Boolean).length);
    }).catch((e) => {
      console.error(e);
      wishes.delete(i);
      $('#status').textContent = 'A 3D modell nem töltődött be. A leírás így is olvasható. Újratöltéssel próbáld újra.';
    });
    wishes.set(i, job);
    return job;
  }

  // ---- steps
  function setStep(i, play = !calm, force = false) {
    const steps = data(state.index).steps;
    i = THREE.MathUtils.clamp(i, 0, steps.length - 1);
    if (!force && i === state.step && !play) return;
    state.step = i;
    state.explode = false;
    state.selected = null;
    state.time = play ? steps[i].start : steps[i].end - 0.02;
    state.stopAt = steps[i].end - 0.02;
    state.playing = play;
    state.follow = true;
    renderStep();
    renderChrome();
    writeHash();
  }

  function seek(time) {
    const steps = data(state.index).steps;
    state.time = THREE.MathUtils.clamp(time, 0, data(state.index).total - 0.02);
    const i = Math.max(0, steps.findLastIndex((s) => s.start <= state.time));
    state.stopAt = data(state.index).total - 0.02;
    if (i !== state.step) { state.step = i; state.selected = null; renderStep(); renderChrome(); writeHash(); }
  }

  function togglePlay() {
    const end = data(state.index).total - 0.03;
    if (!state.playing) {
      if (state.time >= end) seek(0);
      state.stopAt = data(state.index).total - 0.02;
      state.explode = false;
      state.follow = true;
    }
    state.playing = !state.playing;
    renderChrome();
  }

  function toggleExplode() {
    state.explode = !state.explode;
    if (state.explode) {
      state.playing = false;
      seek(data(state.index).total);
      state.follow = false;
      const c = place(state.index).clone(), [ix, iy] = insets();
      const free = (size[0] - ix) / Math.max(1, size[1] - iy);
      goto(c.clone().add(new THREE.Vector3(-1.3, 1.5, 3.3).multiplyScalar(Math.max(1, 1.6 / free))), c, 1.4);
    } else state.follow = true;
    renderChrome();
  }

  function otherSide() {
    state.follow = false;
    const p = camera.position.clone().sub(controls.target);
    p.y *= -1;
    goto(p.add(controls.target), controls.target.clone(), 1.3);
    renderChrome();
  }

  // ---- interface
  const nameTags = galaxy.places.map((_, i) => {
    const b = el('button', 'tag' + (products[i] ? '' : ' soon'));
    b.type = 'button';
    b.append(el('b', '', products[i] ? products[i].name : 'Hamarosan'), el('span', '', products[i] ? `${products[i].steps.length} munkalépés` : `${i + 1}. hely`));
    b.addEventListener('click', () => (state.mode === 'focus' && state.index === i ? setMode('product', i) : setMode('focus', i)));
    $('#tags').append(b);
    return b;
  });
  let partTags = new Map();

  function buildProduct() {
    const p = data(state.index), list = $('#steps');
    list.replaceChildren(...p.steps.map((s, i) => {
      const li = el('li'), b = el('button', 'seg');
      b.type = 'button';
      b.style.setProperty('--cat', CATS[s.cat]);
      b.append(el('span', 'bar'), el('span', 'sr', `${i + 1}. lépés, művelet:`), el('span', 'op', s.op), el('span', 'nm', s.title));
      b.addEventListener('click', () => setStep(i));
      li.style.flexGrow = s.end - s.start;
      li.append(b);
      return li;
    }));
    $('#scrub').max = p.total;
    $('#product-name').textContent = p.name;
    partTags.forEach((t) => t.remove());
    partTags = new Map();
  }

  function renderStep() {
    const p = data(state.index), s = p.steps[state.step], box = $('#instruction');
    const top = el('div', 'step-head');
    top.append(el('span', 'num', String(state.step + 1)), el('span', 'of', `/ ${p.steps.length}`));
    const chip = el('span', 'chip', CAT_NAMES[s.cat]);
    chip.style.setProperty('--cat', CATS[s.cat]);
    const meta = el('p', 'meta');
    meta.append(chip, el('span', '', `Művelet: ${s.op}`), el('span', '', s.side));
    const todo = el('ol', 'do');
    s.do.forEach((x) => todo.append(el('li', '', x)));
    const kids = [top, el('h2', '', s.title), meta];
    if (s.note) kids.push(el('p', 'note', s.note));
    kids.push(todo);
    if (s.parts) kids.push(table('Alkatrészek', ['Hely', 'Cikkszám', 'Db', 'Megnevezés'], s.parts));
    if (s.tools) kids.push(table('Eszközök', ['Eszköz', 'Azonosító'], s.tools));
    box.replaceChildren(...kids);
    $('#panel').scrollTop = 0;
    $('#live').textContent = `${state.step + 1}. lépés: ${s.title}. ${s.do.join(' ')}`;
  }

  function renderChrome() {
    const p = products[state.index], prod = state.mode === 'product';
    $('#pager-name').textContent = p ? p.name : 'Hamarosan';
    $('#pager-info').textContent = state.mode === 'overview' ? `${products.length} termék, ${N - products.length} szabad hely` : p ? p.summary : 'Ide kerül a következő termék.';
    $('#open').hidden = !(state.mode === 'focus' && p);
    $('#all').hidden = state.mode === 'overview';
    $('#play').setAttribute('aria-label', state.playing ? 'Szünet' : 'Lejátszás');
    $('#play').classList.toggle('on', state.playing);
    for (const [id, v] of [['explode', state.explode], ['labels', state.labels], ['follow', state.follow]]) $(`#${id}`).setAttribute('aria-pressed', String(v));
    $('#prev-step').disabled = state.step === 0;
    $('#next-step').disabled = prod && state.step === p.steps.length - 1;
    $('#loading').hidden = !(p && state.mode !== 'overview' && !loaded[state.index]);
    document.querySelectorAll('#steps .seg').forEach((b, i) => (i === state.step ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current')));
    const sel = $('#part');
    sel.hidden = !(prod && state.selected);
    if (!sel.hidden) {
      const key = state.selected.startsWith('Smalls') ? 'Smalls' : state.selected, i = partInfo(p, key);
      $('#part-ref').textContent = key === 'Smalls' ? 'SMD' : key;
      $('#part-name').textContent = i.name;
      $('#part-info').textContent = i.info;
    }
  }

  const on = (id, f) => $(id).addEventListener('click', f);
  on('#prev', () => setMode('focus', state.mode === 'overview' ? state.index : state.index - 1));
  on('#next', () => setMode('focus', state.mode === 'overview' ? state.index : state.index + 1));
  on('#open', () => setMode('product'));
  on('#all', () => setMode('overview'));
  on('#back', () => setMode('focus'));
  on('#play', togglePlay);
  on('#prev-step', () => setStep(state.step - 1));
  on('#next-step', () => setStep(state.step + 1));
  on('#explode', toggleExplode);
  on('#side', otherSide);
  on('#flat-open', openFlat);
  on('#labels', () => { state.labels = !state.labels; renderChrome(); });
  on('#follow', () => { state.follow = !state.follow; fly = null; controls.enabled = true; renderChrome(); });
  on('#part-close', () => { state.selected = null; renderChrome(); });
  $('#scrub').addEventListener('input', (e) => { state.playing = false; state.explode = false; state.follow = true; seek(Number(e.target.value)); renderChrome(); });

  addEventListener('keydown', (e) => {
    if (flat.opened || e.altKey || e.ctrlKey || e.metaKey || e.target.id === 'scrub') return;
    const prod = state.mode === 'product';
    if (e.key === 'ArrowRight') prod ? setStep(state.step + 1) : $('#next').click();
    else if (e.key === 'ArrowLeft') prod ? setStep(state.step - 1) : $('#prev').click();
    else if (e.key === 'Escape') { if (state.selected) { state.selected = null; renderChrome(); } else if (state.mode !== 'overview') setMode(prod ? 'focus' : 'overview'); }
    else if (e.key === ' ' && prod && !(e.target instanceof HTMLButtonElement)) togglePlay();
    else if (e.key === 'Enter' && state.mode === 'focus' && !(e.target instanceof HTMLButtonElement)) setMode('product');
    else return;
    e.preventDefault();
  });
  addEventListener('hashchange', readHash);

  // ---- pointer: tap picks, drag orbits, zooming travels between the levels
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  let down = null, fingers = new Set();
  const cv = renderer.domElement;
  const aim = (e) => { ndc.set(e.clientX / size[0] * 2 - 1, 1 - e.clientY / size[1] * 2); ray.setFromCamera(ndc, camera); };
  const placeAt = () => {
    let best = -1, d = Infinity;
    const c = new THREE.Vector3();
    galaxy.places.forEach((p, i) => {
      const r = 1.7 * p.group.scale.x;
      if (ray.ray.distanceToPoint(p.group.getWorldPosition(c)) < r && camera.position.distanceTo(c) < d) { best = i; d = camera.position.distanceTo(c); }
    });
    return best;
  };
  cv.addEventListener('pointerdown', (e) => { fingers.add(e.pointerId); down = { x: e.clientX, y: e.clientY, moved: fingers.size > 1 }; });
  const release = (e) => fingers.delete(e.pointerId);
  cv.addEventListener('pointercancel', release);
  cv.addEventListener('pointermove', (e) => {
    if (down && fingers.size && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) {
      if (!down.moved && state.mode === 'product' && state.follow) { state.follow = false; renderChrome(); }
      down.moved = true;
    } else if (!fingers.size && e.pointerType === 'mouse') {
      aim(e);
      cv.style.cursor = state.mode === 'product' ? (loaded[state.index]?.pick(ray) ? 'pointer' : 'grab') : placeAt() >= 0 ? 'pointer' : 'grab';
    }
  });
  cv.addEventListener('pointerup', (e) => {
    release(e);
    if (!down || down.moved) return;
    aim(e);
    if (state.mode === 'product') { state.selected = loaded[state.index]?.pick(ray) || null; renderChrome(); return; }
    const i = placeAt();
    if (i < 0) return;
    if (state.mode === 'focus' && i === state.index) setMode('product', i); else setMode('focus', i);
  });
  let zoomIn = false, zoomPrev = 0, travelAt = 0;
  cv.addEventListener('wheel', (e) => { zoomIn = e.deltaY < 0; aim(e); if (state.follow && state.mode === 'product') { state.follow = false; renderChrome(); } travel(); }, { passive: true });
  function travel() {
    if (fly || performance.now() < travelAt) return;
    const d = camera.position.distanceTo(controls.target);
    const [, max] = LIMITS[state.mode];
    let done = true;
    if (state.mode === 'overview' && zoomIn && d < 44) {
      const i = placeAt();
      let best = i, score = Infinity;
      if (i < 0) galaxy.places.forEach((p, k) => { const s = ray.ray.distanceToPoint(p.group.position); if (s < score) { score = s; best = k; } });
      setMode('focus', best);
    } else if (state.mode === 'focus' && zoomIn && d < 3.6 && products[state.index]) setMode('product');
    else if (state.mode === 'focus' && !zoomIn && d > 11) setMode('overview');
    else if (state.mode === 'product' && !zoomIn && d > max * 0.8) setMode('focus');
    else done = false;
    if (done) travelAt = performance.now() + 900;
  }

  // ---- labels
  const v = new THREE.Vector3();
  function pin(node, world, visible) {
    if (visible) { v.copy(world).project(camera); visible = v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05; }
    node.classList.toggle('off', !visible);
    if (visible) node.style.transform = `translate(${((v.x + 1) / 2 * size[0]).toFixed(1)}px, ${((1 - v.y) / 2 * size[1]).toFixed(1)}px)`;
  }
  const w = new THREE.Vector3();
  function placeTags(targets) {
    galaxy.places.forEach((p, i) => {
      w.copy(p.group.position).y -= 1.25 * p.group.scale.y;
      pin(nameTags[i], w, state.mode === 'overview' || (state.mode === 'focus' && i !== state.index && !fly && camera.position.distanceTo(p.group.position) < 40));
      nameTags[i].tabIndex = state.mode === 'overview' ? 0 : -1;
    });
    const m = loaded[state.index];
    const show = state.mode === 'product' && state.labels && m && !fly ? (state.explode ? [...m.parts.keys()].filter((k) => /^J/.test(k) || (/^U/.test(k) && m.parts.get(k).box.max.x - m.parts.get(k).box.min.x > 0.09)) : targets) : [];
    for (const ref of show) if (!partTags.has(ref)) { const t = el('span', 'pin', ref); t.setAttribute('aria-hidden', 'true'); $('#tags').append(t); partTags.set(ref, t); }
    for (const [ref, t] of partTags) {
      const a = show.includes(ref) && m.anchor(ref, w);
      pin(t, w, Boolean(a));
    }
  }

  // ---- frame
  function resize() {
    size = [innerWidth, innerHeight];
    renderer.setPixelRatio(ratio); renderer.setSize(...size, false);
    composer.setPixelRatio(ratio); composer.setSize(...size);
    camera.aspect = size[0] / size[1];
    camera.fov = portrait() ? 54 : 42;
    camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize);

  let slow = 0, seen = 0;
  function adapt(ms) {
    if (quality || document.hidden || ++seen < 40 || ms > 400) return;
    slow = slow * 0.95 + (ms > 26 ? 1 : 0) * 0.05;
    if (slow < 0.7) return;
    slow = 0; seen = 0;
    if (ratio > 1) ratio = Math.max(1, ratio - 0.5);
    else if (renderer.shadowMap.enabled) { renderer.shadowMap.enabled = false; sun.castShadow = false; }
    else if (bloom.enabled) bloom.enabled = false;
    else if (ratio > 0.7) ratio = 0.7;
    else return;
    resize();
  }

  function frame(now) {
    // the first frame can carry an earlier stamp than the page start
    const ms = Math.max(0, now - last), dt = Math.min(0.1, ms / 1000);
    last = now;
    if (flat.opened) return; // nothing to see behind the drawing
    adapt(ms);
    if (!calm) clock += dt;
    const prod = state.mode === 'product', m = loaded[state.index], p = products[state.index];
    open += ((prod ? 1 : 0) - open) * (calm ? 1 : 1 - Math.exp(-dt * 4));
    if (Math.abs((prod ? 1 : 0) - open) < 0.001) open = prod ? 1 : 0;

    if (prod && state.playing && m && (!fly || fly.t > fly.time * 0.6)) {
      const t = Math.min(state.stopAt, state.time + dt);
      const stop = t >= state.stopAt;
      const keep = state.stopAt;
      seek(t);
      state.stopAt = keep;
      // a single step ends on its own last frame, so it must not roll over
      if (stop) { state.playing = false; renderChrome(); } else if (p.steps[state.step].start > t - dt) renderChrome();
    }
    if (prod) {
      $('#scrub').value = state.time;
      $('#scrub').setAttribute('aria-valuetext', `${state.step + 1}. lépés: ${p.steps[state.step].title}`);
      $('#steps').style.setProperty('--time', state.time);
      document.querySelectorAll('#steps .seg').forEach((b, i) => { const s = p.steps[i]; b.style.setProperty('--p', THREE.MathUtils.clamp((state.time - s.start) / (s.end - s.start - 0.03), 0, 1)); });
    }
    explodeK += ((state.explode ? 1 : 0) - explodeK) * (calm ? 1 : 1 - Math.exp(-dt * 4));
    if (explodeK < 0.002) explodeK = 0;

    if (fly) {
      fly.t += dt;
      const u = Math.min(1, fly.t / fly.time), e = u < 0.5 ? 8 * u ** 4 : 1 - (-2 * u + 2) ** 4 / 2;
      camera.position.lerpVectors(fly.p0, fly.pos, e);
      const far = fly.p0.distanceTo(fly.pos);
      camera.position.y += Math.sin(e * Math.PI) * Math.min(5, far * 0.12);
      controls.target.lerpVectors(fly.q0, fly.target, 1 - (1 - e) ** 1.6);
      camera.lookAt(controls.target);
      if (u >= 1) {
        fly = null;
        controls.enabled = true;
        [controls.minDistance, controls.maxDistance] = LIMITS[state.mode];
        controls.update();
      }
    } else if (prod && state.follow) {
      const d = directed(), k = calm ? 1 : 1 - Math.exp(-dt * 3.2);
      camera.position.lerp(d.pos, k);
      controls.target.lerp(d.target, k);
      camera.lookAt(controls.target);
    } else {
      controls.autoRotate = state.mode === 'overview' && !calm;
      controls.autoRotateSpeed = 0.18;
      controls.update(dt);
      const dist = camera.position.distanceTo(controls.target);
      if (fingers.size > 1 && Math.abs(dist - zoomPrev) > 0.005) {
        zoomIn = dist < zoomPrev; ndc.set(0, 0); ray.setFromCamera(ndc, camera);
        if (state.follow && prod) { state.follow = false; renderChrome(); }
        travel();
      }
      zoomPrev = dist;
    }

    // keep the product centred in the area the panel leaves free
    const [ix, iy] = insets(), k = calm ? 1 : 1 - Math.exp(-dt * 5);
    shift[0] += (ix / 2 - shift[0]) * k; shift[1] += (iy / 2 - shift[1]) * k;
    if (shift[0] > 0.5 || shift[1] > 0.5) camera.setViewOffset(...size, shift[0], shift[1], ...size); else camera.clearViewOffset();

    const c = place(state.index);
    sun.target.position.copy(c); sun.position.copy(c).add(v.set(-1.6, 3.6, 1.7));
    under.target.position.copy(c); under.position.copy(c).add(v.set(1, -3, 1.4));
    galaxy.update(clock, dt, camera, open, state.index, size[1], camera.position.distanceTo(controls.target));

    loaded.forEach((x, i) => {
      if (!x) return;
      const active = prod && i === state.index;
      if (active) x.pose(state.time, explodeK); else if (i !== state.index || open < 0.5 || !prod) x.pose(products[i].total, i === state.index ? explodeK : 0);
      const s = p?.steps[state.step];
      x.update(clock, dt, { idle: active ? 0.12 : 0.8, targets: active && !state.explode ? s.targets : [], color: active ? CATS[s.cat] : '#ffffff', selected: active ? state.selected : null });
    });
    scene.updateMatrixWorld();
    camera.updateMatrixWorld();
    placeTags(prod ? p.steps[state.step].targets : []);
    composer.render(dt);
  }

  resize();
  camera.position.set(30, 70, 150);
  readHash();
  if (state.mode === 'overview' && !calm) { camera.position.set(-40, 90, 170); fly.time = 3.4; fly.p0.copy(camera.position); }
  renderer.setAnimationLoop(frame);
  (async () => { for (let i = 0; i < products.length; i++) await load(i); })();
  window.kartya = { state, flat, setMode, setStep, seek, get flying() { return Boolean(fly); }, camera, controls };
}
