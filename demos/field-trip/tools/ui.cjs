// Drives the real page in headless Chromium: intro, start, movement, HUD.
//   node tools/ui.cjs outdir [width] [height] [touch]
const { chromium } = require('playwright');
(async () => {
  const [out, w = '1280', h = '720', touch = ''] = process.argv.slice(2);
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-gpu-watchdog'] });
  const ctx = await browser.newContext({ viewport: { width: +w, height: +h }, hasTouch: !!touch, isMobile: !!touch, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('console', (m) => { const t = m.text(); if (!/GPU stall|vite/.test(t)) console.log('[page]', t.slice(0, 2000)); });
  page.on('pageerror', (e) => console.log('[error]', String(e).slice(0, 4000)));
  await page.goto(process.env.URL || 'http://localhost:5199/demos/field-trip/?scale=0.14');
  await page.waitForFunction(() => !document.getElementById('start').disabled, null, { timeout: 120000 });
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${out}/1-intro.png` });
  await page.click('#start');
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${out}/2-play.png` });
  const p0 = await page.evaluate(() => ({ pos: [...window.__ft.player.pos], yaw: window.__ft.player.yaw, ground: window.__ft.player.onGround }));
  if (!touch) {
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(2000);
    await page.keyboard.up('KeyW');
    const p1 = await page.evaluate(() => ({ pos: [...window.__ft.player.pos], ground: window.__ft.player.onGround }));
    await page.keyboard.down('KeyD');
    await page.waitForTimeout(1500);
    await page.keyboard.up('KeyD');
    const p2 = await page.evaluate(() => ({ pos: [...window.__ft.player.pos], ground: window.__ft.player.onGround }));
    console.log(JSON.stringify({ p0, p1, p2 }));
    await page.keyboard.press('KeyF');
    await page.keyboard.down('Space');
    await page.waitForTimeout(2500);
    await page.keyboard.up('Space');
    await page.screenshot({ path: `${out}/3-fly.png` });
    console.log('fly', JSON.stringify(await page.evaluate(() => ({ pos: [...window.__ft.player.pos], mode: window.__ft.player.mode }))));
    await page.evaluate(() => document.exitPointerLock());
    await page.waitForTimeout(300);
    await page.selectOption('#view-select', '1');
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${out}/4-steps.png` });
    await page.selectOption('#view-select', '0');
    await page.click('#help');
    await page.waitForTimeout(1200);
    await page.screenshot({ path: `${out}/5-help.png` });
  } else {
    console.log(JSON.stringify(p0));
  }
  await browser.close();
})().catch((e) => { console.error(String(e).slice(0, 4000)); process.exit(1); });
