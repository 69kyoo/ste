export const $ = (s) => document.querySelector(s);
export const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
/** The factory's own name of a side; a product may call its connector side the bottom one. */
export const sideName = (p, side) => (p.sides || { top: 'felső', bottom: 'alsó' })[side];
export const CAT_NAMES = { check: 'Vizuális ellenőrzés', assembly: 'Összeszerelés', polarity: 'Polaritás-ellenőrzés', quality: 'Minőség' };
export const partInfo = (p, name) => p.parts[name] || p.parts[`${/^[A-Z]*/.exec(name)[0]}*`] || p.parts[`${name[0]}*`] || { name: 'Apró SMD alkatrészek', info: 'Ellenállások és kondenzátorok, gépi beültetéssel' };
export function table(title, heads, rows) {
  const f = el('section', 'block'), t = el('table'), h = el('tr'), th = el('thead'), tb = el('tbody');
  f.append(el('h3', '', title));
  heads.forEach((x) => { const c = el('th', '', x); c.scope = 'col'; h.append(c); });
  th.append(h);
  rows.forEach((r) => { const tr = el('tr'); r.forEach((c) => { const td = el('td'); td.append(c instanceof Node ? c : String(c)); tr.append(td); }); tb.append(tr); });
  t.append(th, tb); f.append(t);
  return f;
}
