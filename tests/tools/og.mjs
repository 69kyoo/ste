// Renders tests/tools/og.html to assets/og/og-{hu,en}.jpg (1200x630)
import { chromium } from '@playwright/test';
import { pathToFileURL, fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';

const here = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.resolve(here, '../../assets/og');
fs.mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
for (const lang of ['hu', 'en']) {
  await page.goto(pathToFileURL(path.join(here, 'og.html')).href + `?lang=${lang}`);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(() => [...document.images].every(i => i.complete));
  await page.screenshot({ path: path.join(outDir, `og-${lang}.jpg`), type: 'jpeg', quality: 82 });
}
await browser.close();
