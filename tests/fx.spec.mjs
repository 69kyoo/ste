import { test, expect } from '@playwright/test';

const paths = ['/', '/en/'];

for (const path of paths) {
  test.describe(`fx ${path}`, () => {
    test('field runs, is decorative and out of the way', async ({ page }) => {
      await page.goto(path);
      const c = page.locator('.hero canvas.fx-field');
      await expect(c).toHaveCount(1);
      await expect(c).toHaveAttribute('aria-hidden', 'true');
      await expect(c).toHaveCSS('pointer-events', 'none');
      await expect(page.locator('.hero')).toHaveAttribute('data-fx', 'running');
      await expect(page.locator('html')).toHaveClass(/(^|\s)fx(\s|$)/);
    });

    test('field pauses when the hero leaves the viewport', async ({ page }) => {
      await page.goto(path);
      await expect(page.locator('.hero')).toHaveAttribute('data-fx', 'running');
      await page.locator('#contact').scrollIntoViewIfNeeded();
      await expect(page.locator('.hero')).toHaveAttribute('data-fx', 'paused');
      await page.locator('#top').scrollIntoViewIfNeeded();
      await expect(page.locator('.hero')).toHaveAttribute('data-fx', 'running');
    });

    test('field resizes with the hero', async ({ page }) => {
      await page.goto(path);
      await page.setViewportSize({ width: 900, height: 800 });
      await expect.poll(() => page.evaluate(() => {
        const h = document.querySelector('.hero'), c = h.querySelector('canvas.fx-field');
        const d = Math.min(devicePixelRatio || 1, 2);
        return Math.abs(c.width - Math.round(h.clientWidth * d)) <= 1 && Math.abs(c.height - Math.round(h.clientHeight * d)) <= 1;
      })).toBe(true);
    });

    test('reduced motion: static field, no fx class, no running animations', async ({ browser }) => {
      const ctx = await browser.newContext({ reducedMotion: 'reduce', locale: 'hu-HU', baseURL: test.info().project.use.baseURL });
      const p = await ctx.newPage();
      await p.goto(path);
      await expect(p.locator('.hero')).toHaveAttribute('data-fx', 'static');
      await expect(p.locator('html')).not.toHaveClass(/(^|\s)fx(\s|$)/);
      await p.waitForTimeout(500);
      expect(await p.evaluate(() => document.getAnimations().filter(a => a.playState === 'running').length)).toBe(0);
      await ctx.close();
    });
  });
}
