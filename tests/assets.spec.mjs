import { test, expect } from '@playwright/test';

const files = ['/favicon.svg', '/assets/og/og-hu.jpg', '/assets/og/og-en.jpg',
  '/assets/img/portrait-480.avif', '/assets/img/portrait-480.webp', '/assets/img/portrait-480.png',
  '/assets/img/portrait-800.avif', '/assets/img/portrait-800.webp',
  '/assets/img/portrait-front-480.avif', '/assets/img/portrait-front-480.webp', '/assets/img/portrait-front-480.png',
  '/assets/img/portrait-front-800.avif', '/assets/img/portrait-front-800.webp',
  ...['8bit', 'udvar', 'vendordeb', 'afterhours'].flatMap(n => [640, 1200].flatMap(w => ['avif', 'webp', 'jpg'].map(e => `/assets/img/${n}-${w}.${e}`)))];

test('every asset is served', async ({ request }) => {
  for (const f of files) expect((await request.get(f)).status(), f).toBe(200);
});

test('image budget', async ({ request }) => {
  const small = files.filter(f => /-(480|640)\.avif$/.test(f));
  expect(small.length).toBe(6);
  for (const f of small) {
    const res = await request.get(f);
    expect(res.status(), f).toBe(200);
    const body = await res.body();
    expect(body.length, f).toBeLessThanOrEqual(60 * 1024);
  }
  for (const f of files.filter(f => f.includes('/og/'))) {
    const res = await request.get(f);
    expect(res.status(), f).toBe(200);
    const body = await res.body();
    expect(body.length, f).toBeLessThanOrEqual(150 * 1024);
  }
});

test('display font renders Hungarian glyphs', async ({ page }) => {
  await page.goto('/404.html');
  const result = await page.evaluate(async () => {
    const range = 'U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C0, U+2113, U+2C60-2C7F, U+A720-A7FF';
    for (const style of ['normal', 'italic']) {
      const face = new FontFace('Instrument Serif',
        `url(/assets/fonts/instrument-serif-latin-ext-400-${style}.woff2)`,
        { style, unicodeRange: range });
      document.fonts.add(await face.load());
    }
    await document.fonts.ready;
    const ctx = document.createElement('canvas').getContext('2d');
    const width = (style, family, ch) => { ctx.font = `${style} 64px ${family}`; return ctx.measureText(ch).width; };
    const out = [];
    for (const style of ['normal', 'italic'])
      for (const ch of ['ő', 'ű', 'Ő', 'Ű'])
        out.push({ style, ch, font: width(style, '"Instrument Serif", monospace', ch), fallback: width(style, 'monospace', ch) });
    return out;
  });
  // a glyph missing from the face falls back to monospace and measures the same
  for (const r of result) expect(r.font, `${r.style} ${r.ch} drawn by Instrument Serif`).not.toBe(r.fallback);
});
