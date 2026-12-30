import { test, expect } from '@playwright/test';

/* the test machine draws in software, which the hole refuses for real visitors */
const soft = (page) => page.addInitScript(() => {
  const get = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, opts) { return get.call(this, type, opts && { ...opts, failIfMajorPerformanceCaveat: false }); };
});
const ready = async (page, path = '/') => { await page.goto(path); await page.waitForTimeout(2800); };
/* with a clock of our own any moment of the film can be looked at */
const open = (page, clock) => page.evaluate((clock) => {
  window.__t = 0;
  const m = document.querySelector('.brand-mark'), r = (m.offsetWidth ? m : document.querySelector('.brand')).getBoundingClientRect();
  return window.raSecrets.open('hole', { x: r.left + r.width / 2, y: r.top + r.height / 2, level: 6, ...(clock ? { clock: () => window.__t } : {}) });
}, clock);
const at = (page, t) => page.evaluate(async (t) => { window.__t = t; for (let i = 0; i < 3; i++) await new Promise((r) => requestAnimationFrame(r)); }, t);
/* share of pixels that clearly differ between two screenshots */
const differ = (page, a, b) => page.evaluate(async (two) => {
  const [p, q] = await Promise.all(two.map(async (s) => {
    const im = new Image(); im.src = 'data:image/png;base64,' + s; await im.decode();
    const c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
    const g = c.getContext('2d'); g.drawImage(im, 0, 0); return g.getImageData(0, 0, c.width, c.height).data;
  }));
  let n = 0;
  for (let i = 0; i < p.length; i += 4) if (Math.max(Math.abs(p[i] - q[i]), Math.abs(p[i + 1] - q[i + 1]), Math.abs(p[i + 2] - q[i + 2])) > 48) n++;
  return n / (p.length / 4);
}, [a.toString('base64'), b.toString('base64')]);
/* what moves by itself would make every comparison fail */
const still = '.hole-skip, .hole-cap { visibility: hidden !important; } .fx .brand-mark::after, .dot::after { animation: none !important; }';

test.describe('black hole', () => {
  test.beforeEach(({ page }) => soft(page));

  test('starts as a copy of the page, swallows it and puts it back', async ({ page }) => {
    test.setTimeout(120000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await ready(page);
    await page.addStyleTag({ content: still });
    await page.evaluate(() => { window.raFx.decode = () => {}; });
    const before = await page.screenshot();
    expect(await open(page, true)).toBe(true);
    await expect(page.locator('.hole-in')).toHaveCount(1, { timeout: 30000 });
    expect(await differ(page, before, await page.screenshot())).toBeLessThan(0.03);
    await at(page, 4.5);
    expect(await differ(page, before, await page.screenshot())).toBeGreaterThan(0.08);
    await at(page, 7.8);
    await expect(page.locator('.hole-cap')).toHaveText('Hát, ennyi volt az oldal.');
    await at(page, 9.6);
    await at(page, 12.5);
    expect(await differ(page, before, await page.screenshot())).toBeLessThan(0.03);
    await page.keyboard.press('Escape');
    await expect(page.locator('.hole')).toHaveCount(0);
    expect(await page.evaluate(() => [document.documentElement.dataset.secret, document.documentElement.classList.contains('in-depth')])).toEqual([undefined, false]);
    expect(errors).toEqual([]);
  });

  test('the whole film ends by itself, also half-way down the page', async ({ page }) => {
    test.setTimeout(150000);
    await ready(page, '/en/');
    await page.evaluate(() => window.scrollTo({ top: 1500, behavior: 'instant' }));
    await page.waitForTimeout(800);
    const y = await page.evaluate(() => scrollY);
    expect(await open(page, false)).toBe(true);
    await expect(page.getByRole('dialog')).toHaveAttribute('aria-modal', 'true');
    await expect(page.locator('.hole button')).toBeFocused();
    await page.locator('.hole').dispatchEvent('wheel', { deltaY: 400, bubbles: true, cancelable: true });
    await expect(page.locator('.hole')).toHaveCount(0, { timeout: 120000 });
    expect(await page.evaluate(() => scrollY)).toBe(y);
  });

  test('the button and switching motion off end it at once', async ({ page }) => {
    test.setTimeout(90000);
    await ready(page);
    await open(page, false);
    await page.locator('.hole-skip').click();
    await expect(page.locator('.hole')).toHaveCount(0);
    expect(await open(page, false)).toBe(true);
    await page.evaluate(() => { document.documentElement.classList.remove('fx'); document.dispatchEvent(new Event('ra:motion')); });
    await expect(page.locator('.hole')).toHaveCount(0);
    expect(await open(page, false)).toBe(false);
  });
});

test('without fast graphics nothing happens and nothing is left behind', async ({ page }) => {
  await page.addInitScript(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, o) { return t === 'webgl2' ? null : g.call(this, t, o); }; });
  await ready(page);
  expect(await open(page, false)).toBe(false);
  await expect(page.locator('.hole')).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.classList.contains('in-depth'))).toBe(false);
});
