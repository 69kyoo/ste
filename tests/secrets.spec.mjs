import { test, expect } from '@playwright/test';

/* the loader: what opens the hidden things, and what must not */
const opened = (page) => page.evaluate(() => window.__opened);
async function start(page, { reduced = false } = {}) {
  if (reduced) await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.waitForFunction(() => window.raSecrets);
  /* the real modules have suites of their own */
  for (const n of ['hole', 'term', 'dark', 'room']) {
    await page.route(`**/js/${n}.js*`, (r) => r.fulfill({ contentType: 'text/javascript', body: `(window.__opened = window.__opened || []).push('${n}');` }));
    await page.route(`**/css/${n}.css*`, (r) => r.fulfill({ contentType: 'text/css', body: '' }));
  }
}
test('nothing hidden is downloaded until it is found', async ({ page }) => {
  const urls = [];
  page.on('request', (r) => urls.push(new URL(r.url()).pathname));
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  expect(urls.filter((u) => /\/(hole|term|dark|room)\.(js|css)$|\/assets\/room\//.test(u))).toEqual([]);
});
test('typing sudo opens the terminal, typing it into a field does not', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard');
  await start(page);
  await page.evaluate(() => { const i = document.createElement('input'); i.id = 'field'; document.querySelector('main').prepend(i); i.focus(); });
  await page.keyboard.type('sudo');
  expect(await opened(page)).toBeUndefined();
  await page.evaluate(() => document.getElementById('field').remove());
  await page.keyboard.type('sudo');
  await expect.poll(() => opened(page)).toEqual(['term']);
});
test('five taps on the footer line open the terminal', async ({ page }) => {
  await start(page);
  const p = page.locator('.site-footer p').first();
  await p.scrollIntoViewIfNeeded();
  for (let i = 0; i < 5; i++) await p.dispatchEvent('click');
  await expect.poll(() => opened(page)).toEqual(['term']);
});
test('the logo opens the hole when held, and is an ordinary link when clicked', async ({ page }) => {
  await start(page);
  const b = await page.locator('.brand').boundingBox();
  const hold = async (ms) => { await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await page.waitForTimeout(ms); };
  await hold(200);
  await expect(page.locator('.brand')).toHaveClass(/brand-held/);
  await page.mouse.up();
  await expect(page.locator('.brand')).not.toHaveClass(/brand-held/);
  expect(await opened(page)).toBeUndefined();
  await hold(1300);
  await expect.poll(() => opened(page)).toEqual(['hole']);
  await page.mouse.up();
});
test('reduced motion: holding the logo does nothing', async ({ page }) => {
  await start(page, { reduced: true });
  const b = await page.locator('.brand').boundingBox();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(1300);
  await page.mouse.up();
  expect(await opened(page)).toBeUndefined();
});
/* the real ones, hand in hand */
for (const [word, name] of [['feketelyuk', 'hole'], ['villany le', 'dark']]) {
  test(`the terminal hands over to: ${name}`, async ({ page }) => {
    test.setTimeout(90_000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.addInitScript(() => {
      const get = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, opts) { return get.call(this, type, opts && { ...opts, failIfMajorPerformanceCaveat: false }); };
    });
    await page.goto('/');
    await page.waitForFunction(() => window.raSecrets && document.documentElement.classList.contains('fx') && !document.documentElement.classList.contains('boot'));
    expect(await page.evaluate(() => window.raSecrets.open('term'))).toBe(true);
    const input = page.locator('.term input, [role=dialog] input').first();
    await input.fill(word);
    await input.press('Enter');
    const secret = () => page.evaluate(() => document.documentElement.dataset.secret);
    await expect.poll(secret, { timeout: 30_000 }).toBe(name);
    await page.waitForTimeout(2500);
    await page.keyboard.press('Escape');
    await expect.poll(secret, { timeout: 20_000 }).toBeUndefined();
    await expect(page.locator('h1')).toBeVisible();
    expect(errors).toEqual([]);
  });
}
