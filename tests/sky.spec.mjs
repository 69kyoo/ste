import { test, expect } from '@playwright/test';

/* the journey shows Debrecen as it is at the visitor's moment */
async function visit(page, at, path = '/') {
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, opts) { return get.call(this, type, opts && { ...opts, failIfMajorPerformanceCaveat: false }); };
  });
  await page.clock.setFixedTime(new Date(at));
  await page.goto(path);
  const engine = await page.evaluate(() => document.querySelector('script[data-cosmos]').getAttribute('data-cosmos'));
  await page.addScriptTag({ url: engine });
  return page.evaluate(() => {
    const c = document.createElement('canvas'), a = window.raCosmos(c);
    const l = { ...a.light, height: a.sunHeight(new Date()) };
    c.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext();
    return l;
  });
}
const CASES = [
  ['summer noon', '2026-07-10T12:35:00+02:00', { light: 'd', snow: false, fireworks: false }, 64.6],
  ['midsummer, almost sunset', '2026-06-21T20:25:00+02:00', { light: 's', snow: false, fireworks: false }, 1.3],
  ['spring midnight', '2026-04-02T00:00:00+02:00', { light: 'k', snow: false, fireworks: false }, -36],
  ['winter noon', '2026-12-21T11:32:00+01:00', { light: 'd', snow: true, fireworks: false }, 19],
  ['the national day, even at noon', '2026-08-20T12:00:00+02:00', { light: 'k', snow: false, fireworks: true }, 54],
  ['one minute after it, in Debrecen time', '2026-08-21T00:01:00+02:00', { light: 'k', snow: false, fireworks: false }, -30],
];
for (const [name, at, want, height] of CASES) {
  test(`Debrecen: ${name}`, async ({ page }) => {
    const l = await visit(page, at);
    expect(Math.abs(l.height - height)).toBeLessThan(1.5);
    expect(l).toMatchObject(want);
  });
}
test('each time of day has all its pictures, and the whole journey stays <= 2.6 MB', async ({ request }) => {
  const size = async (f) => { const r = await request.get(f); expect(r.status(), f).toBe(200); return (await r.body()).length; };
  let common = await size('/js/cosmos.js') + await size('/assets/cosmos/journey.bin');
  for (const f of ['nc', 'day', 'europe', 'moon', 'galaxy']) common += await size(`/assets/cosmos/${f}.webp`);
  for (const l of ['k', 's', 'd']) {
    let sum = common;
    for (let i = 0; i <= 10; i++) sum += await size(`/assets/cosmos/${l}${i}.webp`);
    expect(sum, l).toBeLessThanOrEqual(2.6 * 1024 * 1024);
  }
});
test('the caption of the city tells the time in Debrecen', async ({ page }) => {
  test.setTimeout(90000);
  await visit(page, '2026-12-30T22:14:00Z', '/en/');
  await page.evaluate(() => document.querySelector('.site-footer').scrollIntoView({ behavior: 'instant', block: 'end' }));
  await page.waitForSelector('.zoom-on', { timeout: 30000 });
  await expect.poll(() => page.evaluate(() => { const z = document.querySelector('.zoom'); window.scrollTo({ top: z.getBoundingClientRect().top + scrollY + innerHeight * 3.8, behavior: 'instant' }); return document.querySelector('.zoom-scale').textContent; }), { timeout: 60000 }).toContain('23:14');
});
