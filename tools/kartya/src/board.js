// The flat drawing of a card, as SVG markup in millimetres, one group per side.
const n = (v) => +v.toFixed(2);
const poly = (pts) => `M${pts.map(([x, y]) => `${n(x)} ${n(y)}`).join('L')}Z`;
const circle = (x, y, r) => `M${n(x - r)} ${n(y)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
export const at = (side) => (side === 'top' ? (x, y) => [x, -y] : (x, y) => [-x, -y]); // the bottom is seen turned over sideways
const box = (S, x, y, w, h, a = 0) => {
  const c = Math.cos(a), s = Math.sin(a);
  return poly([[-w, -h], [w, -h], [w, h], [-w, h]].map(([u, v]) => S(x + (u * c - v * s) / 2, y + (u * s + v * c) / 2)));
};

/** Every named part with its place: {ref, x, y, w, h, side, through} */
export function partList(m) {
  const list = m.parts.map(([ref, type, x, y, w, h, side]) => ({ ref, type, x, y, w, h, side: side ? 'bottom' : 'top' }));
  for (const c of m.conns || []) {
    const up = Boolean(c.rot);
    list.push({ ref: c.ref, type: 'dsub', x: c.x, y: c.y, w: up ? m.dsub.depth : m.dsub.w, h: up ? m.dsub.w : m.dsub.depth, side: 'top', through: true, rot: c.rot, from: 'place' });
  }
  for (const [name, spots, size] of m.case ? [['CSAVAR', m.case.posts, 5.5], ['TALP', m.case.feet, m.case.foot]] : []) spots.forEach(([x, y], i) => list.push({ ref: `${name}${i + 1}`, type: name.toLowerCase(), x, y, w: size, h: size, side: 'bottom', shown: name === 'TALP' ? m.case.feet_in : m.case.tray_in }));
  for (const q of m.tht || []) list.push({ ...q, type: q.kind === 'dsub' ? 'radsub' : q.kind, side: 'top', through: true });
  const j = m.smd, p = m.press, b = p?.body;
  if (!p) return list;
  list.push({ ref: j.ref, type: 'edge', x: j.x, y: j.y, w: j.rot ? j.w : j.len, h: j.rot ? j.len : j.w, side: 'top' });
  if (b) {
    const x0 = p.x - b.tip, x1 = p.x - b.back, lo = p.y - (p.guide < 0 ? b.guide : b.half), hi = p.y + (p.guide < 0 ? b.half : b.guide);
    list.push({ ref: p.ref, type: 'press', x: (x0 + x1) / 2, y: (lo + hi) / 2, w: x1 - x0, h: hi - lo, side: p.side, through: true, from: 'press' });
  } else list.push({ ref: p.ref, type: 'press', x: p.x, y: p.y, w: p.n * 1.8, h: p.n * 1.8, side: p.side, through: true, from: 'press' });
  return list;
}

/** The shunts on the pins 2 and 3 of the headers. */
function jumpers(m, side, S) {
  if (side !== 'top') return '';
  return `<path class="b-jumper" data-in="${m.case.jumpers_in.join(' ')}" d="${m.tht.filter((q) => q.kind === 'hdr3').map((q) => {
    const [a, b] = q.pins.filter((p) => !p[3]);
    return box(S, q.x + (a[0] + b[0]) / 2, q.y + (a[1] + b[1]) / 2, 2.3, 4.9);
  }).join('')}"/>`;
}

/** The enclosure as it covers one side of the card; the rows of terminals stay visible through its openings. */
function enclosure(m, side, S) {
  const c = m.case, X = c.l / 2 + 0.5, Y = c.w / 2 + 0.9, text = (x, y, s, size) => { const [a, b] = S(x, y); return `<text x="${n(a)}" y="${n(b)}" font-size="${size}">${s}</text>`; };
  if (side === 'bottom') {
    const [ix, iy, iw, ih] = c.id;
    return `<g class="b-case" data-in="${c.tray_in.join(' ')}"><path class="c-body" d="${box(S, 0, 0, c.l, c.w)}"/><path class="c-field" d="${c.feet.map(([x, y]) => box(S, x, y, 14.6, 14.6)).join('')}"/><path class="c-paper" d="${box(S, ix, iy, iw, ih)}"/>${text(ix, iy + 4, 'ID', 5)}${text(ix, iy - 4, 'UKCA', 3)}</g>`;
  }
  const lobes = [[41, 0], [9, 10], [-23, 17.5], [-51, 15]].map(([x, d]) => S(x, -2 - d));
  const wave = `M${lobes[0].join(' ')}${lobes.slice(1).map(([x, y], i) => `Q${n((lobes[i][0] + x) / 2)} ${n((lobes[i][1] + y) / 2 + (i < 2 ? 13 : 7))} ${n(x)} ${n(y)}`).join('')}L${S(-51, -2).join(' ')}Z`;
  const [ox, oy] = S(12, 17.5);
  return `<g class="b-case" data-in="${c.shell_in.join(' ')}"><path class="c-body" d="${poly([[-X, -Y], [-51, -Y], [-51, -35], [51, -35], [51, -Y], [X, -Y], [X, Y], [51, Y], [51, 35], [-51, 35], [-51, Y], [-X, Y]].map(([x, y]) => S(x, y)))}"/><path class="c-field" d="${wave}"/><ellipse class="c-paper" cx="${n(ox)}" cy="${n(oy)}" rx="21.5" ry="8.5"/>${text(12, 17.5, 'USB-DIO32HS', 4.2)}<path class="c-paper" d="${box(S, 0, 36.4, 99, 2.8)}${box(S, 0, -36.4, 99, 2.8)}"/>${text(-42, 36.4, 'P0D0', 2.2)}${text(-42, -36.4, 'P1D0', 2.2)}</g>`;
}

const turn = (rot) => { const a = (rot || 0) * Math.PI / 2, c = Math.round(Math.cos(a)), s = Math.round(Math.sin(a)); return (u, v) => [u * c - v * s, u * s + v * c]; };

export function drawSide(m, side, parts) {
  const S = at(side), bit = side === 'top' ? 0 : 1, H = m.h / 2, out = [];
  const X0 = -m.w / 2 - (m.left || 0), PH = H + m.rail;
  if (m.rail) {
  const rail = m.rail_a ? [poly(m.rail_a.map(([x, y]) => S(x, y)))] : [];
  rail.push(...[[X0, H + 0.15, m.w / 2, PH], [X0, -PH, m.w / 2, -H - 0.15]].slice(rail.length).map(([a, b, c, d]) => poly([[a, b], [c, b], [c, d], [a, d]].map(([x, y]) => S(x, y)))));
  if (m.side_strip) rail.push(poly(m.side_strip.map(([x, y]) => S(x, y))));
  out.push(`<path class="b-rail" d="${rail.join('')}"/>`);
  }
  const edge = m.outline || [[-m.w / 2, -H], [m.w / 2, -H], [m.w / 2, H], [-m.w / 2, H]];
  out.push(`<path class="b-pcb" fill-rule="evenodd" d="${poly(edge.map(([x, y]) => S(x, y)))}${m.drill.map(([x, y, d]) => circle(...S(x, y), n(d / 2))).join('')}"/>`);
  out.push(`<path class="b-pad" d="${m.pads.filter((p) => p[5] === bit).map(([x, y, w, h, a]) => box(S, x, y, w, h, a)).join('')}${m.fids.filter((f) => f[2] === side).map(([x, y]) => circle(...S(x, y), 0.5)).join('')}${(m.dots || []).filter((q) => q[3] === bit).map(([x, y, r]) => circle(...S(x, y), r)).join('')}"/>`);
  const chips = m.chips.filter((c) => c[5] === bit);
  out.push(`<path class="b-tin" d="${chips.map(([x, y, w, h, a]) => box(S, x, y, w, h, a)).join('')}"/>`);
  // the body covers the middle of the longer side and leaves both end caps bare
  const body = (dark) => chips.filter((c) => c[6] === dark).map(([x, y, w, h, a]) => (w > h ? box(S, x, y, w * 0.56, h, a) : box(S, x, y, w, h * 0.56, a))).join('');
  out.push(`<path class="b-cer" d="${body(0)}"/><path class="b-res" d="${body(1)}"/>`);
  // plated holes of the through-hole parts, seen on both sides
  const pins = [], locks = [];
  for (const c of m.conns || []) {
    const T = turn(c.rot), put = ([u, v]) => { const [a, b] = T(u, v); return S(c.x + a, c.y + b); };
    m.dsub.pins.forEach((q) => pins.push([...put(q), 0.85]));
    [-1, 1].forEach((s) => locks.push([...put([s * m.dsub.lock, 0]), 2.2]));
  }
  for (const q of m.tht || []) {
    q.pins.forEach(([u, v, d]) => pins.push([...S(q.x + u, q.y + v), n(d / 2)]));
    (q.locks || []).forEach(([u, v]) => locks.push([...S(q.x + u, q.y + v), 2.2]));
  }
  (m.rings || []).forEach(([x, y, r]) => pins.push([...S(x, y), r]));
  const [pa, pb] = m.press?.pitch || [1.8, 1.8];
  if (m.press) for (let i = 0; i < 12; i++) for (let k = 0; k < m.press.n; k++) pins.push([...S(m.press.x + (i - 5.5) * pa, m.press.y + (k - (m.press.n - 1) / 2) * pb), 0.5]);
  const holes = [...pins, ...locks];
  out.push(`<path class="b-gold" d="${holes.map(([x, y, r]) => circle(x, y, r)).join('')}"/><path class="b-hole" d="${holes.map(([x, y, r]) => circle(x, y, n(r * 0.55))).join('')}"/>`);
  for (const [text, x, y, w, h, s, onRail, from, up] of m.labels || []) {
    if (s !== bit) continue;
    const [a, c] = S(x, y);
    out.push(`<g class="b-label${onRail ? ' on-rail' : ''}" data-from="${from}"><rect x="${n(a - w / 2)}" y="${n(c - h / 2)}" width="${n(w)}" height="${n(h)}" rx="0.8"/><text x="${n(a)}" y="${n(c)}" font-size="${n(up ? Math.min(w * 0.5, h / text.length * 1.3) : Math.min(h * 0.5, w / text.length * 1.3))}"${up ? ` transform="rotate(-90 ${n(a)} ${n(c)})"` : ''}>${text}</text></g>`);
  }
  if (side === 'bottom') for (const [x, y, w, h] of m.tapes || []) out.push(`<path class="b-tape" data-in="${m.case.tapes_in.join(' ')}" d="${box(S, x, y, w, h)}"/>`);
  for (const p of [...parts.filter((q) => !q.shown), null, ...parts.filter((q) => q.shown)]) {
    if (!p) { if (m.case) out.push(jumpers(m, side, S), enclosure(m, side, S)); continue; }
    if (p.side !== side && !p.through) continue;
    const [x, y] = S(p.x, p.y), here = p.side === side;
    const r = `x="${n(x - p.w / 2)}" y="${n(y - p.h / 2)}" width="${n(p.w)}" height="${n(p.h)}"`;
    let inner = `<rect class="b-body" ${r} rx="${n(Math.min(p.w, p.h) * 0.06)}"/>`;
    if (here && p.type === 'dsub') {
      const T = turn(p.rot), [sw, sh] = m.dsub.shell, put = (u, v) => { const [a, b] = T(u, v); return S(p.x + a, p.y + b); };
      const sl = (m.dsub.slope ?? 0.9);
      inner += `<path class="b-shell" d="${poly([put(-sw / 2 + sl, -sh / 2), put(sw / 2 - sl, -sh / 2), put(sw / 2, sh / 2), put(-sw / 2, sh / 2)])}"/>`
        + `<path class="b-pin" d="${m.dsub.pins.map(([u, v]) => circle(...put(u, v), 0.5)).join('')}"/><path class="b-lock" d="${[-1, 1].map((s) => circle(...put(s * m.dsub.lock, 0), 2.4)).join('')}"/>`;
    }
    if (here && p.type === 'edge') inner += `<rect class="b-slot" ${p.w < p.h ? `x="${n(x - 0.8)}" y="${n(y - p.h / 2 + 2)}" width="1.6" height="${n(p.h - 4)}"` : `x="${n(x - p.w / 2 + 2)}" y="${n(y - 0.8)}" width="${n(p.w - 4)}" height="1.6"`}/>`;
    if (here && p.face) {
      const [fx, fy] = p.face; // the mating side is drawn as a bright edge
      inner += `<path class="b-front" d="M${[-1, 1].map((s) => { const [a, b] = S(p.x + fx * p.w / 2 + s * fy * p.w / 2, p.y + fy * p.h / 2 + s * fx * p.h / 2); return `${n(a)} ${n(b)}`; }).join('L')}"/>`;
      if (p.inner) { const [x0, y0, x1, y1] = p.inner; inner += `<path class="b-shell" d="${poly([[x0, y0], [-2.25, y0], [-2.25, -p.h / 2], [2.25, -p.h / 2], [2.25, y0], [x1, y0], [x1, y1], [x0, y1]].map(([u, v]) => S(p.x + u, p.y + v)))}"/><path class="b-pin" d="${p.pins.map(([u, v]) => circle(...S(p.x + u, p.y + v), 0.4)).join('')}"/>`; }
    }
    const long = Math.max(p.w, p.h), short = Math.min(p.w, p.h), size = Math.min(short * 0.5, long / (p.ref.length * 0.72), 5);
    if (here) inner += `<text class="b-ref" x="${n(x)}" y="${n(y)}" font-size="${n(size)}"${p.h > p.w * 1.2 ? ` transform="rotate(-90 ${n(x)} ${n(y)})"` : ''}>${p.ref}</text>`;
    out.push(`<g class="b-part t-${p.type}${here ? '' : ' b-far'}" data-ref="${p.ref}"${p.shown ? ` data-in="${p.shown.join(' ')}"` : ''}>${inner}</g>`);
  }
  return out.join('');
}
