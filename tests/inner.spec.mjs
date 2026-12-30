import fs from 'node:fs';
import { test, expect } from '@playwright/test';

/* the test machine draws in software, which the engine refuses for real visitors */
test.beforeEach(({ page }) => page.addInitScript(() => {
  const get = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, opts) { return get.call(this, type, opts && { ...opts, failIfMajorPerformanceCaveat: false }); };
}));
const settled = (page) => page.waitForTimeout(2600); /* the title types itself in first */
const wheel = (page, dy, target = 'window') => page.evaluate(([dy, target]) => (target === 'window' ? document.body : document.querySelector(target)).dispatchEvent(new WheelEvent('wheel', { deltaY: dy, bubbles: true, cancelable: true })), [dy, target]);
async function pullIn(page) {
  for (let i = 0; i < 12 && !(await page.locator('.inner').count()); i++) { await wheel(page, -120); await page.waitForTimeout(150); }
  await expect(page.locator('.inner')).toHaveCount(1, { timeout: 15000 });
}
/* null once it is closed; a frame may take seconds in software, so no time limit */
const scene = (page) => page.evaluate(() => { const e = document.querySelector('.inner:not(.inner-out) .inner-stage'); return e && e.dataset.scene; });

for (const path of ['/', '/en/']) {
  test(`${path}: scrolling up at the top falls through every scene and ends on the page`, async ({ page }) => {
    test.setTimeout(120000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(path);
    await settled(page);
    await pullIn(page);
    const seen = [];
    for (let i = 0; i < 700; i++) {
      const s = await scene(page);
      if (!s) break;
      if (seen[seen.length - 1] !== s) seen.push(s);
      await wheel(page, -90, '.inner').catch(() => {});
      await page.waitForTimeout(40);
    }
    expect(seen).toEqual(['page', 'pixel', 'code', 'chip', 'atom', 'orbital', 'froth', 'multiverse', 'universe', 'web', 'galaxy', 'solar', 'earth', 'city', 'room', 'page']);
    await expect(page.locator('.inner')).toHaveCount(0);
    await expect(page.locator('#hero-title')).toBeInViewport();
    expect(await page.evaluate(() => scrollY)).toBe(0);
    expect(errors).toEqual([]);
  });
}

test('a nudge or the momentum of a long scroll home does not pull anyone in', async ({ page }) => {
  await page.goto('/');
  await settled(page);
  await wheel(page, -120); await wheel(page, -120);
  await expect(page.locator('.inner-pull')).toHaveCount(1);
  await expect(page.locator('.inner-pull')).toHaveCount(0);
  await expect(page.locator('.inner')).toHaveCount(0);
  await page.evaluate(async () => {
    window.scrollTo({ top: 900, behavior: 'instant' });
    await new Promise((r) => setTimeout(r, 300));
    const go = () => document.body.dispatchEvent(new WheelEvent('wheel', { deltaY: -120, bubbles: true }));
    for (let i = 0; i < 40; i++) { go(); if (i === 5) window.scrollTo({ top: 0, behavior: 'instant' }); await new Promise((r) => setTimeout(r, 30)); }
  });
  await page.waitForTimeout(400);
  await expect(page.locator('.inner')).toHaveCount(0);
});

test('Escape, the button and scrolling back all lead home', async ({ page }) => {
  await page.goto('/');
  await settled(page);
  await pullIn(page);
  await expect(page.locator('.inner button')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator('.inner')).toHaveCount(0);
  await page.waitForTimeout(200);
  await pullIn(page);
  for (let i = 0; i < 6; i++) { await wheel(page, -120, '.inner'); await page.waitForTimeout(60); }
  await expect.poll(() => scene(page)).toMatch(/pixel|code/);
  await page.locator('.inner button').click();
  await expect(page.locator('.inner')).toHaveCount(0);
  await page.waitForTimeout(200);
  await pullIn(page);
  for (let i = 0; i < 12 && await page.locator('.inner:not(.inner-out)').count(); i++) { await wheel(page, 240, '.inner').catch(() => {}); await page.waitForTimeout(80); }
  await expect(page.locator('.inner')).toHaveCount(0);
  /* the page works as before */
  await page.evaluate(() => window.scrollTo({ top: 700, behavior: 'instant' }));
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(600);
});

test('a long press on the full stop of the title opens it, a short one does not', async ({ page }) => {
  await page.goto('/');
  await settled(page);
  const at = await page.evaluate(() => {
    const w = document.createTreeWalker(document.querySelector('#hero-title i'), NodeFilter.SHOW_TEXT); let n, l; while ((n = w.nextNode())) if (/\S/.test(n.nodeValue)) l = n;
    const r = document.createRange(), i = l.nodeValue.trimEnd().length; r.setStart(l, i - 1); r.setEnd(l, i); const b = r.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height * 0.7];
  });
  await page.mouse.move(...at);
  await page.mouse.down(); await page.waitForTimeout(250); await page.mouse.up();
  await page.waitForTimeout(900);
  await expect(page.locator('.inner')).toHaveCount(0);
  /* a short press fires the slingshot (js/dot.js): wait until the letters are back */
  await page.waitForFunction(() => !document.documentElement.dataset.secret, null, { timeout: 20000 });
  await page.mouse.down();
  await expect(page.locator('.inner')).toHaveCount(1, { timeout: 15000 });
  await page.mouse.up();
});

test('nothing of it with reduced motion or paused motion', async ({ page, browser }) => {
  const nothing = async (p) => {
    for (let i = 0; i < 10; i++) { await wheel(p, -120); await p.waitForTimeout(60); }
    await p.waitForTimeout(500);
    await expect(p.locator('.inner')).toHaveCount(0);
  };
  const ctx = await browser.newContext({ reducedMotion: 'reduce', baseURL: test.info().project.use.baseURL });
  const p = await ctx.newPage();
  await p.goto('/'); await nothing(p); await ctx.close();
  await page.goto('/');
  await page.locator('.motion-toggle').evaluate((b) => b.click());
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await nothing(page);
});

test('the falling code is invented: no line of it is in the source of the site', () => {
  const root = new URL('../', import.meta.url), engine = fs.readFileSync(new URL('js/cosmos.js', root), 'utf8');
  const block = engine.match(/var CODE = (\[[\s\S]*?\n {2}\]);/)[1];
  const lines = new Function(`return ${block}`)();
  expect(lines).toHaveLength(32);
  const rest = engine.replace(block, '');
  const files = ['index.html', 'en/index.html', '404.html', ...['js', 'css'].flatMap((d) => fs.readdirSync(new URL(d, root)).map((f) => `${d}/${f}`))].filter((f) => f !== 'js/cosmos.js' && /\.\w+$/.test(f));
  const all = rest + files.map((f) => fs.readFileSync(new URL(f, root), 'utf8')).join('\n');
  for (const l of lines) { expect(l.length).toBeLessThanOrEqual(56); expect(all.includes(l), l).toBe(false); }
});
