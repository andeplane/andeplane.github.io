// Drive the experiments of chapter 11 (staging) and photograph their states.
//
//   node tools/staging-drive.mjs [--dist dist-staging] [--out shots/staging-drive] [--sizes phone,narrow,desktop] [--scheme dark]
//
// Serves the built page like tools/shots.mjs, moves the split slider to its ends with both
// engines, and flies the budget rocket at the extremes of its controls, waiting for each
// flight to be worked out. Prints console errors and any "NaN" or "Infinity" in readouts.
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
const root = join(fileURLToPath(new URL('../', import.meta.url)), take('--dist', 'dist-staging'));
const out = take('--out', fileURLToPath(new URL('../shots/staging-drive/', import.meta.url)));
const sizeNames = take('--sizes', 'phone,narrow,desktop').split(',');
const scheme = take('--scheme', 'light');
const SIZES = {
  phone: { width: 390, height: 844, deviceScaleFactor: 2 },
  narrow: { width: 320, height: 640, deviceScaleFactor: 2 },
  landscape: { width: 740, height: 360, deviceScaleFactor: 2 },
  desktop: { width: 1280, height: 860, deviceScaleFactor: 1 },
};
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf' };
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

/** Set a slider of a plate, found by its label, to its min, max or a value in its own units. */
async function setSlider(page, plate, name, position) {
  await page.evaluate(
    ([plate, name, position]) => {
      const ctl = [...document.querySelectorAll(`#${plate} .ctl`)].find((c) => c.querySelector('label').textContent.startsWith(name));
      if (!ctl) throw new Error(`no slider "${name}"`);
      const input = ctl.querySelector('input');
      input.value = String(position === 'min' ? input.min : position === 'max' ? input.max : position);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    },
    [plate, name, position],
  );
}
const click = (page, plate, text) =>
  page.evaluate(
    ([plate, text]) => {
      const button = [...document.querySelectorAll(`#${plate} button`)].find((b) => b.textContent.trim().startsWith(text));
      if (!button) throw new Error(`no button "${text}"`);
      button.click();
    },
    [plate, text],
  );
async function shoot(page, plate, tag) {
  await page.waitForTimeout(400);
  const bad = await page.evaluate(() => [...document.querySelectorAll('.readout-value, .ctl-value')].map((e) => e.textContent).filter((t) => /NaN|Infinity|undefined/.test(t)));
  if (bad.length) console.log(`  ${tag}: bad text ${bad.join(' | ')}`);
  await (await page.$(`#${plate}`)).screenshot({ path: join(out, `${tag}.png`) });
}
const flown = (page) => page.waitForFunction(() => ![...document.querySelectorAll('#budget strong')].some((e) => e.textContent.startsWith('Flying')), null, { timeout: 30000 });

for (const sizeName of sizeNames) {
  const size = SIZES[sizeName];
  const context = await browser.newContext({ viewport: { width: size.width, height: size.height }, deviceScaleFactor: size.deviceScaleFactor, colorScheme: scheme });
  const page = await context.newPage();
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(`${origin}${BASE}staging/`, { waitUntil: 'networkidle' });
  await page.addStyleTag({ content: '.masthead { position: static !important; }' });
  const s = `${sizeName}${scheme === 'dark' ? '-dark' : ''}`;

  await (await page.$('#split')).scrollIntoViewIfNeeded();
  await setSlider(page, 'split', 'Upper', '14');
  await shoot(page, 'split', `split-best-${s}`);
  await setSlider(page, 'split', 'Upper', 'max');
  await click(page, 'split', 'Built for vacuum');
  await shoot(page, 'split', `split-max-vacuum-${s}`);

  await (await page.$('#budget')).scrollIntoViewIfNeeded();
  const t0 = Date.now();
  await flown(page);
  console.log(`  default flight worked out in ${Date.now() - t0} ms (after load)`);
  await shoot(page, 'budget', `budget-default-${s}`);
  const cases = [
    ['thrust-low', () => setSlider(page, 'budget', 'Stage 1 thrust', '5700')],
    ['thrust-pad', () => setSlider(page, 'budget', 'Stage 1 thrust', 'min')],
    ['thrust-max', () => setSlider(page, 'budget', 'Stage 1 thrust', 'max')],
    ['payload-max', async () => {
      await click(page, 'budget', 'Back to');
      await flown(page);
      await setSlider(page, 'budget', 'Payload', 'max');
    }],
    ['payload-zero', () => setSlider(page, 'budget', 'Payload', 'min')],
    ['all-reserve-12', async () => {
      await setSlider(page, 'budget', 'Payload', '15');
      await flown(page);
      await click(page, 'budget', 'All of them');
      await setSlider(page, 'budget', 'Stage 1 propellant kept', '12');
    }],
    ['stage2-weak', async () => {
      await setSlider(page, 'budget', 'Stage 1 propellant kept', '0');
      await flown(page);
      await setSlider(page, 'budget', 'Stage 2 thrust', 'min');
    }],
    ['big-stages', async () => {
      await click(page, 'budget', 'Back to');
      await flown(page);
      await setSlider(page, 'budget', 'Stage 1 propellant', 'max');
      await flown(page);
      await setSlider(page, 'budget', 'Stage 2 propellant', 'max');
    }],
    ['small-stages', async () => {
      await setSlider(page, 'budget', 'Stage 1 propellant', 'min');
      await flown(page);
      await setSlider(page, 'budget', 'Stage 2 propellant', 'min');
    }],
  ];
  for (const [name, act] of cases) {
    await act();
    await flown(page);
    await shoot(page, 'budget', `budget-${name}-${s}`);
  }
  console.log(`${s}: ${errors.length ? errors.join(' | ') : 'no console errors'}`);
  await context.close();
}
await browser.close();
server.close();
console.log(`pictures in ${out}`);
