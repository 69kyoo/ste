import { test, expect } from '@playwright/test';

const paths = ['/', '/en/'];

for (const path of paths) {
  test.describe(`behaviour ${path}`, () => {
    test('mobile menu toggles and closes on Escape and on link click', async ({ page }) => {
      await page.setViewportSize({ width: 375, height: 812 });
      await page.goto(path);
      const btn = page.locator('.menu-btn');
      const menu = page.locator('#menu');
      await expect(page.locator('html')).toHaveClass(/\bjs\b/);
      await expect(page.locator('html')).not.toHaveClass(/no-js/);
      await expect(menu).toBeHidden();
      await expect(btn).toHaveAttribute('aria-expanded', 'false');

      await btn.click();
      await expect(btn).toHaveAttribute('aria-expanded', 'true');
      await expect(menu.locator('a').first()).toBeVisible();

      await page.keyboard.press('Escape');
      await expect(btn).toHaveAttribute('aria-expanded', 'false');
      await expect(menu).toBeHidden();
      await expect(btn).toBeFocused();

      await btn.click();
      await menu.locator('a[href="#skills"]').click();
      await expect(btn).toHaveAttribute('aria-expanded', 'false');
      await expect(menu).toBeHidden();
    });

    test('anchor target is not under the nav', async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.goto(path);
      await page.locator('#menu a[href="#skills"]').click();
      await page.waitForFunction(() => location.hash === '#skills');
      await page.waitForTimeout(900); // smooth scroll settles
      const { top, navBottom } = await page.evaluate(() => ({
        top: document.querySelector('#skills').getBoundingClientRect().top,
        navBottom: document.querySelector('.site-header').getBoundingClientRect().bottom,
      }));
      expect(top).toBeGreaterThanOrEqual(navBottom - 1);
    });

    test('keyboard: first Tab focuses the skip link', async ({ page, isMobile, browserName }) => {
      test.skip(isMobile, 'keyboard-only check');
      test.skip(browserName === 'webkit', 'Safari/WebKit does not Tab to links by default (needs Option+Tab)');
      await page.goto(path);
      await page.keyboard.press('Tab');
      const skip = page.locator('.skip');
      await expect(skip).toBeFocused();
      await expect(skip).toBeInViewport();
    });

    test('without JavaScript all content is visible and the menu reachable', async ({ browser }) => {
      const ctx = await browser.newContext({ javaScriptEnabled: false, locale: 'hu-HU', viewport: { width: 375, height: 812 }, baseURL: test.info().project.use.baseURL });
      const p = await ctx.newPage();
      await p.goto(path);
      await expect(p.locator('html')).toHaveClass(/no-js/);
      for (const el of await p.locator('.reveal').all()) await expect(el).toHaveCSS('opacity', '1');
      await expect(p.locator('.menu-btn')).toBeHidden();
      const links = p.locator('#menu a');
      await expect(links).toHaveCount(4);
      for (const a of await links.all()) await expect(a).toBeVisible();
      const box = await p.locator('#menu').boundingBox();
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(375);
      await ctx.close();
    });

    test('reduced motion: no animation', async ({ browser }) => {
      const ctx = await browser.newContext({ reducedMotion: 'reduce', locale: 'hu-HU', baseURL: test.info().project.use.baseURL });
      const p = await ctx.newPage();
      await p.goto(path);
      for (const el of await p.locator('.reveal').all()) {
        await expect(el).toHaveCSS('opacity', '1');
        await expect(el).toHaveCSS('transition-duration', '0s');
      }
      await ctx.close();
    });

    test('print shows all content without scrolling', async ({ page }) => {
      await page.goto(path);
      await expect(page.locator('html')).toHaveClass(/js/);
      await expect(page.locator('html')).not.toHaveClass(/no-js/);
      await page.emulateMedia({ media: 'print' });
      for (const el of await page.locator('.reveal').all()) await expect(el).toHaveCSS('opacity', '1');
    });

    test('reveal elements start hidden below the fold and end visible after scrolling', async ({ page, isMobile }) => {
      await page.goto(path);
      const last = page.locator('.reveal').last();
      await expect(last).toHaveCSS('opacity', '0');
      await page.evaluate(async () => {
        const end = document.querySelector('.site-footer').getBoundingClientRect().bottom + scrollY;
        for (let y = 0; y <= end; y += 300) {
          window.scrollTo(0, y);
          await new Promise(r => setTimeout(r, 40));
        }
        window.scrollTo(0, end - innerHeight);
      });
      await page.waitForTimeout(1000);
      for (const el of await page.locator('.reveal').all()) await expect(el).toHaveCSS('opacity', '1');
    });
  });
}
