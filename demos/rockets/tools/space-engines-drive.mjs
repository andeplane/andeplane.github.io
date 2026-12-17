// Drives the experiments of chapter 10 into chosen states (extremes included) and
// photographs each plate, for design review.
//
//   node tools/space-engines-drive.mjs --dist <built folder> --out <dir> [--sizes phone,narrow] [--scheme dark]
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
const root = resolve(take('--dist', 'dist-space-engines'));
const out = resolve(take('--out', 'shots/space-engines/drive'));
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
  trip: [
    ['flying', async (page) => { await press(page, 'trip', 'Fly both'); await page.waitForTimeout(3500); }],
    ['end', async (page) => { await setSlider(page, 'trip', 'Time since', 1); }],
    ['weak-slow', async (page) => { await setSlider(page, 'trip', 'Ion engine: electrical power', 0); await setSlider(page, 'trip', 'Ion engine: specific impulse', 5000); await setSlider(page, 'trip', 'Ion engine: efficiency', 0.5); await setSlider(page, 'trip', 'Chemical', 220); await setSlider(page, 'trip', 'Time since', 1); }],
    ['strong-fast', async (page) => { await setSlider(page, 'trip', 'Ion engine: electrical power', 400); await setSlider(page, 'trip', 'Ion engine: specific impulse', 1000); await setSlider(page, 'trip', 'Ion engine: efficiency', 0.7); await setSlider(page, 'trip', 'Chemical', 465); await setSlider(page, 'trip', 'Time since', 1); }],
    ['strong-mid', async (page) => { await setSlider(page, 'trip', 'Time since', 0.55); }],
  ],
  power: [
    ['low', async (page) => { await setSlider(page, 'power', 'Electrical power', 0); await setSlider(page, 'power', 'Specific impulse', 1000); await setSlider(page, 'power', 'Efficiency', 0.5); }],
    ['high', async (page) => { await setSlider(page, 'power', 'Electrical power', 400); await setSlider(page, 'power', 'Specific impulse', 5000); await setSlider(page, 'power', 'Efficiency', 0.7); }],
    ['nstar', async (page) => { await setSlider(page, 'power', 'Electrical power', 140); await setSlider(page, 'power', 'Specific impulse', 3100); await setSlider(page, 'power', 'Efficiency', 0.61); }],
  ],
};

const problems = [];
for (const sizeName of sizeNames) {
  const size = SIZES[sizeName];
  const context = await browser.newContext({ viewport: { width: size.width, height: size.height }, deviceScaleFactor: size.deviceScaleFactor, colorScheme: scheme });
  const page = await context.newPage();
  page.on('console', (message) => message.type() === 'error' && problems.push(`${sizeName}: ${message.text()}`));
  page.on('pageerror', (error) => problems.push(`${sizeName}: ${error}`));
  await page.goto(`${origin}${BASE}space-engines/`, { waitUntil: 'networkidle' });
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
