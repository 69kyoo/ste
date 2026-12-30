import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { test, expect } from '@playwright/test';

const SCENES = ['page', 'room', 'city', 'earth', 'solar', 'galaxy', 'web', 'universe', 'multiverse'];
const jump = (page, y) => page.evaluate((v) => window.scrollTo({ top: v, behavior: 'instant' }), y);
const zoomTop = (page) => page.locator('.zoom').evaluate((e) => e.getBoundingClientRect().top + scrollY);
const stage = '.zoom-stage';
/* where each scene is in full view, in heights of the window; the last one is in the second round */
const STOPS = [0.2, 2, 4.6, 7.6, 10, 13, 15.2, 16.4, 18, 20.4, 22.6];
/* go near the footer and wait until the engine and all its pictures are there */
const loaded = new WeakMap(); /* page -> pictures that have arrived; the fixed clock empties performance.getEntries */
async function wake(page) {
  await page.evaluate(() => document.querySelector('.site-footer').scrollIntoView({ behavior: 'instant' }));
  await expect(page.locator('.zoom-on')).toHaveCount(1, { timeout: 20000 });
  await expect.poll(() => loaded.get(page), { timeout: 30000 }).toBe(17);
}
/* mean of the picture on the canvas, read in the frame it was drawn in */
const brightness = (page) => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => {
  const c = document.createElement('canvas'); c.width = c.height = 32;
  const g = c.getContext('2d'); g.drawImage(document.querySelector('.zoom-canvas'), 0, 0, 32, 32);
  const d = g.getImageData(0, 0, 32, 32).data; let s = 0;
  for (let i = 0; i < d.length; i += 4) s += d[i] + d[i + 1] + d[i + 2];
  done(s / 3072);
}))));

/* the test machine draws in software, which the engine refuses for real visitors */
const allowSoftware = () => {
  const get = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, opts) { return get.call(this, type, opts && { ...opts, failIfMajorPerformanceCaveat: false }); };
};
test.beforeEach(async ({ page }) => {
  await page.addInitScript(allowSoftware);
  loaded.set(page, 0);
  page.on('framenavigated', (f) => { if (f === page.mainFrame()) loaded.set(page, 0); });
  page.on('requestfinished', (r) => { if (r.url().includes('/assets/cosmos/')) loaded.set(page, loaded.get(page) + 1); });
  /* always the same evening; the other times of day are in sky.spec.mjs */
  await page.clock.setFixedTime(new Date('2026-04-02T22:00:00+02:00'));
});

for (const path of ['/', '/en/']) {
  test.describe(`zoom ${path}`, () => {
    test('scrolling past the footer zooms out through every scene and loops', async ({ page }) => {
      const errors = [];
      page.on('pageerror', (e) => errors.push(String(e)));
      await page.goto(path);
      await wake(page);
      const top = await zoomTop(page);
      const vh = await page.evaluate(() => innerHeight);
      for (const [i, at] of STOPS.entries()) {
        await jump(page, top + vh * at);
        await expect(page.locator(stage)).toHaveAttribute('data-scene', [...SCENES, 'page', 'room'][i], { timeout: 20000 });
        /* the engine has really drawn something, not a black frame */
        await expect.poll(() => brightness(page), { timeout: 20000, message: `picture at ${at}` }).toBeGreaterThan(1);
      }
      await expect(page.locator('.zoom')).toHaveCount(1);
      expect(errors).toEqual([]);
    });

    test('there is always more page below, and it stays a bounded size', async ({ page }) => {
      await page.goto(path);
      await wake(page);
      for (let i = 0; i < 60; i++) {
        await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
        await page.waitForTimeout(40);
      }
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollHeight - innerHeight - scrollY)).toBeGreaterThan(500);
      expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThan(2e6);
      await expect(page.locator(stage)).toHaveAttribute('data-scene', /\w/);
    });

    test('the way back to Earth is always in view and lands on the contact section', async ({ page }) => {
      await page.goto(path);
      await wake(page);
      await jump(page, (await zoomTop(page)) + 5000);
      const back = page.locator('.zoom-back');
      await expect(back).toHaveText(path === '/' ? /Vissza a Földre/ : /Back to Earth/);
      await expect(back).toBeInViewport({ ratio: 1 });
      await back.click();
      await expect(page.locator('#contact-title')).toBeInViewport();
      await expect(page.locator('.motion-toggle')).toBeAttached();
    });

    test('header links jump straight home from deep space', async ({ page, isMobile }) => {
      await page.goto(path);
      await wake(page);
      await jump(page, (await zoomTop(page)) + 6000);
      if (isMobile) await page.locator('.menu-btn').click();
      await page.locator('#menu a[href="#work"]').click();
      await expect(page.locator('#work-title')).toBeInViewport();
    });

    test('progress bar is full at the footer, before the journey', async ({ page }) => {
      await page.goto(path);
      await page.evaluate(() => window.scrollTo({ top: document.querySelector('.site-footer').getBoundingClientRect().bottom - innerHeight, behavior: 'instant' }));
      await expect(page.locator('.site-footer')).toBeInViewport();
      await expect.poll(() => page.locator('.lv-progress').evaluate((e) => new DOMMatrix(getComputedStyle(e).transform).a)).toBeGreaterThan(0.99);
    });

    test('resizing keeps the place in the journey', async ({ page }) => {
      await page.goto(path);
      await wake(page);
      await jump(page, (await zoomTop(page)) + 5000);
      await expect(page.locator(stage)).toHaveAttribute('data-scene', /\w/);
      await page.waitForTimeout(900);
      const before = await page.locator(stage).getAttribute('data-scene');
      await page.setViewportSize({ width: 800, height: 420 });
      await page.waitForTimeout(900);
      expect(await page.locator(stage).getAttribute('data-scene')).toBe(before);
    });

    test('pausing motion mid-journey ends the page at the footer; resuming brings it back', async ({ page }) => {
      await page.goto(path);
      await wake(page);
      await jump(page, (await zoomTop(page)) + 4000);
      await page.locator('.motion-toggle').evaluate((b) => b.click());
      await expect(page.locator('.zoom')).toBeHidden();
      await expect(page.locator('.site-footer')).toBeInViewport();
      await page.locator('.motion-toggle').click();
      await expect(page.locator('.zoom')).toBeVisible();
    });

    test('no journey with reduced motion, without JavaScript or in print', async ({ page, browser }) => {
      for (const opt of [{ reducedMotion: 'reduce' }, { javaScriptEnabled: false }]) {
        const ctx = await browser.newContext({ ...opt, baseURL: test.info().project.use.baseURL });
        const p = await ctx.newPage();
        await p.goto(path);
        const gap = await p.evaluate(() => document.documentElement.scrollHeight - document.querySelector('.site-footer').getBoundingClientRect().bottom - scrollY).catch(() => 0);
        expect(gap).toBeLessThan(2);
        await expect(p.locator('.zoom:visible')).toHaveCount(0);
        await ctx.close();
      }
      await page.goto(path);
      await page.emulateMedia({ media: 'print' });
      await expect(page.locator('.zoom')).toBeHidden();
    });
  });
}

test('css and js are linked with the fingerprint of their content (tests/tools/stamp.mjs)', async () => {
  const root = new URL('../', import.meta.url);
  for (const page of ['index.html', 'en/index.html', '404.html']) {
    const links = [...fs.readFileSync(new URL(page, root), 'utf8').matchAll(/"\/((?:css|js)\/[^"?]+)(?:\?v=(\w+))?"/g)];
    expect(links.length).toBeGreaterThan(0);
    for (const [, file, v] of links) {
      expect(v, `${page} ${file}`).toBe(createHash('sha256').update(fs.readFileSync(new URL(file, root))).digest('hex').slice(0, 10));
    }
  }
});

test('with an outdated stylesheet the page ends at the footer instead of breaking', async ({ page }) => {
  await page.route('**/css/site.css*', async (route) => {
    const res = await route.fetch();
    await route.fulfill({ response: res, body: (await res.text()).replace(/\.zoom/g, '.gone') });
  });
  await page.goto('/');
  await expect(page.locator('.lv-progress')).toHaveCount(1);
  await page.waitForLoadState('load');
  await expect(page.locator('.zoom')).toHaveCount(0);
});

test('without WebGL2 or when a picture is missing the page ends at the footer', async ({ page, browser }) => {
  const ended = async (p) => {
    await p.goto('/');
    await p.evaluate(() => document.querySelector('.site-footer').scrollIntoView({ behavior: 'instant' }));
    await expect(p.locator('.zoom')).toHaveCount(0, { timeout: 20000 });
    await expect(p.locator('.site-footer')).toBeInViewport();
  };
  await page.route('**/assets/cosmos/k3.webp*', (r) => r.abort());
  await ended(page);
  const ctx = await browser.newContext({ baseURL: test.info().project.use.baseURL });
  const p = await ctx.newPage();
  await p.addInitScript(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, o) { return t === 'webgl2' ? null : g.call(this, t, o); }; });
  await ended(p);
  await ctx.close();
});

test('the monitor in the room is a way in, the wall beside it is not', async ({ page }) => {
  test.setTimeout(120_000);
  /* keep a hand on the engine, whichever script makes it */
  await page.addInitScript(() => {
    let make;
    Object.defineProperty(window, 'raCosmos', { get: () => make && ((...a) => { const e = make(...a); if (!(a[1] && a[1].inner)) window.__engine = e; return e; }), set: (f) => { make = f; } });
  });
  await page.goto('/');
  await page.waitForFunction(() => window.raSecrets);
  await page.evaluate(() => {
    window.__rooms = 0; window.raSecrets.open = (n) => { if (n === 'room') window.__rooms++; return Promise.resolve(true); };
  });
  await wake(page);
  const at = () => page.evaluate(() => { const z = document.querySelector('.zoom'); window.scrollTo({ top: z.getBoundingClientRect().top + scrollY + innerHeight * 1.3, behavior: 'instant' }); return document.querySelector('.zoom-stage').dataset.scene; });
  await expect.poll(at, { timeout: 60_000 }).toBe('room');
  await page.waitForTimeout(3000);
  const q = await page.evaluate(() => window.__engine.monitor(1.05));
  const mid = [(q[0][0] + q[2][0]) / 2, (q[0][1] + q[2][1]) / 2];
  await page.mouse.click(5, mid[1]);
  expect(await page.evaluate(() => window.__rooms)).toBe(0);
  await page.mouse.click(...mid);
  expect(await page.evaluate(() => window.__rooms)).toBe(1);
});
