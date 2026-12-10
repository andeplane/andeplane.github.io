// Drive chapters 2 and 3 for review: push every control to its extremes, screenshot,
// and report NaN, overflow, console errors and maths wider than the page.
//
//   ONLY=<slug> npx vite build --outDir dist-<slug>
//   node tools/rocket-equation-drive.mjs [rocket-equation|combustion]
//
// Serves dist-<slug>/ under /demos/rockets/ like tools/shots.mjs; pictures go to
// shots/<slug>/drive/.
import fs from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const slug = process.argv[2] ?? 'rocket-equation';
const dist = join(root, `dist-${slug}`);

// ------------------------------------------------------------------------- drive
const require = createRequire(import.meta.url);
let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  ({ chromium } = require('/opt/npm-tools/node_modules/playwright'));
}
const BASE = '/demos/rockets/';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff' };
const server = createServer((request, response) => {
  const path = decodeURIComponent((request.url ?? '/').split('?')[0]);
  let file = join(dist, path.slice(BASE.length));
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!path.startsWith(BASE) || !fs.existsSync(file)) return response.writeHead(404).end();
  response.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
  response.end(fs.readFileSync(file));
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const origin = `http://127.0.0.1:${server.address().port}`;
const out = join(root, 'shots', slug, 'drive');
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', args: ['--no-sandbox'] });

const problems = [];
for (const size of [
  { name: 'narrow', width: 320, height: 640 },
  { name: 'desktop', width: 1280, height: 860 },
]) {
  const context = await browser.newContext({ viewport: { width: size.width, height: size.height }, deviceScaleFactor: 2 });
  const page = await context.newPage();
  page.on('pageerror', (error) => problems.push(`${size.name}: ${error}`));
  page.on('console', (message) => message.type() === 'error' && problems.push(`${size.name}: ${message.text()}`));
  await page.goto(`${origin}${BASE}${slug}/`, { waitUntil: 'networkidle' });
  await page.addStyleTag({ content: '.masthead { position: static !important; }' });
  await page.evaluate(() => document.fonts.ready);

  const setSlider = async (plate, index, position) =>
    page.evaluate(
      ({ plate, index, position }) => {
        const input = document.querySelectorAll(`#${plate} input[type=range]`)[index];
        input.value = String(Number(input.min) + position * (Number(input.max) - Number(input.min)));
        input.dispatchEvent(new Event('input', { bubbles: true }));
      },
      { plate, index, position },
    );
  const click = async (plate, text) => page.locator(`#${plate} button`, { hasText: text }).first().click();
  const check = async (plate, tag) => {
    const element = page.locator(`#${plate}`);
    await element.scrollIntoViewIfNeeded();
    await page.waitForTimeout(250);
    await element.screenshot({ path: join(out, `${size.name}-${plate}-${tag}.png`) });
    const text = await element.innerText();
    if (/NaN|Infinity|undefined/.test(text)) problems.push(`${size.name} ${plate} ${tag}: bad number in "${text.replace(/\s+/g, ' ').slice(0, 200)}"`);
  };

  if (slug === 'rocket-equation') {
    // 2.1: burn at defaults, double and burn, then extremes.
    await page.locator('#fill').scrollIntoViewIfNeeded();
    await click('fill', 'Burn');
    await page.waitForTimeout(1600);
    await check('fill', 'mid-burn');
    await page.waitForTimeout(2200);
    await check('fill', 'burned');
    await click('fill', 'Double');
    await click('fill', 'Burn');
    await page.waitForTimeout(3800);
    await check('fill', 'doubled');
    await setSlider('fill', 0, 1);
    await setSlider('fill', 1, 1);
    await click('fill', 'Burn');
    await page.waitForTimeout(3800);
    await check('fill', 'max');
    await setSlider('fill', 0, 0);
    await setSlider('fill', 1, 0);
    await click('fill', 'Burn');
    await page.waitForTimeout(3800);
    await check('fill', 'min');
    const prediction = await page.locator('.predict .predict-after').isHidden();
    if (!prediction) problems.push(`${size.name}: prediction revealed before a choice`);
    // 2.2: ends of the range.
    await setSlider('cost', 0, 0);
    await check('cost', 'min');
    await setSlider('cost', 0, (9.1 - 0.5) / 11.5);
    await check('cost', 'launch');
    await setSlider('cost', 0, 1);
    await check('cost', 'max');
    // 2.3: every corner.
    await click('single', 'Orbital speed');
    await setSlider('single', 0, 0);
    await click('single', 'Hydrogen');
    await check('single', 'best');
    await click('single', 'A real launch');
    await setSlider('single', 0, 1);
    await setSlider('single', 1, 0);
    await check('single', 'worst');
    await setSlider('single', 1, 0.5);
    await check('single', 'custom');
  }
  // The derivation, opened: visible maths must fit (the hidden MathML copies do not matter).
  await page.evaluate(() => document.querySelectorAll('details.derivation').forEach((d) => (d.open = true)));
  const mathOver = await page.evaluate(() =>
    [...document.querySelectorAll('.katex-html')]
      .map((e) => e.getBoundingClientRect())
      .filter((r) => r.width > 0 && r.right > document.documentElement.clientWidth + 1)
      .map((r) => `${Math.round(r.left)}..${Math.round(r.right)}`),
  );
  if (mathOver.length) problems.push(`${size.name}: visible maths wider than the page: ${mathOver.join(', ')}`);
  const derivation = page.locator('details.derivation');
  await derivation.scrollIntoViewIfNeeded();
  await derivation.screenshot({ path: join(out, `${size.name}-derivation.png`) });
  if (slug === 'combustion') {
    // 3.1: corners of temperature and mass.
    await setSlider('box', 0, 1);
    await click('box', 'H₂');
    await page.waitForTimeout(400);
    await check('box', 'hot-light');
    await setSlider('box', 0, 0);
    await click('box', 'CO₂');
    await page.waitForTimeout(400);
    await check('box', 'cold-heavy');
    await setSlider('box', 1, 0.5);
    await check('box', 'custom-mass');
    // 3.2: each comparison.
    await click('burn', 'flame temperature');
    await check('burn', 'same-flame');
    await click('burn', 'exhaust gas');
    await check('burn', 'same-gas');
    // 3.3: ends of the mixture and the jumps.
    await setSlider('mixture', 0, 0);
    await check('mixture', 'rich');
    await setSlider('mixture', 0, 1);
    await check('mixture', 'lean');
    await click('mixture', 'RS-25');
    await check('mixture', 'rs25');
    const equation = page.locator('section.equation');
    await equation.scrollIntoViewIfNeeded();
    await equation.screenshot({ path: join(out, `${size.name}-equation.png`) });
  }
  const wide = await page.evaluate(() => document.documentElement.scrollWidth);
  if (wide > size.width) problems.push(`${size.name}: page scrolls sideways (${wide}px)`);
  await context.close();
}
await browser.close();
server.close();
console.log(problems.length ? problems.join('\n') : 'no problems found');
console.log(`pictures in ${out}`);
