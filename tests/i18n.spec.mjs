import { test, expect } from '@playwright/test';

async function ctxPage(browser, opts = {}, init) {
  const ctx = await browser.newContext(opts);
  if (init) await ctx.addInitScript(init);
  const page = await ctx.newPage();
  return { ctx, page };
}

test('non-Hungarian browser on / goes to /en/', async ({ browser }) => {
  const { ctx, page } = await ctxPage(browser, { locale: 'en-US' });
  await page.goto('/');
  await expect(page).toHaveURL(/\/en\/$/);
  await ctx.close();
});

test('Hungarian browser stays on /', async ({ browser }) => {
  const { ctx, page } = await ctxPage(browser, { locale: 'hu-HU' });
  await page.goto('/');
  await page.waitForTimeout(300);
  await expect(page).toHaveURL(/\/$/);
  expect(new URL(page.url()).pathname).toBe('/');
  await ctx.close();
});

test('stored choice wins', async ({ browser }) => {
  const { ctx, page } = await ctxPage(browser, { locale: 'en-US' }, () => { try { localStorage.setItem('lang', 'hu'); } catch {} });
  await page.goto('/');
  await page.waitForTimeout(300);
  expect(new URL(page.url()).pathname).toBe('/');
  await ctx.close();
});

test('bots are not redirected', async ({ browser }) => {
  const { ctx, page } = await ctxPage(browser, { locale: 'en-US', userAgent: 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)' });
  await page.goto('/');
  await page.waitForTimeout(300);
  expect(new URL(page.url()).pathname).toBe('/');
  await ctx.close();
});

test('switch keeps the section and remembers', async ({ browser }) => {
  const { ctx, page } = await ctxPage(browser, { locale: 'en-US' });
  await page.goto('/en/#work');
  await page.locator('.lang').click();
  await expect(page).toHaveURL(/\/#work$/);
  expect(new URL(page.url()).pathname).toBe('/');
  await page.goto('/');
  await page.waitForTimeout(300);
  expect(new URL(page.url()).pathname).toBe('/');
  await ctx.close();
});

test('switching to English from Hungarian is remembered too', async ({ browser }) => {
  const { ctx, page } = await ctxPage(browser, { locale: 'hu-HU' });
  await page.goto('/#about');
  await page.locator('.lang').click();
  await expect(page).toHaveURL(/\/en\/#about$/);
  expect(await page.evaluate(() => localStorage.getItem('lang'))).toBe('en');
  await ctx.close();
});

test('back after redirect does not loop', async ({ browser }) => {
  const { ctx, page } = await ctxPage(browser, { locale: 'en-US' });
  await page.goto('about:blank');
  await page.goto('/');
  await expect(page).toHaveURL(/\/en\/$/);
  await page.goBack();
  await expect(page).toHaveURL('about:blank');
  await ctx.close();
});

test('blocked storage still renders', async ({ browser }) => {
  const { ctx, page } = await ctxPage(browser, { locale: 'en-US' }, () => {
    Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } });
  });
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto('/');
  await expect(page).toHaveURL(/\/en\/$/);
  await expect(page.locator('h1')).toBeVisible();
  await page.locator('.lang').click();
  await expect(page.locator('h1')).toBeVisible();
  expect(errors).toEqual([]);
  await ctx.close();
});

for (const path of ['/', '/en/']) {
  test(`hreflang pairs on ${path}`, async ({ page }) => {
    await page.goto(path);
    await expect(page.locator('link[rel="alternate"][hreflang="hu"]')).toHaveAttribute('href', 'https://richardatkari.hu/');
    await expect(page.locator('link[rel="alternate"][hreflang="en"]')).toHaveAttribute('href', 'https://richardatkari.hu/en/');
    await expect(page.locator('link[rel="alternate"][hreflang="x-default"]')).toHaveAttribute('href', 'https://richardatkari.hu/');
  });
}

test('lang attributes', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'hu');
  await page.goto('/en/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
});

test('script is loaded deferred on both pages', async ({ page }) => {
  for (const p of ['/', '/en/']) {
    await page.goto(p);
    await expect(page.locator('script[src^="/js/site.js?v="][defer]')).toHaveCount(1);
  }
});

test('stored en choice sends / to /en/', async ({ browser }) => {
  const { ctx, page } = await ctxPage(browser, { locale: 'hu-HU' }, () => { try { localStorage.setItem('lang', 'en'); } catch {} });
  await page.goto('/#work');
  await expect(page).toHaveURL(/\/en\/#work$/);
  await ctx.close();
});

test('stored en choice does not redirect bots', async ({ browser }) => {
  const { ctx, page } = await ctxPage(browser, { locale: 'hu-HU', userAgent: 'Mozilla/5.0 (compatible; Googlebot/2.1)' }, () => { try { localStorage.setItem('lang', 'en'); } catch {} });
  await page.goto('/');
  await page.waitForTimeout(300);
  expect(new URL(page.url()).pathname).toBe('/');
  await ctx.close();
});

test('switch to HU works with blocked storage', async ({ browser }) => {
  const { ctx, page } = await ctxPage(browser, { locale: 'en-US' }, () => {
    Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } });
  });
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto('/en/');
  await page.locator('.lang').click();
  await expect(page).toHaveURL(/\/$/);
  await page.waitForTimeout(400);
  expect(new URL(page.url()).pathname).toBe('/');
  await expect(page.locator('h1')).toBeVisible();
  expect(errors).toEqual([]);
  await ctx.close();
});

test('English phrases on the Hungarian page are marked lang="en"', async ({ page }) => {
  await page.goto('/');
  for (const [sel, text] of [
    ['h1', 'Designing the'],
    ['.role', 'Junior Front-End Developer'],
    ['.credential', 'IT Administration Technician'],
    ['.tags li', 'Realtime multiplayer'],
    ['.tags li', 'Physics'],
  ]) {
    const lang = await page.locator(sel, { hasText: text }).first().evaluate((el) => {
      const e = el.closest('[lang]');
      return e && e.getAttribute('lang');
    });
    expect(`${text}: ${lang}`).toBe(`${text}: en`);
  }
});

test('language switch has an accessible name in its own language', async ({ page }) => {
  await page.goto('/');
  const hu = page.locator('a.lang');
  await expect(hu).toHaveAttribute('aria-label', 'EN English');
  await expect(hu).toHaveAttribute('lang', 'en');
  await expect(hu).toHaveText('EN');
  await page.goto('/en/');
  const en = page.locator('a.lang');
  await expect(en).toHaveAttribute('aria-label', 'HU Magyar');
  await expect(en).toHaveAttribute('lang', 'hu');
  await expect(en).toHaveText('HU');
});

test('redirect decision runs before the stylesheet, from /js/lang.js', async ({ page }) => {
  await page.goto('/');
  const order = await page.evaluate(() => {
    const els = [...document.head.children];
    return {
      lang: els.findIndex((e) => e.tagName === 'SCRIPT' && /^\/js\/lang\.js\?v=/.test(e.getAttribute('src') || '') && !e.defer && !e.async),
      css: els.findIndex((e) => e.tagName === 'LINK' && e.rel === 'stylesheet'),
    };
  });
  expect(order.lang).toBeGreaterThan(-1);
  expect(order.lang).toBeLessThan(order.css);
});
