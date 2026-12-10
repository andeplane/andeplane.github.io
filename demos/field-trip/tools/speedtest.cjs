// Runs the in-page speed test (key T) headless and prints the table: node tools/speedtest.cjs
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-gpu-watchdog'] });
  const ctx = await browser.newContext({ viewport: { width: 400, height: 260 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('[error]', String(e).slice(0, 2000)));
  await page.goto('http://localhost:5199/demos/field-trip/');
  await page.waitForFunction(() => !document.getElementById('start').disabled, null, { timeout: 120000 });
  await page.click('#start');
  await page.waitForTimeout(1500);
  await page.keyboard.press('KeyT');
  await page.waitForTimeout(3000);
  await page.screenshot({ path: '/tmp/stest-1.png' });
  await page.waitForFunction(() => !!document.getElementById('st-close'), null, { timeout: 400000 });
  await page.setViewportSize({ width: 800, height: 700 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: '/tmp/stest-2.png' });
  console.log(await page.evaluate(() => document.getElementById('speedtest').innerText));
  await browser.close();
})();
