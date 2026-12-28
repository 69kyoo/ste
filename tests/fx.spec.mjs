import { test, expect } from '@playwright/test';

const paths = ['/', '/en/'];

for (const path of paths) {
  test.describe(`fx ${path}`, () => {
    test('field runs, is decorative and out of the way', async ({ page }) => {
      await page.goto(path);
      const c = page.locator('.hero canvas.fx-field');
      await expect(c).toHaveCount(1);
      await expect(c).toHaveAttribute('aria-hidden', 'true');
      await expect(c).toHaveCSS('pointer-events', 'none');
      await expect(page.locator('.hero')).toHaveAttribute('data-fx', 'running');
      await expect(page.locator('html')).toHaveClass(/(^|\s)fx(\s|$)/);
    });

    test('field pauses when the hero leaves the viewport', async ({ page }) => {
      await page.goto(path);
      await expect(page.locator('.hero')).toHaveAttribute('data-fx', 'running');
      await page.locator('#contact').scrollIntoViewIfNeeded();
      await expect(page.locator('.hero')).toHaveAttribute('data-fx', 'paused');
      await page.locator('#top').scrollIntoViewIfNeeded();
      await expect(page.locator('.hero')).toHaveAttribute('data-fx', 'running');
    });

    test('field resizes with the hero', async ({ page }) => {
      await page.goto(path);
      await page.setViewportSize({ width: 900, height: 800 });
      await expect.poll(() => page.evaluate(() => {
        const h = document.querySelector('.hero'), c = h.querySelector('canvas.fx-field');
        const d = Math.min(devicePixelRatio || 1, 2);
        return Math.abs(c.width - Math.round(h.clientWidth * d)) <= 1 && Math.abs(c.height - Math.round(h.clientHeight * d)) <= 1;
      })).toBe(true);
    });

    const painted = () => {
      const c = document.querySelector('.hero canvas.fx-field');
      const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      for (let i = 3; i < d.length; i += 4) if (d[i] > 0) return true;
      return false;
    };
    const bufferMatches = () => {
      const h = document.querySelector('.hero'), c = h.querySelector('canvas.fx-field');
      const d = Math.min(devicePixelRatio || 1, 2);
      return Math.abs(c.width - Math.round(h.clientWidth * d)) <= 1 && Math.abs(c.height - Math.round(h.clientHeight * d)) <= 1;
    };

    test('field draws something', async ({ page }) => {
      await page.goto(path);
      await expect(page.locator('.hero')).toHaveAttribute('data-fx', 'running');
      expect(await page.evaluate(painted)).toBe(true);
    });

    const visibleText = (page, sel) => page.evaluate(s => { const n = document.querySelector(s).cloneNode(true); n.querySelectorAll('[aria-hidden="true"]').forEach(x => x.remove()); return n.textContent.replace(/\u00a0/g, ' ').trim(); }, sel);

    test('hero title and role keep their real text while animating', async ({ page }) => {
      await page.goto(path);
      await expect(page.locator('#hero-title .fx-layer')).toHaveCount(1);
      await expect(page.getByRole('heading', { level: 1 })).toHaveAccessibleName('Designing the codes.');
      expect(await visibleText(page, '.hero .role')).toBe('Junior Front-End Developer & UI Designer');
      await expect(page.locator('#hero-title .fx-layer')).toHaveCount(0, { timeout: 4000 });
      await expect(page.locator('.hero .role .fx-layer')).toHaveCount(0, { timeout: 4000 });
      await expect(page.locator('#hero-title')).toHaveText('Designing the codes.');
    });

    test('repeated hover never stacks overlays', async ({ page, isMobile }) => {
      test.skip(isMobile, 'hover decode is pointer-fine only');
      await page.goto(path);
      const layer = page.locator('#hero-title .fx-layer');
      await layer.waitFor({ state: 'attached', timeout: 4000 });
      await layer.waitFor({ state: 'detached', timeout: 4000 });
      await expect(page.locator('.hero .role .fx-layer')).toHaveCount(0, { timeout: 4000 });
      for (let i = 0; i < 2; i++) {
        await page.mouse.move(0, 0);
        await page.locator('#hero-title').hover();
        await expect(layer).toHaveCount(1);
        await page.mouse.move(0, 0);
        await page.locator('#hero-title').hover();
        await expect(layer).toHaveCount(1);
        await expect(layer).toHaveCount(0, { timeout: 4000 });
        await expect(page.locator('#hero-title')).toHaveText('Designing the codes.');
      }
    });

    test('section labels decode once when they come into view', async ({ page }) => {
      await page.goto(path);
      await page.evaluate(() => {
        window.__layers = 0;
        new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => {
          if (n.classList && n.classList.contains('fx-layer') && n.parentElement.closest('#work .label')) window.__layers++;
        }))).observe(document.querySelector('#work .label'), { childList: true });
      });
      const label = page.locator('#work .label');
      await label.scrollIntoViewIfNeeded();
      await expect(label).toHaveAttribute('data-fx-done', '');
      await expect(page.locator('#work .label .fx-layer')).toHaveCount(0, { timeout: 4000 });
      expect(await page.evaluate(() => window.__layers)).toBe(1);
      await page.locator('#top').scrollIntoViewIfNeeded();
      await label.scrollIntoViewIfNeeded();
      await page.waitForTimeout(300);
      await expect(page.locator('#work .label .fx-layer')).toHaveCount(0);
      expect(await page.evaluate(() => window.__layers)).toBe(1);
    });

    test('label layer colours: glyph cells transparent, text in the label colour', async ({ page }) => {
      await page.goto(path);
      const label = page.locator('#work .label');
      await label.scrollIntoViewIfNeeded();
      await expect(page.locator('#work .label .fx-layer .fx-g').first()).toBeAttached();
      const c = await page.evaluate(() => {
        const lab = document.querySelector('#work .label'), l = lab.querySelector('.fx-layer');
        const g = l.querySelector('.fx-g');
        const t = l.querySelector('.fx-t');
        const idle = document.querySelector('#contact .label');
        if (!t) throw new Error('no .fx-t in label layer');
        return { g: getComputedStyle(g).color, layer: getComputedStyle(l).color, t: t ? getComputedStyle(t).color : null, label: getComputedStyle(idle).color };
      });
      expect(c.g).toBe('rgba(0, 0, 0, 0)');
      expect(c.layer).toBe(c.label);
      expect(c.t).toBe(c.label);
    });

    test('intro causes no layout shift', async ({ page, browserName }) => {
      test.skip(browserName !== 'chromium', 'layout-shift entries are Chromium-only');
      await page.goto(path);
      await page.waitForTimeout(3000);
      const cls = await page.evaluate(() => new Promise(r => { let s = 0; new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput) s += e.value; }).observe({ type: 'layout-shift', buffered: true }); setTimeout(() => r(s), 100); }));
      expect(cls).toBeLessThan(0.001);
    });

    test('reduced motion: field draws something and resizes with the hero', async ({ browser }) => {
      const ctx = await browser.newContext({ reducedMotion: 'reduce', locale: 'hu-HU', baseURL: test.info().project.use.baseURL });
      const p = await ctx.newPage();
      await p.goto(path);
      await expect(p.locator('.hero')).toHaveAttribute('data-fx', 'static');
      expect(await p.evaluate(painted)).toBe(true);
      await p.setViewportSize({ width: 900, height: 800 });
      await expect.poll(() => p.evaluate(bufferMatches)).toBe(true);
      expect(await p.evaluate(painted)).toBe(true);
      await expect(p.locator('.hero')).toHaveAttribute('data-fx', 'static');
      await ctx.close();
    });

    test('reduced motion: static field, no fx class, no running animations', async ({ browser }) => {
      const ctx = await browser.newContext({ reducedMotion: 'reduce', locale: 'hu-HU', baseURL: test.info().project.use.baseURL });
      const p = await ctx.newPage();
      await p.goto(path);
      await expect(p.locator('.hero')).toHaveAttribute('data-fx', 'static');
      await expect(p.locator('html')).not.toHaveClass(/(^|\s)fx(\s|$)/);
      await expect(p.locator('.fx-layer')).toHaveCount(0);
      await p.waitForTimeout(500);
      expect(await p.evaluate(() => document.getAnimations().filter(a => a.playState === 'running').length)).toBe(0);
      await ctx.close();
    });

    test('portrait is painted at once and gets a scanline', async ({ page }) => {
      await page.goto(path);
      await expect(page.locator('.hero-portrait')).toHaveClass(/fx-scan/);
      const img = page.locator('.hero-portrait img');
      await expect(img).toHaveCSS('opacity', '1');
      await expect(img).toHaveCSS('clip-path', 'none');
      const line = await page.evaluate(() => {
        const s = getComputedStyle(document.querySelector('.hero-portrait'), '::after');
        return { anim: s.animationName, dur: s.animationDuration, delay: s.animationDelay };
      });
      expect(line).toEqual({ anim: 'fx-scan', dur: '1.2s', delay: '0.4s' });
    });

    test('cards wipe in when scrolled to and end fully visible', async ({ page }) => {
      await page.goto(path);
      const media = page.locator('.project-media').first();
      await expect(media).not.toHaveClass(/fx-in/);
      await expect(media).toHaveCSS('clip-path', 'inset(0px 100% 0px 0px)');
      await media.scrollIntoViewIfNeeded();
      await expect(media).toHaveClass(/fx-in/);
      await expect(media).toHaveCSS('clip-path', /^(none|inset\(0(px)?\))$/, { timeout: 3000 });
    });

    test('cards are fully visible after jumping to the end', async ({ page }) => {
      await page.goto(path);
      await page.keyboard.press('End');
      for (const m of await page.locator('.project-media').all()) {
        await expect(m).toHaveClass(/fx-in/, { timeout: 3000 });
        await expect(m).toHaveCSS('clip-path', /^(none|inset\(0(px)?\))$/, { timeout: 3000 });
      }
    });

    test('monitor lines never eat clicks', async ({ page }) => {
      await page.goto(path);
      const m = page.locator('.project-media').first();
      await expect(m).toHaveCSS('position', 'relative');
      const s = await m.evaluate(el => { const c = getComputedStyle(el, '::after'); return { pe: c.pointerEvents, bg: c.backgroundImage }; });
      expect(s.pe).toBe('none');
      expect(s.bg).toContain('repeating-linear-gradient');
    });

    test('card hover decodes the project title once', async ({ page, isMobile }) => {
      test.skip(isMobile, 'hover decode is pointer-fine only');
      await page.goto(path);
      const card = page.locator('.project').first();
      await card.scrollIntoViewIfNeeded();
      const h3 = card.locator('h3');
      const name = await h3.textContent();
      await page.mouse.move(0, 0);
      await card.hover();
      await expect(h3.locator('.fx-layer')).toHaveCount(1);
      await expect(h3.locator('.fx-layer')).toHaveAttribute('aria-hidden', 'true');
      await expect(h3.locator('.fx-layer')).toHaveCount(0, { timeout: 3000 });
      await expect(h3).toHaveText(name);
    });

    test('hero decode glyphs are scaled down and sit in the letter box', async ({ page }) => {
      await page.goto(path);
      await page.locator('#hero-title .fx-g').first().waitFor({ state: 'attached', timeout: 4000 });
      const r = await page.evaluate(() => {
        const h = document.getElementById('hero-title');
        const g = h.querySelector('.fx-g');
        const b = getComputedStyle(g, '::before');
        return { h: parseFloat(getComputedStyle(h).fontSize), b: parseFloat(b.fontSize), left: b.left, top: b.top, right: b.right, bottom: b.bottom };
      });
      expect(r.b / r.h).toBeGreaterThan(0.55);
      expect(r.b / r.h).toBeLessThan(0.7);
      expect([r.left, r.top, r.right, r.bottom]).toEqual(['0px', '0px', '0px', '0px']);
    });

    test('card title decode glyphs are scaled down too', async ({ page, isMobile }) => {
      test.skip(isMobile, 'hover decode is pointer-fine only');
      await page.goto(path);
      const card = page.locator('.project').first();
      await card.scrollIntoViewIfNeeded();
      await page.mouse.move(0, 0);
      await card.hover();
      await card.locator('h3 .fx-g').first().waitFor({ state: 'attached', timeout: 3000 });
      const r = await card.locator('h3').evaluate(h => ({ h: parseFloat(getComputedStyle(h).fontSize), b: parseFloat(getComputedStyle(h.querySelector('.fx-g'), '::before').fontSize) }));
      expect(r.b / r.h).toBeGreaterThan(0.55);
      expect(r.b / r.h).toBeLessThan(0.7);
    });

    test('fails open: a throwing IntersectionObserver never leaves the cards clipped', async ({ page }) => {
      await page.addInitScript(() => { window.IntersectionObserver = function () { throw new Error('boom'); }; });
      await page.goto(path);
      for (const m of await page.locator('.project-media').all()) await expect(m).toHaveCSS('clip-path', 'none');
      await expect(page.locator('#hero-title')).toHaveText('Designing the codes.');
    });

    test('selecting the title during a decode copies it once', async ({ page }) => {
      await page.goto(path);
      await page.locator('#hero-title .fx-layer').waitFor({ state: 'attached', timeout: 4000 });
      const s = await page.evaluate(() => {
        const h = document.getElementById('hero-title');
        const layer = h.querySelector('.fx-layer');
        const r = document.createRange(); r.selectNodeContents(h);
        const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
        const cs = getComputedStyle(layer);
        return { text: sel.toString().replace(/\s+/g, ' ').trim(), layer: !!layer, us: cs.userSelect || cs.webkitUserSelect };
      });
      expect(s.layer).toBe(true);
      expect(s.text).toBe('Designing the codes.');
      expect(s.us).toBe('none');
    });

    test('selected real text stays transparent while decoding', async ({ page }) => {
      await page.goto(path);
      await page.locator('#hero-title .fx-layer').waitFor({ state: 'attached', timeout: 4000 });
      const c = await page.evaluate(() => getComputedStyle(document.getElementById('hero-title'), '::selection').color);
      expect(c).toBe('rgba(0, 0, 0, 0)');
    });

    test('the footer switch stops everything that runs forever', async ({ page }) => {
      const infinite = () => document.getAnimations().filter(a => a.effect && a.effect.getComputedTiming().iterations === Infinity).length;
      await page.goto(path);
      await expect.poll(() => page.evaluate(infinite)).toBeGreaterThan(0);
      await page.locator('.motion-toggle').click();
      await page.waitForTimeout(300);
      expect(await page.evaluate(infinite)).toBe(0);
      await page.locator('.project').first().scrollIntoViewIfNeeded();
      await page.waitForTimeout(800);
      expect(await page.evaluate(infinite)).toBe(0);
    });

    test('card link caret blinks only on hover or focus', async ({ page, isMobile }) => {
      test.skip(isMobile, 'hover is pointer-fine only');
      await page.goto(path);
      const card = page.locator('.project').first();
      await card.scrollIntoViewIfNeeded();
      const anim = () => card.locator('.project-link .arrow').evaluate(a => getComputedStyle(a, '::after').animationName);
      await page.mouse.move(0, 0);
      expect(await anim()).toBe('none');
      await card.hover();
      expect(await anim()).toBe('fx-blink');
      await page.mouse.move(0, 0);
      await card.locator('.project-link').focus();
      expect(await anim()).toBe('fx-blink');
    });

    test('print shows the real text and no overlays', async ({ page }) => {
      await page.goto(path);
      await page.locator('#hero-title .fx-layer').waitFor({ state: 'attached', timeout: 4000 });
      await page.emulateMedia({ media: 'print' });
      const r = await page.evaluate(() => {
        const h = document.getElementById('hero-title');
        return { color: getComputedStyle(h).color, layer: getComputedStyle(h.querySelector('.fx-layer')).display, field: getComputedStyle(document.querySelector('.fx-field')).display };
      });
      expect(r.color).not.toBe('rgba(0, 0, 0, 0)');
      expect(r.layer).toBe('none');
      expect(r.field).toBe('none');
    });

    test('overlays are marked translate=no', async ({ page }) => {
      await page.goto(path);
      await expect(page.locator('#hero-title .fx-layer')).toHaveAttribute('translate', 'no');
    });

    test('forced colors: no decode, no typing', async ({ browser, browserName }) => {
      test.skip(browserName !== 'chromium', 'forcedColors emulation is Chromium-only here');
      const ctx = await browser.newContext({ forcedColors: 'active', locale: 'hu-HU', baseURL: test.info().project.use.baseURL });
      const p = await ctx.newPage();
      await p.addInitScript(() => { window.__layers = 0; new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.classList && n.classList.contains('fx-layer')) window.__layers++; }))).observe(document, { childList: true, subtree: true }); });
      await p.goto(path);
      await p.waitForTimeout(2500);
      expect(await p.evaluate(() => window.__layers)).toBe(0);
      await ctx.close();
    });

    test('role typing never re-wraps and keeps the full string in the layer', async ({ page }) => {
      await page.setViewportSize({ width: 360, height: 800 });
      await page.goto(path);
      const r = await page.evaluate(() => new Promise(res => {
        const role = document.querySelector('.hero .role');
        const lines = rects => new Set([...rects].filter(x => x.width > 0).map(x => Math.round(x.top))).size;
        const out = { samples: 0, bad: 0, shortText: 0 };
        const real = () => [...role.childNodes].filter(n => !(n.classList && n.classList.contains('fx-layer'))).map(n => n.textContent).join('').replace(/ /g, ' ');
        const full = real();
        const tick = () => {
          const layer = role.querySelector('.fx-layer');
          if (!layer) { if (out.samples) return res(out); return requestAnimationFrame(tick); }
          const lr = document.createRange(); lr.selectNodeContents(layer);
          const rr = document.createRange(); rr.setStartBefore(role.firstChild); rr.setEndBefore(layer);
          if (layer.textContent.replace(/ /g, ' ') !== full) out.shortText++;
          if (lines(lr.getClientRects()) !== lines(rr.getClientRects())) out.bad++;
          out.samples++;
          requestAnimationFrame(tick);
        };
        tick();
      }));
      expect(r.samples).toBeGreaterThan(10);
      expect(r.shortText).toBe(0);
      expect(r.bad).toBe(0);
    });

    test('cards already in view at load skip the wipe', async ({ page }) => {
      // an instant jump, as with a restored scroll position (the site's own anchors scroll smoothly)
      await page.route('**/css/site.css*', async route => { const res = await route.fetch(); await route.fulfill({ response: res, body: (await res.text()) + ' html{scroll-behavior:auto!important}' }); });
      await page.goto(path + '#work');
      const m = page.locator('.project-media').first();
      await expect(m).toHaveClass(/fx-in/);
      const r = await m.evaluate(e => ({ name: getComputedStyle(e).animationName, now: e.classList.contains('fx-now') }));
      expect(r.name).toBe('none');
      expect(r.now).toBe(true);
      await expect(m).toHaveCSS('clip-path', 'none');
    });

    test('italic serif is preloaded so the swap cannot shift the title', async ({ page }) => {
      await page.goto(path);
      await expect(page.locator('link[rel="preload"][as="font"][crossorigin][href$="instrument-serif-latin-400-italic.woff2"]')).toHaveCount(1);
    });

    test('print and no-JS never clip the cards', async ({ page, browser }) => {
      await page.goto(path);
      await page.emulateMedia({ media: 'print' });
      for (const m of await page.locator('.project-media').all()) await expect(m).toHaveCSS('clip-path', 'none');
      const ctx = await browser.newContext({ javaScriptEnabled: false, baseURL: test.info().project.use.baseURL });
      const p = await ctx.newPage(); await p.goto(path);
      for (const m of await p.locator('.project-media').all()) await expect(m).toHaveCSS('clip-path', 'none');
      await ctx.close();
    });

    test('reduced motion: no scan class, cards never clipped', async ({ browser }) => {
      const ctx = await browser.newContext({ reducedMotion: 'reduce', baseURL: test.info().project.use.baseURL });
      const p = await ctx.newPage(); await p.goto(path);
      await expect(p.locator('.hero-portrait')).not.toHaveClass(/fx-scan/);
      for (const m of await p.locator('.project-media').all()) await expect(m).toHaveCSS('clip-path', 'none');
      await ctx.close();
    });
  });
}
