// Drives the experiments of chapter 9 into chosen states (extremes included) and
// photographs each plate, for design review.
//
//   node tools/solid-boosters-drive.mjs --dist <built folder> --out <dir> [--sizes phone,narrow] [--scheme dark]
//
// Serves the build under /demos/rockets/ like tools/shots.mjs, and reports console errors
// and any readout that shows NaN or Infinity.
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';

const require = createRequire(import.meta.url);
let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  ({ chromium } = require('/opt/npm-tools/node_modules/playwright'));
}

const args = process.argv.slice(2);
const take = (flag, fallback) => {
  const i = args.indexOf(flag);
  return i < 0 ? fallback : args[i + 1];
};
const root = resolve(take('--dist', 'dist-solid-boosters'));
const out = resolve(take('--out', 'shots/solid-boosters/drive'));
const sizeNames = take('--sizes', 'phone,narrow,landscape,desktop').split(',');
const scheme = take('--scheme', 'light');
const BASE = '/demos/rockets/';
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
  if (!existsSync(file)) return response.writeHead(404).end();
  response.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
  response.end(readFileSync(file));
});
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const origin = `http://127.0.0.1:${server.address().port}`;
mkdirSync(out, { recursive: true });

const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', args: ['--no-sandbox'] });

async function setSlider(page, plate, name, value) {
  await page.evaluate(
    ({ plate, name, value }) => {
      const control = [...document.querySelectorAll(`#${plate} .ctl`)].find((element) => element.querySelector('.ctl-name').textContent.startsWith(name));
      if (!control) throw new Error(`no slider "${name}" in ${plate}`);
      const input = control.querySelector('input');
      input.value = String(value);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    },
    { plate, name, value },
  );
}
async function press(page, plate, text) {
  await page.locator(`#${plate} button`, { hasText: text }).first().click();
}
async function check(page, tag, problems) {
  const bad = await page.evaluate(() => [...document.querySelectorAll('.readout')].map((r) => r.textContent).filter((t) => /NaN|Infinity|undefined/.test(t)));
  if (bad.length) problems.push(`${tag}: readouts ${bad.join(' | ')}`);
}

const STATES = {
  grain: [
    ['round-mid', async (page) => { await press(page, 'grain', 'Round bore'); await page.waitForTimeout(150); await setSlider(page, 'grain', 'Time', 0.5); }],
    ['star-ghost', async (page) => { await press(page, 'grain', 'Star'); await page.waitForTimeout(200); await setSlider(page, 'grain', 'Time', 0.45); }],
    ['star-4-deep-late', async (page) => { await setSlider(page, 'grain', 'Points', 4); await page.waitForTimeout(100); await setSlider(page, 'grain', 'Depth', 16); await page.waitForTimeout(200); await setSlider(page, 'grain', 'Time', 0.75); }],
    ['star-12-shallow-end', async (page) => { await setSlider(page, 'grain', 'Points', 12); await page.waitForTimeout(100); await setSlider(page, 'grain', 'Depth', 4); await page.waitForTimeout(200); await setSlider(page, 'grain', 'Time', 1); }],
    ['slots-early', async (page) => { await press(page, 'grain', 'Slots'); await page.waitForTimeout(100); await setSlider(page, 'grain', 'Slots', 8); await page.waitForTimeout(100); await setSlider(page, 'grain', 'Depth', 12); await page.waitForTimeout(200); await setSlider(page, 'grain', 'Time', 0.2); }],
    ['end-mid', async (page) => { await press(page, 'grain', 'End burner'); await page.waitForTimeout(200); await setSlider(page, 'grain', 'Time', 0.5); }],
    ['playing', async (page) => { await press(page, 'grain', 'Round bore'); await page.waitForTimeout(200); await press(page, 'grain', 'Light it'); await page.waitForTimeout(2500); }],
  ],
  balance: [
    ['n09-burst', async (page) => { await setSlider(page, 'balance', 'Pressure exponent', 0.9); await page.waitForTimeout(3200); }],
    ['n12-out', async (page) => { await setSlider(page, 'balance', 'Pressure exponent', 1.2); await setSlider(page, 'balance', 'Change', -20); await page.waitForTimeout(3200); }],
    ['n02-plus20', async (page) => { await setSlider(page, 'balance', 'Pressure exponent', 0.2); await setSlider(page, 'balance', 'Change', 20); await page.waitForTimeout(3200); }],
    ['n1-zero', async (page) => { await setSlider(page, 'balance', 'Pressure exponent', 1.0); await setSlider(page, 'balance', 'Change', 0); await page.waitForTimeout(3200); }],
  ],
};

const problems = [];
for (const sizeName of sizeNames) {
  const size = SIZES[sizeName];
  const context = await browser.newContext({ viewport: { width: size.width, height: size.height }, deviceScaleFactor: size.deviceScaleFactor, colorScheme: scheme });
  const page = await context.newPage();
  page.on('console', (message) => message.type() === 'error' && problems.push(`${sizeName}: ${message.text()}`));
  page.on('pageerror', (error) => problems.push(`${sizeName}: ${error}`));
  await page.goto(`${origin}${BASE}solid-boosters/`, { waitUntil: 'networkidle' });
  await page.addStyleTag({ content: '.masthead { position: static !important; }' });
  for (const [plate, states] of Object.entries(STATES)) {
    for (const [name, act] of states) {
      await page.locator(`#${plate}`).scrollIntoViewIfNeeded();
      await act(page);
      await page.waitForTimeout(300);
      const tag = `${sizeName}${scheme === 'dark' ? '-dark' : ''}-${plate}-${name}`;
      await check(page, tag, problems);
      await page.locator(`#${plate}`).screenshot({ path: join(out, `${tag}.png`) });
    }
  }
  await context.close();
}
await browser.close();
server.close();
console.log(problems.length ? problems.join('\n') : 'no problems');
console.log(`pictures in ${out}`);
