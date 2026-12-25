/**
 * Design review, the part that is behaviour: tapping the map, the detail and the Back
 * button, the controls and the address, search, sharing, touch-target sizes and text
 * contrast. Prints one line per check and exits with 1 if any fails.
 *
 *   PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers node review/flow.mjs [base URL]
 */
const { chromium } = await import(process.env.PLAYWRIGHT ?? 'playwright');
const base = process.argv[2] ?? 'http://127.0.0.1:5199/demos/oslo-stability/';

let failed = 0;
/** A street with a figure, found in the data the page itself loads. */
let targetId = '';
const check = (ok, what, detail = '') => {
  if (!ok) failed++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${detail ? `: ${detail}` : ''}`);
};

const browser = await chromium.launch();

async function open(size, query = '', scheme = 'dark') {
  const context = await browser.newContext({
    viewport: { width: size.width, height: size.height },
    deviceScaleFactor: 2,
    colorScheme: scheme,
    hasTouch: size.phone,
    isMobile: size.phone,
    permissions: ['clipboard-read', 'clipboard-write'],
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  // Stand in for the site's tracker, to see exactly what the page hands it.
  // (In a packaged build the tracker's own snippet would take the name; it is held here.)
  await page.addInitScript(() => {
    window.__sent = [];
    const capture = (event, properties) => window.__sent.push([event, properties]);
    Object.defineProperty(window, 'siteTrack', { get: () => capture, set: () => {}, configurable: false });
  });
  await page.route(/tile\.openstreetmap\.org/, (route) => route.abort());
  if (process.env.DATA_FILE) await page.route(/data\/oslo\.json/, (route) => route.fulfill({ path: process.env.DATA_FILE, contentType: 'application/json' }));
  await page.goto(base + query, { waitUntil: 'load' });
  await page.waitForSelector('.app.has-map');
  await page.waitForTimeout(500);
  return { context, page, errors };
}
const query = (page) => page.evaluate(() => location.search);
const settle = (page, ms = 450) => page.waitForTimeout(ms);

// ------------------------------------------------------------ phone, portrait
{
  const phone = { width: 390, height: 844, phone: true };
  const { context, page, errors } = await open(phone);
  targetId = await page.evaluate(async () => (await (await fetch('data/oslo.json')).json()).streets.find((s) => s.h && s.p.length >= 20 && s.n >= 30).id);
  check((await query(page)) === '?level=areas&years=10&type=all&sort=stable&min=30&new=out', 'the address holds the default selection', await query(page));

  // A tap on a dot opens the street's detail. Find a dot of a street on the canvas through the page's own data.
  const target = await page.evaluate(async () => {
    const data = await (await fetch('data/oslo.json')).json();
    const street = data.streets.find((s) => s.h && s.p.length >= 20 && s.n >= 30);
    return { id: street.id, name: street.name, lon: data.origin[0] + street.p[0] * 1e-5, lat: data.origin[1] + street.p[1] * 1e-5 };
  });
  // The first point of the street, in screen pixels: read it off Leaflet's scale control is not possible, so
  // zoom to the street through its link and tap the middle of its highlighted dots instead.
  await page.goto(`${base}?level=streets&sel=${target.id}`, { waitUntil: 'load' });
  await page.waitForSelector('.app.has-map');
  await settle(page, 900);
  check(await page.locator('#sheet').isVisible(), 'a link with a street opens its detail', target.id);
  check((await page.locator('#sheet-title').textContent()) === target.name, 'the detail is headed by the street name');
  const text = await page.locator('#sheet .summary-text').textContent();
  check(/^\d[\d,]* of \d[\d,]* homes changed hands in the last 10 years\.$/.test(text ?? ''), 'the detail gives the count behind the percentage', text ?? '');
  check((await page.locator('#sheet .small-numbers').textContent())?.includes('one more transfer') === true, 'the detail has the line on small numbers');
  check((await page.locator('#sheet .chart-bars .hit').count()) === 13, 'the chart has 13 bars');
  await page.locator('#sheet .chart-bars .hit').nth(2).dispatchEvent('click');
  check(/^10 to 15 years ago: \d+ homes?\.$/.test((await page.locator('#sheet .chart-note').textContent()) ?? ''), 'a tap on a bar gives its count', (await page.locator('#sheet .chart-note').textContent()) ?? '');
  const mapTop = await page.evaluate(() => Math.round(document.getElementById('map').getBoundingClientRect().top));
  check(Math.abs(mapTop) <= 2, 'with the sheet open the map is at the top of the screen', `${mapTop}px`);

  // Close with the button: the detail goes, the address loses the id.
  await page.locator('#sheet .icon-button').tap();
  await settle(page);
  check(!(await query(page)).includes('sel='), 'the close button takes the id out of the address', await query(page));
  check(!(await page.locator('#sheet').isVisible()), 'and the sheet is gone');

  // Tap the map where the street is: the tap opens it again.
  await page.evaluate(() => window.scrollTo(0, 0));
  await settle(page, 300);
  const box = await page.locator('#map-view').boundingBox();
  // Tap a grid of places until one opens a detail (the dots are where the streets are).
  let opened = false;
  for (let gy = 0.25; gy <= 0.8 && !opened; gy += 0.1) {
    for (let gx = 0.2; gx <= 0.8 && !opened; gx += 0.06) {
      await page.touchscreen.tap(box.x + box.width * gx, box.y + box.height * gy);
      await page.waitForTimeout(160);
      opened = (await query(page)).includes('sel=');
    }
  }
  check(opened, 'a tap on a dot opens a detail', await query(page));
  await settle(page, 700);
  const openedQuery = await query(page);
  await page.goBack();
  await settle(page);
  check(!(await query(page)).includes('sel='), 'Back closes the detail', await query(page));
  await page.goForward();
  await settle(page);
  check((await query(page)) === openedQuery && (await page.locator('#sheet').isVisible()), 'Forward opens it again');
  await page.keyboard.press('Escape');
  await settle(page);
  check(!(await page.locator('#sheet').isVisible()), 'Escape closes the detail');

  // The level switch, and Back.
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.locator('#level-seg label', { hasText: 'Areas' }).tap();
  await settle(page);
  check((await query(page)).startsWith('?level=areas'), 'the switch changes the level in the address', await query(page));
  await page.locator('#level-seg label', { hasText: 'Blocks' }).tap();
  await settle(page);
  check((await query(page)).startsWith('?level=blocks'), 'and again', await query(page));
  await page.goBack();
  await settle(page);
  check((await query(page)).startsWith('?level=areas') && (await page.locator('#level-seg input:checked').getAttribute('value')) === 'areas', 'Back returns to the level before');
  await page.locator('#level-seg label', { hasText: 'Streets' }).tap();
  await settle(page);

  // The years: colours and legend follow at once, the address a moment later.
  const before = await page.locator('#legend-ramp').textContent();
  const drawsBefore = await page.evaluate(() => Number(document.querySelector('canvas.dots').dataset.draws));
  await page.evaluate(() => {
    const input = document.getElementById('years');
    input.value = '3';
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  const after = await page.locator('#legend-ramp').textContent();
  const drawsAfter = await page.evaluate(() => Number(document.querySelector('canvas.dots').dataset.draws));
  check(before !== after && /^0\d+$/.test(after ?? ''), 'the legend shows the boundaries for the new years at once', `${before} → ${after}`);
  check(drawsAfter > drawsBefore, 'and the map is redrawn in the same step');
  check((await page.locator('#legend-title').textContent()) === 'Changed hands in the last 3 years', 'the legend names the years');
  check((await page.locator('#years-value').textContent()) === '3 years', 'the control says the years');
  await settle(page, 500);
  check((await query(page)).includes('years=3'), 'the address follows', await query(page));
  check(/changed hands in the last 3 years/.test((await page.locator('#insight-text').textContent()) ?? ''), 'the sentence at the top is recomputed');

  // The type filter offers only types in the data.
  const chips = await page.locator('#type-chips .chip').allTextContents();
  const types = await page.evaluate(async () => Object.keys((await (await fetch('data/oslo.json')).json()).all.t));
  check(chips.length === types.length + 1, 'the type filter offers the types in the data and no other', chips.join(' | '));
  await page.locator('#type-chips .chip').nth(1).scrollIntoViewIfNeeded();
  await page.locator('#type-chips .chip').nth(1).tap();
  await settle(page);
  check((await query(page)).includes(`type=${types[0]}`), 'a type goes into the address', await query(page));
  await page.locator('#type-chips .chip').nth(0).tap();
  await settle(page);

  // The ranking: sort, small streets, search.
  await page.locator('#ranking-title').scrollIntoViewIfNeeded();
  const first = await page.locator('#ranking-list .rank-name').first().textContent();
  await page.locator('#sort-seg label', { hasText: 'turnover' }).tap();
  await settle(page);
  const firstTurnover = await page.locator('#ranking-list .rank-name').first().textContent();
  check(first !== firstTurnover && (await query(page)).includes('sort=turnover'), 'the ranking turns round, and the address says so', `${first} / ${firstTurnover}`);
  const rows = await page.locator('#ranking-list li').count();
  check(rows === 10, 'the ranking shows ten rows to begin with', String(rows));
  const where = await page.locator('#ranking-list .rank-where').allTextContents();
  check(where.every((line) => /^\d[\d,]* of \d[\d,]* homes/.test(line)), 'every row shows its count');
  const sub = await page.locator('#ranking-sub').textContent();
  check(/with at least 30 homes/.test(sub ?? ''), 'small streets are skipped by default', sub ?? '');
  await page.locator('#ranking-mins [data-min="5"]').tap();
  await settle(page);
  check((await query(page)).includes('min=5') && /with at least 5 homes/.test((await page.locator('#ranking-sub').textContent()) ?? ''), 'and can be let in from 5 homes');
  await page.locator('#ranking-mins [data-min="30"]').tap();
  await settle(page);
  check((await query(page)).includes('min=30'), 'the minimum is always in the address', await query(page));
  if (await page.locator('#ranking-new').isVisible()) {
    const withNew = (await page.locator('#ranking-sub').textContent()) ?? '';
    check(/most homes are in new buildings (is|are) left out/.test(withNew), 'the ranking says that mostly new buildings are left out', withNew);
    await page.locator('#ranking-new').tap();
    await settle(page);
    check((await query(page)).includes('new=in') && (await page.locator('#ranking-list .rank-flag').count()) > 0, 'let in, they are marked on their rows');
    await page.locator('#ranking-new').tap();
    await settle(page);
  }
  check((await page.locator('#ranking-types .chip').count()) === chips.length, 'the type filter is repeated where the ranking is read');
  const note = (await page.locator('#ranking-note').textContent()) ?? '';
  check(/^Across everything covered, \d+% of [a-z -]+ changed hands in the last \d+ years against \d+% of [a-z -]+\./.test(note), 'one computed sentence says how far apart the types are', note.slice(0, 110));

  // The finder: a street by name, wherever the map and the ranking stand.
  await page.locator('#level-seg label', { hasText: 'Blocks' }).tap();
  await settle(page);
  await page.locator('#finder').scrollIntoViewIfNeeded();
  await page.fill('#finder', 'zzzgata');
  await settle(page, 200);
  check((await page.locator('#finder-empty').isVisible()) && /No street or [a-z]+ matches “zzzgata”/.test((await page.locator('#finder-empty').textContent()) ?? ''), 'a search without a result says so');
  check(!(await query(page)).includes('zzz'), 'what is typed stays out of the address');
  await page.fill('#finder', target.name.toLowerCase());
  await settle(page, 200);
  check((await page.locator('#finder-list .rank-name').first().textContent()) === target.name, 'a street is found by its name, first in the list, from the Blocks level');
  await page.locator('#finder-list .rank-row', { hasText: target.name }).first().tap();
  await settle(page, 900);
  check((await query(page)).includes('level=streets') && (await query(page)).includes(`sel=${target.id}`) && (await page.locator('#sheet').isVisible()), 'a result opens the street, on the Streets level');
  const focused = await page.evaluate(() => document.activeElement?.id);
  check(focused === 'sheet-title', 'the focus moves to the detail', String(focused));
  check(!(await page.title()).includes(target.name), 'the tab title does not name the street (the tracker reports the title)', await page.title());

  // Share: the link is copied (no system share sheet in this browser).
  await page.locator('#sheet .sheet-actions button', { hasText: 'Share' }).scrollIntoViewIfNeeded();
  await page.locator('#sheet .sheet-actions button', { hasText: 'Share' }).tap();
  await settle(page, 400);
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  check(copied === (await page.url()), 'Share copies the address of the view', copied);
  check((await page.locator('#toast').textContent()) === 'Link copied', 'and says so');
  // What the page handed the tracker along the way: the level, the years and the type, nothing else.
  const sent = await page.evaluate(() => window.__sent);
  const names = [...new Set(sent.map(([event]) => event))];
  check(['Map Shown', 'Detail Opened', 'Level Changed', 'Type Changed', 'Ranking Changed', 'Ranking Searched', 'Share Link Used'].every((name) => names.includes(name)), 'the page reports its events', names.join(', '));
  const stray = sent.filter(([, properties]) => Object.keys(properties).sort().join() !== 'level,type,years');
  check(stray.length === 0, 'every event carries the level, the years and the type and nothing else', JSON.stringify(stray.slice(0, 3)));
  const everything = JSON.stringify(sent).toLowerCase();
  check(!everything.includes('zzz') && !everything.includes(target.id) && !everything.includes(target.name.toLowerCase()), 'no event holds a street, an id or what was typed');
  check(errors.length === 0, 'no script errors on the phone', errors.join(' | '));
  await context.close();
}

// ------------------------------------------------- touch targets and contrast
for (const size of [
  { name: '390x844', width: 390, height: 844, phone: true },
  { name: '320x568', width: 320, height: 568, phone: true },
  { name: '844x390', width: 844, height: 390, phone: true },
  { name: '1280x800', width: 1280, height: 800, phone: false },
]) {
  for (const scheme of ['dark', 'light']) {
    const { context, page, errors } = await open(size, `?level=streets&sel=${targetId}`, scheme);
    await settle(page, 600);
    const report = await page.evaluate(() => {
      const visible = (el) => {
        const style = getComputedStyle(el);
        const box = el.getBoundingClientRect();
        return style.visibility !== 'hidden' && style.display !== 'none' && box.width > 0 && box.height > 0 && !el.closest('[hidden]');
      };
      // Touch targets: every control at least 44 by 44, links in running text excepted.
      const small = [];
      for (const el of document.querySelectorAll('button, a, input, .seg label, summary')) {
        if (!visible(el) || el.closest('.leaflet-control-attribution')) continue;
        if (el.matches('.seg input')) continue; // the label is the target
        const box = el.getBoundingClientRect();
        const inText = el.tagName === 'A' && el.parentElement && getComputedStyle(el).display.startsWith('inline') && el.parentElement.textContent.trim().length > el.textContent.trim().length + 12;
        if (inText) continue;
        if (box.width < 43.5 || box.height < 43.5) small.push(`${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}.${String(el.className).split(' ')[0]} ${Math.round(box.width)}x${Math.round(box.height)} “${el.textContent.trim().slice(0, 24)}”`);
      }
      // Contrast: every text node against the nearest opaque background behind it.
      const parse = (value) => {
        const m = /rgba?\(([^)]+)\)/.exec(value);
        if (!m) return null;
        const p = m[1].split(/[ ,/]+/).map(Number);
        return { r: p[0], g: p[1], b: p[2], a: p[3] === undefined ? 1 : p[3] };
      };
      const over = (top, under) => ({ r: top.r * top.a + under.r * (1 - top.a), g: top.g * top.a + under.g * (1 - top.a), b: top.b * top.a + under.b * (1 - top.a), a: 1 });
      const luminance = ({ r, g, b }) => {
        const c = [r, g, b].map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
        return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
      };
      const background = (el) => {
        const layers = [];
        for (let node = el; node && node.nodeType === 1; node = node.parentElement) {
          const style = getComputedStyle(node);
          const colour = parse(style.backgroundColor);
          if (style.backgroundImage !== 'none' && !colour?.a) return null; // a gradient: not judged here
          if (colour && colour.a > 0) {
            layers.push(colour);
            if (colour.a === 1) break;
          }
        }
        let result = parse(getComputedStyle(document.body).backgroundColor) ?? { r: 255, g: 255, b: 255, a: 1 };
        for (const layer of layers.reverse()) result = over(layer, result);
        return result;
      };
      const low = [];
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      const seen = new Set();
      while (walker.nextNode()) {
        const node = walker.currentNode;
        const el = node.parentElement;
        if (!node.textContent.trim() || !el || !visible(el) || el.closest('.visually-hidden, .leaflet-pane, script, style') || seen.has(el)) continue;
        seen.add(el);
        const style = getComputedStyle(el);
        if (Number(style.opacity) === 0) continue;
        const fg = parse(style.color);
        // The chosen option of a segmented control sits on its sliding thumb, which is drawn by a pseudo-element.
        const onThumb = el.matches('.seg input:checked + span');
        const thumb = onThumb ? parse(getComputedStyle(el.closest('.seg'), '::before').backgroundColor) : null;
        const bg = thumb ?? background(el);
        if (!fg || !bg) continue;
        const colour = over(fg, bg);
        const [hi, lo] = [luminance(colour), luminance(bg)].sort((a, b) => b - a);
        const ratio = (hi + 0.05) / (lo + 0.05);
        const px = parseFloat(style.fontSize);
        const large = px >= 24 || (px >= 18.66 && Number(style.fontWeight) >= 700);
        const disabled = el.closest(':disabled') !== null;
        if (!disabled && ratio < (large ? 3 : 4.5)) low.push(`${ratio.toFixed(2)}:1 “${node.textContent.trim().slice(0, 28)}” (${el.className || el.tagName})`);
      }
      return { small, low };
    });
    check(report.small.length === 0, `${size.name} ${scheme}: every control is at least 44 by 44`, report.small.slice(0, 6).join('; '));
    check(report.low.length === 0, `${size.name} ${scheme}: text contrast is at least 4.5:1 (3:1 for large text)`, report.low.slice(0, 6).join('; '));
    check(errors.length === 0, `${size.name} ${scheme}: no script errors`, errors.join(' | '));
    await context.close();
  }
}

// --------------------------------------------------------------- desktop bits
{
  const { context, page, errors } = await open({ width: 1280, height: 800, phone: false });
  // Hover tells what is under the pointer, without a click.
  const box = await page.locator('#map-view').boundingBox();
  let tip = '';
  for (let gy = 0.2; gy <= 0.8 && !tip; gy += 0.05) {
    for (let gx = 0.45; gx <= 0.8 && !tip; gx += 0.02) {
      await page.mouse.move(box.x + box.width * gx, box.y + box.height * gy);
      await page.waitForTimeout(30);
      if (await page.locator('#map-tip').isVisible()) tip = (await page.locator('#map-tip').textContent()) ?? '';
    }
  }
  check(/\d+% · \d[\d,]* of \d[\d,]* homes changed hands|No figure/.test(tip), 'hovering a dot names its street and its figure', tip);
  // Keyboard: the years control answers the arrow keys.
  await page.locator('#years').focus();
  await page.keyboard.press('ArrowRight');
  await settle(page, 400);
  check((await query(page)).includes('years=11'), 'the years control works from the keyboard', await query(page));
  // A broken address is repaired, not shown as an error.
  await page.goto(`${base}?level=planets&years=99&type=castle&sel=nowhere&sort=best`, { waitUntil: 'load' });
  await page.waitForSelector('.app.has-map');
  await settle(page);
  check((await query(page)) === '?level=areas&years=20&type=all&sort=stable&min=30&new=out', 'a broken address is repaired', await query(page));
  check(errors.length === 0, 'no script errors on the desktop', errors.join(' | '));
  await context.close();
}

// ------------------------------------------------------------ loading failure
{
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  let fail = true;
  await page.route(/tile\.openstreetmap\.org/, (route) => route.abort());
  await page.route(/data\/oslo\.json/, (route) => (fail ? route.fulfill({ status: 503, body: 'no' }) : route.continue()));
  await page.goto(base, { waitUntil: 'load' });
  await page.waitForSelector('.map-status.is-error');
  check(/could not be loaded \(the server answered 503\)/.test((await page.locator('#map-status').textContent()) ?? ''), 'a failed load says what happened');
  check(await page.locator('#share-link').isDisabled(), 'and the share button stays off');
  fail = false;
  await page.locator('#map-status button').tap();
  await page.waitForSelector('.app.has-map');
  check(!(await page.locator('#map-status').isVisible()), '“Try again” loads the map');
  await context.close();
}

await browser.close();
console.log(failed ? `\n${failed} check(s) failed` : '\nall checks passed');
process.exit(failed ? 1 : 0);
