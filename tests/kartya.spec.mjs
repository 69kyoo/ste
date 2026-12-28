import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import AxeBuilder from '@axe-core/playwright';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
test.use({ launchOptions: { executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] } });
// software rendering is slow: lowest quality, no camera flights
const URL = '/kartya/?q=low';
test.describe.configure({ timeout: 90_000 });
test.beforeEach(async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'needs a software WebGL renderer');
  await page.emulateMedia({ reducedMotion: 'reduce' });
});
const ready = (page) => page.waitForFunction(() => Number(document.body.dataset.ready) >= 1, null, { timeout: 60_000 });
const current = (page) => page.evaluate(() => ({ mode: window.kartya.state.mode, index: window.kartya.state.index, step: window.kartya.state.step }));

test('galaxy, product and back, with keyboard', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(URL);
  await expect(page.getByRole('heading', { name: 'Kártyagalaxis' })).toBeVisible();
  await ready(page);
  await page.keyboard.press('ArrowRight');
  expect(await current(page)).toMatchObject({ mode: 'focus', index: 0 });
  await page.keyboard.press('Enter');
  await expect(page.locator('#panel h2')).toHaveText('Lézeres jelölés');
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('#panel h2')).toHaveText('SMD-ellenőrzés');
  await expect(page).toHaveURL(/#\/demo-6\/2$/);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  expect((await current(page)).mode).toBe('overview');
  expect(errors).toEqual([]);
});

test('every step has its text, and rapid stepping ends on the last one', async ({ page }) => {
  await page.goto(`${URL}#/demo-6/1`);
  await ready(page);
  const n = await page.locator('#steps .seg').count();
  expect(n).toBe(10);
  for (let i = 1; i < n; i++) await page.locator('#next-step').click();
  await expect(page.locator('#panel h2')).toHaveText('Végellenőrzés');
  await expect(page.locator('#next-step')).toBeDisabled();
});

test('scrubbing, exploded view and stepping work together', async ({ page }) => {
  await page.goto(`${URL}#/demo-6/3`);
  await ready(page);
  await page.locator('#explode').click();
  await expect(page.locator('#explode')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#scrub').fill('30');
  await expect(page.locator('#explode')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#panel h2')).toHaveText('Szelektív forrasztás');
});

test('empty slots and unknown links stay safe', async ({ page }) => {
  await page.goto(`${URL}#/nincs-ilyen/99`);
  expect((await current(page)).mode).toBe('overview');
  await page.locator('#prev').click();
  await page.locator('#prev').click();
  await expect(page.locator('#pager-name')).toHaveText('Hamarosan');
  await expect(page.locator('#open')).toBeHidden();
  await page.goto('/kartya/?q=low&x=1#/demo-6/99');
  await expect.poll(async () => (await current(page)).mode).toBe('focus');
});

test('no horizontal overflow and no axe violations', async ({ page }) => {
  await page.goto(`${URL}#/demo-6/8`);
  await ready(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes[0].html}`)).toEqual([]);
});

test('without WebGL the steps are readable as text', async ({ page }) => {
  await page.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null; });
  await page.goto('/kartya/');
  await expect(page.getByRole('heading', { name: '10. Végellenőrzés' })).toBeVisible();
  await expect(page.locator('.pager')).toBeHidden();
});

test('only made-up data is published', () => {
  const files = [];
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => {
    if (e.name === 'node_modules' || e.name.startsWith('.')) return;
    const f = path.join(d, e.name);
    if (e.isDirectory()) walk(f); else if (/\.(json|html)$/.test(f) && !/package/.test(e.name)) files.push(f);
  });
  walk(path.join(root, 'kartya')); walk(path.join(root, 'tools/kartya/products'));
  expect(files.length).toBeGreaterThan(2);
  // real part numbers are six digits, optionally with a revision letter and a dash suffix
  for (const f of files) expect(fs.readFileSync(f, 'utf8'), f).not.toMatch(/confidential|\b\d{6}[A-Z]?-\d{2}/i);
});
