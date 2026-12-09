// Browser review and interaction checks for the Maxi Yatzy game.
//
//   npm run build && npx vite preview --port 4317 &
//   PLAYWRIGHT_CORE=/path/to/node_modules/playwright-core/index.mjs \
//   CHROME=/usr/bin/google-chrome node tests/browser-review.mjs http://127.0.0.1:4317/ review
//
// Uses playwright-core with an installed Chrome (not a dependency of the demo).
// Takes screenshots at 390x844, 320x568 and 844x390 with simulated phone safe
// areas, and fails on: horizontal overflow, touch targets under 44x44, text
// contrast under 4.5:1 (3:1 for large text), content hidden under the bottom
// action bar, nondeterministic Back, a broken share link or autosave, and a
// header that is not compact (at game start the dice tray must start in the
// top quarter at 390x844 with at least 3 score rows visible, and at least 1
// score row must be visible at 320x568; the top area is one row in short
// landscape) or a game options menu (⋯) that does not open and close (focus
// back on ⋯ after Escape or a choice in it). Best
// move must only highlight: pressing it changes no step, die or hold, marks
// the dice to hold and to reroll (or the box, inside the visible part of the
// score sheet), keeps the marks while the player follows them, clears them on
// a different hold, and hides on a second press. Games are finished by
// following Best move's highlight.
import { mkdirSync } from "node:fs";

const { chromium } = await import(process.env.PLAYWRIGHT_CORE ?? "playwright-core");
const base = process.argv[2] ?? "http://127.0.0.1:4317/";
const out = process.argv[3] ?? "review";
mkdirSync(out, { recursive: true });
const problems = [];
const notes = [];
const fail = (message) => problems.push(message);

const viewports = [
  { name: "390x844", width: 390, height: 844, insets: { top: 47, bottom: 34, left: 0, right: 0 } },
  { name: "320x568", width: 320, height: 568, insets: { top: 20, bottom: 0, left: 0, right: 0 } },
  { name: "844x390", width: 844, height: 390, insets: { top: 0, bottom: 21, left: 47, right: 47 } },
];

const browser = await chromium.launch({
  executablePath: process.env.CHROME ?? "/usr/bin/google-chrome",
  headless: true,
  // WebGL for the 3D dice in headless Chrome without a GPU.
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});

/** The value each 3D die shows, read back from its orientation; null with flat dice. */
const faceUp = (page) => page.$eval(".dice-canvas", (c) => c.dataset.faceUp).catch(() => null);
const settled = (page) =>
  page.waitForFunction(() => document.querySelector(".dice-canvas")?.dataset.animating !== "1", null, { timeout: 5000 });

/**
 * One step of following Best move: press it, read its highlight, and make
 * that move as the player would (hold the marked dice and roll, or tap the
 * marked box). Returns the kind of move.
 */
async function followBest(page) {
  await page.click(".best-button");
  const line = await page.waitForSelector("[data-best-move]", { timeout: 20000 });
  const kind = await line.getAttribute("data-best-move");
  if (kind === "box") await page.click(`[data-box="${await line.getAttribute("data-best-box")}"]`);
  else {
    if (kind === "reroll") {
      const hold = (await line.getAttribute("data-best-hold")).split("").map((c) => c === "1");
      for (let d = 0; d < 6; d++)
        if (((await page.getAttribute(`[data-die="${d}"]`, "aria-pressed")) === "true") !== hold[d]) await page.click(`[data-die="${d}"]`);
    }
    await page.click("[data-roll]");
  }
  await page.waitForFunction(() => document.querySelector(".final") || !document.querySelector(".best-button")?.disabled, null, { timeout: 20000 });
  return kind;
}

/** Layout checks that run in the page. */
function audit() {
  const issues = [];
  const doc = document.scrollingElement;
  if (doc.scrollWidth > innerWidth + 1) issues.push(`horizontal overflow ${doc.scrollWidth} > ${innerWidth}`);
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && !el.closest("[hidden]");
  };
  const targets = [
    ...document.querySelectorAll(
      "button, select, input, .site-navigation a, .home-link, .site-credit a, .stats-jumps a, .stats-download, .example-links a, .stats-downloads a",
    ),
  ].filter(visible);
  for (const el of targets) {
    const r = el.getBoundingClientRect();
    if (r.width < 43.5 || r.height < 43.5)
      issues.push(`small target ${Math.round(r.width)}x${Math.round(r.height)}: ${el.textContent.trim().slice(0, 30) || el.getAttribute("aria-label")}`);
  }
  // Contrast of text against the nearest opaque background.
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
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const seen = new Set();
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const el = node.parentElement;
    if (!node.textContent.trim() || seen.has(el) || !visible(el)) continue;
    seen.add(el);
    const s = getComputedStyle(el);
    let opacity = 1;
    for (let at = el; at; at = at.parentElement) opacity *= Number(getComputedStyle(at).opacity);
    if (opacity < 0.99) continue; // disabled controls are exempt
    const fg = parse(s.color);
    const bg = background(el);
    const [l1, l2] = [lum(fg), lum(bg)].sort((a, b) => b - a);
    const ratio = (l1 + 0.05) / (l2 + 0.05);
    const size = parseFloat(s.fontSize);
    const large = size >= 24 || (size >= 18.66 && Number(s.fontWeight) >= 700);
    if (ratio < (large ? 3 : 4.5))
      issues.push(`contrast ${ratio.toFixed(2)} "${node.textContent.trim().slice(0, 30)}" (${s.color})`);
  }
  // The bottom bar must not cover content at the end of the page.
  const bar = document.querySelector(".play-actions");
  if (bar && getComputedStyle(bar).position === "fixed" && visible(bar)) {
    window.scrollTo(0, doc.scrollHeight);
    const top = bar.getBoundingClientRect().top;
    const last = [...document.querySelectorAll(".play-page .usage-note")].filter(visible).pop();
    if (last && last.getBoundingClientRect().bottom > top + 1)
      issues.push(`bottom bar covers the end of the page (${Math.round(last.getBoundingClientRect().bottom)} > ${Math.round(top)})`);
    const r = bar.getBoundingClientRect();
    if (r.bottom > innerHeight + 1 || r.left < 0 || r.right > innerWidth + 1) issues.push("bottom bar outside the viewport");
    window.scrollTo(0, 0);
  }
  return issues;
}

/** The Statistics view: every section, its controls and a replay link. */
async function reviewStatistics(page, viewport, shot) {
  const sections = ["scores", "boxes", "bonus", "rolls", "conditional", "luck", "strategies", "head-to-head", "games", "method"];
  for (const id of sections)
    if (!(await page.isVisible(`#${id}`))) fail(`${viewport.name}: statistics section ${id} missing`);
  const at = async (selector, offset = 0) =>
    page.evaluate(
      ([sel, dy]) => window.scrollTo(0, document.querySelector(sel).getBoundingClientRect().top + window.scrollY + dy),
      [selector, offset],
    );
  // Scores: the threshold control answers.
  await page.click("#scores .stats-presets >> text=600");
  if (!/at least 600 points/.test(await page.textContent("#scores .stats-answer"))) fail(`${viewport.name}: score threshold`);
  await at("#scores");
  await shot("12-stats-scores");
  await at("#boxes .stats-table-scroll");
  await shot("13-stats-boxes");
  await at("#boxes .chart-scroll");
  await page.focus("#boxes .chart-scroll [role=group]");
  await page.keyboard.press("ArrowUp");
  await shot("14-stats-heatmap");
  await at("#bonus");
  await shot("15-stats-bonus");
  await at("#rolls");
  await shot("16-stats-rolls");
  // Conditional: a different turn and variable change the cohort.
  const games = () => page.getAttribute("[data-testid=conditional-result]", "data-games");
  const before = await games();
  await page.selectOption("[aria-label='After turn']", "5");
  await page.selectOption("[aria-label='Cohort variable']", "saved");
  await page.selectOption("[aria-label='Condition type']", "atLeast");
  const after = await games();
  if (before === after || !(Number(after) > 0)) fail(`${viewport.name}: conditional cohort did not change (${before} -> ${after})`);
  await page.fill("[aria-label='Condition value']", "999");
  await page.selectOption("[aria-label='Condition type']", "exact");
  if (!(await page.isVisible("text=No game matched this condition"))) fail(`${viewport.name}: empty cohort not explained`);
  await page.fill("[aria-label='Condition value']", "4");
  await at("#conditional");
  await shot("17-stats-conditional");
  await at("#conditional .conditional-layout", 200);
  await shot("18-stats-conditional-result");
  await at("#luck");
  await shot("19-stats-luck");
  await at("#strategies");
  await shot("20-stats-strategies");
  await at("#head-to-head");
  await shot("21-stats-head-to-head");
  await page.selectOption("[aria-label='Streak success']", "beat");
  await page.selectOption("[aria-label='Streak opponent']", "greedy").catch(() => {});
  await at("#head-to-head .streak-controls", -20);
  await shot("22-stats-streaks");
  await at("#games");
  await page.waitForSelector("#games .example-links a[target=_blank] >> text=Replay this game");
  await shot("23-stats-games");
  await at("#method");
  await shot("24-stats-method");
  // A replay link opens the recorded game, finished, with its final score.
  const link = page.locator("#games article").first();
  const expected = (await link.textContent()).match(/final (\d+)/)?.[1];
  const [replay] = await Promise.all([
    page.context().waitForEvent("page"),
    link.locator("text=Replay this game").click(),
  ]);
  await replay.waitForSelector(".final", { timeout: 20000 }).catch(() => fail(`${viewport.name}: replay did not open a finished game`));
  const total = await replay.textContent("[data-total]").catch(() => "");
  if (!expected || total !== expected) fail(`${viewport.name}: replay total ${total} differs from ${expected}`);
  await replay.close();
  await page.evaluate(() => window.scrollTo(0, 0));
}

async function review(viewport) {
  const context = await browser.newContext({
    viewport: { width: viewport.width, height: viewport.height },
    deviceScaleFactor: 2,
    isMobile: viewport.width < 700,
    hasTouch: true,
    reducedMotion: "reduce",
    permissions: ["clipboard-read", "clipboard-write"],
  });
  // The first-visit introduction is checked by hand; these reviews start past it.
  await context.addInitScript(() => localStorage.setItem("yahtzee-intro-seen", "1"));
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && !/Failed to load resource/.test(m.text()) && errors.push(m.text()));
  page.on("response", (r) => r.status() >= 400 && errors.push(`${r.status()} ${r.url()}`));
  const cdp = await context.newCDPSession(page);
  await cdp.send("Emulation.setSafeAreaInsetsOverride", { insets: viewport.insets });
  const shot = async (state, fullPage = false) => {
    await page.screenshot({ path: `${out}/${viewport.name}-${state}.png`, fullPage });
    const issues = await page.evaluate(audit);
    for (const issue of new Set(issues)) fail(`${viewport.name} ${state}: ${issue}`);
    notes.push(`${viewport.name} ${state}: checked`);
  };
  const dice = () => page.$$eval("[data-die]", (els) => els.map((e) => e.dataset.value).join(""));

  await page.goto(`${base}?seed=12345`);
  await page.evaluate(() => localStorage.clear());
  await page.goto(`${base}?seed=12345`);
  await page.waitForSelector("[data-roll]");
  await page.waitForSelector(".dice-tray");
  await shot("01-start");
  if (!(await page.isVisible("text=← Anders Hafreager"))) fail(`${viewport.name}: home link not visible`);
  // The compact header leaves the screen to the table and the score sheet.
  const room = await page.evaluate(() => {
    const bar = document.querySelector(".play-actions");
    const barTop = getComputedStyle(bar).position === "fixed" ? bar.getBoundingClientRect().top : innerHeight;
    const rows = [...document.querySelectorAll(".box-row")].filter((e) => {
      const r = e.getBoundingClientRect();
      return r.top >= 0 && r.bottom <= barTop + 0.5;
    }).length;
    const top = (s) => document.querySelector(s).getBoundingClientRect().top;
    return { tray: top(".dice-tray") / innerHeight, rows, nav: top(".site-navigation"), header: top(".play-page .header") };
  });
  notes.push(`${viewport.name} start: tray at ${Math.round(room.tray * 100)}% of the height, ${room.rows} score rows visible`);
  if (viewport.name === "390x844" && (room.tray > 0.25 || room.rows < 3))
    fail(`${viewport.name}: header not compact (tray at ${Math.round(room.tray * 100)}%, ${room.rows} rows)`);
  if (viewport.name === "320x568" && room.rows < 1) fail(`${viewport.name}: no score row visible at game start`);
  if (viewport.name === "844x390" && Math.abs(room.nav - room.header) > 8) fail(`${viewport.name}: top area is not one row`);
  // The game options: ⋯ on phones opens New game, Share and the alert setting.
  if (await page.isVisible(".menu-button")) {
    if (await page.isVisible(".share-button")) fail(`${viewport.name}: options shown before ⋯ is pressed`);
    await page.click(".menu-button");
    if (!(await page.isVisible(".share-button")) || !(await page.isVisible("[aria-label='Mistake alerts']")))
      fail(`${viewport.name}: ⋯ does not show the options`);
    if ((await page.getAttribute(".menu-button", "aria-expanded")) !== "true") fail(`${viewport.name}: ⋯ not expanded`);
    await shot("01b-menu");
    await page.keyboard.press("Escape");
    if (await page.isVisible(".share-button")) fail(`${viewport.name}: Escape does not close the options`);
    if (!(await page.evaluate(() => document.activeElement?.classList.contains("menu-button")))) fail(`${viewport.name}: focus not back on ⋯`);
    await page.click(".menu-button");
    // Left of the panel (it holds Choose game too, so it reaches further down in landscape).
    await page.mouse.click(40, viewport.height - 160);
    if (await page.isVisible(".share-button")) fail(`${viewport.name}: a tap outside does not close the options`);
  } else if (!(await page.isVisible(".share-button"))) fail(`${viewport.name}: Share not visible`);

  await page.waitForSelector(".dice-canvas", { timeout: 10000 }).catch(() => fail(`${viewport.name}: no 3D dice (WebGL)`));
  await page.click("[data-roll]");
  const first = await dice();
  if (!/^[1-6]{6}$/.test(first)) fail(`${viewport.name}: no dice after roll (${first})`);
  await settled(page);
  if ((await faceUp(page)) !== first) fail(`${viewport.name}: 3D dice show ${await faceUp(page)}, engine ${first}`);

  // Best move only shows the move: no step, die or hold changes.
  const holds = () => page.$$eval("[data-die]", (els) => els.map((e) => (e.getAttribute("aria-pressed") === "true" ? 1 : 0)).join(""));
  const footer = () => page.evaluate(() => document.querySelector(".play-footer span")?.textContent);
  const before = [await footer(), await dice(), await holds()].join(" ");
  await page.click(".best-button");
  const bestLine = await page.waitForSelector("[data-best-move]", { timeout: 20000 });
  await settled(page);
  if ([await footer(), await dice(), await holds()].join(" ") !== before) fail(`${viewport.name}: pressing Best move changed the game`);
  if ((await page.getAttribute(".best-button", "aria-pressed")) !== "true") fail(`${viewport.name}: Best move not shown as pressed`);
  if (!/^Best: /.test(await bestLine.textContent())) fail(`${viewport.name}: no words for the best move`);
  const bestKind = await bestLine.getAttribute("data-best-move");
  // A second press hides it, a third shows it again.
  await page.click(".best-button");
  if (await page.isVisible("[data-best-move]")) fail(`${viewport.name}: a second press did not hide Best move`);
  await page.click(".best-button");
  await page.waitForSelector("[data-best-move]", { timeout: 20000 });
  if (bestKind === "reroll") {
    const advice = await page.$$eval("[data-die]", (els) => els.map((e) => e.dataset.advice ?? "").join(","));
    const hold = (await bestLine.getAttribute("data-best-hold")).split("");
    if (advice !== hold.map((h) => (h === "1" ? "keep" : "reroll")).join(",")) fail(`${viewport.name}: dice marks ${advice} differ from ${hold.join("")}`);
    await shot("02b-best-reroll");
    // Following the advice keeps it; a different hold clears it.
    const held = (await holds()).split("");
    const toFollow = hold.findIndex((h, i) => h !== held[i]);
    if (toFollow >= 0) {
      await page.click(`[data-die="${toFollow}"]`);
      if (!(await page.isVisible("[data-best-move]"))) fail(`${viewport.name}: following Best move cleared it`);
    }
    const now = (await holds()).split("");
    const contrary = hold.findIndex((h, i) => h === now[i]);
    if (contrary >= 0) {
      await page.click(`[data-die="${contrary}"]`);
      if (await page.isVisible("[data-best-move]")) fail(`${viewport.name}: a different hold did not clear Best move`);
      await page.click(`[data-die="${contrary}"]`);
    }
  } else {
    await shot(`02b-best-${bestKind}`);
  }
  // Hidden, and every die released again for the checks below.
  if (await page.isVisible("[data-best-move]")) await page.click(".best-button");
  for (let d = 0; d < 6; d++)
    if ((await page.getAttribute(`[data-die="${d}"]`, "aria-pressed")) === "true") await page.click(`[data-die="${d}"]`);

  await page.click('[data-die="0"]');
  await page.click('[data-die="2"]');
  const pressed = await page.$$eval("[data-die]", (els) => els.map((e) => e.getAttribute("aria-pressed")).join(","));
  if (!pressed.startsWith("true,false,true")) fail(`${viewport.name}: hold state not shown (${pressed})`);
  await shot("02-held");
  await page.click("[data-roll]");
  const second = await dice();
  if (second[0] !== first[0] || second[2] !== first[2]) fail(`${viewport.name}: held dice changed`);
  await settled(page);
  if ((await faceUp(page)) !== second) fail(`${viewport.name}: 3D dice show ${await faceUp(page)} after reroll, engine ${second}`);
  await page.click(".back-button");
  await page.click("[data-roll]");
  if ((await dice()) !== second) fail(`${viewport.name}: Back then Roll gave different dice`);

  // Learning mode.
  await page.click(".mode-switch >> text=Learning");
  await page.waitForSelector("[data-hint-source]:not([data-hint-source=''])");
  const label = await page.textContent("[data-hint-source]");
  const kind = await page.getAttribute("[data-hint-source]", "data-hint-source");
  if (kind !== "near-optimal" || !/Near-optimal/.test(label))
    fail(`${viewport.name}: early hints not from the solver table (${kind}: ${label})`);
  if (!(await page.isVisible("text=/loses on average .* points per game/")))
    fail(`${viewport.name}: hint quality sentence not shown`);
  await shot("03-learning");
  // Score a deliberately poor box: strike Maxi Yatzy unless it scores.
  await page.click('[data-box="maxiYatzy"]');
  await page.waitForFunction(() => Number(document.querySelector("[data-total-loss]")?.textContent.replace("−", "")) > 0 || document.querySelector(".move-mistake"), null, { timeout: 15000 }).catch(() => fail(`${viewport.name}: no loss shown after striking Maxi Yatzy`));
  await page.evaluate(() => window.scrollTo(0, 600));
  await shot("04-learning-scrolled");

  // Follow Best move until the end of the game.
  for (let i = 0; i < 400 && !(await page.isVisible(".final")); i++) await followBest(page);
  if (!(await page.isVisible(".final"))) fail(`${viewport.name}: game did not finish following Best move`);
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot("05-game-over");
  const final = await page.textContent("[data-total]");
  const step = await page.evaluate(() => document.querySelector(".play-footer span")?.textContent);

  // Autosave: a reload restores the same game.
  await page.reload();
  await page.waitForSelector("[data-total]");
  if ((await page.textContent("[data-total]")) !== final) fail(`${viewport.name}: autosave lost the game`);

  // History panel.
  await page.click(".footer-actions >> text=History");
  await page.waitForSelector(".history-panel");
  await page.evaluate(() => document.querySelector(".history-panel").scrollIntoView());
  await shot("06-history");

  // Share link opens the same game in a fresh browser.
  const phoneMenu = await page.isVisible(".menu-button");
  if (phoneMenu) await page.click(".menu-button");
  await page.click(".share-button");
  await page.waitForSelector(".share-result");
  // The options close after a choice, and focus goes back to ⋯ (not lost with the hidden button).
  if (phoneMenu && !(await page.evaluate(() => document.activeElement?.classList.contains("menu-button"))))
    fail(`${viewport.name}: focus not back on ⋯ after Share`);
  const link = (await page.$eval(".share-result input", (e) => e.value).catch(() => null)) ??
    (await page.evaluate(() => navigator.clipboard.readText()));
  if (!/#game=v1\./.test(link)) fail(`${viewport.name}: share link missing (${link})`);
  else {
    const fresh = await browser.newContext({ viewport: { width: viewport.width, height: viewport.height } });
    await fresh.addInitScript(() => localStorage.setItem("yahtzee-intro-seen", "1"));
    const other = await fresh.newPage();
    await other.goto(link);
    await other.waitForSelector(".final", { timeout: 15000 }).catch(() => fail(`${viewport.name}: shared link did not load the finished game`));
    if ((await other.textContent("[data-total]").catch(() => "")) !== final) fail(`${viewport.name}: shared game differs`);
    if ((await other.evaluate(() => document.querySelector(".play-footer span")?.textContent)) !== step)
      fail(`${viewport.name}: shared step differs`);
    await fresh.close();
  }

  // Back from the end, then Rules.
  await page.click(".back-button");
  await page.click(".footer-actions >> text=Rules");
  await page.evaluate(() => document.querySelector(".rules").scrollIntoView());
  await shot("07-rules");

  // Statistics and Theory keep the game (320 px shows "Stats").
  await page.click(".site-navigation a[href*='view=stats']");
  await page.waitForSelector("[data-testid=statistics]", { timeout: 30000 });
  await shot("08-statistics");
  await reviewStatistics(page, viewport, shot);
  await page.click(".site-navigation a[href*='view=theory']");
  await page.waitForSelector(".theory");
  await shot("09-theory");
  await page.evaluate(() => window.scrollTo(0, document.scrollingElement.scrollHeight));
  await page.screenshot({ path: `${out}/${viewport.name}-10-theory-end.png` });
  await page.click(".site-navigation >> text=Play");
  if ((await page.textContent("[data-total]")) === null) fail(`${viewport.name}: game lost when switching views`);
  if (await page.isVisible(".final")) fail(`${viewport.name}: Back position lost when switching views`);

  // Orientation change on the same page.
  await page.setViewportSize({ width: viewport.height, height: viewport.width });
  await shot("11-rotated");
  if (errors.length) fail(`${viewport.name}: console errors: ${errors.join(" | ")}`);
  await context.close();
}

/**
 * With motion: the roll animation (frames held with the scene's freezeAt), the
 * 3D dice after every roll of a game played following Best move, held dice,
 * a skipped roll, and the celebrations that come up.
 */
async function reviewMotion(viewport) {
  const context = await browser.newContext({
    viewport: { width: viewport.width, height: viewport.height },
    deviceScaleFactor: 2,
    isMobile: viewport.width < 700,
    hasTouch: true,
    reducedMotion: "no-preference",
  });
  // The first-visit introduction is checked by hand; these reviews start past it.
  await context.addInitScript(() => localStorage.setItem("yahtzee-intro-seen", "1"));
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const cdp = await context.newCDPSession(page);
  await cdp.send("Emulation.setSafeAreaInsetsOverride", { insets: viewport.insets });
  const shot = (state) => page.screenshot({ path: `${out}/${viewport.name}-motion-${state}.png` });
  const dice = () => page.$$eval("[data-die]", (els) => els.map((e) => e.dataset.value).join(""));
  const freeze = (t) => page.evaluate((t) => document.querySelector(".dice-canvas").diceScene.freezeAt(t), t);
  await page.goto(`${base}?seed=777`);
  await page.evaluate(() => localStorage.clear());
  await page.goto(`${base}?seed=777`);
  await page.waitForSelector(".dice-canvas", { timeout: 10000 });
  await shot("01-empty-tray");
  // Mid-roll frames of the first throw.
  await freeze(0.05);
  await page.click("[data-roll]");
  for (const t of [0.18, 0.32, 0.5]) {
    await freeze(t);
    await page.waitForTimeout(120);
    await shot(`02-throw-${Math.round(t * 1000)}ms`);
  }
  await freeze(null);
  await settled(page);
  if ((await faceUp(page)) !== (await dice())) fail(`${viewport.name} motion: 3D dice differ after the throw`);
  // Hold two dice; then a reroll, frozen mid-air, then skipped with a tap.
  await page.click('[data-die="1"]');
  await page.click('[data-die="4"]');
  await settled(page);
  await shot("03-held");
  await freeze(0.2);
  await page.click("[data-roll]");
  await page.waitForTimeout(120);
  await shot("04-reroll-mid-air");
  await freeze(null);
  await page.click("[data-skip-roll]", { timeout: 2000 }).catch(() => {});
  await settled(page);
  if ((await faceUp(page)) !== (await dice())) fail(`${viewport.name} motion: 3D dice differ after a skipped reroll`);
  // Thirty steps following Best move: every roll must land on the engine's dice.
  let rolls = 0;
  for (let i = 0; i < 30 && !(await page.isVisible(".final")); i++) {
    await settled(page);
    await followBest(page);
    const values = await dice();
    if (!/^[1-6]{6}$/.test(values)) continue;
    await settled(page);
    rolls++;
    const shown = await faceUp(page);
    if (shown !== values) fail(`${viewport.name} motion: after best move ${i} the 3D dice show ${shown}, engine ${values}`);
  }
  // Seed 596 opens with 4 4 4 4 4 4: Maxi Yatzy, celebrated.
  await page.goto(`${base}?seed=596`);
  await page.evaluate(() => localStorage.clear());
  await page.goto(`${base}?seed=596`);
  await page.waitForSelector(".dice-canvas", { timeout: 10000 });
  await page.click("[data-roll]");
  await settled(page);
  await page.evaluate(() => document.querySelector('[data-box="maxiYatzy"]').scrollIntoView({ block: "center" }));
  await page.click('[data-box="maxiYatzy"]');
  const kind = await page.waitForSelector("[data-celebration]", { timeout: 3000 }).then((e) => e.getAttribute("data-celebration")).catch(() => null);
  if (kind !== "maxiYatzy") fail(`${viewport.name} motion: Maxi Yatzy not celebrated (${kind})`);
  await page.waitForTimeout(450);
  await shot("05-celebration");
  await page.mouse.click(5, viewport.height / 2);
  await page.waitForSelector("[data-celebration]", { state: "detached", timeout: 1500 }).catch(() => fail(`${viewport.name} motion: a tap did not end the celebration`));
  notes.push(`${viewport.name} motion: 3D dice matched the engine after ${rolls} rolls; Maxi Yatzy celebrated`);
  if (errors.length) fail(`${viewport.name} motion: page errors: ${errors.join(" | ")}`);
  await context.close();
}

for (const viewport of viewports) await review(viewport);
await reviewMotion(viewports[0]);
await browser.close();
console.log(notes.join("\n"));
if (problems.length) {
  console.log(`\n${problems.length} problem(s):\n${problems.join("\n")}`);
  process.exit(1);
}
console.log("\nNo problems found.");
