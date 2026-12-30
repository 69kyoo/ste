import { test, expect } from '@playwright/test';

const state = (page) => page.evaluate(() => window.raSecrets.dot.state());
async function start(page, path = '/') {
  await page.goto(path);
  await page.waitForFunction(() => window.raSecrets && window.raSecrets.dot && window.raSecrets.dot.state, null, { timeout: 30_000 });
  await page.waitForFunction(() => !document.documentElement.classList.contains('boot') && !document.querySelector('#hero-title.fx-decoding') && window.raSecrets.dot.state().mode === '');
}
test('it beckons by itself, and the title stays whole for the ear', async ({ page }) => {
  await start(page);
  await expect.poll(async () => (await state(page)).mode, { timeout: 20_000, intervals: [100] }).toBe('lure');
  await expect.poll(async () => (await state(page)).mode, { timeout: 20_000 }).toBe('');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Designing the codes.');
  await expect(page.locator('.dot-sheet')).toBeHidden();
});
for (const path of ['/', '/en/']) {
  test(`pulled and let go, it knocks the letters over and they climb back ${path}`, async ({ page }) => {
    test.setTimeout(60_000);
    const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
    await start(page, path);
    const { home } = await state(page), room = Math.min(150, page.viewportSize().width - home.x - 12);
    await page.mouse.move(home.x, home.y); await page.mouse.down();
    for (let i = 1; i <= 8; i++) await page.mouse.move(home.x + room * i / 8, home.y + 4 * i);
    expect((await state(page)).mode).toBe('pull');
    await page.mouse.up();
    await expect.poll(async () => (await state(page)).hits, { timeout: 10_000 }).toBeGreaterThan(0);
    await expect(page.locator('#hero-title')).toHaveCSS('opacity', '0');
    await expect.poll(async () => (await state(page)).mode, { timeout: 40_000 }).toBe('');
    await expect(page.locator('#hero-title')).toHaveCSS('opacity', '1');
    await expect(page.locator('.dot-note')).toHaveText(/\d/);
    expect(await page.evaluate(() => document.documentElement.dataset.secret)).toBeUndefined();
    expect(errors).toEqual([]);
  });
}
test('Enter fires it too, Escape puts everything back at once', async ({ page }) => {
  await start(page);
  await page.locator('.dot-grab').focus();
  await page.keyboard.press('Enter');
  await expect.poll(async () => (await state(page)).mode, { timeout: 10_000 }).toBe('shot');
  await page.keyboard.press('Escape');
  expect((await state(page)).mode).toBe('');
  await expect(page.locator('#hero-title')).toHaveCSS('opacity', '1');
});
test('held still, the full stop is still the way in, and no shot is fired', async ({ page }) => {
  await start(page);
  await page.evaluate(() => { window.raCosmos = () => { window.__inner = true; return null; }; });
  const { home } = await state(page);
  await page.mouse.move(home.x, home.y); await page.mouse.down();
  await expect.poll(() => page.evaluate(() => window.__inner), { timeout: 10_000 }).toBe(true);
  await page.mouse.up();
  await page.waitForTimeout(300);
  expect((await state(page)).mode).not.toMatch(/pull|shot/);
});
test('reduced motion: nothing is loaded, nothing is added', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/'); await page.waitForTimeout(4000);
  await expect(page.locator('.dot-grab, .plane-paper')).toHaveCount(0);
});
