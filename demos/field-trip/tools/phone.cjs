// Screenshot of the running page on an emulated phone: node phone.cjs out.png "query" [w h dpr waitMs]
const { chromium } = require('playwright');
(async () => {
  const [out, query = '', w = '393', h = '760', dpr = '3', wait = '6000'] = process.argv.slice(2);
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-gpu-watchdog'] });
  const ctx = await browser.newContext({ viewport: { width: +w, height: +h }, hasTouch: true, isMobile: true, deviceScaleFactor: +dpr });
  const page = await ctx.newPage();
  page.on('console', (m) => { const t = m.text(); if (!/GPU stall|vite/.test(t)) console.log('[page]', t.slice(0, 2000)); });
  page.on('pageerror', (e) => console.log('[error]', String(e.stack).slice(0, 3000)));
  await page.goto('http://localhost:5199/demos/field-trip/?intro=0&' + query);
  await page.waitForTimeout(+wait);
  await page.screenshot({ path: out });
  console.log(await page.evaluate(() => document.getElementById('stats').textContent.replace('\n', ' | ')));
  await browser.close();
})().catch((e) => { console.error(String(e).slice(0, 4000)); process.exit(1); });
