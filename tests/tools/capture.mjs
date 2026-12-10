// Captures real gameplay screenshots of the two projects (1280x800 PNG).
// usage: node capture.mjs <outDir> <path-to-game-clone>
// The clone must have SUPABASE_URL / SUPABASE_KEY blanked in js/config.js (demo mode).
import { chromium } from '@playwright/test';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const [outDir, gameDir] = process.argv.slice(2);
if (!outDir || !gameDir) throw new Error('usage: node capture.mjs <outDir> <gameDir>');
fs.mkdirSync(outDir, { recursive: true });

const cfg = fs.readFileSync(path.join(gameDir, 'js/config.js'), 'utf8');
if (/https?:\/\//.test(cfg)) throw new Error('js/config.js still has a server URL: blank it first');

const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.glb': 'model/gltf-binary', '.json': 'application/json', '.svg': 'image/svg+xml',
  '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wasm': 'application/wasm' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p.endsWith('/')) p += 'index.html';
  const f = path.join(gameDir, p);
  if (!f.startsWith(path.resolve(gameDir)) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': mime[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
}).listen(4180, '127.0.0.1');

const view = { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 };
// 2D canvas game: default launch is fastest
const browser = await chromium.launch();
const ctx = await browser.newContext(view);

// Debrecen 8 Bit (live site)
{
  const page = await ctx.newPage();
  await page.goto('https://8bit.richardatkari.hu/', { waitUntil: 'load' });
  await page.waitForTimeout(2000);
  await page.screenshot({ path: path.join(outDir, '8bit-title.png') });
  await page.keyboard.press('Enter');
  await page.waitForTimeout(1500);
  await page.keyboard.press('Escape'); // skip the intro cut-scene
  await page.waitForTimeout(1500);
  for (const k of ['ArrowDown', 'ArrowRight', 'ArrowDown']) {
    await page.keyboard.down(k); await page.waitForTimeout(700); await page.keyboard.up(k);
  }
  await page.waitForTimeout(1000);
  await page.screenshot({ path: path.join(outDir, '8bit.png') });
  await page.close();
}

await browser.close();

// Apex Udvar (local demo mode); WebGL needs the software rasteriser in headless
const gl = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
{
  const page = await (await gl.newContext(view)).newPage();
  page.on('console', m => m.type() === 'error' && console.log('udvar console:', m.text()));
  await page.goto('http://127.0.0.1:4180/index.html', { waitUntil: 'load' });
  await page.fill('#name', 'Demo');
  await page.click('button.go3d');
  await page.waitForTimeout(5000);
  await page.mouse.click(640, 520); // dismiss the "click to start" overlay
  await page.waitForTimeout(1500);
  // headless has no pointer lock, so hide the intro banner and lock hint by hand
  await page.keyboard.press('F1'); // hide the controls help
  await page.addStyleTag({ content: '#l3Intro, #l3Lock { display: none !important; }' });
  await page.keyboard.down('w'); await page.waitForTimeout(900); await page.keyboard.up('w');
  await page.waitForTimeout(1500);
  await page.screenshot({ path: path.join(outDir, 'udvar.png') });
  await page.close();
}

await gl.close();
server.close();
