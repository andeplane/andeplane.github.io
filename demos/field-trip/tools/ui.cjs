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
    // Touch layout: every control inside the viewport and at least 44 px, the stick moves the player.
    const boxes = await page.evaluate(() => ['home-link', 'mode-walk', 'mode-fly', 'view-select', 'quality-select', 'help', 'time-play', 'touch-up', 'touch-down', 'stick'].map((id) => {
      const r = document.getElementById(id).getBoundingClientRect();
      return { id, x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height), ok: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight && r.width >= 44 && r.height >= 44 };
    }));
    console.log('bad controls:', JSON.stringify(boxes.filter((b) => !b.ok)));
    const stick = boxes.find((b) => b.id === 'stick');
    const cx = stick.x + stick.w / 2, cy = stick.y + stick.h / 2;
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    await page.mouse.move(cx, cy - 40, { steps: 4 });
    await page.waitForTimeout(1500);
    await page.mouse.up();
    const p1 = await page.evaluate(() => [...window.__ft.player.pos]);
    console.log('stick forward', JSON.stringify({ from: p0.pos, to: p1 }));
    await page.tap('#mode-fly');
    await page.selectOption('#view-select', '1');
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${out}/3-legend.png` });
    console.log('mode', await page.evaluate(() => window.__ft.player.mode));
  }
  await browser.close();
})().catch((e) => { console.error(String(e).slice(0, 4000)); process.exit(1); });
