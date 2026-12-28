import { test, expect } from '@playwright/test';

const paths = ['/', '/en/'];
const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
// automated browsers never get the boot screen; these tests pose as a person
const human = () => Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false });

for (const path of paths) {
  test.describe(`live ${path}`, () => {
    test('decorative layers are hidden from assistive tech and from the pointer', async ({ page }) => {
      await page.goto(path);
      for (const sel of ['.lv-bg', '.lv-progress', '.lv-sweep', '.marquee']) {
        const el = page.locator(sel);
        await expect(el, sel).toHaveCount(1);
        await expect(el, sel).toHaveAttribute('aria-hidden', 'true');
      }
      await expect(page.locator('.lv-num')).toHaveCount(4);
      for (const n of await page.locator('.lv-num').all()) {
        await expect(n).toHaveAttribute('aria-hidden', 'true');
        await expect(n).toHaveCSS('pointer-events', 'none');
      }
      await expect(page.locator('.lv-bg')).toHaveCSS('pointer-events', 'none');
      await expect(page.locator('.lv-progress')).toHaveCSS('pointer-events', 'none');
    });

    test('headings keep their text and all show after a jump to the end', async ({ page }) => {
      await page.goto(path);
      const before = await page.locator('main h2').allTextContents();
      await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }));
      await expect.poll(() => page.locator('.lv-h:not(.lv-on)').count(), { timeout: 10000 }).toBe(0);
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
      await expect(page.locator('.fx-layer')).toHaveCount(0, { timeout: 4000 });
      expect(await page.locator('main h2').allTextContents()).toEqual(before);
      for (const h of await page.locator('main h2').all()) await expect(h).toHaveCSS('opacity', '1');
    });

    test('about text is split into words without changing it, and lights up on scroll', async ({ page, browser }) => {
      const ctx = await browser.newContext({ javaScriptEnabled: false, baseURL: test.info().project.use.baseURL });
      const raw = await ctx.newPage();
      await raw.goto(path);
      const plain = await raw.locator('.prose p').allTextContents();
      await ctx.close();
      await page.goto(path);
      expect(await page.locator('.prose p').allTextContents()).toEqual(plain);
      await expect(page.locator('.lv-w').first()).toBeAttached();
      expect(await page.locator('.lv-w.lit').count()).toBe(0);
      await page.locator('.prose').scrollIntoViewIfNeeded();
      await expect.poll(() => page.locator('.lv-w.lit').count()).toBeGreaterThan(0);
    });

    test('skill items build up once their group is in view', async ({ page }) => {
      await page.goto(path);
      const li = page.locator('.skill-group li').first();
      await expect(li).toHaveCSS('opacity', '0');
      await page.locator('.skill-group').first().scrollIntoViewIfNeeded();
      await expect(li).toHaveCSS('opacity', '1');
    });

    test('marquee runs and the progress bar follows the scroll', async ({ page }) => {
      await page.goto(path);
      const track = page.locator('.marquee-track');
      await page.locator('.marquee').scrollIntoViewIfNeeded();
      const t1 = await track.evaluate(e => getComputedStyle(e).transform);
      await expect.poll(() => track.evaluate(e => getComputedStyle(e).transform)).not.toBe(t1);
      await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }));
      await expect.poll(() => page.locator('.lv-progress').evaluate(e => new DOMMatrix(getComputedStyle(e).transform).a)).toBeGreaterThan(0.95);
    });

    test('footer switch pauses all motion, remembers it, and resumes', async ({ page }) => {
      const words = path === '/' ? ['Animációk szüneteltetése', 'Animációk folytatása'] : ['Pause animations', 'Resume animations'];
      await page.goto(path);
      const btn = page.locator('.motion-toggle');
      await expect(btn).toHaveText(words[0]);
      await expect(btn).toHaveAccessibleName(words[0]);
      await btn.click();
      await expect(btn).toHaveText(words[1]);
      await expect(btn).toHaveAccessibleName(words[1]);
      await expect(page.locator('html')).not.toHaveClass(/(^|\s)fx(\s|$)/);
      await expect(page.locator('.hero')).toHaveAttribute('data-fx', 'paused');
      for (const h of await page.locator('main h2').all()) await expect(h).toHaveCSS('opacity', '1');
      // nothing decodes any more, not even what scrolls into view
      await page.locator('#skills').scrollIntoViewIfNeeded();
      await page.waitForTimeout(600);
      await expect(page.locator('.fx-layer')).toHaveCount(0);
      await page.reload();
      await expect(page.locator('html')).not.toHaveClass(/(^|\s)fx(\s|$)/);
      await expect(page.locator('.hero')).toHaveAttribute('data-fx', 'static');
      await expect(page.locator('.motion-toggle')).toHaveText(words[1]);
      await Promise.all([page.waitForEvent('load'), page.locator('.motion-toggle').click()]);
      await expect(page.locator('html')).toHaveClass(/(^|\s)fx(\s|$)/);
      await expect(page.locator('.motion-toggle')).toHaveText(words[0]);
    });

    test('reduced motion switched on mid-visit stops everything', async ({ page }) => {
      await page.goto(path);
      await expect(page.locator('html')).toHaveClass(/(^|\s)fx(\s|$)/);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await expect(page.locator('html')).not.toHaveClass(/(^|\s)fx(\s|$)/);
      await page.waitForTimeout(4500);
      await expect(page.locator('.fx-layer')).toHaveCount(0);
    });

    test('Escape that closes the mobile menu leaves 8-bit mode alone', async ({ page }) => {
      await page.setViewportSize({ width: 375, height: 800 });
      await page.goto(path);
      await page.locator('.hero-portrait').click({ clickCount: 1 });
      for (let i = 0; i < 4; i++) await page.locator('.hero-portrait').click();
      await expect(page.locator('html')).toHaveClass(/(^|\s)pixel(\s|$)/);
      await page.locator('.menu-btn').click();
      await expect(page.locator('.menu-btn')).toHaveAttribute('aria-expanded', 'true');
      await page.keyboard.press('Escape');
      await expect(page.locator('.menu-btn')).toHaveAttribute('aria-expanded', 'false');
      await expect(page.locator('html')).toHaveClass(/(^|\s)pixel(\s|$)/);
    });

    test('8-bit mode: Konami code on, Esc off, with a status message', async ({ page }) => {
      await page.goto(path);
      await page.locator('body').click({ position: { x: 5, y: 300 } });
      // a stray extra Up and Shift presses must not break the code
      await page.keyboard.press('ArrowUp');
      await page.keyboard.press('Shift');
      for (const k of KONAMI) await page.keyboard.press(k);
      await expect(page.locator('html')).toHaveClass(/(^|\s)pixel(\s|$)/);
      const toast = page.locator('.px-toast');
      await expect(toast).toHaveAttribute('role', 'status');
      await expect(toast).toContainText(path === '/' ? '8 bites mód bekapcsolva' : '8-bit mode on');
      await page.keyboard.press('Escape');
      await expect(page.locator('html')).not.toHaveClass(/(^|\s)pixel(\s|$)/);
    });

    test('8-bit mode: five clicks on the portrait', async ({ page }) => {
      await page.goto(path);
      const fig = page.locator('.hero-portrait');
      for (let i = 0; i < 5; i++) await fig.click();
      await expect(page.locator('html')).toHaveClass(/(^|\s)pixel(\s|$)/);
    });

    test('boot screen plays once per session and is decorative', async ({ browser }) => {
      const ctx = await browser.newContext({ baseURL: test.info().project.use.baseURL, locale: path === '/' ? 'hu-HU' : 'en-US' });
      await ctx.addInitScript(human);
      const p = await ctx.newPage();
      await p.goto(path);
      const screen = p.locator('.boot-screen');
      await expect(screen).toHaveCount(1);
      await expect(screen).toHaveAttribute('aria-hidden', 'true');
      await expect(p.locator('#hero-title')).toHaveText('Designing the codes.');
      await expect(screen).toHaveCount(0, { timeout: 4000 });
      await expect(p.locator('html')).not.toHaveClass(/(^|\s)boot(\s|$)/);
      await p.goto(path);
      await p.waitForTimeout(300);
      await expect(p.locator('.boot-screen')).toHaveCount(0);
      await ctx.close();
    });

    test('boot cover removes itself when the script never runs', async ({ browser }) => {
      const ctx = await browser.newContext({ baseURL: test.info().project.use.baseURL });
      await ctx.addInitScript(human);
      const p = await ctx.newPage();
      await p.route('**/js/live.js*', r => r.abort());
      await p.goto(path);
      await expect(p.locator('html')).toHaveClass(/(^|\s)boot(\s|$)/);
      await expect.poll(() => p.evaluate(() => getComputedStyle(document.documentElement, '::before').visibility), { timeout: 5000 }).toBe('hidden');
      await ctx.close();
    });

    test('reduced motion: no boot, nothing moves, no switch to show', async ({ browser }) => {
      const ctx = await browser.newContext({ reducedMotion: 'reduce', baseURL: test.info().project.use.baseURL });
      await ctx.addInitScript(human);
      const p = await ctx.newPage();
      await p.goto(path);
      await expect(p.locator('html')).not.toHaveClass(/(^|\s)boot(\s|$)/);
      await expect(p.locator('.boot-screen, .lv-bg, .lv-num')).toHaveCount(0);
      await expect(p.locator('.marquee')).toBeVisible();
      await expect(p.locator('.motion-toggle')).toBeHidden();
      await p.waitForTimeout(300);
      expect(await p.locator('.marquee-track').evaluate(e => getComputedStyle(e).transform)).toBe('none');
      expect(await p.evaluate(() => document.getAnimations().filter(a => a.playState === 'running').length)).toBe(0);
      await ctx.close();
    });

    test('no JavaScript: everything is visible and still', async ({ browser }) => {
      const ctx = await browser.newContext({ javaScriptEnabled: false, baseURL: test.info().project.use.baseURL });
      const p = await ctx.newPage();
      await p.goto(path);
      await expect(p.locator('.marquee')).toBeVisible();
      await expect(p.locator('.motion-toggle')).toBeHidden();
      for (const h of await p.locator('main h2').all()) await expect(h).toHaveCSS('opacity', '1');
      await expect(p.locator('.skill-group li').first()).toHaveCSS('opacity', '1');
      await ctx.close();
    });

    test('print: decoration is gone, content stays', async ({ page }) => {
      await page.goto(path);
      await page.emulateMedia({ media: 'print' });
      await expect(page.locator('.marquee')).toBeHidden();
      await expect(page.locator('.motion-toggle')).toBeHidden();
      for (const n of await page.locator('.lv-num').all()) await expect(n).toBeHidden();
      for (const h of await page.locator('main h2').all()) await expect(h).toHaveCSS('opacity', '1');
      await expect(page.locator('.prose .lv-w').first()).toHaveCSS('opacity', '1');
    });
  });
}
