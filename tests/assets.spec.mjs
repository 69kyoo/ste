import { test, expect } from '@playwright/test';

const files = ['/favicon.svg', '/assets/og/og-hu.jpg', '/assets/og/og-en.jpg',
  '/assets/img/portrait-480.avif', '/assets/img/portrait-480.webp', '/assets/img/portrait-480.png',
  '/assets/img/portrait-800.avif', '/assets/img/portrait-800.webp',
  '/assets/img/portrait-front-480.avif', '/assets/img/portrait-front-480.webp', '/assets/img/portrait-front-480.png',
  '/assets/img/portrait-front-800.avif', '/assets/img/portrait-front-800.webp',
  ...['8bit', 'udvar'].flatMap(n => [640, 1200].flatMap(w => ['avif', 'webp', 'jpg'].map(e => `/assets/img/${n}-${w}.${e}`)))];

test('every asset is served', async ({ request }) => {
  for (const f of files) expect((await request.get(f)).status(), f).toBe(200);
});

test('image budget', async ({ request }) => {
  const small = files.filter(f => /-(480|640)\.avif$/.test(f));
  expect(small.length).toBe(4);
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
  await page.evaluate(async () => {
    const face = new FontFace('Instrument Serif',
      'url(/assets/fonts/instrument-serif-latin-ext-400-italic.woff2)', { style: 'italic' });
    document.fonts.add(await face.load());
  });
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => document.fonts.check('italic 32px "Instrument Serif"', 'őűŐŰ'))).toBe(true);
});
