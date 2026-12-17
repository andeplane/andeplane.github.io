// Drives the experiments of chapter 4 to their extremes and saves a picture of each state.
//
//   node tools/nozzle-drive.mjs [--dist .dist-nozzle] [--out shots/nozzle-drive] [--sizes narrow,desktop]
//
// Serves the built pages like tools/shots.mjs, sets sliders by their label, and reports
// any readout that shows NaN or Infinity, console errors, and sideways overflow.
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// --build: build only this chapter into .dist-nozzle without loading vite.config.ts. The
// shared config refuses to load while another chapter's dist-<slug> folder exists (its
// folder guard takes it for an undeclared chapter), and several chapters are built at the
// same time. This repeats the config's shell plugin for the check only; the real build
// is `npm run build`. Run with: node --experimental-strip-types tools/nozzle-drive.mjs --build
if (process.argv.includes('--build')) {
  const rocketsRoot = fileURLToPath(new URL('../', import.meta.url));
  const { build } = await import('vite');
  const katex = (await import('katex')).default;
  const partials = await import('../src/shell/partials.ts');
  const base = '/demos/rockets/';
  const decode = (text) => text.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  const shell = {
    name: 'rockets-shell-copy',
    transformIndexHtml: {
      order: 'pre',
      handler(html, context) {
        const directory = context.filename.includes('/nozzle/') ? 'nozzle' : null;
        const page = { slug: directory, base, written: ['nozzle'] };
        const parts = {
          head: () => partials.headHtml(page),
          header: () => partials.headerHtml(page),
          title: () => partials.titleHtml(page),
          pager: () => partials.pagerHtml(page),
          footer: () => partials.footerHtml(page),
          trajectory: () => partials.trajectoryHtml(page),
          chapters: () => partials.chapterListHtml(page),
        };
        let result = html.replace(/<!--\s*shell:([a-z]+)\s*-->/g, (_all, name) => parts[name]());
        result = result.replace(/<x-tex(\s+block)?\s*>([\s\S]*?)<\/x-tex>/g, (_all, block, tex) => {
          const rendered = katex.renderToString(decode(tex).trim(), { displayMode: Boolean(block), throwOnError: true, output: 'htmlAndMathml' });
          return block ? `<div class="math-block">${rendered}</div>` : rendered;
        });
        return result.replace(/href="~\//g, `href="${base}`);
      },
    },
  };
  await build({
    configFile: false,
    root: rocketsRoot,
    base,
    logLevel: 'warn',
    plugins: [shell],
    build: {
      target: 'es2022',
      outDir: join(rocketsRoot, '.dist-nozzle'),
      emptyOutDir: true,
      rollupOptions: { input: { index: join(rocketsRoot, 'index.html'), nozzle: join(rocketsRoot, 'nozzle/index.html') } },
    },
  });
  console.log('built .dist-nozzle');
  process.exit(0);
}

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
const root = join(fileURLToPath(new URL('../', import.meta.url)), take('--dist', '.dist-nozzle'));
const out = take('--out', fileURLToPath(new URL('../shots/nozzle-drive/', import.meta.url)));
const sizeNames = take('--sizes', 'narrow,desktop').split(',');
const only = take('--only', '');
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

// Each state: plate id, a name, and slider settings as [label, fraction of the slider's travel].
const STATES = [
  ['shape', 'funnel', [['Exit area', 0]]],
  ['shape', 'widest', [['Exit area', 1]]],
  ['shape', 'widest-throat', [['Exit area', 1], ['Read the gas at', 0.165]]],
  ['shape', 'widest-chamber', [['Exit area', 1], ['Read the gas at', 0]]],
  ['shape', 'sixteen-bell', [['Exit area', Math.log(16) / Math.log(100)], ['Read the gas at', 0.6]]],
  ['plume', 'sea-widest', [['Altitude', 0], ['Exit area', 1]]],
  ['plume', 'sea-narrowest', [['Altitude', 0], ['Exit area', 0]]],
  ['plume', 'sea-40', [['Altitude', 0], ['Exit area', Math.log(20) / Math.log(125)]]],
  ['plume', 'matched-5km', [['Altitude', 5 / 80], ['Exit area', Math.log(9.5) / Math.log(125)]]],
  ['plume', 'under-12km', [['Altitude', 12 / 80], ['Exit area', Math.log(8) / Math.log(125)]]],
  ['plume', 'space-widest', [['Altitude', 1], ['Exit area', 1]]],
  ['plume', 'space-narrowest', [['Altitude', 1], ['Exit area', 0]]],
  ['bells', 'sea', [['Altitude', 0]]],
  ['bells', 'top', [['Altitude', 1]]],
  ['bells', 'extremes-sea', [['Altitude', 0], ['Small bell exit area', 0], ['Big bell exit area', 1]]],
  ['bells', 'overlap', [['Altitude', 0.3], ['Small bell exit area', 1], ['Big bell exit area', 0]]],
  ['bells', 'rs25', [['Altitude', 0.5], ['Small bell exit area', 14 / 38], ['Big bell exit area', 49 / 230]]],
];

mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', args: ['--no-sandbox'] });
let problems = 0;
for (const sizeName of sizeNames) {
  const size = SIZES[sizeName];
  const context = await browser.newContext({ viewport: { width: size.width, height: size.height }, deviceScaleFactor: size.deviceScaleFactor, reducedMotion: 'no-preference' });
  const page = await context.newPage();
  const errors = [];
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  page.on('pageerror', (error) => errors.push(String(error)));
  await page.goto(`${origin}${BASE}nozzle/`, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.addStyleTag({ content: '.masthead { position: static !important; }' });
  for (const [plate, name, settings] of STATES) {
    if (only && !name.includes(only) && plate !== only) continue;
    // Reload between plates' groups is not needed: each state sets what it uses.
    for (const [labelText, fraction] of settings) {
      const ok = await page.evaluate(
        ({ plate, labelText, fraction }) => {
          const control = [...document.querySelectorAll(`#${plate} .ctl`)].find((element) => element.querySelector('.ctl-name')?.textContent === labelText);
          const input = control?.querySelector('input');
          if (!input) return false;
          const min = Number(input.min);
          const max = Number(input.max);
          const step = Number(input.step) || 1;
          input.value = String(Math.round((min + (max - min) * fraction) / step) * step);
          input.dispatchEvent(new Event('input', { bubbles: true }));
          return true;
        },
        { plate, labelText, fraction },
      );
      if (!ok) {
        console.log(`${plate}/${name}: no slider "${labelText}"`);
        problems++;
      }
    }
    const element = await page.$(`#${plate}`);
    await element.scrollIntoViewIfNeeded();
    await page.waitForTimeout(plate === 'shape' ? 1800 : 400);
    await element.screenshot({ path: join(out, `${sizeName}-${plate}-${name}.png`) });
    const text = await page.evaluate((plate) => document.querySelector(`#${plate} .plate-readouts`).textContent + ' ' + [...document.querySelectorAll(`#${plate} .ctl-value`)].map((e) => e.textContent).join(' '), plate);
    if (/NaN|Infinity|undefined/.test(text)) {
      console.log(`${sizeName} ${plate}/${name}: bad value in "${text.replace(/\s+/g, ' ')}"`);
      problems++;
    }
    console.log(`${sizeName} ${plate}/${name}: ${text.replace(/\s+/g, ' ').trim()}`);
  }
  // Drag the marker of 4.1 across the canvas.
  const canvas = await page.$('#shape canvas');
  await canvas.scrollIntoViewIfNeeded();
  const box = await canvas.boundingBox();
  await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.15, box.y + box.height * 0.2, { steps: 6 });
  await page.mouse.up();
  await page.waitForTimeout(300);
  await (await page.$('#shape')).screenshot({ path: join(out, `${sizeName}-shape-dragged.png`) });
  const wide = await page.evaluate(() => document.documentElement.scrollWidth);
  if (wide > size.width) {
    console.log(`${sizeName}: page scrolls sideways (${wide}px)`);
    problems++;
  }
  if (errors.length) {
    console.log(`${sizeName}: console errors: ${errors.join(' | ')}`);
    problems++;
  }
  await context.close();
}
await browser.close();
server.close();
console.log(`${problems} problems; pictures in ${out}`);
process.exitCode = problems ? 1 : 0;
