// Drive the experiments of chapter 12 (to-orbit) and photograph their states.
//
//   node tools/to-orbit-drive.mjs [--dist dist-to-orbit] [--out shots/to-orbit-drive] [--sizes phone,narrow] [--scheme dark]
//
// Serves the built page like tools/shots.mjs, then: throws the cannonball at its extremes,
// moves the height slider to both ends, and flies the launch with the default settings
// (mid-flight and at the end) and with each way of failing. Prints console errors and any
// "NaN" or "Infinity" found in the readouts.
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
const root = join(fileURLToPath(new URL('../', import.meta.url)), take('--dist', 'dist-to-orbit'));
const out = take('--out', fileURLToPath(new URL('../shots/to-orbit-drive/', import.meta.url)));
const sizeNames = take('--sizes', 'phone,narrow,desktop').split(',');
const scheme = take('--scheme', 'light');
const only = take('--only', '');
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

/** Set the nth slider of a plate to a real value (handles the shared slider's own scale). */
async function setSlider(page, plate, index, position) {
  await page.evaluate(
    ([plate, index, position]) => {
      const input = document.querySelectorAll(`#${plate} input[type=range]`)[index];
      input.value = String(position === 'min' ? input.min : position === 'max' ? input.max : position);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    },
    [plate, index, position],
  );
}
const click = (page, plate, text) =>
  page.evaluate(
    ([plate, text]) => {
      const button = [...document.querySelectorAll(`#${plate} button`)].find((b) => b.textContent.trim() === text);
      if (!button) throw new Error(`no button "${text}" in #${plate}`);
      button.click();
    },
    [plate, text],
  );
async function check(page, tag) {
  const bad = await page.evaluate(() => [...document.querySelectorAll('.readout-value, .ctl-value, .launch-outcome')].map((e) => e.textContent).filter((t) => /NaN|Infinity|undefined/.test(t)));
  if (bad.length) console.log(`  ${tag}: bad text ${bad.join(' | ')}`);
}
async function shoot(page, plate, tag) {
  await page.waitForTimeout(500);
  await check(page, tag);
  await (await page.$(`#${plate}`)).screenshot({ path: join(out, `${tag}.png`) });
}
async function waitForEnd(page, timeout = 30000) {
  await page.waitForFunction(() => /Orbit|back|Out of|Burned|Stayed/.test(document.querySelector('.launch-outcome strong')?.textContent ?? ''), null, { timeout });
}

for (const sizeName of sizeNames) {
  const size = SIZES[sizeName];
  const context = await browser.newContext({ viewport: { width: size.width, height: size.height }, deviceScaleFactor: size.deviceScaleFactor, colorScheme: scheme });
  const page = await context.newPage();
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(`${origin}${BASE}to-orbit/`, { waitUntil: 'networkidle' });
  await page.addStyleTag({ content: '.masthead { position: static !important; }' });
  const s = `${sizeName}${scheme === 'dark' ? '-dark' : ''}`;

  if (!only || only === 'cannon') {
    await (await page.$('#cannon')).scrollIntoViewIfNeeded();
    for (const [value, name] of [['min', 'slowest'], ['7.56', 'grazing'], ['7.67', 'circle'], ['9.5', 'ellipse'], ['max', 'escape']]) {
      await setSlider(page, 'cannon', 0, value);
      await page.waitForTimeout(name === 'slowest' ? 2500 : 9000);
      await shoot(page, 'cannon', `cannon-${name}-${s}`);
    }
  }
  if (!only || only === 'height') {
    await (await page.$('#height')).scrollIntoViewIfNeeded();
    for (const value of ['min', 'max']) {
      await setSlider(page, 'height', 0, value);
      await shoot(page, 'height', `height-${value}-${s}`);
    }
  }
  if (!only || only === 'launch') {
    await (await page.$('#launch')).scrollIntoViewIfNeeded();
    await click(page, 'launch', 'Launch');
    await page.waitForTimeout(3500);
    await shoot(page, 'launch', `launch-1-early-${s}`);
    await page.waitForTimeout(5000);
    await shoot(page, 'launch', `launch-2-maxq-${s}`);
    await click(page, 'launch', 'Skip to the end');
    await waitForEnd(page);
    await shoot(page, 'launch', `launch-3-orbit-${s}`);
    await click(page, 'launch', 'Whole Earth');
    await page.waitForTimeout(2500);
    await shoot(page, 'launch', `launch-4-orbit-earth-${s}`);
    await click(page, 'launch', 'Follow the rocket');
    const fail = async (name, setup) => {
      await setup();
      await click(page, 'launch', 'Launch');
      await page.waitForTimeout(300);
      await click(page, 'launch', 'Skip to the end');
      await waitForEnd(page);
      await page.waitForTimeout(2500);
      await shoot(page, 'launch', `launch-fail-${name}-${s}`);
    };
    await fail('late', () => setSlider(page, 'launch', 0, 'max'));
    await setSlider(page, 'launch', 0, '60');
    await fail('hard', () => setSlider(page, 'launch', 1, '6'));
    await fail('vertical', () => setSlider(page, 'launch', 1, 'min'));
    await setSlider(page, 'launch', 1, '3.5');
    await fail('west', () => click(page, 'launch', 'West'));
    await click(page, 'launch', 'East');
    await fail('coast', () => click(page, 'launch', 'Coast up to 400 km'));
    await click(page, 'launch', 'Whole Earth');
    await page.waitForTimeout(2500);
    await shoot(page, 'launch', `launch-coast-earth-${s}`);
    await click(page, 'launch', 'Follow the rocket');
    await click(page, 'launch', 'Straight into 200 km');
    await fail('max-kick', () => setSlider(page, 'launch', 1, 'max'));
  }
  console.log(`${s}: ${errors.length ? errors.join(' | ') : 'no console errors'}`);
  await context.close();
}
await browser.close();
server.close();
console.log(`pictures in ${out}`);
