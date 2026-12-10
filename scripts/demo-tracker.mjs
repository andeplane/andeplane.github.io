/**
 * The tracker every demo gets when it is packaged (see build-demos.mjs).
 *
 * The owner's rule is that every sub app is tracked, without exception. So tracking is
 * not something a demo opts into: this module adds a small inline script to every HTML
 * page a demo ships, and that script loads the shared tracker (src/demo-tracker/) once
 * the page has finished loading. A demo needs no code for the automatic events, and can
 * send its own with `window.siteTrack?.(name, properties)`.
 *
 * Everything here is pure (strings in, strings out) so it can be tested without a build.
 */

/** The shared tracker bundle, staged next to the demos and served from /demos/. */
export const TRACKER_FILE = 'site-tracker.js';
export const TRACKER_URL = `/demos/${TRACKER_FILE}`;

/**
 * Demos that are deliberately NOT tracked, with the reason.
 *
 * An entry here is an exception to the owner's standing rule ("every sub app, without
 * exception, must have tracking"), so adding, keeping or removing one needs the owner's
 * explicit decision. Removing a line is all it takes to start tracking that demo, which
 * is why it must not be done without him.
 */
export const TRACKING_EXCLUSIONS = {
  broadside:
    'Children\'s games (Broadside, Captain Calculus, Captain Reader), also packaged as apps. ' +
    'Their published privacy policy (demos/broadside/public/privacy.html, src/ui/privacy.ts) ' +
    'says there are no analytics services or trackers and that nothing is collected. ' +
    'Tracking them would make that policy false. The owner confirmed (2026-12-07) that the ' +
    'pirate games stay untracked.',
};

/** Attribute that marks the inline script, holding the demo's name. */
export const TRACKER_MARKER = 'data-site-tracker';

const DEMO_NAME = /^[a-z0-9][a-z0-9-]*$/;

export function isExcluded(demo) {
  return Object.hasOwn(TRACKING_EXCLUSIONS, demo);
}

/**
 * The inline script for one demo.
 *
 * Enabled: notes when the page was opened, defines `window.siteTrack` as a queue (at
 * most 50 calls are kept), then
 * loads the tracker with an async script once the page has loaded and the browser is
 * idle, or after five seconds at the latest, so it can never delay the first render. If
 * the tracker cannot be loaded, `siteTrack` becomes a function that does nothing.
 *
 * Disabled (no Mixpanel token in this build): `siteTrack` does nothing and no file is
 * requested.
 */
export function trackerSnippet({ demo, enabled }) {
  if (!DEMO_NAME.test(demo)) throw new Error(`demo name "${demo}" cannot be used by the tracker`);
  if (!enabled) {
    return `<script ${TRACKER_MARKER}="${demo}" data-tracking="off">window.siteTrack=function(){};</script>`;
  }
  const code =
    '(function(w,d){try{' +
    'var q=[],t=function(n,p){q.length<50&&q.push([n,p])},done=0,' +
    'go=function(){if(done)return;done=1;try{var s=d.createElement("script");s.async=true;' +
    `s.src=${JSON.stringify(TRACKER_URL)};` +
    's.onerror=function(){w.siteTrack=function(){}};' +
    '(d.head||d.documentElement).appendChild(s)}catch(e){}},' +
    'idle=function(){w.requestIdleCallback?w.requestIdleCallback(go,{timeout:2000}):setTimeout(go,1)};' +
    `t.q=q;t.demo=${JSON.stringify(demo)};t.t0=Date.now();w.siteTrack=t;` +
    'if(d.readyState==="complete")idle();else{w.addEventListener("load",idle);setTimeout(go,5000)}' +
    '}catch(e){}})(window,document);';
  return `<script ${TRACKER_MARKER}="${demo}" data-tracking="on">${code}</script>`;
}

/** The demo named by the tracker snippet in a page, or null when the page has none. */
export function trackerOf(html) {
  const match = new RegExp(`<script ${TRACKER_MARKER}="([^"]*)"`).exec(html);
  return match ? match[1] : null;
}

/**
 * Add the tracker snippet to one HTML page. It goes at the end of <head>, or failing
 * that at the start of <body> or right after <html>. A page with none of those is not a
 * page we know how to track, and that is an error rather than a silent gap. A page that
 * already has the snippet is returned unchanged.
 */
export function injectTracker(html, { demo, enabled }) {
  const existing = trackerOf(html);
  if (existing !== null) {
    if (existing !== demo) throw new Error(`page already carries the tracker of "${existing}", not "${demo}"`);
    return html;
  }
  const snippet = trackerSnippet({ demo, enabled });
  // A function as the replacement, so `$` in the snippet is not read as a pattern.
  const headEnd = /<\/head\s*>/i;
  if (headEnd.test(html)) return html.replace(headEnd, (tag) => `${snippet}${tag}`);
  for (const open of [/<body\b[^>]*>/i, /<html\b[^>]*>/i]) {
    if (open.test(html)) return html.replace(open, (tag) => `${tag}${snippet}`);
  }
  throw new Error('no <head>, <body> or <html> to add the tracker to');
}

/**
 * Check one packaged page against the rule. Returns null when it is as it should be,
 * otherwise what is wrong with it.
 */
export function trackerProblem(html, demo) {
  const found = trackerOf(html);
  if (isExcluded(demo)) return found === null ? null : `is excluded from tracking but carries the tracker of "${found}"`;
  if (found === null) return 'has no tracker';
  if (found !== demo) return `carries the tracker of "${found}"`;
  return null;
}
