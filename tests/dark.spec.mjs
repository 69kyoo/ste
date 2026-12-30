import { test, expect } from '@playwright/test';

/* the test machine draws in software, which the engine refuses for real visitors */
test.beforeEach(({ page }) => page.addInitScript(() => {
  const get = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, opts) { return get.call(this, type, opts && { ...opts, failIfMajorPerformanceCaveat: false }); };
}));

async function lightsOut(page, path = '/') {
  await page.goto(path);
  await page.waitForTimeout(2600); /* the title types itself in first */
  expect(await page.evaluate(() => window.raSecrets.open('dark'))).toBe(true);
  await expect(page.locator('.dark')).toHaveClass(/dark-on/, { timeout: 30000 });
}
async function lightsOn(page) {
  await expect(page.locator('.dark')).toHaveCount(0, { timeout: 15000 });
  expect(await page.evaluate(() => 'secret' in document.documentElement.dataset)).toBe(false);
}
/* mean brightness, 0 to 255, of a square of what the visitor sees */
async function seen(page, x, y, size = 60) {
  const png = (await page.screenshot({ clip: { x, y, width: size, height: size }, scale: 'css' })).toString('base64');
  return page.evaluate(async (src) => {
    const i = new Image(); i.src = 'data:image/png;base64,' + src; await i.decode();
    const c = document.createElement('canvas'); c.width = i.width; c.height = i.height;
    const g = c.getContext('2d'); g.drawImage(i, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data; let s = 0;
    for (let k = 0; k < d.length; k += 4) s += (d[k] + d[k + 1] + d[k + 2]) / 3;
    return s / (d.length / 4);
  }, png);
}

for (const [path, name, label] of [['/', 'Villany fel', 'Elment a villany'], ['/en/', 'Lights on', 'The lights are out']]) {
  test(`${path}: the light goes out, says so, and the button brings it back`, async ({ page }) => {
    test.setTimeout(90000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await lightsOut(page, path);
    await expect(page.getByRole('dialog', { name: label })).toBeVisible();
    await expect(page.locator('.dark [role=status]')).toContainText(name);
    await page.getByRole('button', { name, exact: true }).click();
    await lightsOn(page);
    expect(errors).toEqual([]);
  });
}

test('the drawn switch, a key, scrolling and Escape all turn the light on', async ({ page }) => {
  test.setTimeout(150000);
  await lightsOut(page);
  await page.locator('.dark-switch').click();
  await lightsOn(page);
  for (const end of [
    () => page.keyboard.press('x'),
    () => page.evaluate(() => window.scrollBy({ top: 200, behavior: 'instant' })),
    () => page.keyboard.press('Escape'),
    () => page.evaluate(() => { document.documentElement.classList.remove('fx'); document.dispatchEvent(new Event('ra:motion')); }),
  ]) {
    expect(await page.evaluate(() => window.raSecrets.open('dark'))).toBe(true);
    await expect(page.locator('.dark')).toHaveClass(/dark-on/, { timeout: 30000 });
    await end();
    await lightsOn(page);
  }
});

test('Tab stays between the two ways out and focus goes home afterwards', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard');
  test.setTimeout(60000);
  await page.goto('/');
  await page.waitForTimeout(2600);
  await page.locator('.project-link').first().evaluate((a) => a.focus({ preventScroll: true }));
  await page.evaluate(() => window.raSecrets.open('dark'));
  await expect(page.locator('.dark')).toHaveClass(/dark-on/, { timeout: 30000 });
  await page.keyboard.press('Tab');
  await expect(page.locator('.dark-exit')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.locator('.dark-switch')).toBeFocused();
  await page.keyboard.press('Enter');
  await lightsOn(page);
  await expect(page.locator('.project-link').first()).toBeFocused();
});

test('the mouse is a torch: the page shows in the beam only, and a click on a link only clicks the torch', async ({ page, isMobile }) => {
  test.skip(isMobile, 'mouse');
  test.setTimeout(90000);
  await lightsOut(page);
  const link = await page.locator('.actions .btn-primary').boundingBox();
  await page.mouse.move(link.x + link.width / 2, link.y + link.height / 2, { steps: 4 });
  const at = [link.x + link.width / 2 - 30, link.y + link.height / 2 - 30];
  await expect.poll(() => seen(page, ...at), { timeout: 30000 }).toBeGreaterThan(50);
  expect(await seen(page, 640, 10)).toBeLessThan(12);
  const before = page.url();
  await page.mouse.down(); await page.mouse.up();
  await expect(page.locator('.dark')).toHaveAttribute('data-torch', 'off');
  await expect.poll(() => seen(page, ...at), { timeout: 30000 }).toBeLessThan(25);
  expect(page.url()).toBe(before);
  expect(await page.evaluate(() => scrollY)).toBe(0);
  await expect(page.locator('.dark')).toHaveCount(1);
});

test('without real graphics the page simply stays lit', async ({ page }) => {
  await page.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null; });
  await page.goto('/');
  await page.waitForTimeout(1500);
  expect(await page.evaluate(() => window.raSecrets.open('dark'))).toBe(false);
  await lightsOn(page);
});
