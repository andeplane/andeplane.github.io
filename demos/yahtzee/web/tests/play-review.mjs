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
// under 4.5:1 (3:1 large), a missing summary or statistics. It also checks
// that a link (another ?seed=, a shared game) never replaces an unfinished
// game without asking (Escape, a tap outside and "Keep my game" keep it),
// that a game is clean only without Back (a Back makes it not clean), and,
// with the hint data blocked, that mistake alerts say they are rough
// estimates and the game's loss is marked incomplete. Best move only
// highlights (games are finished by following it), its highlight must sit
// inside the visible part of the page, clear of the bottom bar and the
// table, and using it keeps a game out of the clean ones. With APP=1 it also
// blocks every request that is not to the preview server and fails on any
// such request, on hints that are not from the bundled table, on the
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
    ...document.querySelectorAll(".play-page button, .play-page select, .site-navigation a, .home-link, .site-credit a"),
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
  const scope = [...document.querySelectorAll(".mistake-alert, .game-summary, .personal-stats, .top-bar, .replace-dialog, .site-credit-block, .play-footer, .game, [data-suggested], .play-actions")];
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
  // The question before a link replaces a game: inside the viewport and the safe areas.
  const dialog = document.querySelector(".replace-dialog[open]");
  if (dialog) {
    const r = dialog.getBoundingClientRect();
    if (r.left < insets.left - 0.5 || r.right > innerWidth - insets.right + 0.5 || r.top < insets.top - 0.5 || r.bottom > innerHeight - insets.bottom + 0.5)
      issues.push("dialog outside the viewport or the safe areas");
  }
  // Best move's box: inside the viewport, below the table where they share a column, above the bar and any alert.
  const suggested = document.querySelector("[data-suggested]");
  if (suggested && visible(suggested)) {
    const r = suggested.getBoundingClientRect();
    const bar = document.querySelector(".play-actions");
    const bottom = bar && getComputedStyle(bar).position === "fixed" ? bar.getBoundingClientRect().top : innerHeight;
    const table = document.querySelector(".play-page .game").getBoundingClientRect();
    const sameColumn = table.right > r.left && table.left < r.right;
    if (r.bottom > bottom + 0.5) issues.push(`best box under the bottom bar (${Math.round(r.bottom)} > ${Math.round(bottom)})`);
    if (sameColumn && r.top < table.bottom - 0.5 && r.bottom > table.top) issues.push("best box under the table");
    if (r.top < 0) issues.push("best box above the viewport");
    const alertBox = document.querySelector(".mistake-alert")?.getBoundingClientRect();
    if (alertBox && r.bottom > alertBox.top && r.top < alertBox.bottom) issues.push("best box under the mistake alert");
  }
  return issues;
}

/**
 * One step of following Best move: press it, read its highlight, and make
 * that move as the player would. Returns the kind of move.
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

/** A browser context at a phone size with its safe areas, recording page errors. */
async function open(viewport, errors) {
  const context = await browser.newContext({
    viewport: { width: viewport.width, height: viewport.height },
    deviceScaleFactor: 2,
    isMobile: viewport.width < 700,
    hasTouch: true,
    reducedMotion: "reduce",
  });
  if (app)
    await context.route("**/*", (route) => {
      const url = new URL(route.request().url());
      if (url.origin === new URL(base).origin || url.protocol === "data:" || url.protocol === "blob:") return route.continue();
      errors.push(`request outside the app: ${url.href}`);
      return route.abort();
    });
  await context.addInitScript(() => {
    window.__opened = [];
    window.open = (url) => (window.__opened.push(String(url)), null);
    // The usage events the page sends, recorded instead of sent.
    window.__events = [];
    window.siteTrack = (event, properties) => window.__events.push([event, properties]);
  });
  // The first-visit introduction is checked by hand; these reviews start past it.
  await context.addInitScript(() => localStorage.setItem("yahtzee-intro-seen", "1"));
  const page = await context.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && !/Failed to load resource/.test(m.text()) && errors.push(m.text()));
  const cdp = await context.newCDPSession(page);
  await cdp.send("Emulation.setSafeAreaInsetsOverride", { insets: viewport.insets });
  return { context, page };
}

/** Opens the game options (⋯) on phones; on wide screens they are always shown. */
async function options(page) {
  if ((await page.isVisible(".menu-button")) && (await page.getAttribute(".menu-button", "aria-expanded")) !== "true")
    await page.click(".menu-button");
}
async function closeOptions(page) {
  if ((await page.getAttribute(".menu-button", "aria-expanded")) === "true") await page.keyboard.press("Escape");
}
async function setAlerts(page, level) {
  await options(page);
  await page.selectOption("[aria-label='Mistake alerts']", level);
  await closeOptions(page);
}
const footer = (page) => page.evaluate(() => document.querySelector(".play-footer span")?.textContent ?? "");

/** Links never replace an unfinished game without asking. */
async function reviewIncoming(viewport) {
  const errors = [];
  const { context, page } = await open(viewport, errors);
  const shot = async (state) => {
    await page.screenshot({ path: `${out}/${prefix}${viewport.name}-${state}.png` });
    for (const issue of new Set(await page.evaluate(audit, viewport.insets))) fail(`${viewport.name} ${state}: ${issue}`);
    notes.push(`${viewport.name} ${state}: checked`);
  };
  const dialogShown = () => page.waitForSelector(".replace-dialog[open]", { timeout: 15000 }).then(() => true, () => false);
  const kept = async (how) => {
    if (await page.isVisible(".replace-dialog")) fail(`${viewport.name}: ${how} did not close the dialog`);
    const where = await footer(page);
    if (!/Game 12345 · Step 1$/.test(where)) fail(`${viewport.name}: ${how} did not keep the game (${where})`);
    if (new URL(page.url()).searchParams.get("seed") !== "12345") fail(`${viewport.name}: ${how} left the link's seed in the address`);
  };
  await page.goto(`${base}?seed=12345`);
  await page.evaluate(() => localStorage.clear());
  await page.goto(`${base}?seed=12345`);
  await page.waitForSelector("[data-roll]");
  await page.click("[data-roll]");
  await page.waitForFunction(() => /Step 1$/.test(document.querySelector(".play-footer span")?.textContent ?? ""));

  // Another seed ("Play these dice", a copied address): asked, and Escape keeps the game.
  await page.goto(`${base}?seed=777`);
  if (!(await dialogShown())) fail(`${viewport.name}: no question before another seed replaces an unfinished game`);
  else {
    if ((await page.getAttribute(".replace-dialog", "data-replace-dialog")) !== "seed") fail(`${viewport.name}: dialog kind`);
    if (!(await page.evaluate(() => document.activeElement?.hasAttribute("data-keep-game")))) fail(`${viewport.name}: focus not on Keep my game`);
    if (!/turn 1 of 20/.test(await page.textContent(".replace-dialog"))) fail(`${viewport.name}: dialog does not describe the game`);
    await shot("07-dialog-seed");
    await page.keyboard.press("Escape");
    await kept("Escape");
  }
  // A tap outside keeps it.
  await page.goto(`${base}?seed=777`);
  if (await dialogShown()) {
    await page.mouse.click(Math.max(4, viewport.insets.left + 4), Math.max(4, viewport.insets.top + 4));
    await kept("A tap outside");
  } else fail(`${viewport.name}: no question the second time`);
  // Keep my game keeps it; Start new game starts the linked seed.
  await page.goto(`${base}?seed=777`);
  if (await dialogShown()) {
    await page.click("[data-keep-game]");
    await kept("Keep my game");
  }
  await page.goto(`${base}?seed=777`);
  if (await dialogShown()) {
    await page.click("[data-open-link]");
    if (!/Game 777 · Step 0$/.test(await footer(page))) fail(`${viewport.name}: Start new game did not start game 777 (${await footer(page)})`);
  }
  // A shared game from someone else: asked too; Open link opens it.
  await page.click("[data-roll]");
  const other = await open(viewport, errors);
  await other.context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: new URL(base).origin });
  await other.page.goto(`${base}?seed=4242`);
  await other.page.waitForSelector("[data-roll]");
  await other.page.click("[data-roll]");
  await options(other.page);
  await other.page.click(".share-button");
  await other.page.waitForSelector(".share-result", { timeout: 10000 }).catch(() => fail(`${viewport.name}: no share link`));
  // The app shares a link to the website: open the same fragment on the preview server instead.
  const shared =
    (await other.page.$eval(".share-result input", (e) => e.value).catch(() => null)) ??
    (await other.page.evaluate(() => navigator.clipboard.readText()).catch(() => ""));
  const link = shared && app ? `${base}?seed=4242${new URL(shared).hash}` : shared;
  await other.context.close();
  if (/#game=v1\./.test(link)) {
    await page.goto(link);
    if (!(await dialogShown())) fail(`${viewport.name}: no question before a shared game replaces an unfinished game`);
    else {
      if (!/Open the game from the link/.test(await page.textContent(".replace-dialog"))) fail(`${viewport.name}: shared dialog title`);
      await shot("08-dialog-shared");
      await page.click("[data-open-link]");
      await page.waitForFunction(() => /Game 4242/.test(document.querySelector(".play-footer span")?.textContent ?? ""), null, { timeout: 10000 })
        .catch(() => fail(`${viewport.name}: Open link did not open the shared game`));
      if (new URL(page.url()).hash) fail(`${viewport.name}: the shared game stays in the address`);
    }
  }
  if (errors.length) fail(`${viewport.name} links: ${errors.join(" | ")}`);
  await context.close();
}

/** Plays to the end by hand: roll, then the first open box (scored or struck). */
async function playByHand(page) {
  for (let turn = 0; turn < 20 && !(await page.isVisible(".final")); turn++) {
    await page.click("[data-roll]");
    await page.click(".box-row.open:not(:disabled)");
  }
}

/** Clean games: none of Best move, Learning, Back. */
async function reviewClean(viewport) {
  const errors = [];
  const { context, page } = await open(viewport, errors);
  await page.goto(`${base}?seed=9001`);
  await page.evaluate(() => localStorage.clear());
  await page.goto(`${base}?seed=9001`);
  await page.waitForSelector("[data-roll]");
  await setAlerts(page, "off");
  await playByHand(page);
  await page.waitForSelector(".game-summary");
  await page.waitForFunction(() => !/Reviewing/.test(document.querySelector(".game-summary")?.textContent ?? "Reviewing"), null, { timeout: 60000 });
  if (/not counted as clean/.test(await page.textContent(".game-summary"))) fail(`${viewport.name}: a game played straight is not clean`);
  // Learning turned on after the game, to look back at it, leaves it clean.
  await page.click(".mode-switch >> text=Learning");
  if (/not counted as clean/.test(await page.textContent(".game-summary"))) fail(`${viewport.name}: Learning after the game makes the summary say not clean`);
  await page.click(".mode-switch >> text=Play");
  // A second game with one Back (no new choice), and Learning turned on and
  // off again: not clean, and Game Finished says Learning was used.
  await page.click(".play-actions .primary");
  await page.click("[data-roll]");
  await page.click(".back-button");
  if (!/no longer counts as clean/.test(await page.textContent(".table-message"))) fail(`${viewport.name}: Back does not say the game is no longer clean`);
  await page.click(".mode-switch >> text=Learning");
  await page.click(".mode-switch >> text=Play");
  await playByHand(page);
  await page.waitForSelector(".game-summary");
  await page.waitForFunction(() => !/Reviewing/.test(document.querySelector(".game-summary")?.textContent ?? "Reviewing"), null, { timeout: 60000 });
  const summary = await page.textContent(".game-summary");
  if (!/not counted as clean: you used Back, History or Undo and Learning\./.test(summary)) fail(`${viewport.name}: summary after Back: "${summary}"`);
  const finished = await page.evaluate(() => window.__events.filter(([e]) => e === "Game Finished").map(([, p]) => p.learning));
  if (finished.join(",") !== "false,true") fail(`${viewport.name}: Game Finished learning ${finished.join(",")}, expected false,true`);
  await page.click(".summary-stats-button");
  const stats = await page.textContent("[data-personal-stats]");
  if (!/Games played2 \(1 clean\)/.test(stats)) fail(`${viewport.name}: stats after a clean game and a game with Back: "${stats.slice(0, 120)}"`);
  if (!/back/.test(await page.textContent(".last-games li:first-child .last-tags"))) fail(`${viewport.name}: last game not tagged back`);
  notes.push(`${viewport.name} clean games: a straight game clean, a game with one Back not`);
  if (errors.length) fail(`${viewport.name} clean: ${errors.join(" | ")}`);
  await context.close();
}

/** Without the hint data: rough alerts, and an incomplete loss. */
async function reviewRough(viewport) {
  const errors = [];
  const { context, page } = await open(viewport, errors);
  // Registered last, so it is asked first: every hint shard fails.
  await context.route("**/values/**", (route) => route.abort());
  const shot = async (state) => {
    await page.screenshot({ path: `${out}/${prefix}${viewport.name}-${state}.png` });
    for (const issue of new Set(await page.evaluate(audit, viewport.insets))) fail(`${viewport.name} ${state}: ${issue}`);
    notes.push(`${viewport.name} ${state}: checked`);
  };
  await page.goto(`${base}?seed=12345`);
  await page.evaluate(() => localStorage.clear());
  await page.goto(`${base}?seed=12345`);
  await page.waitForSelector("[data-roll]");
  await page.click("[data-roll]");
  await page.click('[data-box="maxiYatzy"]');
  if (!(await page.waitForSelector(".mistake-alert", { timeout: 20000 }).then(() => true, () => false))) fail(`${viewport.name}: no alert without hint data`);
  else {
    const text = await page.textContent(".mistake-alert");
    if ((await page.getAttribute(".mistake-alert", "data-rough")) !== "1") fail(`${viewport.name}: alert not marked rough`);
    if (/That cost/.test(text) || !/Rough estimate: maybe \d+\.\d points? lost/.test(text) || !/Hint data unavailable/.test(text))
      fail(`${viewport.name}: rough alert text "${text}"`);
    await shot("09-alert-rough");
    await page.click(".table-status", { position: { x: 4, y: 4 } });
  }
  await setAlerts(page, "off");
  for (let i = 0; i < 400 && !(await page.isVisible(".final")); i++) await followBest(page);
  await page.waitForSelector(".game-summary", { timeout: 20000 }).catch(() => fail(`${viewport.name}: no summary without hint data`));
  await page.waitForFunction(() => !/Reviewing/.test(document.querySelector(".game-summary")?.textContent ?? "Reviewing"), null, { timeout: 60000 }).catch(() => {});
  const summary = await page.textContent(".game-summary");
  if ((await page.getAttribute(".game-summary", "data-lost-incomplete")) !== "1" || !/≥ \d/.test(summary) || !/could not be measured/.test(summary))
    fail(`${viewport.name}: loss not marked incomplete: "${summary}"`);
  await page.evaluate(() => document.querySelector(".game-summary").scrollIntoView({ block: "center" }));
  await shot("10-summary-rough");
  await page.click(".summary-stats-button");
  const stats = await page.textContent("[data-personal-stats]");
  if (!/1 incomplete left out/.test(stats) || !/\+/.test(await page.textContent(".last-games li:first-child .last-lost")))
    fail(`${viewport.name}: stats do not mark the incomplete loss: "${stats.slice(0, 200)}"`);
  if (!/Points lost per game–/.test(stats)) fail(`${viewport.name}: an incomplete loss counted in points lost per game`);
  await page.evaluate(() => document.querySelector("[data-personal-stats]").scrollIntoView({ block: "start" }));
  await shot("11-stats-rough");
  if (errors.length) fail(`${viewport.name} rough: ${errors.join(" | ")}`);
  await context.close();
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
  // The first-visit introduction is checked by hand; these reviews start past it.
  await context.addInitScript(() => localStorage.setItem("yahtzee-intro-seen", "1"));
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

  const title = "Maxi Yahtzee";
  if ((await page.textContent("h1"))?.trim() !== title) fail(`${viewport.name}: title is not ${title}`);
  if (!(await page.isVisible(".mode-switch >> text=Play")) || (await page.getAttribute(".mode-switch button >> nth=0", "aria-pressed")) !== "true")
    fail(`${viewport.name}: Play is not the default mode`);
  if ((await page.inputValue("[aria-label='Mistake alerts']")) !== "mistakes") fail(`${viewport.name}: alert default is not Mistakes`);
  await shot("01-play");
  await options(page);
  await shot("01b-options");
  await closeOptions(page);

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
    if (!/That cost \d+\.\d points?/.test(text) || !/Best: /.test(text) || !/You struck Maxi Yahtzee/.test(text))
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
  await setAlerts(page, "everything");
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
    await page.click(".home-link");
    const opened = await page.evaluate(() => window.__opened);
    if (opened.join(" ") !== "https://andeplane.github.io/projects https://andeplane.github.io/")
      fail(`${viewport.name}: site links opened ${JSON.stringify(opened)}`);
    if (new URL(page.url()).origin !== new URL(base).origin) fail(`${viewport.name}: the app navigated away`);
    if ((await page.title()) !== "Beat Yahtzee") fail(`${viewport.name}: document title`);
    if (!(await page.evaluate(() => document.documentElement.classList.contains("in-app")))) fail(`${viewport.name}: no app shell`);
  } else if (!(await page.isVisible("text=Usage statistics"))) fail(`${viewport.name}: web page lost its usage note`);

  // Follow Best move to the end; the summary and the statistics. Best move
  // only highlights: the step, dice and holds stay as they were.
  await setAlerts(page, "off");
  const shown = new Set();
  for (let i = 0; i < 400 && !(await page.isVisible(".final")); i++) {
    const before = await page.evaluate(() => document.querySelector(".play-footer span").textContent + [...document.querySelectorAll("[data-die]")].map((e) => e.dataset.value + e.getAttribute("aria-pressed")).join(""));
    await page.click(".best-button");
    const line = await page.waitForSelector("[data-best-move]", { timeout: 20000 });
    const kind = await line.getAttribute("data-best-move");
    const after = await page.evaluate(() => document.querySelector(".play-footer span").textContent + [...document.querySelectorAll("[data-die]")].map((e) => e.dataset.value + e.getAttribute("aria-pressed")).join(""));
    if (after !== before) fail(`${viewport.name}: pressing Best move changed the game`);
    if (!shown.has(kind)) {
      shown.add(kind);
      await page.waitForTimeout(400); // the scroll to the box
      await shot(`03b-best-${kind}`);
    }
    await page.click(".best-button"); // hidden again, then followed as a player would
    if (await page.isVisible("[data-best-move]")) fail(`${viewport.name}: a second press did not hide Best move`);
    await followBest(page);
  }
  if (!(await page.isVisible(".final"))) fail(`${viewport.name}: game did not finish`);
  if (shown.size < 3) fail(`${viewport.name}: Best move highlights seen: ${[...shown].join(", ")}`);
  await page.waitForSelector(".game-summary", { timeout: 20000 }).catch(() => fail(`${viewport.name}: no game summary`));
  await page.waitForFunction(() => !/Reviewing/.test(document.querySelector(".game-summary")?.textContent ?? "Reviewing"), null, { timeout: 60000 })
    .catch(() => fail(`${viewport.name}: summary never finished reviewing`));
  const summary = await page.textContent(".game-summary");
  const final = await page.textContent("[data-total]");
  if (!summary.includes(`Final score${final}`)) fail(`${viewport.name}: summary score differs from ${final}`);
  if (!/Biggest mistake, turn 1: you struck Maxi Yahtzee/.test(summary)) fail(`${viewport.name}: biggest mistake "${summary}"`);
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
  await page.click(".footer-actions >> text=History");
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

for (const viewport of viewports) {
  await review(viewport);
  await reviewIncoming(viewport);
}
await reviewClean(viewports[1]);
await reviewRough(viewports[0]);
await browser.close();
console.log(notes.join("\n"));
if (problems.length) {
  console.log(`\n${problems.length} problem(s):\n${problems.join("\n")}`);
  process.exit(1);
}
console.log(`\nNo problems found${app ? " (app build, network blocked)" : ""}.`);
