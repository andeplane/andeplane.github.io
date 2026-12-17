// Drives the chapter 5 experiments to their extremes and takes pictures of each state.
//
//   node tools/pumps-drive.mjs [--dist dist-pumps] [--out shots/pumps-drive] [--sizes narrow,desktop] [--scheme dark]
//
// Serves the built pages the way tools/shots.mjs does. Reports NaN, Infinity or "undefined"
// in readouts, console errors and sideways scrolling.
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
  return i < 0 ? fallback : args[i + 1];
};
const root = join(fileURLToPath(new URL('../', import.meta.url)), take('--dist', 'dist-pumps'));
const out = take('--out', fileURLToPath(new URL('../shots/pumps-drive/', import.meta.url)));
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

// Set a slider by its label to a position 0..1 of its track.
const setSlider = (page, plate, name, fraction) =>
  page.evaluate(
    ([plate, name, fraction]) => {
      const ctl = [...document.querySelectorAll(`#${plate} .ctl`)].find((c) => c.querySelector('.ctl-name')?.textContent === name);
      const input = ctl.querySelector('input');
      const min = Number(input.min);
      const max = Number(input.max);
      input.value = String(min + (max - min) * fraction);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    },
    [plate, name, fraction],
  );
const press = (page, plate, text) =>
  page.evaluate(
    ([plate, text]) => {
      const b = [...document.querySelectorAll(`#${plate} button`)].find((x) => x.textContent === text);
      if (!b) throw new Error(`no button ${text}`);
      b.click();
    },
    [plate, text],
  );

const STATES = [
  ['feed', 'min', async (p) => setSlider(p, 'feed', 'Chamber pressure', 0)],
  ['feed', 'doubled', async (p) => { await setSlider(p, 'feed', 'Chamber pressure', 0); await press(p, 'feed', 'Back to 20 bar'); await press(p, 'feed', 'Double the pressure'); await press(p, 'feed', 'Double the pressure'); }],
  ['feed', 'max-steel', async (p) => { await setSlider(p, 'feed', 'Chamber pressure', 1); await press(p, 'feed', 'Stainless steel'); }],
  ['power', 'h2-swap', async (p) => press(p, 'power', 'Hydrogen')],
  ['power', 'max', async (p) => { await setSlider(p, 'power', 'Mass flow', 1); await setSlider(p, 'power', 'Pressure rise', 1); await setSlider(p, 'power', 'Efficiency', 0); }],
  ['power', 'min', async (p) => { await press(p, 'power', 'Oxygen'); await setSlider(p, 'power', 'Mass flow', 0); await setSlider(p, 'power', 'Pressure rise', 0); await setSlider(p, 'power', 'Efficiency', 1); }],
  ['power', 'rs25-h2', async (p) => press(p, 'power', 'RS-25 hydrogen')],
];

const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', args: ['--no-sandbox'] });
let problems = 0;
for (const sizeName of sizeNames) {
  const size = SIZES[sizeName];
  const context = await browser.newContext({ viewport: { width: size.width, height: size.height }, deviceScaleFactor: size.deviceScaleFactor, colorScheme: scheme });
  const page = await context.newPage();
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(`${origin}${BASE}pumps/`, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.addStyleTag({ content: '.masthead { position: static !important; }' });
  for (const [plate, name, act] of STATES) {
    await act(page);
    const element = await page.$(`#${plate}`);
    await element.scrollIntoViewIfNeeded();
    await page.waitForTimeout(400);
    await element.screenshot({ path: join(out, `${sizeName}${scheme === 'dark' ? '-dark' : ''}-${plate}-${name}.png`) });
    const bad = await page.evaluate((plate) => {
      const text = document.querySelector(`#${plate}`).innerText;
      return /NaN|Infinity|undefined/.test(text) ? text.match(/.{0,30}(NaN|Infinity|undefined).{0,10}/)[0] : null;
    }, plate);
    const wide = await page.evaluate(() => document.documentElement.scrollWidth);
    if (bad) { problems++; console.log(`${sizeName} ${plate} ${name}: bad text "${bad}"`); }
    if (wide > size.width) { problems++; console.log(`${sizeName} ${plate} ${name}: page ${wide}px wide`); }
  }
  if (errors.length) { problems++; console.log(`${sizeName}: console errors ${errors.join(' | ')}`); }
  await context.close();
}
await browser.close();
server.close();
console.log(problems ? `${problems} problems` : 'no problems', `; pictures in ${out}`);
