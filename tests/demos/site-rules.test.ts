// The owner's standing rule for every demo ("sub app"), see AGENTS.md:
// a link to the main page, a "see my other projects" link, and a credit to
// Anders Hafreager. (Tracking, the fourth part, is checked in
// tracker-injection.test.ts and tests/demos/packaged/.)
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { missingRequirements, requirementsMet, visibleText } from '../../scripts/demo-rules.mjs'

const demosDir = fileURLToPath(new URL('../../demos/', import.meta.url))
const demos = readdirSync(demosDir).filter((name) => existsSync(join(demosDir, name, 'package.json')))

// EXEMPT BY THE OWNER'S DECISION. Not a backlog: these demos are meant to stay
// without the links and the credit, and nothing here is waiting to be fixed.
//
// The owner, on 2026-12-07, when the links and the credit were added to every
// other demo, the other games included: "Those games we can have just not
// pirate games and fuse games". The pirate games are demos/broadside (Broadside,
// Captain Calculus and Captain Reader): children's games, also packaged as
// apps, with no tracking (TRACKING_EXCLUSIONS in scripts/demo-tracker.mjs), no
// link to the main site, no credit line and no change to their privacy policy.
// The Fuse games ("The fuse games need to NOT have this") are not in demos/ at
// all, so no check here reaches them; see "Scope" in AGENTS.md.
//
// Every other demo, and every new one, must meet all three requirements. There
// is no list of demos that have yet to catch up. Adding a name here, removing
// one, or adding the links or the credit to an exempt demo needs the owner's
// explicit say, and the test that pins this list has to be edited with it.
const OWNER_EXEMPT: Record<string, string> = {
  broadside: 'the pirate games: no links to the main site and no credit line, by the owner\'s decision of 2026-12-07',
}

test('links to the main page and to the projects are recognised in HTML and in script', () => {
  const none = { home: false, projects: false, credit: false }
  assert.deepEqual(requirementsMet('<a class="home-link" href="/">← Anders Hafreager</a>'), { ...none, home: true, credit: true })
  assert.deepEqual(requirementsMet('<a href="/projects">See my other projects</a>'), { ...none, projects: true })
  assert.deepEqual(requirementsMet('<a href="https://andeplane.github.io/projects/">More</a> by ANDERS\n  HAFREAGER'), { ...none, projects: true, credit: true })
  assert.deepEqual(requirementsMet(`h('a', { href: '/' }, 'Home')`), { ...none, home: true })
  assert.deepEqual(requirementsMet('<a href={"/projects"}>'), { ...none, projects: true })
  // Not the main page, not the list of projects, not the name.
  for (const text of ['<a href="/projects/calc-gpt">', '<a href="/#/blog">', '<a href="/demos/ising/">', '<a href="https://github.com/andeplane">', '<a href="./">AH / EXPERIMENTS</a>']) {
    assert.deepEqual(requirementsMet(text), none, text)
  }
})

test('a name in the head of a page or in a comment is not a credit', () => {
  const html = '<html><head><meta property="og:site_name" content="Anders Hafreager"></head><body><!-- by Anders Hafreager --><p>Hi</p></body></html>'
  assert.equal(requirementsMet(visibleText(html, true)).credit, false)
  const script = "/* Copied from Anders Hafreager's calc-gpt */\n// Anders Hafreager\nconst url = 'https://example.com/a' // Anders Hafreager\n"
  assert.equal(requirementsMet(visibleText(script, false)).credit, false)
  assert.match(visibleText(script, false), /https:\/\/example\.com\/a/, 'addresses are not mistaken for comments')
  assert.equal(requirementsMet(visibleText("el.innerHTML = '<footer>Made by Anders Hafreager</footer>'", false)).credit, true)
})

test('every demo links to the main page and to the other projects and credits the owner, unless the owner has exempted it', () => {
  const problems: string[] = []
  let checked = 0
  for (const name of demos) {
    if (Object.hasOwn(OWNER_EXEMPT, name)) continue
    checked++
    const missing = missingRequirements(join(demosDir, name))
    if (missing.length > 0) problems.push(`demos/${name} is missing: ${missing.join(', ')} (see "Every sub app" in AGENTS.md)`)
  }
  assert.deepEqual(problems, [])
  assert.equal(checked, demos.length - Object.keys(OWNER_EXEMPT).length)
})

// The exemption is the owner's decision, not a way to ship a demo without the
// links: changing who is exempt means editing this test, visibly, in the same
// change. It also holds the other half of the decision, that the pirate games
// are not given the links. (Their support and privacy pages name the owner as
// the contact; that is not a credit line and stays as it is, so the name is not
// checked here.)
test('only the pirate games are exempt, and they have no link to the main page or to the projects', () => {
  assert.deepEqual(Object.keys(OWNER_EXEMPT), ['broadside'])
  for (const [name, reason] of Object.entries(OWNER_EXEMPT)) {
    assert.ok(demos.includes(name), `${name} is exempt but is not a demo`)
    assert.match(reason, /owner's decision/, `${name} is exempt without the owner's decision`)
    const missing: string[] = missingRequirements(join(demosDir, name))
    for (const requirement of ['home', 'projects']) {
      assert.ok(missing.includes(requirement), `demos/${name} is exempt by the owner's decision but now has: ${requirement}`)
    }
  }
})

test('World Statistics, the reference demo, meets the whole rule', () => {
  assert.deepEqual(missingRequirements(join(demosDir, 'world-statistics')), [])
  assert.equal(Object.hasOwn(OWNER_EXEMPT, 'world-statistics'), false)
})

// The demos are separate packages and cannot import the site's types, so a
// demo that sends its own events keeps a copy of the declaration.
test('copies of site-track.d.ts in the demos are identical to the site\'s', () => {
  const original = readFileSync(fileURLToPath(new URL('../../src/demo-tracker/site-track.d.ts', import.meta.url)), 'utf8')
  let copies = 0
  for (const name of demos) {
    const copy = join(demosDir, name, 'src', 'site-track.d.ts')
    if (!existsSync(copy)) continue
    copies++
    assert.equal(readFileSync(copy, 'utf8'), original, `demos/${name}/src/site-track.d.ts differs from src/demo-tracker/site-track.d.ts`)
  }
  assert.ok(copies >= 1, 'World Statistics keeps a copy')
})
