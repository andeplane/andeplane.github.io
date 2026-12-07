import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  AUTOMATIC_EVENTS,
  MAX_CUSTOM_EVENTS_PER_PAGE,
  classifyDemoLink,
  classifyReferrer,
  createDemoAnalytics,
  customEvent,
  demoPagePath,
  homepageMatcher,
  type DemoEventProperties,
  type DemoPage,
  type DemoTracker,
} from '../../src/lib/demo-analytics.ts'

const origin = 'https://andeplane.github.io'
const pageUrl = `${origin}/demos/world-statistics/?lang=nb`
const demo = 'world-statistics'
const isHomepagePath = homepageMatcher(['projects', 'blog', 'about', 'interests'])

interface Sent { event: string, properties: DemoEventProperties, viaBeacon: boolean }

function recording(name = demo) {
  const sent: Sent[] = []
  const tracker: DemoTracker = { track: (event, properties, viaBeacon) => { sent.push({ event, properties, viaBeacon }) } }
  return { sent, analytics: createDemoAnalytics(tracker, { demo: name, isHomepagePath }) }
}

const page = (overrides: Partial<DemoPage> = {}): DemoPage => ({
  href: pageUrl,
  title: 'Norwegian — Language Similarity Map',
  referrer: `${origin}/projects/world-statistics`,
  navigation: 'navigate',
  embedded: false,
  ...overrides,
})

test('a demo page has one path, however its address is written', () => {
  assert.equal(demoPagePath('/demos/world-statistics/'), '/demos/world-statistics')
  assert.equal(demoPagePath('/demos/world-statistics/index.html'), '/demos/world-statistics')
  assert.equal(demoPagePath('/demos/broadside/math/'), '/demos/broadside/math')
  assert.equal(demoPagePath('/demos/broadside/privacy.html'), '/demos/broadside/privacy.html')
  assert.equal(demoPagePath('/index.html'), '/')
})

test('the homepage owns the root and the sections of its router', () => {
  for (const path of ['/', '/projects', '/projects/tube-sim/', '/blog/a-post', '/about']) assert.equal(isHomepagePath(path), true, path)
  for (const path of ['/demos/ising/', '/snakerace/', '/explore-titanic/index.html']) assert.equal(isHomepagePath(path), false, path)
})

test('the referrer says whether the visitor came from the homepage, a demo, this domain or elsewhere', () => {
  const from = (referrer: string) => classifyReferrer(referrer, pageUrl, demo, isHomepagePath)
  const none = { referrer_demo: null, referrer_path: null, referrer_host: null }
  assert.deepEqual(from(''), { referrer_kind: 'direct', ...none })
  assert.deepEqual(from('android-app://com.slack/'), { referrer_kind: 'direct', ...none })
  assert.deepEqual(from(`${origin}/`), { referrer_kind: 'homepage', ...none, referrer_path: '/' })
  assert.deepEqual(from(`${origin}/projects/world-statistics/?x=1`), { referrer_kind: 'homepage', ...none, referrer_path: '/projects/world-statistics' })
  assert.deepEqual(from(`${origin}/demos/ising/`), { referrer_kind: 'demo', ...none, referrer_demo: 'ising', referrer_path: '/demos/ising' })
  assert.deepEqual(from(`${origin}/demos/world-statistics/?lang=en`), { referrer_kind: 'same-demo', ...none, referrer_demo: 'world-statistics', referrer_path: '/demos/world-statistics' })
  assert.deepEqual(from(`${origin}/snakerace/`), { referrer_kind: 'site', ...none, referrer_path: '/snakerace' })
  // Another site: the host only, never the address or what was searched for.
  assert.deepEqual(from('https://www.google.com/search?q=secret'), { referrer_kind: 'external', ...none, referrer_host: 'www.google.com' })
})

test('links that leave the demo are told apart by where they go', () => {
  const to = (href: string) => classifyDemoLink(href, pageUrl, demo, isHomepagePath)
  assert.deepEqual(to('/'), { kind: 'site', url: `${origin}/`, destination: 'home', toDemo: null, toPath: '/' })
  assert.deepEqual(to('/#about'), { kind: 'site', url: `${origin}/#about`, destination: 'home', toDemo: null, toPath: '/' })
  // Old hash routes of the homepage lead where it redirects them.
  assert.deepEqual(to('/#/projects/flute-lab'), { kind: 'site', url: `${origin}/#/projects/flute-lab`, destination: 'homepage', toDemo: null, toPath: '/projects/flute-lab' })
  assert.deepEqual(to('/#/projects?tag=x'), { kind: 'site', url: `${origin}/#/projects?tag=x`, destination: 'projects', toDemo: null, toPath: '/projects' })
  assert.deepEqual(to('/projects'), { kind: 'site', url: `${origin}/projects`, destination: 'projects', toDemo: null, toPath: '/projects' })
  assert.deepEqual(to(`${origin}/projects/`), { kind: 'site', url: `${origin}/projects/`, destination: 'projects', toDemo: null, toPath: '/projects' })
  assert.deepEqual(to('/projects/calc-gpt'), { kind: 'site', url: `${origin}/projects/calc-gpt`, destination: 'homepage', toDemo: null, toPath: '/projects/calc-gpt' })
  assert.deepEqual(to('/demos/ising/'), { kind: 'site', url: `${origin}/demos/ising/`, destination: 'demo', toDemo: 'ising', toPath: '/demos/ising' })
  assert.deepEqual(to('../ising/index.html'), { kind: 'site', url: `${origin}/demos/ising/index.html`, destination: 'demo', toDemo: 'ising', toPath: '/demos/ising/index.html' })
  assert.deepEqual(to('/snakerace/'), { kind: 'site', url: `${origin}/snakerace/`, destination: 'site', toDemo: null, toPath: '/snakerace' })
  assert.deepEqual(to('https://github.com/andeplane'), { kind: 'outbound', url: 'https://github.com/andeplane', host: 'github.com' })
})

test('links inside the demo, files, mail links and garbage are not leaving clicks', () => {
  const to = (href: string) => classifyDemoLink(href, pageUrl, demo, isHomepagePath)
  for (const href of ['#about', '?lang=en', './', 'privacy.html', '/demos/world-statistics/og.png', '/projects/preview.png', '/demos/site-tracker.js', 'mailto:a@example.com', 'javascript:void(0)', 'http://[bad']) {
    assert.equal(to(href), null, href)
  }
})

test('the page view says which demo, which page and where the visitor came from', () => {
  const { analytics, sent } = recording()
  analytics.pageViewed(page(), 1000, true)
  assert.deepEqual(sent, [{
    event: 'Demo.Page Viewed',
    viaBeacon: false,
    properties: {
      demo: 'world-statistics',
      path: '/demos/world-statistics',
      query: '?lang=nb',
      title: 'Norwegian — Language Similarity Map',
      navigation: 'navigate',
      embedded: false,
      referrer_kind: 'homepage',
      referrer_demo: null,
      referrer_path: '/projects/world-statistics',
      referrer_host: null,
    },
  }])
})

test('an empty query and title are null, and a long query is cut', () => {
  const { analytics, sent } = recording('flute-lab')
  analytics.pageViewed(page({ href: `${origin}/demos/flute-lab/index.html`, title: '  ', referrer: '', navigation: null, embedded: true }), 0, true)
  analytics.pageViewed(page({ href: `${origin}/demos/flute-lab/?${'x'.repeat(500)}` }), 0, true)
  assert.deepEqual(
    sent.map(s => [s.properties.path, s.properties.query === null ? null : String(s.properties.query).length, s.properties.title, s.properties.embedded, s.properties.referrer_kind]),
    [['/demos/flute-lab', null, null, true, 'direct'], ['/demos/flute-lab', 200, 'Norwegian — Language Similarity Map', false, 'homepage']],
  )
})

test('a link back to the site is a site link click, sent as a beacon when the page is replaced', () => {
  const { analytics, sent } = recording()
  analytics.linkClicked({ href: `${origin}/projects`, text: '  See my other\n projects ', newTab: false }, pageUrl)
  analytics.linkClicked({ href: `${origin}/demos/ising/`, text: '', newTab: true }, `${origin}/demos/world-statistics/index.html`)
  analytics.linkClicked({ href: '#about', text: 'How it works', newTab: false }, pageUrl)
  assert.deepEqual(sent, [
    {
      event: 'Demo.Site Link Clicked',
      viaBeacon: true,
      properties: { demo: 'world-statistics', url: `${origin}/projects`, link_text: 'See my other projects', from_path: '/demos/world-statistics', destination: 'projects', to_path: '/projects', to_demo: null },
    },
    {
      event: 'Demo.Site Link Clicked',
      viaBeacon: false,
      properties: { demo: 'world-statistics', url: `${origin}/demos/ising/`, link_text: null, from_path: '/demos/world-statistics', destination: 'demo', to_path: '/demos/ising', to_demo: 'ising' },
    },
  ])
})

test('a link to another site is an outbound click with its host', () => {
  const { analytics, sent } = recording()
  analytics.linkClicked({ href: 'https://github.com/andeplane/andeplane.github.io', text: 'Source code', newTab: false }, pageUrl)
  assert.deepEqual(sent, [{
    event: 'Demo.Outbound Link Clicked',
    viaBeacon: true,
    properties: { demo: 'world-statistics', url: 'https://github.com/andeplane/andeplane.github.io', link_text: 'Source code', from_path: '/demos/world-statistics', host: 'github.com' },
  }])
})

test('only the first interaction is reported, with how long it took', () => {
  const { analytics, sent } = recording()
  analytics.interacted('pointer', 500)
  assert.deepEqual(sent, [], 'nothing before the page view')
  analytics.pageViewed(page(), 1000, true)
  analytics.interacted('touch', 4400)
  analytics.interacted('keyboard', 9000)
  assert.deepEqual(sent.slice(1), [{
    event: 'Demo.First Interaction',
    viaBeacon: false,
    properties: { demo: 'world-statistics', path: '/demos/world-statistics', input: 'touch', seconds_since_open: 3 },
  }])
})

test('leaving is reported once, as a beacon, with the time the page was visible', () => {
  const { analytics, sent } = recording()
  analytics.visibilityChanged(false, 0)
  assert.deepEqual(sent, [], 'nothing before the page view')
  analytics.pageViewed(page(), 1000, true)
  analytics.visibilityChanged(true, 2000)
  analytics.interacted('pointer', 3000)
  analytics.visibilityChanged(false, 13_400)
  analytics.visibilityChanged(true, 60_000)
  analytics.visibilityChanged(false, 90_000)
  assert.deepEqual(sent.slice(2), [{
    event: 'Demo.Page Left',
    viaBeacon: true,
    properties: { demo: 'world-statistics', path: '/demos/world-statistics', visible_seconds: 12, interacted: true },
  }])
})

test('time in a background tab does not count as time on the page', () => {
  const { analytics, sent } = recording()
  // Opened in a background tab, looked at for four seconds, then closed.
  analytics.pageViewed(page(), 0, false)
  analytics.visibilityChanged(true, 60_000)
  analytics.visibilityChanged(false, 64_000)
  assert.deepEqual(sent[1]?.properties, { demo: 'world-statistics', path: '/demos/world-statistics', visible_seconds: 4, interacted: false })
  // Closed without ever being looked at.
  const unseen = recording()
  unseen.analytics.pageViewed(page(), 0, false)
  unseen.analytics.visibilityChanged(false, 5000)
  assert.equal(unseen.sent[1]?.properties.visible_seconds, 0)
})

test('a page brought back from the back/forward cache starts a new view', () => {
  const { analytics, sent } = recording()
  analytics.pageViewed(page(), 0, true)
  analytics.interacted('pointer', 1000)
  analytics.visibilityChanged(false, 2000)
  analytics.pageViewed(page({ navigation: 'back_forward' }), 10_000, true)
  analytics.interacted('keyboard', 12_000)
  analytics.visibilityChanged(false, 15_000)
  assert.deepEqual(sent.map(s => [s.event, s.properties.navigation ?? s.properties.input ?? s.properties.visible_seconds]), [
    ['Demo.Page Viewed', 'navigate'],
    ['Demo.First Interaction', 'pointer'],
    ['Demo.Page Left', 2],
    ['Demo.Page Viewed', 'back_forward'],
    ['Demo.First Interaction', 'keyboard'],
    ['Demo.Page Left', 5],
  ])
})

test('a custom event keeps a short name and short, simple properties', () => {
  assert.deepEqual(customEvent('  Language \n Selected ', { language: 'nb', how: ' picker ', rank: 3, detected: false, via_country: null }), {
    event: 'Language Selected',
    properties: { language: 'nb', how: 'picker', rank: 3, detected: false, via_country: null },
  })
  assert.deepEqual(customEvent('Intro Finished', undefined), { event: 'Intro Finished', properties: {} })
  assert.deepEqual(customEvent('Intro Finished', ['a']), { event: 'Intro Finished', properties: {} })
  assert.equal(customEvent('x'.repeat(200), {})?.event.length, 60)
  assert.equal(String(customEvent('Searched', { text: 'y'.repeat(500) })?.properties.text).length, 80)
})

test('a custom event cannot carry objects, odd keys, the tracker\'s own properties or too many values', () => {
  const sent = customEvent('Thing Done', {
    demo: 'another-demo', path: '/elsewhere', token: 'x', time: 1, distinct_id: 'me',
    'Bad Key': 'a', $browser: 'b', nested: { a: 1 }, list: [1], when: new Date(0), missing: undefined, ratio: Number.NaN, fn: () => 1,
    ok: 'yes',
  })
  assert.deepEqual(sent, { event: 'Thing Done', properties: { ok: 'yes' } })
  const many = Object.fromEntries(Array.from({ length: 40 }, (_, i) => [`p${i}`, i]))
  assert.equal(Object.keys(customEvent('Thing Done', many)!.properties).length, 16)
})

test('a custom event needs a name of its own', () => {
  for (const name of [undefined, null, 7, {}, '', '   ']) assert.equal(customEvent(name, {}), null)
  for (const name of AUTOMATIC_EVENTS) assert.equal(customEvent(name, {}), null, name)
})

test('custom events are sent under the demo prefix with the demo and the page', () => {
  const { analytics, sent } = recording()
  assert.equal(analytics.custom('Language Selected', { language: 'nb', demo: 'x' }, `${origin}/demos/world-statistics/index.html?lang=nb`), true)
  assert.equal(analytics.custom('Page Viewed', {}, pageUrl), false)
  assert.equal(analytics.custom(42, {}, pageUrl), false)
  assert.deepEqual(sent, [{
    event: 'Demo.Language Selected',
    viaBeacon: false,
    properties: { demo: 'world-statistics', language: 'nb', path: '/demos/world-statistics' },
  }])
})

test('a demo cannot flood the project: custom events stop at the limit, per page view', () => {
  const { analytics, sent } = recording()
  for (let i = 0; i < MAX_CUSTOM_EVENTS_PER_PAGE + 20; i++) analytics.custom('Frame Drawn', { i }, pageUrl)
  assert.equal(sent.length, MAX_CUSTOM_EVENTS_PER_PAGE)
  assert.equal(analytics.custom('Frame Drawn', {}, pageUrl), false)
  analytics.pageViewed(page(), 0, true)
  assert.equal(analytics.custom('Frame Drawn', {}, pageUrl), true)
})
