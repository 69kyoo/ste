import { test, expect } from '@playwright/test';

const soft = (page) => page.addInitScript(() => {
  const get = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, opts) { return get.call(this, type, opts && { ...opts, failIfMajorPerformanceCaveat: false }); };
});
const sky = (page) => page.locator('.lost-sky.lost-on');
async function lost(page) {
  await page.goto('/nincs/ilyen/mely/ut');
  await expect(sky(page)).toHaveCount(1, { timeout: 30000 });
  await page.evaluate(() => { const g = document.querySelector('.lost-sky').raLost; g.engine.level = 6; });
}
const game = (page, fn) => page.evaluate(`(() => { const g = document.querySelector('.lost-sky').raLost; return ${fn}; })()`);

test.describe('404 as a game', () => {
  test.beforeEach(({ page }) => soft(page));

  test('text and links stay usable over the sky', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await lost(page);
    await expect(page.locator('h1')).toBeInViewport({ ratio: 1 });
    for (const href of ['/', '/en/']) await page.locator(`.nf a[href="${href}"]`).click({ trial: true });
    /* the hole keeps clear of the text */
    const text = await page.locator('h1').boundingBox(), hole = await game(page, 'g.hole()');
    expect(hole.x - hole.rs * 2.6 > text.x + text.width || hole.y + hole.rs * 2.6 < text.y).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    expect(errors).toEqual([]);
    await page.locator('.nf a[href="/en/"]').click();
    await expect(page).toHaveURL(/\/en\/$/);
  });

  test('holding the pointer flies the ship there, and the beacon leads home', async ({ page }) => {
    test.setTimeout(90000);
    await lost(page);
    const door = await game(page, '({ x: g.doors[0].x, y: g.doors[0].y })');
    await game(page, `g.put(${door.x} - 90, ${door.y} + 60)`);
    await page.mouse.move(door.x, door.y);
    await page.mouse.down();
    await expect(page).toHaveURL(/:\d+\/$/, { timeout: 60000 });
  });

  test('falling in ends in a joke and a new ship', async ({ page }) => {
    test.setTimeout(90000);
    await lost(page);
    await game(page, '(() => { const h = g.hole(); g.put(h.x + h.rs * 3.2, h.y); })()');
    await expect(page.locator('.lost-say')).toContainText('Spagetti lett belőled', { timeout: 60000 });
    expect((await game(page, 'g.ship')).falling).toBe(false);
  });

  test('the switch stops everything, is remembered, and starts again', async ({ page }) => {
    await lost(page);
    await page.locator('.lost-stop').click();
    await expect(page.locator('.lost-sky')).toHaveCount(0);
    await expect(page.locator('html')).not.toHaveClass(/lost/);
    expect(await page.evaluate(() => localStorage.getItem('motion'))).toBe('off');
    await page.reload();
    await expect(page.locator('.lost-stop')).toContainText('folytatása');
    await expect(page.locator('.lost-sky')).toHaveCount(0);
    await page.locator('.lost-stop').click();
    await expect(sky(page)).toHaveCount(1, { timeout: 30000 });
  });
});

test('reduced motion and missing WebGL2 leave the plain page', async ({ page, browser }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/nincs-ilyen');
  await expect(page.locator('a[href="/"]')).toBeVisible();
  await expect(page.locator('.lost-sky, .lost-stop')).toHaveCount(0);
  const ctx = await browser.newContext({ baseURL: test.info().project.use.baseURL }), p = await ctx.newPage();
  await p.addInitScript(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, o) { return t === 'webgl2' ? null : g.call(this, t, o); }; });
  await p.goto('/nincs-ilyen');
  await expect(p.locator('html')).not.toHaveClass(/lost/);
  await expect(p.locator('.lost-sky, .lost-stop')).toHaveCount(0);
  await expect(p.locator('h1')).toBeVisible();
  await ctx.close();
});
