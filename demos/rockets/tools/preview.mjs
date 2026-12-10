// Renders the series' share image (public/og.png, 1200x630) and the project card
// preview for the main site (../../public/projects/rockets/preview.png, 1600x900)
// from the built index page's trajectory.  Usage: node tools/preview.mjs [--dist dist]
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require('/opt/npm-tools/node_modules/playwright')); }
const here = fileURLToPath(new URL('../', import.meta.url));
const i = process.argv.indexOf('--dist');
const root = join(here, i > 0 ? process.argv[i + 1] : 'dist');
const BASE = '/demos/rockets/';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf' };
const server = createServer((req, res) => {
  const path = decodeURIComponent((req.url ?? '/').split('?')[0]);
  let file = join(root, path.slice(BASE.length));
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!path.startsWith(BASE) || !existsSync(file)) return res.writeHead(404).end();
  res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(readFileSync(file));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });

// A poster layout: the title on the left, the trajectory filling the right.
const shots = [
  { out: join(here, 'public/og.png'), width: 1200, height: 630 },
  { out: join(here, '../../public/projects/rockets/preview.png'), width: 1600, height: 900 },
];
for (const shot of shots) {
  const page = await browser.newPage({ viewport: { width: shot.width, height: shot.height }, deviceScaleFactor: 1, colorScheme: 'light' });
  await page.goto(`http://127.0.0.1:${server.address().port}${BASE}`, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.addStyleTag({ content: `
    .masthead, .index > *:not(.index-hero):not(.trajectory-frame), .colophon, .skip-link { display: none !important; }
    body { overflow: hidden; }
    .index { position: fixed; inset: 0; padding: 0 !important; display: grid; grid-template-columns: 34% 1fr; align-items: center; gap: 0; }
    .index > .index-hero { margin: 0; padding: 0 0 0 7% !important; max-width: none; }
    .index-hero h1 { font-size: ${shot.width / 13}px !important; margin-bottom: 0.4em; }
    .index-hero .lede { font-size: ${shot.width / 52}px !important; line-height: 1.4; }
    .index > .trajectory-frame { margin: 6% 6% 6% 3% !important; max-width: none; box-shadow: 6px 6px 0 rgba(18,34,46,.22); }
    .trajectory-tall { display: none !important; } .trajectory-wide { display: block !important; }
    .traj-node[data-soon] { opacity: 1 !important; }
  ` });
  // Show the path as if the reader were part-way up: chapters 1 to 7 done.
  await page.evaluate(() => {
    const done = ['thrust', 'rocket-equation', 'combustion', 'nozzle', 'pumps', 'cycles', 'cooling'];
    document.querySelectorAll('.traj-node').forEach((n) => { if (done.includes(n.dataset.slug)) n.dataset.done = 'true'; });
    document.querySelectorAll('.traj-done').forEach((p) => { p.style.transition = 'none'; p.style.setProperty('--done', String(7 / 12)); });
  });
  await page.waitForTimeout(200);
  mkdirSync(join(shot.out, '..'), { recursive: true });
  await page.screenshot({ path: shot.out });
  await page.close();
  console.log('wrote', shot.out);
}
await browser.close();
server.close();
