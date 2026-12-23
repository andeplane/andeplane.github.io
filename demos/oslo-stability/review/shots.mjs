/**
 * Design review: screenshots of every state at every size, light and dark.
 *
 *   PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers node review/shots.mjs [base URL] [out dir] [filter]
 *
 * Needs the demo served (npm run dev, or vite preview) and Playwright importable; set
 * PLAYWRIGHT to its index.mjs when it is not installed next to this file. The map tiles
 * are blocked on purpose: the page has to read without them, and the review machine
 * cannot reach the tile servers anyway.
 */
import { mkdirSync } from 'node:fs';

const { chromium } = await import(process.env.PLAYWRIGHT ?? 'playwright');
const base = process.argv[2] ?? 'http://127.0.0.1:5199/demos/oslo-stability/';
const out = process.argv[3] ?? new URL('./out/shots/', import.meta.url).pathname;
const filter = process.argv[4] ?? '';
const dataFile = process.env.DATA_FILE ?? '';
mkdirSync(out, { recursive: true });

const sizes = [
  { name: '390x844', width: 390, height: 844, phone: true },
  { name: '320x568', width: 320, height: 568, phone: true },
  { name: '844x390', width: 844, height: 390, phone: true },
  { name: '1280x800', width: 1280, height: 800, phone: false },
];

/** Each state: the query it opens with, and what to do before the picture. */
const states = [
  { name: 'streets', query: '' },
  { name: 'areas', query: '?level=areas' },
  { name: 'blocks', query: '?level=blocks' },
  { name: 'detail', query: process.env.DETAIL_QUERY ?? '?level=streets&sel=aamotveien' },
  { name: 'detail-area', query: process.env.AREA_QUERY ?? '?level=areas&sel=0880' },
  { name: 'too-small', query: process.env.SMALL_QUERY ?? '?level=streets&sel=ugleveien' },
  {
    name: 'search-empty',
    query: '',
    async act(page) {
      await page.fill('#ranking-search', 'zzzgata');
      await page.locator('#ranking-search').scrollIntoViewIfNeeded();
      await page.evaluate(() => {
        const field = document.getElementById('ranking-search');
        const panel = document.getElementById('panel');
        const scroller = getComputedStyle(panel).overflowY === 'auto' ? panel : document.scrollingElement;
        scroller.scrollTop += field.getBoundingClientRect().top - 120;
        field.blur();
      });
    },
  },
  {
    name: 'ranking',
    query: '',
    async act(page) {
      await page.evaluate(() => {
        const title = document.getElementById('ranking-title');
        const panel = document.getElementById('panel');
        const scroller = getComputedStyle(panel).overflowY === 'auto' ? panel : document.scrollingElement;
        scroller.scrollTop += title.getBoundingClientRect().top - 70;
      });
    },
  },
  {
    name: 'method',
    query: '',
    async act(page) {
      await page.evaluate(() => {
        const title = document.getElementById('method-title');
        const panel = document.getElementById('panel');
        const scroller = getComputedStyle(panel).overflowY === 'auto' ? panel : document.scrollingElement;
        scroller.scrollTop += title.getBoundingClientRect().top - 70;
      });
    },
  },
  { name: 'error', query: '', fail: true },
];

const browser = await chromium.launch();
const problems = [];
for (const size of sizes) {
  for (const scheme of ['dark', 'light']) {
    for (const state of states) {
      const name = `${state.name}-${size.name}-${scheme}`;
      if (filter && !name.includes(filter)) continue;
      const context = await browser.newContext({
        viewport: { width: size.width, height: size.height },
        deviceScaleFactor: 2,
        colorScheme: scheme,
        hasTouch: size.phone,
        isMobile: size.phone,
      });
      const page = await context.newPage();
      page.on('pageerror', (error) => problems.push(`${name}: ${error.message}`));
      await page.route(/basemaps\.cartocdn\.com/, (route) => route.abort());
      if (state.fail) await page.route(/data\/oslo\.json/, (route) => route.fulfill({ status: 500, body: 'no' }));
      else if (dataFile) await page.route(/data\/oslo\.json/, (route) => route.fulfill({ path: dataFile, contentType: 'application/json' }));
      await page.goto(base + state.query, { waitUntil: 'load' });
      await page.waitForTimeout(900);
      if (state.act) await state.act(page);
      await page.waitForTimeout(700);
      // Nothing may make the page wider than the screen.
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      if (overflow > 0) problems.push(`${name}: the page is ${overflow}px wider than the screen`);
      await page.screenshot({ path: `${out}/${name}.png` });
      await context.close();
    }
  }
}
await browser.close();
console.log(problems.length ? problems.join('\n') : 'no page errors, no sideways overflow');
