// Chapter 6 (cycles): drive the built chapter for design review.
//
//   ONLY=cycles npx vite build --outDir dist-cycles
//   node tools/cycles-drive.mjs [dist-cycles] [narrow phone landscape desktop]
//
// Serves the build like tools/shots.mjs, switches the plumbing diagram through every
// cycle and taps every part, pushes the sliders of both experiments to their ends, and
// saves pictures to shots/cycles-drive. Prints NaN, overflow and console errors.
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const base = '/demos/rockets/';
const [outArg = 'dist-cycles', ...only] = process.argv.slice(2);
const outDir = resolve(root, outArg);

// ------------------------------------------------------------------------ drive
const require = createRequire(import.meta.url);
let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  ({ chromium } = require('/opt/npm-tools/node_modules/playwright'));
}
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.json': 'application/json' };
const server = createServer((request, response) => {
  const path = decodeURIComponent((request.url ?? '/').split('?')[0]);
  if (!path.startsWith(base)) return void response.writeHead(404).end();
  let file = join(outDir, path.slice(base.length));
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!existsSync(file)) return void response.writeHead(404).end('not found');
  response.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
  response.end(readFileSync(file));
});
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const origin = `http://127.0.0.1:${server.address().port}`;
const shots = join(root, 'shots', 'cycles-drive');
mkdirSync(shots, { recursive: true });

const SIZES = {
  narrow: { width: 320, height: 640, deviceScaleFactor: 2 },
  phone: { width: 390, height: 844, deviceScaleFactor: 2 },
  landscape: { width: 740, height: 360, deviceScaleFactor: 2 },
  desktop: { width: 1280, height: 860, deviceScaleFactor: 1 },
};
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const CYCLE_LABELS = ['Pressure-fed', 'Gas generator', 'Staged combustion', 'Full flow', 'Expander', 'Electric'];
let problems = 0;
const note = (text) => {
  problems++;
  console.log(`  ! ${text}`);
};

for (const [sizeName, size] of Object.entries(SIZES)) {
  if (only.length && !only.includes(sizeName)) continue;
  for (const scheme of sizeName === 'narrow' ? ['light', 'dark'] : ['light']) {
    const context = await browser.newContext({ viewport: { width: size.width, height: size.height }, deviceScaleFactor: size.deviceScaleFactor, colorScheme: scheme, reducedMotion: 'no-preference' });
    const page = await context.newPage();
    const errors = [];
    page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
    page.on('pageerror', (error) => errors.push(String(error)));
    await page.goto(`${origin}${base}cycles/`, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    await page.addStyleTag({ content: '.masthead { position: static !important; }' });
    const tag = `${sizeName}${scheme === 'dark' ? '-dark' : ''}`;
    console.log(tag);

    const plate = page.locator('#plumbing');
    await plate.scrollIntoViewIfNeeded();
    for (const [i, label] of CYCLE_LABELS.entries()) {
      await plate.locator('.cy-switch button', { hasText: label }).click();
      await page.waitForTimeout(450);
      // Tap every visible part and check the card.
      const hits = plate.locator('.cy-hit:not(.cy-off)');
      const count = await hits.count();
      for (let k = 0; k < count; k++) {
        const hit = hits.nth(k);
        const box = await hit.boundingBox();
        if (box && (box.width < 44 || box.height < 44)) note(`${label}: tap target ${await hit.getAttribute('aria-label')} is ${Math.round(box.width)}x${Math.round(box.height)}`);
        await hit.evaluate((node) => node.scrollIntoView({ block: 'center' }));
        await hit.click({ force: true });
        const title = (await plate.locator('.cy-card-title').count()) ? await plate.locator('.cy-card-title').textContent() : null;
        if (!title) note(`${label}: tapping ${await hit.getAttribute('aria-label')} shows no card`);
      }
      // Leave one part selected for the picture: the turbine side, where cycles differ.
      const pick = { 'Pressure-fed': 'Helium bottle', 'Gas generator': 'Turbine exhaust, thrown away', 'Staged combustion': 'Fuel pump', 'Full flow': 'Oxidizer-side preburner', Expander: 'Cooling jacket', Electric: 'Battery' }[label];
      await plate.locator(`.cy-hit[aria-label="${pick}"]`).click({ force: true });
      await plate.evaluate((node) => node.scrollIntoView({ block: 'start' }));
      await page.waitForTimeout(150);
      const name = `${tag}-${i + 1}-${label.toLowerCase().replace(/\W+/g, '-')}`;
      const unstick = await page.addStyleTag({ content: '.cy-card { position: static !important; max-height: none !important; }' });
      await plate.locator('.cy-stage').screenshot({ path: join(shots, `${name}.png`) });
      await unstick.evaluate((node) => node.remove());
      const text = await plate.innerText();
      if (/NaN|undefined|Infinity/.test(text)) note(`${label}: plate text shows NaN/undefined`);
    }
    // The gas generator slider at both ends.
    await plate.locator('.cy-switch button', { hasText: 'Gas generator' }).click();
    const share = plate.locator('.plate-controls input[type=range]');
    for (const value of ['0', '6']) {
      await share.fill(value);
      const readouts = await plate.locator('.plate-readouts').innerText();
      if (/NaN|undefined/.test(readouts)) note(`share ${value}: ${readouts}`);
    }
    if (sizeName === 'narrow' && scheme === 'light') {
      // The sticky card while the diagram scrolls past.
      await plate.locator('.cy-hit[aria-label="Turbine"]').click({ force: true });
      const top = await plate.locator('svg.cy-svg').evaluate((svg) => svg.getBoundingClientRect().top + window.scrollY);
      await page.evaluate((y) => window.scrollTo(0, y - 80), top);
      await page.waitForTimeout(300);
      await page.screenshot({ path: join(shots, `${tag}-sticky-card.png`) });
    }

    // Experiment 6.2 at its extremes.
    const ladder = page.locator('#ladder');
    await ladder.scrollIntoViewIfNeeded();
    const sliders = ladder.locator('input[type=range]');
    const settings = [
      ['low', ['1', '0.5', '600']],
      ['ceiling', ['40', '0.5', '600']],
      ['full', ['40', '4', '1200']],
      ['default', ['15', '1', '1030']],
      ['rs25', ['20.5', '1', '1030']],
    ];
    for (const [name, values] of settings) {
      for (const [k, value] of values.entries()) await sliders.nth(k).fill(value);
      await page.waitForTimeout(150);
      const readouts = await ladder.locator('.plate-readouts').innerText();
      if (/NaN|undefined|Infinity/.test(readouts)) note(`ladder ${name}: ${readouts.replace(/\s+/g, ' ')}`);
      if (sizeName === 'narrow' || name === 'ceiling' || name === 'rs25') await ladder.screenshot({ path: join(shots, `${tag}-ladder-${name}.png`) });
    }

    const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    if (scrollWidth > size.width) note(`page scrolls sideways: ${scrollWidth}px`);
    if (errors.length) note(`console errors: ${errors.join(' | ')}`);
    await context.close();
  }
}

// Reduced motion: the flow starts paused with a Play button.
{
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  const page = await context.newPage();
  await page.goto(`${origin}${base}cycles/`, { waitUntil: 'networkidle' });
  const label = await page.locator('#plumbing .plate-actions button').textContent();
  const paused = await page.locator('svg.cy-svg').evaluate((svg) => svg.classList.contains('cy-paused'));
  console.log(`reduced motion: button "${label}", paused ${paused}`);
  if (!paused || label !== 'Play flow') note('reduced motion does not start paused');
  await context.close();
}

await browser.close();
server.close();
console.log(problems ? `${problems} problems` : 'no problems found');
process.exitCode = problems ? 1 : 0;
