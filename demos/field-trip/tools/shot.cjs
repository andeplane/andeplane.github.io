// Renders stills in headless Chromium (software GL) for looking at the world while
// developing:  node tools/shot.cjs out.png '{"pos":[0,40,-600],"yaw":0,"pitch":0,"tod":17}'
const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const [out, json, url = 'http://localhost:5199/demos/field-trip/?still=1'] = process.argv.slice(2);
  const opts = { width: 480, height: 270, ...JSON.parse(json) };
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-gpu-watchdog'] });
  const page = await browser.newPage({ viewport: { width: opts.width, height: opts.height } });
  page.on('console', (m) => console.log('[page]', m.text().slice(0, 3000)));
  page.on('pageerror', (e) => console.log('[error]', String(e).slice(0, 6000)));
  await page.goto(url);
  const t0 = Date.now();
  const shots = Array.isArray(opts.shots) ? opts.shots : [opts];
  for (let i = 0; i < shots.length; i++) {
    const o = { width: opts.width, height: opts.height, ...shots[i] };
    let data = await page.evaluate((o) => window.__ft.still(o), o);
    if (opts.bench) {
      const b0 = Date.now();
      for (let k = 0; k < opts.bench; k++) data = await page.evaluate((o) => window.__ft.still(o), o);
      console.log(o.name ?? i, 'ms/frame', ((Date.now() - b0) / opts.bench).toFixed(0));
    }
    const file = shots.length > 1 ? out.replace(/\.png$/, `-${o.name ?? i}.png`) : out;
    fs.writeFileSync(file, Buffer.from(data.split(',')[1], 'base64'));
    console.log(file, ((Date.now() - t0) / 1000).toFixed(1) + 's');
  }
  await browser.close();
})().catch((e) => { console.error(String(e).slice(0, 8000)); process.exit(1); });
