// Renamed demos keep their old address: it forwards to the new one, with the
// query kept, so that links already shared still open the same view.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { existsSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { DEMO_REDIRECTS, demoRedirectPage, demoRedirectPath, demoRedirectProblems } from '../../scripts/demo-redirects.mjs'
import { requirementsMet, visibleText } from '../../scripts/demo-rules.mjs'
import { trackerOf } from '../../scripts/demo-tracker.mjs'
import { forwardedAddress, forwardedQuery, forwardsTo, redirectPage } from '../../scripts/redirect-page.mjs'

const demosDir = fileURLToPath(new URL('../../demos/', import.meta.url))
const demos = readdirSync(demosDir).filter((name) => existsSync(join(demosDir, name, 'package.json')))

test('the query of an old address is kept, with the defaults added in front when it lacks them', () => {
  const defaults = { stat: 'language-similarity' }
  assert.equal(forwardedQuery('', defaults), '?stat=language-similarity')
  assert.equal(forwardedQuery('?lang=nb&metric=similar', defaults), '?stat=language-similarity&lang=nb&metric=similar')
  assert.equal(
    forwardedQuery('?lang=zh-Hans&metric=meaning&script=own&via=CN&country=JP&detail=ja', defaults),
    '?stat=language-similarity&lang=zh-Hans&metric=meaning&script=own&via=CN&country=JP&detail=ja',
  )
  // An address that already says which statistic it wants is left alone.
  assert.equal(forwardedQuery('?stat=life-expectancy&country=MX', defaults), '?stat=life-expectancy&country=MX')
  assert.equal(forwardedQuery('?a=1&a=2&b=x%20y', {}), '?a=1&a=2&b=x+y')
  assert.equal(forwardedQuery('', {}), '')
  assert.equal(forwardedQuery('?lang=nb', undefined), '?lang=nb')
})

test('the Language Similarity Map forwards to the language map of World Statistics', () => {
  const to = demoRedirectPath('language-map')
  const { defaults } = DEMO_REDIRECTS['language-map']
  assert.equal(to, '/demos/world-statistics/')
  assert.equal(forwardedAddress(to, '', '', defaults), '/demos/world-statistics/?stat=language-similarity')
  assert.equal(
    forwardedAddress(to, '?lang=nb&metric=similar&script=romanized&country=SE', '#about', defaults),
    '/demos/world-statistics/?stat=language-similarity&lang=nb&metric=similar&script=romanized&country=SE#about',
  )
})

// Run the script of a forwarding page against a fake `location`, as a browser would.
function follow(html: string, search: string, hash = ''): string {
  const code = /<script>([^]*?)<\/script>/.exec(html)![1]!
  let went = ''
  const location = { search, hash, replace: (url: string) => { went = url } }
  new Function('location', 'URLSearchParams', code)(location, URLSearchParams)
  return went
}

test('the forwarding page forwards by script, by meta refresh and by a link, and names the new address as canonical', () => {
  const html = demoRedirectPage('language-map')
  assert.equal(forwardsTo(html), '/demos/world-statistics/')
  assert.equal(follow(html, ''), '/demos/world-statistics/?stat=language-similarity')
  assert.equal(follow(html, '?lang=nb&metric=similar', '#x'), '/demos/world-statistics/?stat=language-similarity&lang=nb&metric=similar#x')
  assert.equal(follow(html, '?lang=fr&country=CH&detail=de'), '/demos/world-statistics/?stat=language-similarity&lang=fr&country=CH&detail=de')
  assert.match(html, /<link rel="canonical" href="https:\/\/andeplane\.github\.io\/demos\/world-statistics\/\?stat=language-similarity">/)
  assert.match(html, /<noscript><meta http-equiv="refresh" content="0; url=\/demos\/world-statistics\/\?stat=language-similarity"><\/noscript>/)
  assert.match(html, /<a href="\/demos\/world-statistics\/\?stat=language-similarity">/)
  assert.match(html, /<meta name="robots" content="noindex">/)
})

test('an old customization link opens the Housemouse guide', () => {
  const html = demoRedirectPage('listelusk')
  assert.equal(forwardsTo(html), '/demos/housemouse/')
  assert.equal(follow(html, '', '#customize'), '/demos/housemouse/#customize')
})

test('a forwarding page is not a sub app: no tracker, but a visitor without script still finds the way on', () => {
  for (const name of Object.keys(DEMO_REDIRECTS)) {
    const html = demoRedirectPage(name)
    assert.equal(trackerOf(html), null, `${name}: a forwarding page is not tracked; the demo it leads to is`)
    assert.deepEqual(requirementsMet(visibleText(html, true)), { home: true, projects: true, credit: true }, name)
  }
})

test('every forwarding address is free and leads to an existing demo', () => {
  assert.deepEqual(demoRedirectProblems(demos), [])
  assert.ok(Object.keys(DEMO_REDIRECTS).includes('language-map'))
  // The checks themselves.
  assert.match(demoRedirectProblems([...demos, 'language-map']).join('\n'), /demos\/language-map\/ exists/)
  assert.match(demoRedirectProblems(demos.filter((name) => name !== 'world-statistics')).join('\n'), /which is not a demo/)
})

test('a forwarding address must stay on this site', () => {
  assert.throws(() => redirectPage({ to: 'https://example.com/', title: 'x', label: 'x' }), /a path on this site/)
  assert.throws(() => redirectPage({ to: '/demos/x', title: 'x', label: 'x' }), /ending in "\/"/)
  assert.throws(() => demoRedirectPage('nope'), /not a renamed demo/)
  const html = redirectPage({ to: '/projects/a-b/', title: 'A <b> & "c"', label: 'A & B' })
  assert.match(html, /<title>A &lt;b&gt; &amp; &quot;c&quot;<\/title>/)
  assert.equal(follow(html, '?x=1', '#y'), '/projects/a-b/?x=1#y')
})
