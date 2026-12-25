/**
 * The pictures other pages show of this one, taken from the running page:
 *
 *   public/og.png                                          1200x630, the link preview
 *   ../../public/projects/oslo-stability/preview.png        1440x900, the project page
 *   ../world-statistics/public/closeup-oslo-{dark,light}.png 1240x585, the card in the World Statistics gallery
 *
 *   PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers node review/pictures.mjs [base URL]
 *
 * Run again when the data grows. The background tiles are blocked, so the pictures show
 * what the page draws itself.
 */
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const { chromium } = await import(process.env.PLAYWRIGHT ?? 'playwright');
const base = process.argv[2] ?? 'http://127.0.0.1:5199/demos/oslo-stability/';
const path = (relative) => fileURLToPath(new URL(relative, import.meta.url));
mkdirSync(path('../../../public/projects/oslo-stability/'), { recursive: true });

const browser = await chromium.launch();
async function shot({ width, height, scale, scheme, query, file, css, clip }) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: scale, colorScheme: scheme });
  const page = await context.newPage();
  await page.route(/tile\.openstreetmap\.org/, (route) => route.abort());
  await page.goto(base + query, { waitUntil: 'load' });
  await page.waitForSelector('.app.has-map');
  if (css) {
    await page.addStyleTag({ content: css });
    // The map has more room now: let it frame everything again.
    await page.evaluate(() => window.dispatchEvent(new Event('resize')));
    await page.waitForTimeout(300);
    await page.evaluate(() => document.getElementById('zoom-reset').click());
    // One step closer than everything: a close-up, with the streets filling the frame.
    await page.waitForTimeout(500);
    await page.evaluate(() => document.getElementById('zoom-in').click());
  }
  await page.waitForTimeout(1200);
  await page.screenshot({ path: file, clip });
  await context.close();
  console.log(file);
}

await shot({ width: 1440, height: 900, scale: 1, scheme: 'dark', query: '', file: path('../../../public/projects/oslo-stability/preview.png') });
await shot({ width: 1200, height: 630, scale: 1, scheme: 'dark', query: '', file: path('../public/og.png') });
// The map alone, for the gallery card: no panel, no legend, no buttons.
const bare = '.panel, .legend, .zoom, .leaflet-control-container, .sheet, .toast { display: none !important; }';
for (const scheme of ['dark', 'light']) {
  await shot({ width: 620, height: 292, scale: 2, scheme, query: '', file: path(`../../world-statistics/public/closeup-oslo-${scheme}.png`), css: bare });
}
await browser.close();
