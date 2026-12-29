/**
 * Performance check with the page's own file, or a made-up city-sized one: how long until the map is on screen, how
 * long one redraw takes at several zooms, and how smooth a drag is.
 *
 *   node review/make-fixture.mjs
 *   PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers node review/perf.mjs [base URL] [data file]
 *
 * The phone runs are slowed down four times (Chrome's CPU throttling), which is roughly a
 * mid-range phone on a desktop machine. Tiles are blocked, as in the screenshots.
 */
const { chromium } = await import(process.env.PLAYWRIGHT ?? 'playwright');
const base = process.argv[2] ?? 'http://127.0.0.1:5199/demos/oslo-stability/';
// Without a data file the page's own file is measured.
const dataFile = process.argv[3] ?? '';

const runs = [
  { name: 'phone 390x844, CPU 4x slower', width: 390, height: 844, phone: true, throttle: 4 },
  { name: 'desktop 1280x800', width: 1280, height: 800, phone: false, throttle: 1 },
];

const browser = await chromium.launch();
for (const run of runs) {
  for (const level of ['streets', 'areas', 'blocks']) {
    const context = await browser.newContext({ viewport: { width: run.width, height: run.height }, deviceScaleFactor: 2, hasTouch: run.phone, isMobile: run.phone });
    const page = await context.newPage();
    const client = await context.newCDPSession(page);
    await client.send('Emulation.setCPUThrottlingRate', { rate: run.throttle });
    await page.route(/tile\.openstreetmap\.org/, (route) => route.abort());
    if (dataFile) await page.route(/data\/oslo\.json/, (route) => route.fulfill({ path: dataFile, contentType: 'application/json' }));
    const started = Date.now();
    await page.goto(`${base}?level=${level}`, { waitUntil: 'commit' });
    await page.waitForSelector('.app.has-map canvas.dots[data-draws]', { timeout: 60000 });
    const ready = Date.now() - started;
    const drawMs = () => page.evaluate(() => Number(document.querySelector('canvas.dots').dataset.drawMs));
    const first = await drawMs();

    // One redraw at each zoom, everything in view first.
    const zooms = [];
    for (let step = 0; step < 4; step++) {
      await page.click('#zoom-in');
      await page.waitForTimeout(700);
      zooms.push(await drawMs());
    }
    await page.click('#zoom-reset');
    await page.waitForTimeout(900);

    // A drag across the map: frames are timed with requestAnimationFrame.
    const box = await page.locator('#map-view').boundingBox();
    const cx = box.x + box.width * 0.6;
    const cy = box.y + box.height * 0.4;
    await page.evaluate(() => {
      window.__frames = [];
      let last = performance.now();
      const tick = (now) => {
        window.__frames.push(now - last);
        last = now;
        window.__raf = requestAnimationFrame(tick);
      };
      window.__raf = requestAnimationFrame(tick);
    });
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    for (let i = 1; i <= 40; i++) {
      await page.mouse.move(cx - i * 4, cy + i * 2);
      await page.waitForTimeout(16);
    }
    await page.mouse.up();
    await page.waitForTimeout(500);
    const frames = await page.evaluate(() => {
      cancelAnimationFrame(window.__raf);
      return window.__frames.slice(2);
    });
    frames.sort((a, b) => a - b);
    const median = frames[Math.floor(frames.length / 2)];
    const worst = frames[frames.length - 1];
    const p95 = frames[Math.floor(frames.length * 0.95)];
    const after = await drawMs();
    // The years control: everything that follows one step of it (figures, ranking, legend, redraw).
    const steps = await page.evaluate(() => {
      const input = document.getElementById('years');
      const times = [];
      for (const value of [11, 12, 13, 14, 15, 5, 1, 20]) {
        const before = performance.now();
        input.value = String(value);
        input.dispatchEvent(new Event('input', { bubbles: true }));
        times.push(performance.now() - before);
      }
      return times;
    });
    const slowestStep = Math.max(...steps);
    const draws = await page.evaluate(() => Number(document.querySelector('canvas.dots').dataset.draws));
    console.log(
      `${run.name}, ${level}: map on screen after ${ready} ms; redraw of the whole city ${first.toFixed(0)} ms; ` +
        `redraws zooming in ${zooms.map((ms) => ms.toFixed(0)).join(', ')} ms; ` +
        `drag frames median ${median.toFixed(0)} ms, 95th ${p95.toFixed(0)} ms, worst ${worst.toFixed(0)} ms; redraw after the drag ${after.toFixed(0)} ms (${draws} redraws in all); one step of the years control at most ${slowestStep.toFixed(0)} ms`,
    );
    await context.close();
  }
}
await browser.close();
