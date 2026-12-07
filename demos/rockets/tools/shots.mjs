// Screenshots of the built series for design review (AGENTS.md, "Mandatory design review").
//
//   npm run build && node tools/shots.mjs [page ...] [--dist dist] [--out dir]
//       [--sizes phone,narrow,landscape,desktop] [--scheme light|dark]
//
// Pages are chapter slugs, or "index". Serves dist/ under /demos/rockets/ on a local
// port, opens each page at each size in headless Chrome, scrolls through it so that
// every plate has drawn, and saves a full-page picture plus one picture per plate.
// Prints console errors and any element wider than the viewport.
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
const root = join(fileURLToPath(new URL('../', import.meta.url)), take('--dist', 'dist'));
const out = take('--out', fileURLToPath(new URL('../shots/', import.meta.url)));
const sizeNames = take('--sizes', 'phone,narrow,landscape,desktop').split(',');
const scheme = take('--scheme', 'light');
const pages = args.length ? args : ['index'];

const SIZES = {
  phone: { width: 390, height: 844, deviceScaleFactor: 2 },
  narrow: { width: 320, height: 640, deviceScaleFactor: 2 },
  landscape: { width: 740, height: 360, deviceScaleFactor: 2 },
  desktop: { width: 1280, height: 860, deviceScaleFactor: 1 },
};
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.json': 'application/json' };

const server = createServer((request, response) => {
  let path = decodeURIComponent((request.url ?? '/').split('?')[0]);
  if (!path.startsWith(BASE)) {
    response.writeHead(404).end();
    return;
  }
  let file = join(root, path.slice(BASE.length));
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!existsSync(file)) {
    response.writeHead(404).end('not found');
    return;
  }
  response.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
  response.end(readFileSync(file));
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const origin = `http://127.0.0.1:${server.address().port}`;

mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', args: ['--no-sandbox'] });
let problems = 0;
for (const name of pages) {
  for (const sizeName of sizeNames) {
    const size = SIZES[sizeName];
    const context = await browser.newContext({ viewport: { width: size.width, height: size.height }, deviceScaleFactor: size.deviceScaleFactor, colorScheme: scheme, reducedMotion: 'no-preference' });
    const page = await context.newPage();
    const errors = [];
    page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
    page.on('pageerror', (error) => errors.push(String(error)));
    await page.goto(`${origin}${BASE}${name === 'index' ? '' : `${name}/`}`, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    // Scroll through so every stage is on screen once and has drawn.
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y < height; y += size.height * 0.8) {
      await page.evaluate((top) => window.scrollTo(0, top), y);
      await page.waitForTimeout(120);
    }
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(200);
    const tag = `${name}-${sizeName}${scheme === 'dark' ? '-dark' : ''}`;
    await page.screenshot({ path: join(out, `${tag}.png`), fullPage: true });
    await page.screenshot({ path: join(out, `${tag}-top.png`) });
    // The sticky masthead would cover the top of each plate picture.
    await page.addStyleTag({ content: '.masthead { position: static !important; }' });
    const plates = await page.$$('figure.plate');
    for (const plate of plates) {
      const id = await plate.getAttribute('id');
      await plate.scrollIntoViewIfNeeded();
      await page.waitForTimeout(700);
      await plate.screenshot({ path: join(out, `${tag}-${id}.png`) });
    }
    const overflow = await page.evaluate(() => {
      const wide = [];
      const limit = document.documentElement.clientWidth;
      for (const element of document.querySelectorAll('body *')) {
        // KaTeX's hidden MathML copy and the inner parts of SVG drawings are not laid out boxes.
        if (element.closest('.katex-mathml') || (element instanceof SVGElement && !(element instanceof SVGSVGElement))) continue;
        const box = element.getBoundingClientRect();
        if (box.width > 0 && (box.right > limit + 1 || box.left < -1)) {
          // Scrollable containers may hold wide content on purpose.
          let scroller = element.parentElement;
          let inScroller = false;
          while (scroller) {
            const style = getComputedStyle(scroller);
            if (/(auto|scroll)/.test(style.overflowX)) inScroller = true;
            scroller = scroller.parentElement;
          }
          if (!inScroller && getComputedStyle(element).position !== 'absolute') wide.push(`${element.tagName.toLowerCase()}.${element.className} ${Math.round(box.left)}..${Math.round(box.right)}`);
        }
      }
      return [...new Set(wide)].slice(0, 8);
    });
    const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    const small = await page.evaluate(() => {
      const tiny = [];
      for (const element of document.querySelectorAll('button, a.pager-link, input[type=range], summary, .toc-item a, .index-resume')) {
        const box = element.getBoundingClientRect();
        if (box.width > 0 && (box.height < 43.5 || box.width < 43.5)) tiny.push(`${element.tagName.toLowerCase()}.${element.className} ${Math.round(box.width)}x${Math.round(box.height)} "${(element.textContent ?? '').trim().slice(0, 24)}"`);
      }
      return [...new Set(tiny)].slice(0, 8);
    });
    const report = [];
    if (errors.length) report.push(`console errors: ${errors.join(' | ')}`);
    if (scrollWidth > size.width) report.push(`page scrolls sideways: ${scrollWidth}px wide`);
    if (overflow.length) report.push(`wider than the viewport: ${overflow.join('; ')}`);
    if (small.length) report.push(`touch targets under 44px: ${small.join('; ')}`);
    problems += report.length;
    console.log(`${tag}: ${report.length ? report.join('\n  ') : 'ok'} (${plates.length} plates)`);
    await context.close();
  }
}
await browser.close();
server.close();
console.log(`pictures in ${out}`);
process.exitCode = problems ? 1 : 0;
