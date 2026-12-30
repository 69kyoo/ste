import { test, expect } from '@playwright/test';

/* the test machine draws in software, which the room refuses for real visitors;
   the games live on other hosts and are replaced by a dummy */
test.beforeEach(async ({ page }) => {
  test.setTimeout(120000);
  await page.route((u) => !/^(127\.0\.0\.1|localhost)$/.test(u.hostname), (r) => r.fulfill({ contentType: 'text/html', body: '<title>game</title><button>dummy game</button>' }));
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, opts) { return get.call(this, type, opts && { ...opts, failIfMajorPerformanceCaveat: false, preserveDrawingBuffer: true }); };
  });
});
const spot = (page, id) => page.locator(`.room-spot[data-thing="${id}"]`);
const state = (page) => expect.poll(() => page.evaluate(() => document.querySelector('.room:not(.room-out)')?.dataset.state || null), { timeout: 30000 });
/* clicks that do not wait for software frames to settle */
const press = (page, sel) => page.evaluate((s) => document.querySelector(s).click(), sel);
async function enter(page, path = '/en/') {
  await page.goto(path);
  await page.evaluate(() => window.raSecrets.open('room', {}));
  await expect(page.locator('.room.is-ready')).toHaveCount(1, { timeout: 60000 });
}
/* mean brightness of the middle of the picture */
const bright = (page) => page.evaluate(() => {
  const c = document.querySelector('.room-canvas'), t = document.createElement('canvas'), g = t.getContext('2d');
  t.width = 48; t.height = 30; g.drawImage(c, 0, 0, 48, 30);
  const d = g.getImageData(0, 0, 48, 30).data; let s = 0;
  for (let i = 0; i < d.length; i += 4) s += d[i] + d[i + 1] + d[i + 2];
  return s / d.length * 4 / 3;
});

test('the room opens, its lamps can be switched off, and Escape leads out', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await enter(page);
  await expect(page.locator('.room')).toHaveAttribute('aria-modal', 'true');
  expect(await page.evaluate(() => document.querySelector('main').inert && document.querySelector('.room').contains(document.activeElement))).toBe(true);
  await page.waitForTimeout(3500);
  const day = await bright(page);
  expect(day).toBeGreaterThan(20);
  for (const id of ['lamp', 'strip', 'fairy', 'floor']) {
    await expect(spot(page, id)).toHaveAttribute('aria-pressed', 'true');
    await press(page, `.room-spot[data-thing="${id}"]`);
    await expect(spot(page, id)).toHaveAttribute('aria-pressed', 'false');
  }
  await expect.poll(() => bright(page), { timeout: 20000 }).toBeLessThan(day * 0.8);
  await press(page, '.room-spot[data-thing="speakers"]');
  await expect(spot(page, 'record')).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Escape');
  await expect(page.locator('.room')).toHaveCount(0);
  expect(await page.evaluate(() => [document.querySelector('main').inert, document.documentElement.dataset.secret, document.documentElement.classList.contains('in-depth')])).toEqual([false, undefined, false]);
  expect(errors).toEqual([]);
});

test('dragging and the arrow keys turn the view, Tab reaches what is behind', async ({ page, isMobile }) => {
  await enter(page);
  await page.waitForTimeout(3000);
  const seen = (id) => page.evaluate((s) => !document.querySelector(`[data-thing="${s}"]`).classList.contains('is-away'), id);
  expect(await seen('floor')).toBe(false);
  const { width, height } = page.viewportSize();
  if (!isMobile) {
    await page.mouse.move(width * 0.8, height * 0.3); await page.mouse.down();
    for (let i = 1; i < 9; i++) await page.mouse.move(width * (0.8 - i * 0.08), height * 0.3);
    await page.mouse.up();
    await expect(page.locator('.room.room-known')).toHaveCount(1);
    await expect.poll(() => seen('lamp'), { timeout: 15000 }).toBe(false);
  }
  await page.keyboard.press('Tab'); await page.keyboard.press('Shift+Tab');
  await page.evaluate(() => document.querySelector('[data-thing="floor"]').focus({ focusVisible: true }));
  await expect.poll(() => seen('floor'), { timeout: 20000 }).toBe(true);
  await page.keyboard.down('ArrowRight');
  await expect.poll(() => seen('floor'), { timeout: 20000 }).toBe(false);
  await page.keyboard.up('ArrowRight');
});

test('a poster shows its project with the link', async ({ page }) => {
  await enter(page);
  await press(page, '.room-spot[data-thing="udvar"]');
  await expect(page.locator('.room-card')).toBeVisible({ timeout: 30000 });
  await expect(page.locator('.room-card h2')).toHaveText('Apex Udvar');
  await expect(page.locator('.room-card a')).toHaveAttribute('href', 'https://game.richardatkari.hu/');
  await expect(page.locator('.room-card a')).toHaveAttribute('target', '_blank');
  await page.keyboard.press('Escape');
  await state(page).toBe('room');
  await expect(spot(page, 'udvar')).toBeFocused();
});

test('a game runs inside the monitor and the way out goes step by step', async ({ page }) => {
  await enter(page);
  await press(page, '.room-spot[data-thing="monitor"]');
  await expect(page.locator('.room-icon').first()).toBeVisible({ timeout: 30000 });
  await expect(page.locator('.room iframe')).toHaveCount(0);
  await expect(page.locator('.room-icon')).toHaveCount(4);
  expect(await page.locator('a.room-icon').evaluateAll((a) => a.map((e) => [e.href, e.target, e.rel]))).toEqual([['https://8bit.richardatkari.hu/', '_blank', 'noopener'], ['https://game.richardatkari.hu/', '_blank', 'noopener']]);
  await press(page, '.room-icon[data-game="afterhours"]');
  const frame = page.locator('.room iframe');
  await expect(frame).toHaveAttribute('src', 'https://ps2.vendordeb.hu/', { timeout: 30000 });
  await expect(frame).toHaveAttribute('allow', 'fullscreen; gamepad; autoplay');
  await expect(page.frameLocator('.room iframe').getByText('dummy game')).toBeVisible({ timeout: 20000 });
  const quit = page.locator('.room-back'), a = await quit.boundingBox(), b = await frame.boundingBox();
  await expect(quit).toHaveText('Leave the game');
  expect(a.y + a.height).toBeLessThanOrEqual(b.y);
  await quit.click();
  await expect(frame).toHaveCount(0);
  await state(page).toBe('desk');
  await expect(page.locator('.room-icon').first()).toBeVisible({ timeout: 30000 });
  await page.keyboard.press('Escape'); await state(page).toBe('room');
  await page.keyboard.press('Escape'); await state(page).toBe(null);
});

test('switching motion off closes the room, and it speaks Hungarian on the Hungarian page', async ({ page }) => {
  await enter(page, '/');
  await expect(page.locator('.room-back')).toHaveText('Vissza az utazáshoz');
  await page.evaluate(() => { document.documentElement.classList.remove('fx'); document.dispatchEvent(new CustomEvent('ra:motion')); });
  await expect(page.locator('.room')).toHaveCount(0);
});
