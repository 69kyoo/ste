import { test, expect } from '@playwright/test';

const state = (page) => page.evaluate(() => window.raSecrets.plane.state());
async function start(page, path = '/', software = true) {
  await page.addInitScript((soft) => {
    if (soft) {
      const get = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, opts) { return get.call(this, type, opts && { ...opts, failIfMajorPerformanceCaveat: false }); };
    }
    /* no mail program is started from here */
    addEventListener('click', (e) => { const a = e.target.closest && e.target.closest('a[href^="mailto:"]'); if (a) { e.preventDefault(); (window.__mail = window.__mail || []).push(a.href); } }, true);
  }, software);
  await page.clock.setFixedTime(new Date('2026-04-02T22:00:00+02:00'));
  await page.goto(path);
  await page.evaluate(() => document.querySelector('.contact-mail').scrollIntoView({ block: 'center', behavior: 'instant' }));
  await expect(page.locator('.plane-paper')).toBeVisible({ timeout: 20_000 });
}
test('thrown, it crosses the city, lands on the desk and opens the letter', async ({ page }) => {
  test.setTimeout(150_000);
  const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
  await start(page);
  const b = await page.locator('.plane-paper canvas').boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2;
  await page.mouse.move(x, y); await page.mouse.down();
  for (let i = 1; i <= 5; i++) await page.mouse.move(x + i * 14, y - i * 18);
  expect((await state(page)).phase).toBe('hand');
  await page.mouse.up();
  expect((await state(page)).phase).toBe('page');
  await expect.poll(async () => (await state(page)).phase, { timeout: 40_000 }).toBe('sky');
  await expect(page.locator('.plane-say')).toContainText('OpenStreetMap', { timeout: 40_000 });
  await expect.poll(async () => (await state(page)).phase, { timeout: 90_000 }).toBe('desk');
  await expect.poll(() => page.evaluate(() => window.__mail), { timeout: 10_000 }).toEqual(['mailto:business@richardatkari.hu']);
  await page.getByRole('button', { name: 'Vissza az oldalra' }).click();
  await expect(page.locator('.plane-box')).toHaveCount(0);
  expect(await page.evaluate(() => [document.documentElement.dataset.secret, document.documentElement.classList.contains('in-depth')])).toEqual([undefined, false]);
  expect(errors).toEqual([]);
});
test('without a graphics card the letter still arrives, and it can be skipped', async ({ page }) => {
  await start(page, '/en/', false);
  await page.locator('.plane-paper').focus(); await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Skip' }).click();
  await expect(page.getByRole('link', { name: 'Write the e-mail' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator('.plane-box')).toHaveCount(0);
  await expect(page.locator('.plane-paper')).toBeFocused();
});
test('the address itself is an ordinary link, and the paper never widens the page', async ({ page }) => {
  await start(page);
  await page.locator('.contact-mail').click();
  expect(await page.evaluate(() => window.__mail)).toEqual(['mailto:business@richardatkari.hu']);
  await expect(page.locator('.plane-box')).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});
