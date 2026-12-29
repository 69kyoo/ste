// node build.mjs [--models] [--products dir] [--inline file.html]
//   --models   rebuild the GLBs with Blender (PYTHON must point at a python with bpy + pillow)
//   --products another product folder (default: ./products)
//   --inline   write one self-contained HTML file instead of ../../kartya
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import * as esbuild from 'esbuild';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, resample, meshopt } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';

const here = path.dirname(fileURLToPath(import.meta.url));
const site = path.resolve(here, '../..');
const arg = (n) => { const i = process.argv.indexOf(n); return i < 0 ? null : process.argv[i + 1]; };
const src = path.resolve(arg('--products') || path.join(here, 'products'));
const inlineTo = arg('--inline');
const out = inlineTo ? path.join(src, '.build') : path.join(site, 'kartya');
const read = (f) => fs.readFileSync(f, 'utf8');
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
fs.mkdirSync(out, { recursive: true });

const catalog = JSON.parse(read(path.join(src, 'catalog.json')));
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });

const products = [], maps = {};
// every file is linked with a fingerprint, so a cached old one never meets a new page
const tag = (...parts) => { const h = createHash('sha256'); parts.forEach((x) => h.update(x)); return h.digest('hex').slice(0, 10); };
// the models do not depend on each other, so Blender builds them side by side
await Promise.all(catalog.products.map(async (id) => {
  const layout = path.join(src, id, 'layout.json'), work = path.join(src, id, '.cache');
  if (!process.argv.includes('--models') && fs.existsSync(path.join(work, 'card.glb'))) return;
  const script = JSON.parse(read(layout)).builder === 'tht' ? 'build_tht.py' : 'build_card.py';
  const { stdout } = await promisify(execFile)(process.env.PYTHON || 'python3', [path.join(here, script), layout, work], { maxBuffer: 1 << 28, env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } });
  console.log(id, stdout.trim().split('\n').at(-1));
}));
for (const id of catalog.products) {
  const dir = path.join(src, id), work = path.join(dir, '.cache'), dest = path.join(out, 'products', id);
  const doc = await io.read(path.join(work, 'card.glb'));
  await doc.transform(dedup(), resample(), prune({ keepAttributes: true }), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  fs.mkdirSync(dest, { recursive: true });
  await io.write(path.join(dest, 'card.glb'), doc);
  const time = JSON.parse(read(path.join(work, 'timeline.json'))), text = JSON.parse(read(path.join(dir, 'content.json')));
  const steps = time.steps.map((t) => {
    const c = text.steps.find((s) => s.id === t.id);
    if (!c) throw new Error(`${id}: missing text for step ${t.id}`);
    return { ...c, ...t };
  });
  // the 2D drawing needs the plain geometry only: short rows instead of named fields
  const l = JSON.parse(read(path.join(dir, 'layout.json'))), r2 = (v) => Math.round(v * 100) / 100, bit = (s) => (s === 'bottom' ? 1 : 0);
  const map = {
    w: l.w, h: l.h, rail: l.rail, left: l.left, side_strip: l.side_strip, outline: l.outline, conns: l.conns, press: l.press, smd: l.smd,
    dsub: l.conns && { w: 30.8, depth: 12.5, lock: 12.5, shell: [18.6, 9.6], pins: [], ...l.dsub },
    rail_a: l.rail_a, labels: l.labels?.map((q) => { const up = Math.abs(Math.sin(q.rot || 0)) > 0.7; return [q.text, q.x, q.y, up ? q.h : q.w, up ? q.w : q.h, bit(q.side), 'rail' in q ? 1 : 0, q.present ? '' : l.flow.find((s) => s.id === q.step).id, ...(up ? [1] : [])]; }),
    // h is the size along y, as for every other part; from: the step that puts it on the board
    tht: l.tht?.map((q) => ({ ref: q.ref, kind: q.kind, x: q.x, y: q.y, w: q.w, h: q.d, face: q.face || [0, -1], inner: q.kind === 'box10' ? q.inner : undefined, pins: q.pins, locks: q.locks, from: l.flow.find((s) => s.kind === 'place' && s.refs.includes(q.ref))?.id })),
    case: l.case, tapes: l.tapes,
    rings: l.tht && [...(l.rings || []), ...(l.plated || []).map(([x, y, r]) => [x, y, r])], dots: l.dots?.map(([x, y, r, s]) => [x, y, r, bit(s)]),
    drill: [...(l.drill || []), ...(l.holes || []).map(([x, y]) => [x, y, 3.4])], fids: l.fids || [],
    parts: l.parts.map((q) => [q.ref, q.type, q.x, q.y, q.w, q.h, bit(q.side)]),
    pads: (l.pads || []).map(([x, y, w, h, a, s]) => [r2(x), r2(y), r2(w), r2(h), r2(a), bit(s)]),
    chips: (l.chips || []).map(([x, y, w, h, a, s, kind]) => [r2(x), r2(y), r2(w), r2(h), r2(a), bit(s), kind === 'resistor' || (!kind && (x * 3.1 + y * 5.3) % 1 < 0.45) ? 1 : 0]),
  };
  maps[id] = map;
  fs.writeFileSync(path.join(dest, 'map.json'), JSON.stringify(map));
  products.push({ id, v: tag(fs.readFileSync(path.join(dest, 'card.glb')), JSON.stringify(map)), name: text.name, code: text.code, summary: text.summary, sides: text.sides, parts: text.parts, total: time.total, events: time.events, steps });
}

await esbuild.build({ entryPoints: [path.join(here, 'src/main.js')], outfile: path.join(out, 'app.js'), bundle: true, minify: true, format: 'esm', target: 'es2022', legalComments: 'none' });

const fonts = read(path.join(site, 'css/site.css')).match(/@font-face \{[^}]+\}/g).join('\n');
let css = (read(path.join(here, 'src/app.css')) + read(path.join(here, 'src/flat.css'))).replace('/*fonts*/', fonts);
const text = products.map((p) => `<h2>${esc(p.name)}</h2><button class="btn main flat-only" type="button" hidden>2D nézet megnyitása: ${esc(p.name)}</button>` + p.steps.map((s, i) => `<h3>${i + 1}. ${esc(s.title)}</h3><ol>${s.do.map((d) => `<li>${esc(d)}</li>`).join('')}</ol>${s.note ? `<p>${esc(s.note)}</p>` : ''}`).join('')).join('\n');
let html = read(path.join(here, 'src/page.html'))
  .replace('<!--steps-->', () => text)
  .replace('<!--flat-->', () => read(path.join(here, 'src/flat.html')))
  .replace('<!--catalog-->', () => JSON.stringify({ slots: Math.max(catalog.slots, products.length + 2), products }).replace(/</g, '\\u003c'));

if (inlineTo) {
  css = css.replace(/url\((\/assets\/fonts\/[^)]+)\)/g, (_, f) => `url(data:font/woff2;base64,${fs.readFileSync(path.join(site, f)).toString('base64')})`);
  const models = Object.fromEntries(products.map((p) => [p.id, fs.readFileSync(path.join(out, 'products', p.id, 'card.glb')).toString('base64')]));
  const js = read(path.join(out, 'app.js')).replace(/<\/script/gi, '<\\/script');
  html = html.replace(/<!--site-->[\s\S]*<!--\/site-->\n/, '<meta name="robots" content="noindex">\n')
    .replace('<link rel="stylesheet" href="app.css">', () => `<style>${css}</style>`)
    .replace(/<a class="brand"[\s\S]*?<\/a>/, '')
    .replace('<script type="module" src="app.js"></script>', () => `<script>window.KARTYA_INLINE=${JSON.stringify(models)};window.KARTYA_MAPS=${JSON.stringify(maps)}</script>\n<script type="module">${js}</script>`);
  fs.writeFileSync(path.resolve(inlineTo), html);
  console.log(inlineTo, (html.length / 1e6).toFixed(1), 'MB');
} else {
  fs.writeFileSync(path.join(out, 'app.css'), css);
  fs.writeFileSync(path.join(out, 'index.html'), html.replace(/<!--\/?site-->\n/g, '').replace('href="app.css"', `href="app.css?v=${tag(css)}"`).replace('src="app.js"', `src="app.js?v=${tag(fs.readFileSync(path.join(out, 'app.js')))}"`));
  for (const p of products) console.log(p.id, (fs.statSync(path.join(out, 'products', p.id, 'card.glb')).size / 1e6).toFixed(2), 'MB');
  console.log('app.js', (fs.statSync(path.join(out, 'app.js')).size / 1e3).toFixed(0), 'kB');
}
