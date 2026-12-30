import { test, expect } from '@playwright/test';

const box = (page) => page.locator('.term');
const log = (page) => page.locator('.term-log');
async function open(page, path = '/', calm = true) {
  if (calm) await page.addInitScript(() => localStorage.setItem('motion', 'off'));
  await page.goto(path);
  /* links are recorded, not followed */
  await page.evaluate(() => {
    window.went = [];
    document.addEventListener('click', (e) => { const a = e.target.closest('.term a'); if (a) { e.preventDefault(); window.went.push([a.href, a.target, a.rel]); } }, true);
    return window.raSecrets.open('term');
  });
  await expect(box(page)).toBeVisible();
}
async function type(page, text) {
  await page.locator('.term-in').fill(text);
  await page.locator('.term-in').press('Enter');
}
const errors = (page) => { const all = []; page.on('pageerror', (e) => all.push(String(e))); return all; };

test('typing sudo opens it, the page behind is out of reach, Escape gives the focus back', async ({ page, isMobile }) => {
  test.skip(isMobile, 'needs a keyboard');
  const bad = errors(page);
  await page.goto('/');
  await page.waitForTimeout(600);
  await page.locator('.nav-mail').focus();
  await page.keyboard.type('sudo');
  await expect(page.getByRole('dialog', { name: 'Az éjszakai portás' })).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Parancs' })).toBeFocused();
  await expect(page.getByRole('log')).toContainText('kopogás');
  expect(await page.evaluate(() => [document.querySelector('main').inert, getComputedStyle(document.documentElement).overflowY])).toEqual([true, 'hidden']);
  /* Tab from an empty line walks round inside the dialog */
  for (let i = 0; i < 6; i++) { await page.keyboard.press('Tab'); expect(await page.evaluate(() => !!document.activeElement.closest('.term'))).toBe(true); }
  await page.keyboard.press('Escape');
  await expect(box(page)).toHaveCount(0);
  await expect(page.locator('.nav-mail')).toBeFocused();
  expect(await page.evaluate(() => [document.documentElement.dataset.secret, document.querySelector('main').inert, document.documentElement.classList.contains('term-open'), document.documentElement.classList.contains('pixel')])).toEqual([undefined, false, false, false]);
  expect(bad).toEqual([]);
});

test('five taps on the copyright line open it, and the chips do the typing', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('motion', 'off'));
  await page.goto('/en/');
  const line = page.locator('.site-footer p');
  await line.scrollIntoViewIfNeeded();
  for (let i = 0; i < 5; i++) await line.click();
  await expect(box(page)).toBeVisible();
  await page.locator('.term-cmd', { hasText: /^help$/ }).first().click();
  await expect(log(page)).toContainText('the best command on this machine');
  await page.getByRole('button', { name: 'Close terminal' }).click();
  await expect(box(page)).toHaveCount(0);
});

test('whatever is typed stays text', async ({ page }) => {
  await open(page);
  const evil = '<img src=x onerror="window.hacked=1"><b id=evil>x</b>';
  for (const c of ['', 'echo ', 'cat ', 'cd ', 'ls ', 'sudo ', 'open ']) await type(page, c + evil);
  await type(page, 'history');
  await page.waitForTimeout(200);
  expect(await page.evaluate(() => [window.hacked, document.querySelectorAll('.term img, #evil').length])).toEqual([undefined, 0]);
  await expect(log(page)).toContainText('onerror="window.hacked=1"');
});

for (const path of ['/', '/en/']) {
  test(`${path}: both languages are understood, with or without accents`, async ({ page }) => {
    const bad = errors(page);
    await open(page, path);
    const both = [['help', 'segitseg', 'SEGÍTSÉG'], ['about', 'rolam'], ['skills', 'készségek'], ['contact', 'kapcsolat'], ['secrets', 'titkok'], ['projects', 'projektek'], ['tree', 'fa'], ['coffee', 'kave'], ['whoami'], ['neofetch'], ['date', 'ido']];
    for (const set of both) {
      const said = [];
      for (const w of set) {
        await type(page, 'clear');
        await type(page, w);
        said.push((await log(page).innerText()).split('\n').slice(1).join('\n').replace(/\d+:\d+:\d+|\d+ (másodperc|seconds)/g, ''));
      }
      expect(said[0].length).toBeGreaterThan(20);
      for (const s of said) expect(s).toBe(said[0]);
    }
    expect(bad).toEqual([]);
  });
}

test('files, folders and the nearest command', async ({ page }) => {
  await open(page);
  await type(page, 'cd titkos');
  await expect(page.locator('.term-line .term-ps')).toHaveText('vendeg@debrecen:~/titkos$');
  await type(page, 'ls -a');
  await expect(log(page)).toContainText('.jelszavak');
  await type(page, 'cat ne-nyisd-ki');
  await expect(log(page)).toContainText('Persze, hogy kinyitottad.');
  await type(page, 'cat ../projektek/3-vendordeb.txt');
  await expect(log(page)).toContainText('tizenkét valódi nevezetességet');
  await type(page, 'cd ../..');
  await expect(log(page)).toContainText('Feljebb már csak az űr van');
  await type(page, 'vilany le');
  await expect(log(page).locator('.term-cmd').last()).toHaveText('villany le');
  await type(page, 'projketek');
  await log(page).locator('.term-cmd').last().click();
  await expect(log(page)).toContainText('ezek tényleg működnek');
  await type(page, 'qqqqqqqqqq');
  await expect(log(page)).toContainText('Hasonlót se');
});

test('history with the arrows and completion with Tab', async ({ page }) => {
  await open(page);
  const input = page.locator('.term-in');
  await type(page, 'echo egy'); await type(page, 'echo kettő');
  await input.fill('félbe');
  await input.press('ArrowUp'); await expect(input).toHaveValue('echo kettő');
  await input.press('ArrowUp'); await input.press('ArrowUp'); await expect(input).toHaveValue('echo egy');
  await input.press('ArrowDown'); await input.press('ArrowDown'); await expect(input).toHaveValue('félbe');
  for (const [part, whole] of [['segi', 'segítség '], ['neo', 'neofetch '], ['cat tit', 'cat titkos/'], ['cat titkos/ne', 'cat titkos/ne-nyisd-ki.txt '], ['cat projektek/2', 'cat projektek/2-apex-udvar.txt '], ['sudo felv', 'sudo felveszem richardot ']]) {
    await input.fill(part); await input.press('Tab');
    await expect(input).toHaveValue(whole); await expect(input).toBeFocused();
  }
});

test('open leads to the four real projects, hire to a letter', async ({ page }) => {
  await open(page);
  for (const c of ['open 1', 'nyisd 2', 'nyisd meg a 3-at', 'open afterhours']) await type(page, c);
  const seen = await page.evaluate(() => window.went);
  expect(seen.map((l) => l[0])).toEqual(['https://8bit.richardatkari.hu/', 'https://game.richardatkari.hu/', 'https://vendordeb.hu/', 'https://ps2.vendordeb.hu/']);
  expect(seen.every((l) => l[1] === '_blank' && l[2] === 'noopener')).toBe(true);
  const cards = await page.locator('.project a[target="_blank"]').evaluateAll((a) => a.map((x) => x.href));
  for (const l of seen) expect(cards).toContain(l[0]);
  for (const c of ['hire richard', 'sudo felveszem richárdot']) {
    await page.evaluate(() => { window.went = []; });
    await type(page, c);
    expect(await page.evaluate(() => window.went.map((l) => l[0]))).toEqual(['mailto:business@richardatkari.hu']);
  }
});

test('with motion off nothing moves: rm, matrix and the black hole stay words', async ({ page }) => {
  await open(page);
  await type(page, 'sudo rm -rf /');
  await expect(log(page)).toContainText('Törölt fájlok: 0');
  await type(page, 'matrix'); await expect(log(page)).toContainText('tapéta');
  await type(page, 'feketelyuk'); await expect(log(page)).toContainText('ki vannak kapcsolva');
  expect(await page.evaluate(() => [document.querySelectorAll('.term canvas').length, document.querySelector('.term').getAnimations({ subtree: true }).length])).toEqual([0, 0]);
  await type(page, 'exit');
  await expect(box(page)).toHaveCount(0);
});

test('with motion on: paper, rain and the drama run, and stop when told to', async ({ page }) => {
  test.setTimeout(60000);
  const bad = errors(page);
  await open(page, '/', false);
  await type(page, 'felveszem richardot');
  await expect(page.locator('.term-paper')).toHaveCount(1);
  await expect.poll(() => page.evaluate(() => window.went.length), { timeout: 10000 }).toBe(1);
  await type(page, 'matrix');
  await expect(page.locator('.term-rain')).toHaveCount(1);
  await page.locator('.term-in').press('x');
  await expect(page.locator('.term-rain')).toHaveCount(0);
  await expect(log(page)).toContainText('Elállt.');
  await type(page, 'rm -rf /');
  await expect(log(page)).toContainText('Törölt fájlok: 0', { timeout: 25000 });
  await expect(page.locator('.term-gone, .term-dead')).toHaveCount(0);
  /* the footer switch, or the system, turns motion off in the middle */
  await type(page, 'matrix');
  await page.evaluate(() => { document.documentElement.classList.remove('fx'); document.dispatchEvent(new Event('ra:motion')); });
  await expect(page.locator('.term canvas')).toHaveCount(0);
  expect(bad).toEqual([]);
});

test('the black hole and the dark start only after the terminal is gone', async ({ page }) => {
  await open(page, '/', false);
  await page.evaluate(() => {
    const real = window.raSecrets.open;
    window.raSecrets.open = (name, o) => {
      if (name === 'term') return real(name, o);
      window.asked = [name, o, document.querySelectorAll('.term').length, document.documentElement.dataset.secret];
      return Promise.resolve(false);
    };
  });
  await type(page, 'blackhole');
  await expect.poll(() => page.evaluate(() => window.asked)).toBeTruthy();
  const [name, at, left, busy] = await page.evaluate(() => window.asked);
  expect([name, left, busy]).toEqual(['hole', 0, undefined]);
  const r = await page.locator('.brand').boundingBox();
  expect(at.x).toBeGreaterThan(r.x); expect(at.x).toBeLessThan(r.x + r.width);
  expect(at.y).toBeGreaterThan(r.y); expect(at.y).toBeLessThan(r.y + r.height);
  /* it could not run here, so the porter returns and says so */
  await expect(log(page)).toContainText('nem fért be az ajtón');
  await type(page, 'villany le');
  await expect.poll(() => page.evaluate(() => window.asked[0])).toBe('dark');
});

test('on a phone it fills what the keyboard leaves free, and iOS has no reason to zoom', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'phones only');
  await open(page);
  await expect(page.locator('.term-in')).not.toBeFocused(); /* no keyboard before it is asked for */
  expect(await page.locator('.term-in').evaluate((e) => parseFloat(getComputedStyle(e).fontSize))).toBeGreaterThanOrEqual(16);
  await type(page, 'segitseg');
  const { width } = page.viewportSize();
  await page.setViewportSize({ width, height: 380 });
  for (const s of ['.term-in', '.term-chip', '.term-x']) await expect(page.locator(s).first()).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => document.querySelector('.term').scrollWidth <= innerWidth && document.querySelector('.term-log').scrollWidth <= document.querySelector('.term-log').clientWidth)).toBe(true);
  for (const c of await page.locator('.term-chip').all()) expect((await c.boundingBox()).height).toBeGreaterThanOrEqual(44);
});
