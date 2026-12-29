import { test, expect } from '@playwright/test';
import { AxeBuilder } from '@axe-core/playwright';

const pages = [
  { path: '/', lang: 'hu', canonical: 'https://richardatkari.hu/', og: 'og-hu.jpg', locale: 'hu_HU', ready: true },
  { path: '/en/', lang: 'en', canonical: 'https://richardatkari.hu/en/', og: 'og-en.jpg', locale: 'en_US', ready: true },
];

// scroll through the page so lazy images are requested too
async function loadFully(page, path) {
  await page.goto(path, { waitUntil: 'networkidle' });
  await page.evaluate(async () => {
    const end = document.querySelector('.site-footer').getBoundingClientRect().bottom + scrollY;
    for (let y = 0; y < end; y += 400) {
      window.scrollTo(0, y);
      await new Promise(r => setTimeout(r, 30));
    }
    window.scrollTo(0, 0);
  });
  await page.waitForLoadState('networkidle');
  // let reveal transitions finish so colour checks see final opacity; the ambient
  // loops (breathing light, shine, pulse) run forever by design and are skipped
  await page.waitForFunction(() => document.getAnimations().every(a => a.playState === 'finished' || (a.effect && a.effect.getComputedTiming().iterations === Infinity)));
}

for (const p of pages) {
  const { path } = p;
  const t = p.ready ? test : test.fixme;

  test.describe(`page ${path}`, () => {
    t('content and contact rules', async ({ page }) => {
      await page.goto(path);
      await expect(page.locator('html')).toHaveAttribute('lang', p.lang);
      await expect(page.locator('h1')).toHaveCount(1);
      for (const id of ['top', 'work', 'about', 'skills', 'contact']) await expect(page.locator('#' + id)).toHaveCount(1);
      await expect(page).toHaveTitle(/Richard Atkari.*Junior Front-End Developer & UI Designer/);
      await expect(page.locator('.project')).toHaveCount(4);
      await expect(page.locator('.project-link').nth(0)).toHaveAttribute('href', 'https://8bit.richardatkari.hu/');
      await expect(page.locator('.project-link').nth(1)).toHaveAttribute('href', 'https://game.richardatkari.hu/');
      await expect(page.locator('.project-link').nth(2)).toHaveAttribute('href', 'https://vendordeb.hu/');
      await expect(page.locator('.project-link').nth(3)).toHaveAttribute('href', 'https://ps2.vendordeb.hu/');
      for (const a of await page.locator('.project-link').all()) {
        await expect(a).toHaveAttribute('target', '_blank');
        await expect(a).toHaveAttribute('rel', /noopener/);
      }
      const html = await page.content();
      expect(html.replace(/Apex Udvar/g, '')).not.toMatch(/apex/i);
      expect(html).not.toMatch(/instagram|github\.com|linkedin|debrecenb/i);
      expect(html).not.toMatch(/Atkári|Richárd/);
      expect(await page.locator('a[href^="mailto:"]').evaluateAll(a => [...new Set(a.map(x => x.href))])).toEqual(['mailto:business@richardatkari.hu']);
      await expect(page.locator('.credential')).toHaveText('IT Administration Technician');
    });

    t('interface hooks used by later tasks', async ({ page }) => {
      await page.goto(path);
      await expect(page.locator('html')).toHaveClass(/(^|\s)js(\s|$)/);
      await expect(page.locator('html')).not.toHaveClass(/(^|\s)no-js(\s|$)/);
      expect(await page.evaluate(() => document.body.firstElementChild.matches('a.skip[href="#work"]'))).toBe(true);
      await expect(page.locator('nav.nav')).toHaveCount(1);
      await expect(page.locator('nav.nav a.nav-mail[href="mailto:business@richardatkari.hu"]')).toHaveCount(1);
      await expect(page.locator('nav.nav button.menu-btn[aria-expanded="false"][aria-controls="menu"]')).toHaveCount(1);
      await expect(page.locator('nav.nav ul#menu')).toHaveCount(1);
      await expect(page.locator('script:not([src])')).toHaveCount(0);
      await expect(page.locator('#top .reveal, #top.reveal')).toHaveCount(0);
      const hero = page.locator('#top picture img');
      await expect(hero).toHaveAttribute('fetchpriority', 'high');
      await expect(hero).toHaveAttribute('src', /portrait-480\.png$/);
      await expect(page.locator('#about picture img')).toHaveAttribute('src', /portrait-front-480\.png$/);
      for (const img of await page.locator('img').all()) {
        await expect(img).toHaveAttribute('width', /^\d+$/);
        await expect(img).toHaveAttribute('height', /^\d+$/);
        await expect(img).toHaveAttribute('alt', /\S/);
      }
      for (const img of await page.locator('.project img').all()) await expect(img).toHaveAttribute('loading', 'lazy');
    });

    t('no external requests, no failed requests, no console errors', async ({ page, baseURL }) => {
      const origin = new URL(baseURL).origin;
      const external = [], failed = [], errors = [];
      page.on('request', r => { const u = r.url(); if (!u.startsWith('data:') && new URL(u).origin !== origin) external.push(u); });
      page.on('requestfailed', r => failed.push(`${r.url()} ${r.failure()?.errorText}`));
      page.on('response', r => { if (r.status() >= 400) failed.push(`${r.status()} ${r.url()}`); });
      page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
      page.on('pageerror', e => errors.push(String(e)));
      await loadFully(page, path);
      expect(external).toEqual([]);
      expect(failed).toEqual([]);
      expect(errors).toEqual([]);
    });

    t('no horizontal overflow', async ({ page }) => {
      for (const width of [360, 768, 1280, 1920]) {
        await page.setViewportSize({ width, height: 900 });
        await page.goto(path);
        const { sw, iw } = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
        expect(sw, `width ${width}`).toBeLessThanOrEqual(iw);
      }
    });

    t('axe: no violations', async ({ page }) => {
      await loadFully(page, path);
      // the marquee is aria-hidden pure decoration (WCAG 1.4.3 exempts incidental text); its outlined words would trip contrast
      const results = await new AxeBuilder({ page }).exclude('.marquee').analyze();
      expect(results.violations.map(v => `${v.id}: ${v.nodes.map(n => n.target).join(' | ')}`)).toEqual([]);
    });

    t('meta', async ({ page }) => {
      await page.goto(path);
      const theme = page.locator('meta[name="theme-color"]');
      await expect(theme).toHaveCount(1);
      await expect(theme).toHaveAttribute('content', '#0c0c0d');
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', p.canonical);
      await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', `https://richardatkari.hu/assets/og/${p.og}`);
      await expect(page.locator('meta[property="og:locale"]')).toHaveAttribute('content', p.locale);
      await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', p.canonical);
      await expect(page.locator('link[rel="icon"]')).toHaveAttribute('href', '/favicon.svg');
      await expect(page.locator('link[rel="alternate"][hreflang="hu"]')).toHaveAttribute('href', 'https://richardatkari.hu/');
      await expect(page.locator('link[rel="alternate"][hreflang="en"]')).toHaveAttribute('href', 'https://richardatkari.hu/en/');
      await expect(page.locator('link[rel="alternate"][hreflang="x-default"]')).toHaveAttribute('href', 'https://richardatkari.hu/');
    });

    t('fonts: Hungarian text uses the self-hosted faces', async ({ page }) => {
      await page.goto(path);
      await page.evaluate(() => document.fonts.ready);
      const loaded = await page.evaluate(() => [...document.fonts].filter(f => f.status === 'loaded').map(f => `${f.family}|${f.style}`));
      expect(loaded.join(',')).toMatch(/Instrument Serif\|normal/);
      expect(loaded.join(',')).toMatch(/Instrument Serif\|italic/);
      expect(loaded.join(',')).toMatch(/Inter Variable\|normal/);
      expect(loaded.join(',')).toMatch(/JetBrains Mono\|normal/);
    });
  });
}
