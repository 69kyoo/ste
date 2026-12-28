import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { test, expect } from '@playwright/test';

const SCENES = ['page', 'room', 'city', 'earth', 'solar', 'galaxy', 'web', 'universe', 'multiverse'];
const jump = (page, y) => page.evaluate((v) => window.scrollTo({ top: v, behavior: 'instant' }), y);
const zoomTop = (page) => page.locator('.zoom').evaluate((e) => e.getBoundingClientRect().top + scrollY);
const stage = '.zoom-stage';

for (const path of ['/', '/en/']) {
  test.describe(`zoom ${path}`, () => {
    test('scrolling past the footer zooms out through every scene and loops', async ({ page }) => {
      const errors = [];
      page.on('pageerror', (e) => errors.push(String(e)));
      await page.goto(path);
      const top = await zoomTop(page);
      const vh = await page.evaluate(() => innerHeight);
      const seen = [];
      for (let y = top; y < top + vh * 16; y += vh * 0.45) {
        await jump(page, y);
        await page.waitForTimeout(60);
        const s = await page.locator(stage).getAttribute('data-scene');
        if (s && seen[seen.length - 1] !== s) seen.push(s);
      }
      expect(seen.slice(0, 11)).toEqual([...SCENES, 'page', 'room']);
      expect(errors).toEqual([]);
    });

    test('there is always more page below, and it stays a bounded size', async ({ page }) => {
      await page.goto(path);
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
