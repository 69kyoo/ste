import { test, expect } from '@playwright/test';

test('unknown path shows bilingual 404 with links home', async ({ page }) => {
  const res = await page.goto('/nincs-ilyen/mely/ut');
  expect(res.status()).toBe(404);
  await expect(page.locator('a[href="/"]').first()).toBeVisible();
  await expect(page.locator('a[href="/en/"]').first()).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
  await expect(page.locator('meta[property^="og:"], link[rel="canonical"]')).toHaveCount(0);
  // styled with the site CSS even at depth (root-absolute URLs)
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(bg).toBe('rgb(12, 12, 13)');
  await expect(page.locator('html')).toHaveAttribute('lang', 'hu');
  await expect(page.locator('[lang="en"]').first()).toBeVisible();
});

test('robots and sitemap', async ({ request }) => {
  const robots = await request.get('/robots.txt');
  expect(robots.status()).toBe(200);
  expect(await robots.text()).toContain('Sitemap: https://richardatkari.hu/sitemap.xml');
  const sm = await request.get('/sitemap.xml');
  expect(sm.status()).toBe(200);
  const xml = await sm.text();
  expect(xml).toContain('<loc>https://richardatkari.hu/</loc>');
  expect(xml).toContain('<loc>https://richardatkari.hu/en/</loc>');
  expect(xml).toContain('xmlns:xhtml="http://www.w3.org/1999/xhtml"');
  for (const l of ['hu', 'en']) {
    expect(xml).toContain(`hreflang="${l}"`);
  }
  expect((xml.match(/<xhtml:link /g) || []).length).toBe(4);
});

test('first load <= 500 KB', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'chromium only');
  await page.goto('/');
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForLoadState('networkidle');
  const bytes = await page.evaluate(() =>
    performance.getEntriesByType('navigation').concat(performance.getEntriesByType('resource'))
      .reduce((s, e) => s + (e.encodedBodySize || 0), 0));
  console.log('weight / =', bytes);
  expect(bytes).toBeLessThanOrEqual(500 * 1024);
});

test('first load of /en/ <= 500 KB', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'chromium only');
  await page.goto('/en/');
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForLoadState('networkidle');
  const bytes = await page.evaluate(() =>
    performance.getEntriesByType('navigation').concat(performance.getEntriesByType('resource'))
      .reduce((s, e) => s + (e.encodedBodySize || 0), 0));
  console.log('weight /en/ =', bytes);
  expect(bytes).toBeLessThanOrEqual(500 * 1024);
});

test('old files are gone', async ({ request }) => {
  for (const p of ['/1/', '/1/index.html', '/og-image.jpg']) {
    expect((await request.get(p)).status(), p).toBe(404);
  }
});

test('@external project links are live', async ({ request }) => {
  for (const u of ['https://8bit.richardatkari.hu/', 'https://game.richardatkari.hu/', 'https://vendordeb.hu/', 'https://ps2.vendordeb.hu/']) {
    expect((await request.get(u)).status(), u).toBe(200);
  }
});
