// The 2D workbench: a zoomable drawing with check-off, guided inspection, fault log and report.
import { $, el, CAT_NAMES, partInfo, sideName, table } from './shared.js';
import { at, drawSide, partList } from './board.js';

const KINDS = ['Forrasztási hiba', 'Hiányzik', 'Sérült', 'Ferde vagy nem ül fel', 'Rossz irány', 'Egyéb'];
const GAP = 7, NS = 'http://www.w3.org/2000/svg';
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const mm = (v) => v.toLocaleString('hu-HU', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const clock = (t) => new Date(t).toLocaleString('hu-HU', { dateStyle: 'short', timeStyle: 'short' });
const button = (text, cls, f) => { const b = el('button', cls, text); b.type = 'button'; b.addEventListener('click', f); return b; };

export function createFlat({ products, loadMap, onClose, onStep, has3d }) {
  const root = $('#flat'), svg = $('#flat-svg'), panel = $('#flat-panel');
  const cam = { x: 0, y: 0, k: 0.3 };
  let p = null, map = null, parts = [], byRef = new Map(), run = null;
  let step = 0, view = 'both', tab = 'step', picked = null, walk = null, measure = null, token = 0, anim = 0, opened = false, saved = true;

  // ---- what has been checked on the card at hand; stays in this browser
  const key = () => `kartya-run:${p.id}`;
  const fresh = () => ({ serial: '', started: Date.now(), steps: {}, faults: [] });
  function restore() {
    try {
      const r = JSON.parse(localStorage.getItem(key()));
      run = r && typeof r.steps === 'object' && r.steps && Array.isArray(r.faults) ? { ...fresh(), ...r } : fresh();
    } catch { run = fresh(); }
  }
  function save() { try { localStorage.setItem(key(), JSON.stringify(run)); saved = true; } catch { saved = false; } }
  const mark = (s) => { const m = run.steps[s.id] || {}; return { do: m.do || [], at: m.at || {}, time: m.time || 0 }; };
  const count = (s) => { const m = mark(s); return [s.do.filter((_, i) => m.do[i]).length + s.targets.filter((r) => m.at[r]).length, s.do.length + s.targets.length]; };
  const done = (s) => { const [a, b] = count(s); return a === b; };
  const faultsOf = (s) => run.faults.filter((f) => f.step === s.id);
  function put(s, change) {
    const m = mark(s);
    change(m);
    run.steps[s.id] = m;
    m.time = done(s) ? m.time || Date.now() : 0;
    save(); paint();
  }

  // ---- geometry
  const cap = (t) => t[0].toUpperCase() + t.slice(1);
  const cur = () => p.steps[step];
  const sidesOf = (s) => { const t = s.side.toLowerCase(), [a, b] = ['top', 'bottom'].map((x) => t.includes(sideName(p, x).slice(0, 3))); return a && b ? 'both' : b ? 'bottom' : 'top'; };
  const off = (side) => (view !== 'both' ? 0 : (side === 'top' ? -1 : 1) * (map.h / 2 + map.rail + GAP / 2));
  const shown = (side) => view === 'both' || view === side;
  const stage = (id) => p.steps.findIndex((s) => s.id === id);
  const spot = (x, y, side) => { const [a, b] = at(side)(x, y); return [a, b + off(side)]; };
  function sideFor(ref) { const q = byRef.get(ref); if (!q) return 'top'; const want = sidesOf(cur()); return want === 'both' || !q.through ? q.side : want; }
  function area(ref, side = sideFor(ref)) {
    const q = byRef.get(ref);
    const [x, y] = spot(q.x, q.y, side);
    return { x: x - q.w / 2, y: y - q.h / 2, w: q.w, h: q.h };
  }

  // ---- camera
  const box = () => { const r = svg.getBoundingClientRect(); return [Math.max(1, r.width), Math.max(1, r.height)]; };
  function apply() {
    const [w, h] = box();
    svg.setAttribute('viewBox', `${cam.x - w * cam.k / 2} ${cam.y - h * cam.k / 2} ${w * cam.k} ${h * cam.k}`);
    svg.style.setProperty('--u', cam.k);
    svg.classList.toggle('near', cam.k < 0.09);
  }
  const clampK = (k) => Math.min(1.4, Math.max(0.008, k));
  function move(to) {
    cancelAnimationFrame(anim);
    if (calm) { Object.assign(cam, to); apply(); return; }
    const a = { ...cam }, t0 = performance.now();
    const go = (t) => {
      const u = Math.min(1, Math.max(0, (t - t0) / 380)), e = 1 - (1 - u) ** 3;
      cam.k = a.k * (to.k / a.k) ** e; cam.x = a.x + (to.x - a.x) * e; cam.y = a.y + (to.y - a.y) * e;
      apply();
      if (u < 1) anim = requestAnimationFrame(go);
    };
    anim = requestAnimationFrame(go);
  }
  function frame(r, { least = 0, now = false } = {}) {
    const [w, h] = box(), top = walk ? 76 : 16, low = 64;
    const k = clampK(Math.max(least, r.w / Math.max(60, w - 40), r.h / Math.max(60, h - top - low)));
    const to = { k, x: r.x + r.w / 2, y: r.y + r.h / 2 + (low - top) / 2 * k };
    if (now) { Object.assign(cam, to); apply(); } else move(to);
  }
  function fit(now) {
    const w = Math.max(map.w + (map.left || 0) * 2, map.case ? map.case.l + 2 : 0) + 4, h = (map.h + map.rail * 2) * (view === 'both' ? 2 : 1) + (view === 'both' ? GAP : 0) + 2;
    frame({ x: -w / 2, y: -h / 2, w, h }, { now });
  }
  function zoom(f, px, py) {
    cancelAnimationFrame(anim);
    const r = svg.getBoundingClientRect(), dx = (px ?? r.left + r.width / 2) - r.left - r.width / 2, dy = (py ?? r.top + r.height / 2) - r.top - r.height / 2;
    const k = clampK(cam.k * f);
    cam.x += dx * (cam.k - k); cam.y += dy * (cam.k - k); cam.k = k;
    apply();
  }
  const toMap = (e) => { const r = svg.getBoundingClientRect(); return [cam.x + (e.clientX - r.left - r.width / 2) * cam.k, cam.y + (e.clientY - r.top - r.height / 2) * cam.k]; };
  /** Screen millimetres back to the board: which side, and where on it. */
  function toBoard([a, b]) {
    const side = view === 'both' ? (b < 0 ? 'top' : 'bottom') : view;
    const y = -(b - off(side));
    return { side, x: side === 'top' ? a : -a, y };
  }

  // ---- drawing
  function drawBoard() {
    root.querySelectorAll('[data-side]').forEach((b) => { if (b.dataset.side !== 'both') b.textContent = cap(sideName(p, b.dataset.side)); });
    svg.innerHTML = ['top', 'bottom'].filter(shown).map((side) => `<g data-board="${side}" transform="translate(0 ${off(side)})">${drawSide(map, side, parts)}</g>`).join('') + '<g id="flat-over"></g>';
    apply();
  }
  const node = (name, attrs, text) => { const e = document.createElementNS(NS, name); for (const k in attrs) e.setAttribute(k, attrs[k]); if (text != null) e.textContent = text; return e; };
  function paintMap() {
    if (!map) return;
    const s = cur(), m = mark(s), over = $('#flat-over'), kids = [];
    svg.classList.toggle('no-rail', stage('depanel') >= 0 && step > stage('depanel'));
    svg.querySelectorAll('.b-part').forEach((g) => {
      const q = byRef.get(g.dataset.ref);
      g.classList.toggle('ghost', Boolean(q.from) && stage(q.from) > step);
    });
    svg.querySelectorAll('.b-label').forEach((g) => g.classList.toggle('ghost', stage(g.dataset.from) > step));
    svg.querySelectorAll('[data-in]').forEach((g) => g.classList.toggle('away', !g.dataset.in.split(' ').includes(s.id)));
    svg.classList.toggle('case-only', Boolean(map.case) && s.id === 'bu');
    const ring = (ref, side, cls, tag) => {
      const r = area(ref, side), pad = 0.8;
      kids.push(node('rect', { class: `o-ring ${cls}`, x: r.x - pad, y: r.y - pad, width: r.w + 2 * pad, height: r.h + 2 * pad, rx: 0.8, 'data-ref': ref }));
      if (tag) { const g = node('g', { class: `o-tag ${cls}`, transform: `translate(${r.x + r.w / 2} ${r.y - pad})` }); const i = node('g', { class: 'o-fix' }); const wide = ref.length * 8 + (tag === true ? 14 : 28); i.append(node('rect', { x: -wide / 2, y: -21, width: wide, height: 19, rx: 4 }), node('text', { x: 0, y: -7 }, tag === true ? ref : `${ref} ${tag}`)); g.append(i); kids.push(g); }
    };
    for (const ref of s.targets) {
      if (!byRef.has(ref)) continue;
      const v = m.at[ref], cls = v === 'ok' ? 'ok' : v === 'bad' ? 'bad' : 'todo';
      const sides = sidesOf(s) === 'both' ? [byRef.get(ref).side] : [sideFor(ref)];
      for (const side of sides) if (shown(side)) ring(ref, side, cls + (walk && walk.ref === ref ? ' now' : ''), v === 'ok' ? '✓' : v === 'bad' ? '!' : true);
    }
    if (picked?.ref && shown(picked.side)) ring(picked.ref, picked.side, 'pick', !s.targets.includes(picked.ref));
    const dot = (x, y, side, cls, text) => { const [a, b] = spot(x, y, side), g = node('g', { class: `o-dot ${cls}`, transform: `translate(${a} ${b})` }), i = node('g', { class: 'o-fix' }); i.append(node('circle', { r: 9 }), node('text', { y: 4 }, text)); g.append(i); kids.push(g); };
    run.faults.forEach((f, i) => { if (shown(f.side)) dot(f.x, f.y, f.side, 'fault', String(i + 1)); });
    if (picked && !picked.ref && shown(picked.side)) dot(picked.x, picked.y, picked.side, 'point', '+');
    if (measure?.length) {
      const q = measure.map((a) => spot(a.x, a.y, a.side));
      if (q[1]) kids.push(node('line', { class: 'o-line', x1: q[0][0], y1: q[0][1], x2: q[1][0], y2: q[1][1] }));
      measure.forEach((a) => dot(a.x, a.y, a.side, 'gauge', ''));
    }
    over.replaceChildren(...kids);
  }

  // ---- side panel
  function check(label, on, f) {
    const l = el('label', 'f-check'), i = el('input');
    i.type = 'checkbox'; i.checked = on;
    i.addEventListener('change', () => f(i.checked));
    l.append(i, el('span', '', label));
    return l;
  }
  const toStep = (i) => button(`${i + 1}. ${p.steps[i].title}`, 'f-link', () => go(i));
  function paintPanel() {
    const s = cur(), m = mark(s), kids = [];
    root.querySelectorAll('[data-tab]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tab === tab)));
    if (tab === 'kit') {
      const gather = (list, id) => { const all = new Map(); p.steps.forEach((x, i) => (x[list] || []).forEach((r) => { const k = r[id]; if (!all.has(k)) all.set(k, { r, at: [] }); all.get(k).at.push(i); })); return [...all.values()]; };
      const links = (list) => { const d = el('div'); list.forEach((i) => d.append(toStep(i))); return d; };
      kids.push(el('h2', '', 'Mire lesz szükség?'), el('p', 'f-muted', 'A teljes munkautasítás összesítése. A lépésre kattintva odaugrasz.'));
      kids.push(table('Alkatrészek', ['Cikkszám', 'Hely', 'Db', 'Lépés'], gather('parts', 1).map(({ r, at: a }) => [r[1], r[0], r[2], links(a)])));
      kids.push(table('Eszközök és beállítások', ['Eszköz', 'Azonosító', 'Lépés'], gather('tools', 1).map(({ r, at: a }) => [r[0], r[1], links(a)])));
      panel.replaceChildren(...kids);
      return;
    }
    kids.push(el('h2', '', `${step + 1}. ${s.title}`), el('p', 'f-muted', `Művelet: ${s.op}. ${CAT_NAMES[s.cat]}, ${s.side.toLowerCase()}.`));
    if (s.note) kids.push(el('p', 'f-note', s.note));
    const todo = el('div', 'f-do');
    s.do.forEach((x, i) => todo.append(check(x, Boolean(m.do[i]), (v) => put(s, (k) => { k.do[i] = v; }))));
    kids.push(todo);
    if (s.targets.length) {
      const sec = el('section', 'block'), chips = el('div', 'f-chips'), left = s.targets.filter((r) => !m.at[r]).length;
      s.targets.forEach((r) => {
        const v = m.at[r], b = button(r + (v === 'ok' ? ' ✓' : v === 'bad' ? ' !' : ''), `f-chip ${v || ''}`, () => startWalk(r));
        b.setAttribute('aria-label', `${r}, ${v === 'ok' ? 'rendben' : v === 'bad' ? 'hibás' : 'még nincs ellenőrizve'}. Megnyitás a rajzon`);
        chips.append(b);
      });
      sec.append(el('h3', '', `Jelölt helyek: ${s.targets.length - left} / ${s.targets.length} ellenőrizve`), chips);
      if (left) sec.append(button(left === s.targets.length ? 'Végigvezetés a helyeken' : 'Végigvezetés folytatása', 'f-btn', () => startWalk()));
      kids.push(sec);
    }
    if (s.parts) kids.push(table('Alkatrészek', ['Hely', 'Cikkszám', 'Db', 'Megnevezés'], s.parts));
    if (s.tools) kids.push(table('Eszközök', ['Eszköz', 'Azonosító'], s.tools));
    panel.replaceChildren(...kids);
  }

  function paint() {
    const ready = p.steps.filter(done).length, live = root.contains(document.activeElement) ? document.activeElement : null;
    const where = live && panel.contains(live) ? [...panel.querySelectorAll('button, input')].indexOf(live) : -1;
    $('#flat-title').textContent = p.name;
    $('#flat-progress').textContent = `${ready} / ${p.steps.length} lépés kész${run.faults.length ? `, ${run.faults.length} hiba` : ''}${saved ? '' : '. A böngésző nem engedi a mentést!'}`;
    [...$('#flat-steps').children].forEach((li, i) => {
      const s = p.steps[i], b = li.firstChild, [a, n] = count(s), bad = faultsOf(s).length;
      i === step ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current');
      b.classList.toggle('done', a === n);
      b.querySelector('.st').textContent = (a === n ? 'Kész' : `${a} / ${n}`) + (bad ? `, ${bad} hiba` : '');
    });
    root.querySelectorAll('[data-side]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.side === view)));
    $('#flat-measure').setAttribute('aria-pressed', String(Boolean(measure)));
    $('#flat-prev').disabled = step === 0;
    $('#flat-next').disabled = step === p.steps.length - 1;
    paintPanel(); paintMap(); paintWalk(); paintInfo();
    if (where >= 0) panel.querySelectorAll('button, input')[where]?.focus({ preventScroll: true });
  }

  // ---- guided inspection: one marked place after the other
  function startWalk(ref = cur().targets.find((r) => !mark(cur()).at[r])) {
    if (!map || !byRef.has(ref)) return;
    walk = { ref }; picked = null; measure = null;
    const side = sideFor(ref);
    if (!shown(side)) { view = side; drawBoard(); }
    paint();
    frame(area(ref), { least: 0.07 });
    $('#flat-live').textContent = `${ref}, ${cur().targets.indexOf(ref) + 1}. hely`;
  }
  function endWalk() { walk = null; paint(); fit(); }
  function nextSpot() {
    const t = cur().targets, m = mark(cur()), i = t.indexOf(walk.ref);
    const ref = [...t.slice(i + 1), ...t.slice(0, i)].find((r) => !m.at[r]);
    if (ref) return startWalk(ref);
    endWalk();
    $('#flat-live').textContent = 'Minden jelölt hely ellenőrizve.';
    panel.focus({ preventScroll: true });
  }
  function paintWalk() {
    const box_ = $('#flat-walk'), had = box_.contains(document.activeElement);
    box_.hidden = !walk;
    if (!walk) return;
    const s = cur(), t = s.targets, v = mark(s).at[walk.ref];
    const ok = button('Rendben', 'f-btn f-ok', () => {
      // a place with a logged fault is only cleared by deleting the fault
      if (!run.faults.some((f) => f.step === s.id && f.ref === walk.ref)) put(s, (k) => { k.at[walk.ref] = 'ok'; });
      nextSpot();
    });
    if (v === 'bad') ok.textContent = 'Tovább';
    const text = el('div', 'f-grow');
    text.append(el('strong', '', walk.ref), el('span', '', `${t.indexOf(walk.ref) + 1} / ${t.length}${v === 'ok' ? ', rendben' : v === 'bad' ? ', hibás' : ''}`));
    const kids = [text, ok, button('Hiba', 'f-btn f-bad', () => askFault({ ...place(walk.ref), ref: walk.ref }, nextSpot))];
    if (v === 'ok') kids.push(button('Visszavonás', 'f-btn', () => put(s, (k) => { delete k.at[walk.ref]; })));
    kids.push(button('Kilépés', 'f-btn', endWalk));
    box_.replaceChildren(...kids);
    if (had || document.activeElement === document.body) ok.focus({ preventScroll: true });
  }

  // ---- a picked part or point
  const place = (ref) => { const q = byRef.get(ref); return { ref, x: q.x, y: q.y, side: sideFor(ref) }; };
  function pick(what, zoomIn) {
    picked = what; walk = null; measure = null;
    if (what?.ref && !shown(what.side)) { view = what.side; drawBoard(); }
    paint();
    if (what?.ref && zoomIn) frame(area(what.ref, what.side), { least: 0.05 });
  }
  function paintInfo() {
    const c = $('#flat-info');
    c.hidden = !(picked || measure);
    if (c.hidden) return;
    const text = el('div', 'f-grow'), kids = [text];
    if (measure) {
      const [a, b] = measure;
      if (!b) text.append(el('strong', '', 'Mérés'), el('span', '', a ? 'Kattints a második pontra.' : 'Kattints az első pontra. A furatok és alkatrészek közepére ráugrik.'));
      else {
        const x = Math.abs(a.x - b.x), y = Math.abs(a.y - b.y);
        text.append(el('strong', '', `${mm(Math.hypot(x, y))} mm`), el('span', '', `Vízszintesen ${mm(x)} mm, függőlegesen ${mm(y)} mm. A rajzról számolt, tájékoztató érték.`));
      }
      kids.push(button('Mérés vége', 'f-btn', () => { measure = null; paint(); }));
    } else {
      const f = picked.ref && partInfo(p, picked.ref);
      text.append(el('strong', '', picked.ref ? `${picked.ref}: ${f.name}` : 'Pont a kártyán'), el('span', '', picked.ref ? f.info : `${cap(sideName(p, picked.side))} oldal, a közepétől ${mm(picked.x)} és ${mm(picked.y)} mm-re`));
      const used = picked.ref ? p.steps.map((s, i) => (s.targets.includes(picked.ref) ? i : -1)).filter((i) => i >= 0) : [];
      if (used.length) { const d = el('div', 'f-used'); d.append(el('span', '', 'Lépések:')); used.forEach((i) => d.append(toStep(i))); text.append(d); }
      kids.push(button('Hiba rögzítése', 'f-btn f-bad', () => askFault(picked)));
      if (picked.ref && has3d) kids.push(button('Megnézem 3D-ben', 'f-btn', () => close(picked.ref)));
      kids.push(button('Bezárás', 'f-btn', () => pick(null)));
    }
    c.replaceChildren(...kids);
  }

  // ---- fault log
  $('#fault-kinds').append(...KINDS.map((k, i) => { const l = el('label', 'f-check'), r = el('input'); r.type = 'radio'; r.name = 'kind'; r.value = k; r.required = true; r.checked = !i; l.append(r, el('span', '', k)); return l; }));
  let after = null;
  function askFault(where, then) {
    after = { where, then, step: cur() };
    $('#fault-title').textContent = `Hiba: ${where.ref || 'pont a kártyán'}, ${step + 1}. lépés`;
    $('#flat-fault form').reset();
    $('#fault-kinds input').checked = true;
    $('#flat-fault').returnValue = '';
    $('#flat-fault').showModal();
  }
  $('#flat-fault').addEventListener('close', () => {
    const a = after;
    after = null;
    if (!a || $('#flat-fault').returnValue !== 'save') return;
    const { x, y, side, ref = null } = a.where;
    run.faults.push({ step: a.step.id, ref, x, y, side, kind: $('#flat-fault input:checked').value, note: $('#fault-note').value.trim(), time: Date.now() });
    if (ref && a.step.targets.includes(ref)) put(a.step, (k) => { k.at[ref] = 'bad'; }); else { save(); paint(); }
    $('#flat-live').textContent = 'A hibát elmentettük.';
    if (a.then && walk) a.then();
  });
  function dropFault(i) {
    const [f] = run.faults.splice(i, 1), s = p.steps.find((x) => x.id === f.step);
    if (s && f.ref && !run.faults.some((o) => o.step === f.step && o.ref === f.ref)) put(s, (k) => { delete k.at[f.ref]; }); else { save(); paint(); }
    paintReport();
    $('#report-close').focus();
  }

  // ---- report
  const stepName = (id) => { const i = stage(id); return i < 0 ? id : `${i + 1}. ${p.steps[i].title}`; };
  const state = (s) => { const [a, n] = count(s); return a === n ? 'Kész' : a ? `Folyamatban, ${a} / ${n}` : 'Nincs elkezdve'; };
  function paintReport() {
    const body = $('#report-body'), l = el('label', 'f-field', 'Kártya sorozatszáma'), i = el('input');
    i.value = run.serial; i.maxLength = 60; i.autocomplete = 'off'; i.id = 'report-serial';
    i.addEventListener('input', () => { run.serial = i.value; save(); });
    l.append(i);
    const kids = [el('p', 'f-muted', `${p.name}. Kezdés: ${clock(run.started)}. Csak ebben a böngészőben tárolódik.`), l];
    kids.push(run.faults.length
      ? table('Hibák', ['Sz.', 'Hely', 'Hiba', 'Lépés', ''], run.faults.map((f, n) => { const b = button('Törlés', 'f-link no-print', () => dropFault(n)); b.setAttribute('aria-label', `${n + 1}. hiba törlése`); return [n + 1, f.ref || `${sideName(p, f.side)} (${mm(f.x)}; ${mm(f.y)})`, f.kind + (f.note ? `: ${f.note}` : ''), stepName(f.step), b]; }))
      : el('p', '', 'Nincs rögzített hiba.'));
    kids.push(table('Lépések', ['Lépés', 'Művelet', 'Állapot', 'Elkészült'], p.steps.map((s) => [stepName(s.id), s.op, state(s), mark(s).time ? clock(mark(s).time) : ''])));
    body.replaceChildren(...kids);
    $('#report-status').textContent = '';
    disarm();
  }
  function csv() {
    // leading =, +, - and @ would run as a formula in a spreadsheet
    const cell = (v) => { let t = String(v ?? ''); if (/^[=+\-@\t\r]/.test(t)) t = `'${t}`; return `"${t.replace(/"/g, '""')}"`; };
    const rows = [['Termék', p.name], ['Sorozatszám', run.serial], ['Kezdés', clock(run.started)], [], ['Lépés', 'Művelet', 'Állapot', 'Elkészült'],
      ...p.steps.map((s) => [stepName(s.id), s.op, state(s), mark(s).time ? clock(mark(s).time) : '']), [], ['Hiba', 'Hely', 'Oldal', 'X (mm)', 'Y (mm)', 'Típus', 'Megjegyzés', 'Lépés', 'Időpont'],
      ...run.faults.map((f, i) => [i + 1, f.ref || 'pont', sideName(p, f.side), `${mm(f.x).replace('−', '-')}`, `${mm(f.y).replace('−', '-')}`, f.kind, f.note, stepName(f.step), clock(f.time)])];
    const text = '\ufeff' + rows.map((r) => r.map((v) => (/^-?\d+,\d$/.test(String(v)) ? v : cell(v))).join(';')).join('\r\n');
    const a = el('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
    a.download = `jegyzokonyv-${(run.serial || p.id).replace(/[^\w-]+/g, '_')}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    $('#report-status').textContent = 'A táblázat letöltése elindult.';
  }
  let armed = false;
  function disarm() { armed = false; $('#report-new').textContent = 'Új kártya kezdése'; $('#report-new').classList.remove('f-bad'); }
  $('#report-new').addEventListener('click', () => {
    if (!armed) { armed = true; $('#report-new').textContent = 'Biztos? Minden jelölés törlődik'; $('#report-new').classList.add('f-bad'); return; }
    run = fresh(); save(); walk = null; picked = null;
    $('#flat-report').close();
    go(0);
  });
  $('#flat-report-open').addEventListener('click', () => { paintReport(); $('#flat-report').showModal(); });
  $('#report-close').addEventListener('click', () => $('#flat-report').close());
  $('#report-csv').addEventListener('click', csv);
  $('#report-print').addEventListener('click', () => window.print());

  // ---- search
  const plain = (t) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  function search() {
    const q = plain($('#flat-q').value.trim()), hits = $('#flat-hits'), found = [];
    hits.hidden = !q;
    if (!q) return;
    const add = (head, sub, f) => { const b = button('', 'f-hit', () => { $('#flat-q').value = ''; hits.hidden = true; f(); }); b.append(el('strong', '', head), el('span', '', sub)); found.push(b); };
    const rank = (r) => { const t = plain(r); return t === q ? 0 : t.startsWith(q) ? 1 : 9; };
    if (map) parts.filter((x) => rank(x.ref) < 9).sort((a, b) => rank(a.ref) - rank(b.ref) || a.ref.localeCompare(b.ref, 'hu', { numeric: true })).slice(0, 8)
      .forEach((x) => add(x.ref, `${partInfo(p, x.ref).name}, ${sideName(p, x.side)} oldal`, () => pick({ ref: x.ref, x: x.x, y: x.y, side: x.side }, true)));
    if (q.length > 1) p.steps.forEach((s, i) => {
      const line = [...(s.parts || []), ...(s.tools || [])].map((r) => r.join(' ')).concat(s.title, `Művelet ${s.op}`, s.do, s.note || '').find((t) => plain(t).includes(q));
      if (line) add(`${i + 1}. ${s.title}`, line, () => go(i));
    });
    hits.replaceChildren(...(found.length ? found : [el('p', '', 'Nincs találat. Próbáld a jelölést (J4), vagy a cikkszám egy részét.')]));
  }
  $('#flat-q').addEventListener('input', search);
  $('#flat-q').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('#flat-hits button')?.click(); if (e.key === 'ArrowDown') { e.preventDefault(); $('#flat-hits button')?.focus(); } });
  $('#flat-hits').addEventListener('keydown', (e) => { const d = { ArrowDown: 'nextElementSibling', ArrowUp: 'previousElementSibling' }[e.key]; if (d) { e.preventDefault(); (e.target[d] || $('#flat-q')).focus(); } });
  root.addEventListener('pointerdown', (e) => { if (!e.target.closest('.f-search')) $('#flat-hits').hidden = true; });

  // ---- pointer on the drawing
  const fingers = new Map();
  let start = null, spread = 0;
  svg.addEventListener('pointerdown', (e) => { cancelAnimationFrame(anim); fingers.set(e.pointerId, [e.clientX, e.clientY]); start = { x: e.clientX, y: e.clientY, moved: fingers.size > 1 }; spread = 0; });
  svg.addEventListener('pointermove', (e) => {
    const was = fingers.get(e.pointerId);
    if (!was || !start) return;
    if (!start.moved && Math.hypot(e.clientX - start.x, e.clientY - start.y) < 5) return;
    if (!svg.hasPointerCapture(e.pointerId)) svg.setPointerCapture(e.pointerId);
    start.moved = true;
    fingers.set(e.pointerId, [e.clientX, e.clientY]);
    const n = fingers.size;
    cam.x -= (e.clientX - was[0]) * cam.k / n; cam.y -= (e.clientY - was[1]) * cam.k / n;
    if (n === 2) {
      const [a, b] = [...fingers.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (spread) zoom(spread / d, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
      spread = d;
    }
    apply();
  });
  const lift = (e) => { fingers.delete(e.pointerId); spread = 0; };
  svg.addEventListener('pointercancel', lift);
  svg.addEventListener('pointerleave', (e) => { if (!svg.hasPointerCapture(e.pointerId)) lift(e); });
  svg.addEventListener('pointerup', (e) => {
    const tap = fingers.has(e.pointerId) && start && !start.moved;
    lift(e);
    if (!tap || !map) return;
    const b = toBoard(toMap(e));
    if (measure) {
      const snap = [...parts.filter((q) => q.side === b.side || q.through).map((q) => [q.x, q.y]), ...map.drill].map(([x, y]) => ({ x, y, d: Math.hypot(x - b.x, y - b.y) })).sort((x, y) => x.d - y.d)[0];
      if (snap && snap.d < 9 * cam.k) { b.x = snap.x; b.y = snap.y; }
      if (measure.length === 1 && measure[0].side !== b.side) measure = [];
      measure = measure.length === 2 ? [b] : [...measure, b];
      paint();
      return;
    }
    const ref = e.target.closest?.('[data-ref]')?.dataset.ref;
    if (ref && cur().targets.includes(ref) && walk) return startWalk(ref);
    if (ref) return pick({ ...place(ref), side: b.side });
    const inside = Math.abs(b.x) <= map.w / 2 && Math.abs(b.y) <= map.h / 2;
    pick(inside ? b : null);
  });
  svg.addEventListener('dblclick', (e) => zoom(0.5, e.clientX, e.clientY));
  svg.addEventListener('wheel', (e) => { e.preventDefault(); zoom(Math.exp(Math.max(-60, Math.min(60, e.deltaY * (e.deltaMode ? 20 : 1))) * 0.004), e.clientX, e.clientY); }, { passive: false });
  new ResizeObserver(() => { if (opened && map) apply(); }).observe(svg);

  // ---- buttons and keys
  function setView(v) { if (!map) return; view = v; picked = null; measure = measure && []; walk = null; drawBoard(); paint(); fit(true); }
  root.querySelectorAll('[data-side]').forEach((b) => b.addEventListener('click', () => setView(b.dataset.side)));
  root.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => { tab = b.dataset.tab; panel.scrollTop = 0; paint(); }));
  $('#flat-in').addEventListener('click', () => zoom(0.7));
  $('#flat-out').addEventListener('click', () => zoom(1 / 0.7));
  $('#flat-fit').addEventListener('click', () => map && fit());
  $('#flat-measure').addEventListener('click', () => { measure = measure ? null : []; picked = null; walk = null; paint(); });
  $('#flat-prev').addEventListener('click', () => go(step - 1));
  $('#flat-next').addEventListener('click', () => go(step + 1));
  $('#flat-close').addEventListener('click', () => close());
  addEventListener('keydown', (e) => {
    if (!opened || e.altKey || e.ctrlKey || e.metaKey || document.querySelector('dialog[open]')) return;
    if (e.key === 'Escape') {
      if (!$('#flat-hits').hidden) { $('#flat-hits').hidden = true; $('#flat-q').focus(); } else if (walk) endWalk(); else if (picked || measure) { picked = measure = null; paint(); } else close();
      return;
    }
    if (e.target.matches('input[type="search"], textarea')) return;
    if (e.key === 'ArrowRight') go(step + 1);
    else if (e.key === 'ArrowLeft') go(step - 1);
    else if (e.key === '/') $('#flat-q').focus();
    else if (e.key === '+') zoom(0.7);
    else if (e.key === '-') zoom(1 / 0.7);
    else if (e.key === '0' && map) fit();
    else return;
    e.preventDefault();
  });

  // ---- steps, opening and closing
  function go(i, now = false) {
    if (i < 0 || i >= p.steps.length) return;
    step = i; walk = picked = measure = null; tab = 'step';
    const v = sidesOf(cur());
    if (map) { view = v; drawBoard(); }
    paint();
    if (map) fit(now);
    panel.scrollTop = 0;
    $('#flat-steps').children[i].scrollIntoView({ block: 'nearest', inline: 'center' });
    $('#flat-live').textContent = `${i + 1}. lépés: ${cur().title}`;
    onStep(i);
  }
  async function open(index, at_ = 0) {
    const mine = ++token, same = p === products[index];
    p = products[index]; opened = true;
    root.hidden = false;
    document.body.classList.add('flat-open');
    restore();
    if (!same) {
      map = null; svg.replaceChildren();
      $('#flat-steps').replaceChildren(...p.steps.map((s, i) => { const li = el('li'), b = button('', 'f-step', () => go(i)); b.append(el('span', 'no', String(i + 1)), el('span', 'nm', s.title), el('span', 'st')); li.append(b); return li; }));
    }
    go(at_, true);
    $('#flat-title').focus({ preventScroll: true });
    if (map) return;
    try {
      const m = await loadMap(p);
      if (mine !== token) return;
      map = m; parts = partList(m); byRef = new Map(parts.map((x) => [x.ref, x]));
      go(step, true);
      root.dataset.ready = p.id;
    } catch (e) {
      console.error(e);
      if (mine === token) $('#flat-live').textContent = $('#flat-progress').textContent = 'A rajz nem töltődött be. Az utasítás így is használható, a rajzhoz töltsd újra az oldalt.';
    }
  }
  function close(ref) {
    if (!opened) return;
    hide();
    onClose(step, ref);
  }
  function hide() { opened = false; token++; cancelAnimationFrame(anim); root.hidden = true; document.body.classList.remove('flat-open'); }
  return { open, hide, get opened() { return opened; }, get step() { return step; }, get camera() { return cam; } };
}
