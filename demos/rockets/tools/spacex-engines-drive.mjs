// Drives the experiments of chapter 8 to their extremes and takes pictures of each state.
//
//   node tools/spacex-engines-drive.mjs [--dist dist-spacex-engines] [--out shots/spacex-engines/drive] [--sizes narrow,desktop] [--scheme dark]
//
// Serves the built page the same way tools/shots.mjs does, then for each size: every
// metric of 8.1 with both Raptor 3 settings, every row of 8.2 opened, and for 8.3 each
// engine at sea level, 15 km and 60 km, at full and lowest throttle. Reports console
// errors, NaN or Infinity anywhere in the plates' text, and sideways overflow.
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  ({ chromium } = require('/opt/npm-tools/node_modules/playwright'));
}

const BASE = '/demos/rockets/';
const args = process.argv.slice(2);
const take = (flag, fallback) => {
  const i = args.indexOf(flag);
  if (i < 0) return fallback;
  const value = args[i + 1];
  args.splice(i, 2);
  return value;
};
const root = join(fileURLToPath(new URL('../', import.meta.url)), take('--dist', 'dist-spacex-engines'));
const out = take('--out', fileURLToPath(new URL('../shots/spacex-engines/drive/', import.meta.url)));
const sizeNames = take('--sizes', 'narrow,desktop').split(',');
const scheme = take('--scheme', 'light');
const SIZES = {
  phone: { width: 390, height: 844, deviceScaleFactor: 2 },
  narrow: { width: 320, height: 640, deviceScaleFactor: 2 },
  landscape: { width: 740, height: 360, deviceScaleFactor: 2 },
  desktop: { width: 1280, height: 860, deviceScaleFactor: 1 },
};
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff' };

const server = createServer((request, response) => {
  const path = decodeURIComponent((request.url ?? '/').split('?')[0]);
  if (!path.startsWith(BASE)) return response.writeHead(404).end();
  let file = join(root, path.slice(BASE.length));
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!existsSync(file)) return response.writeHead(404).end('not found');
  response.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
  response.end(readFileSync(file));
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const origin = `http://127.0.0.1:${server.address().port}`;
mkdirSync(out, { recursive: true });

const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', args: ['--no-sandbox'] });
let problems = 0;
for (const sizeName of sizeNames) {
  const size = SIZES[sizeName];
  const context = await browser.newContext({ viewport: { width: size.width, height: size.height }, deviceScaleFactor: size.deviceScaleFactor, colorScheme: scheme });
  const page = await context.newPage();
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && !m.text().includes('404') && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(`${origin}${BASE}spacex-engines/`, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.addStyleTag({ content: '.masthead { position: static !important; }' });
  const tag = `${sizeName}${scheme === 'dark' ? '-dark' : ''}`;
  const shot = async (id, name) => {
    const plate = page.locator(`#${id}`);
    await plate.scrollIntoViewIfNeeded();
    await page.waitForTimeout(450);
    await plate.screenshot({ path: join(out, `${tag}-${name}.png`) });
  };
  const bad = async (where) => {
    const text = await page.evaluate(() => [...document.querySelectorAll('figure.plate')].map((p) => p.innerText).join('\n'));
    if (/NaN|Infinity|undefined/.test(text)) {
      problems++;
      console.log(`${tag} ${where}: NaN/Infinity/undefined in plate text`);
    }
    const width = await page.evaluate(() => document.documentElement.scrollWidth);
    if (width > size.width) {
      problems++;
      console.log(`${tag} ${where}: page is ${width}px wide`);
    }
  };
  const press = (id, text) => page.locator(`#${id} .plate-controls button`, { hasText: text }).first().click();
  const setSlider = (id, index, fraction) =>
    page.evaluate(
      ([id, index, fraction]) => {
        const input = document.querySelectorAll(`#${id} input[type=range]`)[index];
        input.value = String(Number(input.min) + fraction * (Number(input.max) - Number(input.min)));
        input.dispatchEvent(new Event('input', { bubbles: true }));
      },
      [id, index, fraction],
    );

  // 8.1: every metric, both Raptor 3 settings.
  for (const [metric, name] of [['Thrust', 'thrust'], ['Chamber pressure', 'pressure'], ['Thrust ÷ weight', 'tw'], ['Specific impulse', 'isp']]) {
    await press('axes', metric);
    await press('axes', '280 tf');
    await bad(`axes ${name}`);
    await shot('axes', `axes-${name}`);
    if (name === 'thrust' || name === 'tw') {
      await press('axes', '230 tf');
      await bad(`axes ${name} 230`);
      await shot('axes', `axes-${name}-230`);
    }
  }
  await press('axes', 'Thrust');
  await press('axes', '280 tf');

  // 8.2: open every row.
  const rows = await page.locator('#cards .sx-choice').count();
  for (let i = 0; i < rows; i++) await page.locator('#cards .sx-choice').nth(i).click();
  await bad('cards open');
  await shot('cards', 'cards-open');
  for (let i = 0; i < rows; i++) await page.locator('#cards .sx-choice').nth(i).click();

  // 8.3: each engine at three altitudes, full and lowest throttle.
  for (const [engine, name] of [['F-1', 'f1'], ['RS-25', 'rs25'], ['Merlin 1D', 'merlin'], ['Merlin Vacuum', 'mvac'], ['Raptor 3', 'raptor']]) {
    await press('ascent', engine);
    // The F-1 had one fixed power level: its throttle slider is disabled.
    for (const [throttle, tname] of name === 'f1' ? [[1, 'full']] : [[1, 'full'], [0, 'low']]) {
      await setSlider('ascent', 1, throttle);
      for (const [alt, aname] of [[0, '0km'], [0.25, '15km'], [1, '60km']]) {
        await setSlider('ascent', 0, alt);
        await bad(`ascent ${name} ${tname} ${aname}`);
        if ((tname === 'full' && aname !== '15km') || (tname === 'low' && aname === '0km') || (name === 'mvac' && aname === '15km')) await shot('ascent', `ascent-${name}-${tname}-${aname}`);
      }
    }
    await setSlider('ascent', 1, 1);
  }
  if (errors.length) {
    problems++;
    console.log(`${tag}: console errors: ${errors.join(' | ')}`);
  }
  console.log(`${tag}: driven`);
  await context.close();
}
await browser.close();
server.close();
console.log(problems ? `${problems} problems` : 'no problems');
process.exitCode = problems ? 1 : 0;
