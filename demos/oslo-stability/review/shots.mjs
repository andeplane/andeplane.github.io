/**
 * Design review: screenshots of every state at every size, light and dark.
 *
 *   PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers node review/shots.mjs [base URL] [out dir] [filter]
 *
 * Needs the demo served (npm run dev, or vite preview) and Playwright importable; set
 * PLAYWRIGHT to its index.mjs when it is not installed next to this file. The map tiles
 * are blocked unless TILES=1 is set: the page has to read without them too.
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

const browser = await chromium.launch();

// Which street, postcode and too-small street to open: found in the data the page itself loads.
const picks = await (async () => {
  const page = await browser.newPage();
  if (dataFile) await page.route(/data\/oslo\.json/, (route) => route.fulfill({ path: dataFile, contentType: 'application/json' }));
  await page.goto(base, { waitUntil: 'load' });
  const found = await page.evaluate(async () => {
    const data = await (await fetch('data/oslo.json')).json();
    const street = data.streets.find((s) => s.h && s.o > 0 && s.n >= 60 && s.n <= 400) ?? data.streets.find((s) => s.h && s.n >= 30);
    const area = data.areas.find((a) => a.id === street.area[0] && a.h) ?? data.areas.find((a) => a.h);
    const small = data.streets.find((s) => !s.h && s.n > 0 && s.p.length >= 6) ?? data.streets.find((s) => !s.h);
    return { street: street.id, area: area.id, small: small?.id ?? street.id };
  });
  await page.close();
  return found;
})();
console.log('opening', JSON.stringify(picks));

/** Each state: the query it opens with, and what to do before the picture. */
const scrollTo = (id) => async (page) => {
  await page.evaluate((id) => {
    const target = document.getElementById(id);
    const panel = document.getElementById('panel');
    const scroller = getComputedStyle(panel).overflowY === 'auto' ? panel : document.scrollingElement;
    scroller.scrollTop += target.getBoundingClientRect().top - 70;
  }, id);
};
const states = [
  { name: 'areas', query: '' },
  { name: 'streets', query: '?level=streets' },
  { name: 'blocks', query: '?level=blocks' },
  { name: 'detail', query: `?level=streets&sel=${picks.street}` },
  { name: 'detail-area', query: `?level=areas&sel=${picks.area}` },
  { name: 'too-small', query: `?level=streets&sel=${picks.small}` },
  {
    name: 'search-empty',
    query: '',
    async act(page) {
      await page.fill('#finder', 'zzzgata');
      await scrollTo('finder')(page);
      await page.evaluate(() => document.getElementById('finder').blur());
    },
  },
  {
    name: 'search-found',
    query: '',
    async act(page) {
      await page.fill('#finder', 'kirkeveien');
      await scrollTo('finder')(page);
      await page.evaluate(() => document.getElementById('finder').blur());
    },
  },
  { name: 'ranking', query: '?level=streets', act: scrollTo('ranking-title') },
  { name: 'method', query: '', act: scrollTo('method-title') },
  { name: 'error', query: '', fail: true },
];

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
      if (!process.env.TILES) await page.route(/tile\.openstreetmap\.org/, (route) => route.abort());
      if (state.fail) await page.route(/data\/oslo\.json/, (route) => route.fulfill({ status: 500, body: 'no' }));
      else if (dataFile) await page.route(/data\/oslo\.json/, (route) => route.fulfill({ path: dataFile, contentType: 'application/json' }));
      await page.goto(base + state.query, { waitUntil: 'load' });
      await page.waitForTimeout(process.env.TILES ? 2200 : 900);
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
