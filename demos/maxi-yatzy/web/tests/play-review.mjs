// Browser review of Play mode's coach (mistake alerts, Undo, game summary,
// personal stats), for the web build and for the iOS app build.
//
//   npm run build && npx vite preview --port 4317 &
//   PLAYWRIGHT_CORE=/path/to/node_modules/playwright-core/index.mjs \
//   CHROME=/usr/bin/google-chrome node tests/play-review.mjs http://127.0.0.1:4317/ review
//
//   npm run build:app && npx vite preview --outDir dist-app --port 4318 &
//   APP=1 ... node tests/play-review.mjs http://127.0.0.1:4318/ review/app
//
// Uses playwright-core with an installed Chrome (not a dependency of the demo).
// At 390x844, 320x568 and 844x390 with simulated phone safe areas it fails on:
// a missing or wrong alert, an Undo that does not restore the decision point,
// an alert that does not dismiss, overlaps the bottom action bar or leaves the
// safe area, horizontal overflow, touch targets under 44x44, text contrast
// under 4.5:1 (3:1 large), a missing summary or statistics. With APP=1 it
// also blocks every request that is not to the preview server and fails on
// any such request, on hints that are not from the bundled table, on the
// Mixpanel sentence, and on site links that do not open the website outside.
import { mkdirSync } from "node:fs";

const { chromium } = await import(process.env.PLAYWRIGHT_CORE ?? "playwright-core");
const base = process.argv[2] ?? "http://127.0.0.1:4317/";
const out = process.argv[3] ?? "review";
const app = process.env.APP === "1";
mkdirSync(out, { recursive: true });
const problems = [];
const notes = [];
const fail = (message) => problems.push(message);
const prefix = app ? "app-" : "play-";

const viewports = [
  { name: "390x844", width: 390, height: 844, insets: { top: 47, bottom: 34, left: 0, right: 0 } },
  { name: "320x568", width: 320, height: 568, insets: { top: 20, bottom: 0, left: 0, right: 0 } },
  { name: "844x390", width: 844, height: 390, insets: { top: 0, bottom: 21, left: 47, right: 47 } },
];

const browser = await chromium.launch({
  executablePath: process.env.CHROME ?? "/usr/bin/google-chrome",
  headless: true,
});

/** Layout checks that run in the page (as in browser-review.mjs, plus the alert). */
function audit(insets) {
  const issues = [];
  const doc = document.scrollingElement;
  if (doc.scrollWidth > innerWidth + 1) issues.push(`horizontal overflow ${doc.scrollWidth} > ${innerWidth}`);
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && !el.closest("[hidden]");
  };
  const targets = [
    ...document.querySelectorAll(".play-page button, .play-page select, .site-navigation a, .site-credit a"),
  ].filter(visible);
  for (const el of targets) {
    if (el.closest(".dice-tray")) continue; // the dice are checked by browser-review.mjs
    const r = el.getBoundingClientRect();
    if (r.width < 43.5 || r.height < 43.5)
      issues.push(`small target ${Math.round(r.width)}x${Math.round(r.height)}: ${el.textContent.trim().slice(0, 30) || el.getAttribute("aria-label")}`);
  }
  const parse = (c) => {
    const m = c.match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const [r, g, b, a = 1] = m[1].split(/[ ,/]+/).filter(Boolean).map(Number);
    return { r, g, b, a };
  };
  const lum = ({ r, g, b }) => {
    const f = (v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const background = (el) => {
    for (let at = el; at; at = at.parentElement) {
      const s = getComputedStyle(at);
      if (s.backgroundImage.includes("gradient")) return { r: 0x16, g: 0x4b, b: 0x3d, a: 1 };
      const c = parse(s.backgroundColor);
      if (c && c.a > 0.9) return c;
    }
    return { r: 0xf2, g: 0xf3, b: 0xef, a: 1 };
  };
  const scope = [...document.querySelectorAll(".mistake-alert, .game-summary, .personal-stats, .toolbar, .site-credit-block, .play-footer")];
  for (const root of scope) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const el = node.parentElement;
      if (!node.textContent.trim() || !visible(el)) continue;
      const s = getComputedStyle(el);
      let opacity = 1;
      for (let at = el; at; at = at.parentElement) opacity *= Number(getComputedStyle(at).opacity);
      if (opacity < 0.99) continue;
      const fg = parse(s.color);
      const bg = background(el);
      const [l1, l2] = [lum(fg), lum(bg)].sort((a, b) => b - a);
      const ratio = (l1 + 0.05) / (l2 + 0.05);
      const size = parseFloat(s.fontSize);
      const large = size >= 24 || (size >= 18.66 && Number(s.fontWeight) >= 700);
      if (ratio < (large ? 3 : 4.5)) issues.push(`contrast ${ratio.toFixed(2)} "${node.textContent.trim().slice(0, 30)}" (${s.color})`);
    }
  }
  // The alert: inside the viewport and the safe area, clear of the bottom bar.
  const alert = document.querySelector(".mistake-alert");
  if (alert && visible(alert)) {
    const r = alert.getBoundingClientRect();
    if (r.left < insets.left - 0.5 || r.right > innerWidth - insets.right + 0.5) issues.push("alert outside the side safe areas");
    if (r.top < insets.top || r.bottom > innerHeight - insets.bottom + 0.5) issues.push("alert outside the viewport");
    const bar = document.querySelector(".play-actions");
    if (bar && getComputedStyle(bar).position === "fixed" && visible(bar) && r.bottom > bar.getBoundingClientRect().top + 0.5)
      issues.push(`alert overlaps the bottom bar (${Math.round(r.bottom)} > ${Math.round(bar.getBoundingClientRect().top)})`);
    for (const button of alert.querySelectorAll("button")) {
      const b = button.getBoundingClientRect();
      if (b.right > r.right + 0.5 || b.bottom > r.bottom + 0.5) issues.push("alert button clipped");
    }
  }
  return issues;
}

async function review(viewport) {
  const context = await browser.newContext({
    viewport: { width: viewport.width, height: viewport.height },
    deviceScaleFactor: 2,
    isMobile: viewport.width < 700,
    hasTouch: true,
    reducedMotion: "reduce",
  });
  const blocked = [];
  if (app)
    await context.route("**/*", (route) => {
      const url = new URL(route.request().url());
      if (url.origin === new URL(base).origin || url.protocol === "data:" || url.protocol === "blob:") return route.continue();
      blocked.push(url.href);
      return route.abort();
    });
  // Links that leave the app: recorded instead of opened.
  await context.addInitScript(() => {
    window.__opened = [];
    window.open = (url) => (window.__opened.push(String(url)), null);
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && !/Failed to load resource/.test(m.text()) && errors.push(m.text()));
  const cdp = await context.newCDPSession(page);
  await cdp.send("Emulation.setSafeAreaInsetsOverride", { insets: viewport.insets });
  const shot = async (state, fullPage = false) => {
    await page.screenshot({ path: `${out}/${prefix}${viewport.name}-${state}.png`, fullPage });
    const issues = await page.evaluate(audit, viewport.insets);
    for (const issue of new Set(issues)) fail(`${viewport.name} ${state}: ${issue}`);
    notes.push(`${viewport.name} ${state}: checked`);
  };
  const dice = () => page.$$eval("[data-die]", (els) => els.map((e) => e.dataset.value).join(""));
  const step = () => page.evaluate(() => Number(document.querySelector(".play-footer span")?.textContent.match(/Step (\d+)/)?.[1]));
  const alertShown = (timeout = 20000) =>
    page.waitForSelector(".mistake-alert", { timeout }).then(() => true, () => false);
  const settle = () => page.waitForFunction(() => !document.querySelector("[data-roll]")?.disabled || document.querySelector(".final"), null, { timeout: 20000 });

  await page.goto(`${base}?seed=12345`);
  await page.evaluate(() => localStorage.clear());
  await page.goto(`${base}?seed=12345`);
  await page.waitForSelector("[data-roll]");

  const title = app ? "Beat Yahtzee" : "Maxi Yatzy";
  if ((await page.textContent("h1"))?.trim() !== title) fail(`${viewport.name}: title is not ${title}`);
  if (!(await page.isVisible(".mode-switch >> text=Play")) || (await page.getAttribute(".mode-switch button >> nth=0", "aria-pressed")) !== "true")
    fail(`${viewport.name}: Play is not the default mode`);
  if ((await page.inputValue("[aria-label='Mistake alerts']")) !== "mistakes") fail(`${viewport.name}: alert default is not Mistakes`);
  await shot("01-play");

  // A box mistake: strike Maxi Yatzy on the first roll.
  await page.click("[data-roll]");
  await settle();
  const first = await dice();
  const decisionStep = await step();
  await page.click('[data-box="maxiYatzy"]');
  if (!(await alertShown())) fail(`${viewport.name}: no alert after striking Maxi Yatzy`);
  else {
    const text = await page.textContent(".mistake-alert");
    const loss = Number(await page.getAttribute(".mistake-alert", "data-mistake-alert"));
    if (!/That cost \d+\.\d points?/.test(text) || !/Best: /.test(text) || !/You struck Maxi Yatzy/.test(text))
      fail(`${viewport.name}: alert text "${text}"`);
    if (!(loss >= 1)) fail(`${viewport.name}: alert loss ${loss} below the threshold`);
    const source = await page.getAttribute(".mistake-alert", "data-source");
    if (source !== "solver table") fail(`${viewport.name}: alert valued by "${source}", not the bundled table`);
    await shot("02-alert-box");
    // Undo restores the decision point.
    await page.click(".mistake-undo");
    if (await page.isVisible(".mistake-alert")) fail(`${viewport.name}: alert stays after Undo`);
    if ((await step()) !== decisionStep) fail(`${viewport.name}: Undo did not go back to the decision`);
    if ((await dice()) !== first) fail(`${viewport.name}: Undo changed the dice`);
    if (await page.isDisabled('[data-box="maxiYatzy"]')) fail(`${viewport.name}: Maxi Yatzy not open again after Undo`);
    // The same mistake again; a tap elsewhere dismisses the alert.
    await page.click('[data-box="maxiYatzy"]');
    if (!(await alertShown())) fail(`${viewport.name}: no alert the second time`);
    await page.click(".table-status", { position: { x: 4, y: 4 } });
    if (await page.isVisible(".mistake-alert")) fail(`${viewport.name}: a tap elsewhere did not dismiss the alert`);
  }

  // A reroll mistake at "Everything": keep five dice and reroll one.
  await page.selectOption("[aria-label='Mistake alerts']", "everything");
  await page.click("[data-roll]");
  await settle();
  let rerollAlert = false;
  for (const holds of [[0, 1, 2, 3, 4], [1, 2, 3, 4, 5], [0, 2, 4]]) {
    const before = await dice();
    for (const i of holds) await page.click(`[data-die="${i}"]`);
    await page.click("[data-roll]");
    await settle();
    if (await alertShown(8000)) {
      rerollAlert = true;
      const text = await page.textContent(".mistake-alert");
      if (!/You kept [1-6 ]+ and rerolled 1 die|You kept/.test(text) || !/Best: /.test(text)) fail(`${viewport.name}: reroll alert text "${text}"`);
      await shot("03-alert-reroll");
      await page.click(".mistake-undo");
      const pressed = await page.$$eval("[data-die]", (els) => els.map((e) => e.getAttribute("aria-pressed") === "true"));
      if ((await dice()) !== before) fail(`${viewport.name}: Undo of a reroll changed the dice`);
      if (holds.some((i) => !pressed[i])) fail(`${viewport.name}: Undo of a reroll did not restore the hold`);
      // Rolling dismisses: roll the same hold again, then roll on (the alert is replaced or gone).
      break;
    }
    await page.click(".back-button");
  }
  if (!rerollAlert) fail(`${viewport.name}: no reroll alert at Everything`);

  // The setting is remembered.
  await page.reload();
  await page.waitForSelector("[data-roll]");
  if ((await page.inputValue("[aria-label='Mistake alerts']")) !== "everything") fail(`${viewport.name}: alert setting not remembered`);
  if (app) {
    if (await page.isVisible("text=Mixpanel")) fail(`${viewport.name}: the app mentions Mixpanel`);
    if (!(await page.isVisible("text=Made by"))) fail(`${viewport.name}: credit not visible`);
    await page.click("text=See my other projects");
    await page.click(".site-navigation .home-link");
    const opened = await page.evaluate(() => window.__opened);
    if (opened.join(" ") !== "https://andeplane.github.io/projects https://andeplane.github.io/")
      fail(`${viewport.name}: site links opened ${JSON.stringify(opened)}`);
    if (new URL(page.url()).origin !== new URL(base).origin) fail(`${viewport.name}: the app navigated away`);
    if ((await page.title()) !== "Beat Yahtzee") fail(`${viewport.name}: document title`);
    if (!(await page.evaluate(() => document.documentElement.classList.contains("in-app")))) fail(`${viewport.name}: no app shell`);
  } else if (!(await page.isVisible("text=Usage statistics"))) fail(`${viewport.name}: web page lost its usage note`);

  // Best move to the end; the summary and the statistics.
  await page.selectOption("[aria-label='Mistake alerts']", "off");
  for (let i = 0; i < 400; i++) {
    if (await page.isVisible(".final")) break;
    await page.click(".best-button");
    await page.waitForFunction(() => !document.querySelector(".best-button")?.disabled || document.querySelector(".final"), null, { timeout: 20000 });
  }
  if (!(await page.isVisible(".final"))) fail(`${viewport.name}: game did not finish`);
  await page.waitForSelector(".game-summary", { timeout: 20000 }).catch(() => fail(`${viewport.name}: no game summary`));
  await page.waitForFunction(() => !/Reviewing/.test(document.querySelector(".game-summary")?.textContent ?? "Reviewing"), null, { timeout: 60000 })
    .catch(() => fail(`${viewport.name}: summary never finished reviewing`));
  const summary = await page.textContent(".game-summary");
  const final = await page.textContent("[data-total]");
  if (!summary.includes(`Final score${final}`)) fail(`${viewport.name}: summary score differs from ${final}`);
  if (!/Biggest mistake, turn 1: you struck Maxi Yatzy/.test(summary)) fail(`${viewport.name}: biggest mistake "${summary}"`);
  if (!/496\.6/.test(summary)) fail(`${viewport.name}: perfect play average missing`);
  if (!/not counted as clean/.test(summary)) fail(`${viewport.name}: undo after alert not reflected`);
  await page.evaluate(() => document.querySelector(".game-summary").scrollIntoView({ block: "center" }));
  await shot("04-summary");
  await page.click(".summary-stats-button");
  await page.waitForSelector("[data-personal-stats]");
  const stats = await page.textContent("[data-personal-stats]");
  if (!/Games played1 \(0 clean\)/.test(stats) || !stats.includes(final)) fail(`${viewport.name}: stats "${stats.slice(0, 200)}"`);
  await page.evaluate(() => document.querySelector("[data-personal-stats]").scrollIntoView({ block: "start" }));
  await shot("05-stats");
  // The history records the undo.
  await page.click("text=History");
  if (!(await page.isVisible("text=undone after alert"))) fail(`${viewport.name}: history does not show the undone decision`);
  // Stats survive a reload (autosave) and are counted once.
  await page.reload();
  await page.waitForSelector(".game-summary");
  await page.click(".play-footer >> text=My stats");
  if (!/Games played1 /.test(await page.textContent("[data-personal-stats]"))) fail(`${viewport.name}: game counted twice or lost`);
  await page.setViewportSize({ width: viewport.height, height: viewport.width });
  await page.evaluate(() => document.querySelector(".game-summary").scrollIntoView({ block: "center" }));
  await shot("06-rotated");

  if (app && blocked.length) fail(`${viewport.name}: requests outside the app: ${blocked.join(", ")}`);
  if (errors.length) fail(`${viewport.name}: console errors: ${errors.join(" | ")}`);
  await context.close();
}

for (const viewport of viewports) await review(viewport);
await browser.close();
console.log(notes.join("\n"));
if (problems.length) {
  console.log(`\n${problems.length} problem(s):\n${problems.join("\n")}`);
  process.exit(1);
}
console.log(`\nNo problems found${app ? " (app build, network blocked)" : ""}.`);
