import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readdirSync, statSync, existsSync } from 'node:fs'
import {
  TRACKER_URL,
  TRACKING_EXCLUSIONS,
  injectTracker,
  isExcluded,
  trackerOf,
  trackerProblem,
  trackerSnippet,
} from '../../scripts/demo-tracker.mjs'

const page = '<!doctype html>\n<html lang="en">\n  <head>\n    <title>Demo</title>\n  </head>\n  <body><div id="app"></div></body>\n</html>\n'
const on = { demo: 'world-statistics', enabled: true }

// The snippet runs on pages it knows nothing about; run it against a fake
// window to see what it leaves behind.
function run(snippet: string, readyState = 'loading') {
  const scripts: { src?: string, async?: boolean, onerror?: () => void }[] = []
  const listeners: Record<string, () => void> = {}
  const timers: { fn: () => void, ms: number }[] = []
  const w: Record<string, any> = { addEventListener: (type: string, fn: () => void) => { listeners[type] = fn } }
  const d = { readyState, createElement: () => ({}), head: { appendChild: (s: object) => { scripts.push(s) } } }
  const code = snippet.replace(/^<script[^>]*>/, '').replace(/<\/script>$/, '')
  new Function('window', 'document', 'setTimeout', code)(w, d, (fn: () => void, ms: number) => { timers.push({ fn, ms }) })
  return { w, scripts, listeners, timers }
}

test('the snippet goes at the end of the head and names the demo', () => {
  const html = injectTracker(page, on)
  assert.equal(trackerOf(html), 'world-statistics')
  assert.ok(html.includes(`${trackerSnippet(on)}</head>`))
  assert.ok(trackerSnippet(on).startsWith('<script data-site-tracker="world-statistics" data-tracking="on">'))
  assert.equal(html.replace(/<script data-site-tracker[^]*?<\/script>/, ''), page, 'nothing else in the page changes')
})

test('injecting twice changes nothing, and a page cannot carry another demo\'s tracker', () => {
  const once = injectTracker(page, on)
  assert.equal(injectTracker(once, on), once)
  assert.throws(() => injectTracker(once, { demo: 'ising', enabled: true }), /already carries the tracker of "world-statistics"/)
})

test('a page without a head still gets the snippet, and a fragment is an error', () => {
  assert.match(injectTracker('<html><body class="x"><p>Hi</p></body></html>', on), /<body class="x"><script data-site-tracker="world-statistics"/)
  assert.match(injectTracker('<HTML lang="en"><p>Hi</p>', on), /<HTML lang="en"><script data-site-tracker="world-statistics"/)
  assert.match(injectTracker('<html><HEAD><title>x</title></HEAD ></html>', on), /<\/script><\/HEAD >/)
  assert.throws(() => injectTracker('<p>just a fragment</p>', on), /no <head>, <body> or <html>/)
})

test('a demo name that could break out of the script is refused', () => {
  for (const demo of ['', 'Has Space', '"><script>', 'a"b', '../x']) {
    assert.throws(() => trackerSnippet({ demo, enabled: true }), /cannot be used by the tracker/, demo)
  }
})

test('before the tracker loads, calls are queued (up to 50) and the page is not delayed', () => {
  const { w, scripts, listeners, timers } = run(trackerSnippet(on))
  assert.equal(scripts.length, 0, 'nothing is loaded while the page is loading')
  assert.equal(w.siteTrack.demo, 'world-statistics')
  for (let i = 0; i < 60; i++) w.siteTrack('Language Selected', { language: 'nb' })
  assert.equal(w.siteTrack.q.length, 50)
  assert.deepEqual(w.siteTrack.q[0], ['Language Selected', { language: 'nb' }])
  assert.equal(typeof w.siteTrack.t0, 'number', 'when the page was opened')

  // After the load event the tracker is fetched when the browser is idle ...
  w.requestIdleCallback = (fn: () => void) => fn()
  listeners.load!()
  assert.deepEqual(scripts.map((s) => [s.src, s.async]), [[TRACKER_URL, true]])
  // ... and the five-second fallback does not load it a second time.
  assert.deepEqual(timers.map((t) => t.ms), [5000])
  timers[0]!.fn()
  assert.equal(scripts.length, 1)
})

test('a page that has already loaded, in a browser without requestIdleCallback, still loads the tracker', () => {
  const { scripts, timers } = run(trackerSnippet(on), 'complete')
  assert.deepEqual(timers.map((t) => t.ms), [1])
  timers[0]!.fn()
  assert.equal(scripts.length, 1)
})

test('if the tracker cannot be loaded, siteTrack keeps working and does nothing', () => {
  const { w, scripts, timers } = run(trackerSnippet(on))
  timers[0]!.fn()
  scripts[0]!.onerror!()
  assert.equal(w.siteTrack('Language Selected', { language: 'nb' }), undefined)
  assert.equal(w.siteTrack.q, undefined)
})

test('without a token the snippet requests nothing and siteTrack does nothing', () => {
  const snippet = trackerSnippet({ demo: 'world-statistics', enabled: false })
  assert.match(snippet, /^<script data-site-tracker="world-statistics" data-tracking="off">/)
  assert.doesNotMatch(snippet, /site-tracker\.js|createElement/)
  const { w, scripts, timers } = run(snippet)
  assert.equal(w.siteTrack('Language Selected'), undefined)
  assert.deepEqual([scripts.length, timers.length], [0, 0])
  assert.equal(trackerOf(injectTracker(page, { demo: 'world-statistics', enabled: false })), 'world-statistics')
})

test('a packaged page is checked against the rule: tracked unless its demo is excluded', () => {
  assert.equal(trackerProblem(injectTracker(page, on), 'world-statistics'), null)
  assert.equal(trackerProblem(page, 'world-statistics'), 'has no tracker')
  assert.equal(trackerProblem(injectTracker(page, on), 'ising'), 'carries the tracker of "world-statistics"')
  assert.equal(trackerProblem(page, 'broadside'), null)
  assert.match(trackerProblem(injectTracker(page, { demo: 'broadside', enabled: true }), 'broadside')!, /is excluded from tracking but carries/)
})

// The exclusion list is an exception to "every sub app, without exception, must
// have tracking". Growing it is the owner's decision, not a side effect of a PR:
// this test has to be edited, visibly, in the same change.
test('only Broadside is excluded from tracking, with a written reason', () => {
  assert.deepEqual(Object.keys(TRACKING_EXCLUSIONS), ['broadside'])
  assert.match(TRACKING_EXCLUSIONS.broadside, /privacy policy/)
  assert.match(TRACKING_EXCLUSIONS.broadside, /owner confirmed \(2026-12-07\) that the pirate games stay untracked/)
  assert.equal(isExcluded('broadside'), true)
  assert.equal(isExcluded('world-statistics'), false)
  assert.equal(isExcluded('toString'), false)
})

test('every exclusion names a demo that exists, and no demo is called like the tracker file', () => {
  const demos = new URL('../../demos/', import.meta.url)
  const names = readdirSync(demos).filter((name) => statSync(new URL(name, demos)).isDirectory())
  for (const name of Object.keys(TRACKING_EXCLUSIONS)) assert.ok(names.includes(name), `${name} is excluded but is not a demo`)
  for (const name of names) {
    if (!existsSync(new URL(`${name}/package.json`, demos))) continue
    assert.doesNotThrow(() => trackerSnippet({ demo: name, enabled: true }), `demos/${name}`)
  }
})
