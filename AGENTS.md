# Start from the latest maintained source

Before changing code, identify the owning GitHub repository and maintained source path from Git remotes and project documentation. Fetch the remote default branch and inspect local status, branch divergence, and active PRs. Start new work from the latest remote default branch, or explicitly account for an active feature branch needed by the task. Never reset, overwrite, or silently fold in another task's uncommitted work.

For Broadside and Captain Calculus, the maintained source is `demos/broadside/` in `andeplane/andeplane.github.io`. The standalone `/Users/anderhaf/projects/personal/games/broadside` checkout is an older prototype, not the release source. Port intended changes onto the latest maintained source before validation, commits, or PRs; do not replace current gameplay with prototype files. Verify the final PR diff and packaged build against that source.

# Share pirate-game menus and controls

Broadside, Captain Calculus, and Captain Reader share their menu layouts, navigation buttons, and visual states. Use shared components and styles in `demos/broadside/src/ui/` for the same menu role, including chart headers, Back, map controls, results, and treasure scene overlays. Fix common behavior once at the shared source. Game entry points supply their own content, translations, data, and action callbacks through the shared component.

Review representative screens in all three games when changing shared menu code. Check action placement and safe areas as well as game-specific destinations and behavior.

# Every sub app: tracking, a way back, other projects, credit

The owner's standing rule, in his words: "Remember on all such pages, have a link to 'see my other projects' or similar, and ofc metrics in our database / mixpanel. Every sub app, without exception, must have tracking. And links to main page so people can discover more. And credits to me ofc."

A sub app is any self-contained page served from this site outside the homepage app, above all the demos in `demos/<name>/` (served at `/demos/<name>/`). The owner is Anders Hafreager. Every sub app must have all four:

1. **Tracking.** Demos get it without doing anything: `scripts/build-demos.mjs` adds the site tracker to every HTML page a demo ships (`scripts/demo-tracker.mjs`) and bundles `src/demo-tracker/tracker.ts` to `/demos/site-tracker.js`. It uses the homepage's Mixpanel project and settings (`src/lib/mixpanel-options.ts`), so a visitor keeps one identity across the homepage and the demos, and it sends nothing without `VITE_MIXPANEL_TOKEN` or in local development. Every demo then sends `Demo.Page Viewed`, `Demo.First Interaction`, `Demo.Page Left`, `Demo.Site Link Clicked` and `Demo.Outbound Link Clicked`, each with a `demo` property (the folder name). What is sent is decided in `src/lib/demo-analytics.ts`, which is pure and held to the coverage gate of `npm run test:analytics`. Do not add a second analytics library or a tracker of its own to a demo.
2. **A visible link back to the main page** (`/`), such as "← Anders Hafreager" at the top.
3. **A "See my other projects" link** to `/projects`, placed where a visitor who has finished with the demo will see it.
4. **A credit to Anders Hafreager** on the page itself ("Made by Anders Hafreager"), not only in a meta tag or a comment.

`demos/world-statistics/` is the reference for all four.

Scope, as the owner decided it on 2026-12-07 ("Those games we can have just not pirate games and fuse games"; and earlier, "The fuse games need to NOT have this"). The rule applies to every sub app under `demos/`, the other games included (such as Flow Defence, La Belle Lucie, Sunken, Three Lefts and Verdant, and any game added later). Two groups are excluded from all of it, tracking, the links and the credit alike:

- **The pirate games**: `demos/broadside/` (Broadside, Captain Calculus, Captain Reader). No tracker, no link to the main site, no credit line, and no change to their privacy policy.
- **The Fuse games**: Fuse Riders, Fuse Axe, Fuse Bombers, Fuse Choppers, Fuse Craft, Fuse Freight and Fusetown. They are not in this repository. They are built and published from `andeplane/fuse-riders` at `/fuse-riders/` (Fusetown at `/fuse-riders/fuse-lane/`); this repository holds only their project entries (`src/content/projects/fuse-*.ts`, `fusetown.ts`) and preview pictures, so nothing here adds a tracker or checks a link in them.

This is a permanent decision, not a backlog. Never add tracking, a link to the main site or a credit to a pirate game or a Fuse game, here or in `andeplane/fuse-riders`, without the owner's explicit say.

Custom events. Report what is specific to a demo with `window.siteTrack?.('Language Selected', { language: 'nb' })`. Always call it with `?.`; it never throws, queues calls made before the tracker has loaded, and does nothing when tracking is off. The event arrives as `Demo.Language Selected` with `demo` and `path` added. Names are short "Object Verbed" in title case; properties are snake_case with coarse, non-personal values (ids, codes, option names). Never send what a visitor typed, names, addresses or other free text. The rules and limits are in `src/demo-tracker/site-track.d.ts`; copy that file into the demo's `src/` for the types (a test keeps copies identical), and keep the demo's events in one typed place, as `demos/world-statistics/src/ui/usage.ts` does.

Exclusions. `TRACKING_EXCLUSIONS` in `scripts/demo-tracker.mjs` lists the demos that are not tracked, each with its reason. It contains only `broadside`, whose published privacy policy says the games have no analytics and collect nothing; the owner confirmed on 2026-12-07 that the pirate games stay untracked. `OWNER_EXEMPT` in `tests/demos/site-rules.test.ts` lists the demos excused from the home link, the projects link and the credit; it too contains only `broadside`. An exclusion is an exception to "without exception": never add, keep or remove one without the owner's explicit decision, and never work around either list in a demo's own code.

Honesty. What a page says about privacy must match what it sends. Before shipping a sub app, and whenever tracking changes, re-read its on-page text, README and project description for claims such as "nothing is sent anywhere" or "no tracking", and make them true. A tracked page says plainly, near its credits, that it records anonymous usage statistics with Mixpanel and what they cover (see "Usage statistics" under "Data and credits" in World Statistics). If a page promises no tracking, as Broadside's privacy policy does, it must stay untracked until the owner decides otherwise and the promise is changed first.

Enforcement. `npm run test:demos` checks the injection, the exclusion list and, from each demo's source, the home link, the projects link and the credit (`tests/demos/site-rules.test.ts`). Every demo must have all three unless it is in `OWNER_EXEMPT`; there is no list of demos that have yet to catch up, and tests pin both `OWNER_EXEMPT` and `TRACKING_EXCLUSIONS` to `broadside` and check that the pirate games still have no link to `/` or `/projects`. `npm run build` runs `npm run test:demo-pages` on the packaged output and fails if any page of a demo that is not excluded lacks the tracker. A new demo must pass both without being added to any list. The checks read source text; whether the links are visible and well placed is part of the design review below.

Renamed demos. A demo's address is its folder name, and links to it are out in the world. When a demo is renamed, add the old name to `DEMO_REDIRECTS` in `scripts/demo-redirects.mjs`: `build-demos.mjs` then writes a forwarding page to `/demos/<old name>/` that keeps the query, so shared links still open the same view (`/demos/language-map/?lang=nb` leads to `/demos/world-statistics/?stat=language-similarity&lang=nb`). A forwarding address is not a sub app: it has no interface and nobody stays on it, so it carries no tracker and needs no design; the demo it leads to is tracked and sees the old address as the page its visitor came from. `npm run test:demos` checks that an old name is not also a demo folder and leads to one, and the packaged check that the old address holds exactly the generated page. A project page of the site that moved is listed in `PROJECT_REDIRECTS` (`src/content/redirects.ts`) in the same way.

Not covered automatically: pages served from this site that are not built from `demos/` (for example `public/snakerace/`, `public/snabbit/`, `/explore-titanic/`, and other repositories published under the same domain). The rule applies to them too, except the Fuse games (see Scope); they need the tracker and the links added by hand, so raise it with the owner when touching them.

# Mandatory design review

For every UI change, carefully review the complete affected experience before delivery. A passing build, test suite, or one attractive menu screenshot is not a completed design review.

- Inventory all screens and interaction states touched by the change, including live gameplay, navigation, overlays, dialogs, loading, errors, rewards, and empty or large saved-data states. Review shared changes in both Broadside and Captain Calculus.
- Inspect the running UI at normal phone portrait, narrow 320px portrait, and short landscape sizes. Include real or simulated top, bottom, left, and right phone safe areas and check orientation changes.
- Check for overlapping text and controls, clipping, overflow, hidden interception layers, and buttons outside the viewport. Reserve layout space for Back, titles, status, and actions; do not stack unrelated absolute-positioned elements in the same space.
- Keep ordinary text at least 4.5:1 contrast, large text at least 3:1, and touch controls at least 44 by 44 CSS pixels. Check actual foreground/background combinations, including inherited styles on gold or parchment buttons and panels.
- Test navigation and interaction, not just appearance: correct Back destination, usable close action, outside-tap and Escape dismissal for dialogs, focus handling, scroll/pan gestures, and disabled/loading states that accurately explain readiness.
- Inspect first-person controls against the rendered camera: right means screen-right, up means look-up, and forward/strafe movement matches the current view. Check every scene coordinate system.
- Save representative screenshots and record the screen/state/viewport checks actually performed. Explicitly identify any unverified states; never label untested UI, touch feel, or physical-device behavior as verified.
- After integration, verify the final source and packaged build correspond to the reviewed UI. Installation success alone does not establish visual or gameplay correctness on the device.

Fix concrete design failures found in review before delivering the affected change. If a required review surface is unavailable, report that limitation rather than silently treating source inspection or unit tests as visual proof.
