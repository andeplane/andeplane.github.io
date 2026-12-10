// Runs against the packaged demos in public/demos/ (the output of
// `npm run build:demos`), as part of `npm run build`: the site cannot be
// built, in CI or for a deploy, with a demo page that lacks the tracker.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { DEMO_REDIRECTS, demoRedirectPage, demoRedirectPath } from '../../../scripts/demo-redirects.mjs'
import { TRACKER_FILE, isExcluded, trackerOf, trackerProblem } from '../../../scripts/demo-tracker.mjs'
import { forwardsTo } from '../../../scripts/redirect-page.mjs'

const root = fileURLToPath(new URL('../../../', import.meta.url))
const staged = join(root, 'public', 'demos')
const sources = join(root, 'demos')

const demos = readdirSync(sources).filter((name) => existsSync(join(sources, name, 'package.json')))

function htmlFiles(dir: string): string[] {
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.toLowerCase().endsWith('.html'))
    .map((entry) => join(entry.parentPath, entry.name))
}

test('every demo has been packaged', () => {
  assert.ok(existsSync(staged), 'public/demos/ is missing: run `npm run build:demos` first')
  for (const name of demos) assert.ok(existsSync(join(staged, name, 'index.html')), `demos/${name} was not packaged`)
  // Besides the demos, only the old addresses of renamed demos are served from /demos/.
  const extra = readdirSync(staged).filter((name) => statSync(join(staged, name)).isDirectory() && !demos.includes(name))
  assert.deepEqual(extra.sort(), Object.keys(DEMO_REDIRECTS).sort(), 'packaged directories that are neither demos nor forwarding addresses')
})

// A forwarding address is one generated page and nothing else. It is not a sub
// app (nobody stays on it), so it carries no tracker; the demo it leads to does.
test('the old address of every renamed demo forwards to the demo that replaced it', () => {
  for (const name of Object.keys(DEMO_REDIRECTS)) {
    const dir = join(staged, name)
    assert.deepEqual(readdirSync(dir, { recursive: true }), ['index.html'], `public/demos/${name}/ holds more than the forwarding page`)
    const html = readFileSync(join(dir, 'index.html'), 'utf8')
    assert.equal(html, demoRedirectPage(name), `public/demos/${name}/index.html is not the generated forwarding page`)
    assert.equal(forwardsTo(html), demoRedirectPath(name))
    assert.equal(trackerOf(html), null, 'a forwarding page is not tracked')
    const target = join(staged, DEMO_REDIRECTS[name as keyof typeof DEMO_REDIRECTS].to, 'index.html')
    assert.ok(existsSync(target), `${name} forwards to a demo that was not packaged`)
    assert.equal(forwardsTo(readFileSync(target, 'utf8')), null, 'the target is a real page')
  }
})

test('every page of every packaged demo carries the tracker, except the excluded demos', () => {
  const problems: string[] = []
  let tracked = 0
  for (const name of demos) {
    for (const file of htmlFiles(join(staged, name))) {
      const problem = trackerProblem(readFileSync(file, 'utf8'), name)
      if (problem) problems.push(`${relative(staged, file)} ${problem}`)
      else if (!isExcluded(name)) tracked++
    }
  }
  assert.deepEqual(problems, [])
  assert.ok(tracked >= demos.filter((name) => !isExcluded(name)).length, 'at least one tracked page per demo')
})

test('the tracker the pages load has been built, without session recording', () => {
  const file = join(staged, TRACKER_FILE)
  assert.ok(existsSync(file), `public/demos/${TRACKER_FILE} is missing`)
  const code = readFileSync(file, 'utf8')
  // (Not assert.match: a failure would print the whole bundle.)
  assert.ok(!/rrweb/i.test(code), 'the tracker bundle contains the session recorder')
  // Small enough to stay an afterthought for the page: about 37 kB gzipped today.
  assert.ok(code.length < 200_000, `the tracker is ${code.length} bytes`)
})
