import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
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
  await expect(page.locator('#panel h2')).toHaveText('Címkézés');
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('#panel h2')).toHaveText('AA');
  await expect(page).toHaveURL(/#\/hatlap\/2$/);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  expect((await current(page)).mode).toBe('overview');
  expect(errors).toEqual([]);
});

test('every step has its text, and rapid stepping ends on the last one', async ({ page }) => {
  await page.goto(`${URL}#/hatlap/1`);
  await ready(page);
  const n = await page.locator('#steps .seg').count();
  expect(n).toBe(10);
  for (let i = 1; i < n; i++) await page.locator('#next-step').click();
  await expect(page.locator('#panel h2')).toHaveText('Final Inspection');
  await expect(page.locator('#next-step')).toBeDisabled();
});

test('scrubbing, exploded view and stepping work together', async ({ page }) => {
  await page.goto(`${URL}#/hatlap/3`);
  await ready(page);
  await page.locator('#explode').click();
  await expect(page.locator('#explode')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#scrub').fill('30');
  await expect(page.locator('#explode')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#panel h2')).toHaveText('Szelektív');
});

test('empty slots and unknown links stay safe', async ({ page }) => {
  await page.goto(`${URL}#/nincs-ilyen/99`);
  expect((await current(page)).mode).toBe('overview');
  await page.locator('#prev').click();
  await page.locator('#prev').click();
  await expect(page.locator('#pager-name')).toHaveText('Hamarosan');
  await expect(page.locator('#open')).toBeHidden();
  await page.goto('/kartya/?q=low&x=1#/hatlap/99');
  await expect.poll(async () => (await current(page)).mode).toBe('focus');
});

test('no horizontal overflow and no axe violations', async ({ page }) => {
  await page.goto(`${URL}#/hatlap/8`);
  await ready(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes[0].html}`)).toEqual([]);
});

test('without WebGL the steps are readable as text', async ({ page }) => {
  await page.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null; });
  await page.goto('/kartya/');
  await expect(page.getByRole('heading', { name: '10. Final Inspection' })).toBeVisible();
  await expect(page.locator('.pager')).toBeHidden();
});

// ---- 2D view
const flat = async (page, step = 7) => {
  await page.goto(`${URL}#/hatlap/${step}/2d`);
  await expect(page.locator('#flat[data-ready="hatlap"]')).toBeVisible({ timeout: 60_000 });
};
const run = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('kartya-run:hatlap')));

test('the 2D button opens the same step, and 3D takes the step back', async ({ page }) => {
  await page.goto(`${URL}#/hatlap/4`);
  await ready(page);
  await page.locator('#flat-open').click();
  await expect(page.locator('#flat-panel h2')).toHaveText('4. Beültetés');
  await expect(page).toHaveURL(/#\/hatlap\/4\/2d$/);
  await page.keyboard.press('ArrowRight');
  await expect(page).toHaveURL(/#\/hatlap\/5\/2d$/);
  await page.locator('#flat-close').click();
  await expect(page.locator('#flat')).toBeHidden();
  await expect(page.locator('#panel h2')).toHaveText('Szelektív');
  await expect(page).toHaveURL(/#\/hatlap\/5$/);
  await expect(page.locator('#flat-open')).toBeFocused();
});

test('2D: guided check logs faults, survives a reload and starts over', async ({ page }) => {
  await flat(page);
  await page.locator('#flat-panel input[type=checkbox]').check();
  await page.getByRole('button', { name: 'Végigvezetés a helyeken' }).click();
  await page.locator('#flat-walk .f-ok').click();
  await expect(page.locator('#flat-walk strong')).toHaveText('J3');
  // cancelling must not log anything, and must not leak into the next save
  await page.locator('#flat-walk .f-bad').click();
  await page.getByRole('button', { name: 'Mégse' }).click();
  expect((await run(page)).faults).toHaveLength(0);
  await page.locator('#flat-walk .f-bad').click();
  await page.getByLabel('Hiányzik').check();
  await page.locator('#fault-note').fill('=1+1 <b>x</b>');
  await page.getByRole('button', { name: 'Hiba mentése' }).click();
  for (let i = 4; i <= 9; i++) { await expect(page.locator('#flat-walk strong')).toHaveText(`J${i}`); await page.locator('#flat-walk .f-ok').click(); }
  await expect(page.locator('#flat-walk')).toBeHidden();
  await expect(page.locator('#flat-progress')).toHaveText('1 / 10 lépés kész, 1 hiba');
  await page.reload();
  await expect(page.locator('#flat-progress')).toHaveText('1 / 10 lépés kész, 1 hiba');
  await page.locator('#flat-report-open').click();
  await expect(page.locator('#report-body')).toContainText('Hiányzik: =1+1 <b>x</b>');
  await page.locator('#report-serial').fill('SN 1');
  const [file] = await Promise.all([page.waitForEvent('download'), page.locator('#report-csv').click()]);
  expect(file.suggestedFilename()).toBe('jegyzokonyv-SN_1.csv');
  expect(fs.readFileSync(await file.path(), 'utf8')).toContain(`"'=1+1 <b>x</b>"`);
  await page.getByRole('button', { name: '1. hiba törlése' }).click();
  expect((await run(page)).steps.touch.at.J3).toBeUndefined();
  await page.locator('#report-new').click();
  await page.locator('#report-new').click();
  await expect(page.locator('#flat-progress')).toHaveText('0 / 10 lépés kész');
});

test('2D: search finds parts and part numbers, clicking and measuring match the drawing', async ({ page }) => {
  await flat(page);
  await page.locator('#flat-q').fill('u42');
  await page.keyboard.press('Enter');
  await expect(page.locator('#flat-info strong')).toContainText('U42');
  await expect(page.locator('[data-side=bottom]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#flat-q').fill('764896');
  await page.locator('#flat-hits button').first().click();
  await expect(page.locator('#flat-panel h2')).toHaveText('8. Press and Bracket');
  await page.locator('#flat-q').fill('nincsilyen');
  await expect(page.locator('#flat-hits')).toContainText('Nincs találat');
  await page.locator('#flat-q').fill('');
  await page.locator('[data-side=top]').click();
  const tap = async (ref) => { const b = await page.locator(`[data-board=top] [data-ref=${ref}] .b-body`).boundingBox(); await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); };
  await tap('J5');
  await expect(page.locator('#flat-info strong')).toHaveText('J5: D-sub csatlakozó');
  await page.locator('#flat-measure').click();
  await tap('J2'); await tap('J9');
  const m = JSON.parse(fs.readFileSync(path.join(root, 'kartya/products/hatlap/map.json'), 'utf8')).conns;
  await expect(page.locator('#flat-info strong')).toHaveText(`${(m[7].x - m[0].x).toFixed(1).replace('.', ',')} mm`);
});

test('2D: broken storage and a missing drawing leave the steps usable', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('kartya-run:hatlap', '{"steps":null'));
  await page.route('**/map.json?*', (r) => r.fulfill({ status: 404 }));
  await page.goto(`${URL}#/hatlap/2/2d`);
  await expect(page.locator('#flat-progress')).toContainText('A rajz nem töltődött be');
  await page.locator('#flat-next').click();
  await expect(page.locator('#flat-panel h2')).toHaveText('3. Middle Prep');
});

test('2D: no overflow and no axe violations, in the report too', async ({ page }) => {
  await flat(page, 8);
  const scan = async () => expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0].html}`)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.querySelector('.f-top').scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole('button', { name: 'Végigvezetés a helyeken' }).click();
  await scan();
  await page.locator('#flat-report-open').click();
  await scan();
});

test('2D works without WebGL', async ({ page }) => {
  await page.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null; });
  await page.goto('/kartya/');
  const { products } = JSON.parse(await page.locator('#catalog').textContent());
  for (const p of products) {
    await page.getByRole('button', { name: `2D nézet megnyitása: ${p.name}` }).click();
    await expect(page.locator(`#flat[data-ready="${p.id}"]`)).toBeVisible();
    await page.locator('#flat-close').click();
  }
  await expect(page.getByRole('heading', { name: '10. Final Inspection' })).toBeVisible();
});

test('files are linked with the fingerprint of their content', async () => {
  const dir = path.join(root, 'kartya'), html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
  for (const f of ['app.js', 'app.css']) {
    const v = createHash('sha256').update(fs.readFileSync(path.join(dir, f))).digest('hex').slice(0, 10);
    expect(html).toContain(`"${f}?v=${v}"`);
  }
});

test('no brand marks or document classification in the published text', () => {
  const files = [];
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => {
    if (e.name === 'node_modules' || e.name.startsWith('.')) return;
    const f = path.join(d, e.name);
    if (e.isDirectory()) walk(f); else if (/\.(json|html)$/.test(f) && !/package/.test(e.name)) files.push(f);
  });
  walk(path.join(root, 'kartya')); walk(path.join(root, 'tools/kartya/products'));
  expect(files.length).toBeGreaterThan(2);
  for (const f of files) expect(fs.readFileSync(f, 'utf8'), f).not.toMatch(/confidential|national instruments|ni\.com/i);
});

test('a first frame stamped earlier than the page start does not throw the camera away', async ({ page }) => {
  await page.addInitScript(() => {
    const raf = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (f) => raf((t) => f(t - 5000));
  });
  await page.goto(`${URL}#/hatlap/3`);
  await ready(page);
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => window.kartya.camera.position.length())).toBeLessThan(200);
});

test('every product opens in 3D and 2D, and its marked places exist in both', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(URL);
  const { products } = JSON.parse(await page.locator('#catalog').textContent());
  await page.waitForFunction((n) => Number(document.body.dataset.ready) >= n, products.length, { timeout: 60_000 });
  for (const p of products) {
    const missing = await page.evaluate(async ({ id, v, steps }) => {
      const map = await (await fetch(`products/${id}/map.json?v=${v}`)).json();
      const known = new Set([...map.parts.map((q) => q[0]), ...[...(map.conns || []), ...(map.tht || []), map.smd, map.press].filter(Boolean).map((q) => q.ref),
        ...(map.case ? [...map.case.posts.map((_, i) => `CSAVAR${i + 1}`), ...map.case.feet.map((_, i) => `TALP${i + 1}`)] : [])]);
      return steps.flatMap((s) => s.targets).filter((r) => !known.has(r));
    }, p);
    expect(missing, p.id).toEqual([]);
    await page.evaluate((id) => { location.hash = `#/${id}/${2}/2d`; }, p.id);
    await expect(page.locator(`#flat[data-ready="${p.id}"]`)).toBeVisible();
    await expect(page.locator('#flat-svg .b-part').first()).toBeAttached();
    await page.locator('#flat-close').click();
    await expect(page.locator('#panel h2')).toHaveText(p.steps[1].title);
  }
  expect(errors).toEqual([]);
});

test('a dobozos termék 2D rajza a lépéssel együtt változik', async ({ page }) => {
  const open = async (step, side) => {
    await page.goto(`/kartya/?q=low&s=${step}#/doboz/${step}/2d`);
    await expect(page.locator('#flat[data-ready="doboz"]')).toBeVisible({ timeout: 60_000 });
    await page.click(`[data-side="${side}"]`);
  };
  await open(4, 'bottom');
  await expect(page.locator('.b-tape:not(.away)')).toHaveCount(3);
  await expect(page.locator('.b-case:not(.away)')).toHaveCount(0);
  await open(9, 'top');
  await expect(page.locator('.b-jumper:not(.away)')).toHaveCount(1);
  await expect(page.locator('.o-ring.todo')).toHaveCount(4);
  await open(10, 'bottom');
  await expect(page.locator('.b-tape:not(.away)')).toHaveCount(0);
  await expect(page.locator('.b-case:not(.away)')).toHaveCount(1);
  await expect(page.locator('.t-csavar:not(.away)')).toHaveCount(4);
  await expect(page.locator('.t-talp:not(.away)')).toHaveCount(0);
});
