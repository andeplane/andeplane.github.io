// The owner's standing rule for every demo ("sub app"), see AGENTS.md:
// a link to the main page, a "see my other projects" link, and a credit to
// Anders Hafreager. (Tracking, the fourth part, is checked in
// tracker-injection.test.ts and tests/demos/packaged/.)
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { REQUIREMENTS, missingRequirements, requirementsMet, visibleText } from '../../scripts/demo-rules.mjs'

type Requirement = 'home' | 'projects' | 'credit'

const demosDir = fileURLToPath(new URL('../../demos/', import.meta.url))
const demos = readdirSync(demosDir).filter((name) => existsSync(join(demosDir, name, 'package.json')))

// NOT YET COMPLIANT. These demos were written before the rule and lack what is
// listed: `home` = no link to the main page (/), `projects` = no "see my other
// projects" link (/projects), `credit` = the name Anders Hafreager is nowhere on
// the page. Audited on 2026-12-06 against the source and the built pages.
//
// This list may only shrink. Do not add a demo to it: a new demo must meet all
// three before it ships. When a demo is fixed, remove what it now has (the test
// fails until you do), and delete its line once nothing is left. Whether and
// when to retrofit the demos below is the owner's decision.
const NOT_YET_COMPLIANT: Record<string, Requirement[]> = {
  // Header links to / as "AH / EXPERIMENTS": initials only, no name.
  'am-radio': ['projects', 'credit'],
  'blast-wall': ['home', 'projects', 'credit'],
  // Children's games, also packaged as apps. The support and privacy pages name
  // the owner and link to /about; the games themselves link nowhere.
  broadside: ['home', 'projects'],
  'flow-defence': ['home', 'projects', 'credit'],
  // Header "← ANDERS HAFREAGER / PROJECTS" links to the demo's own project page
  // (an old /#/projects/flute-lab address), not to / or /projects.
  'flute-lab': ['home', 'projects'],
  // Footer links "back to the blog" (/#/blog) and to the source on GitHub.
  grover: ['home', 'projects', 'credit'],
  'interval-trainer': ['home', 'projects', 'credit'],
  // The site's address appears only in the exported picture.
  ising: ['home', 'projects', 'credit'],
  'la-belle-lucie': ['home', 'projects', 'credit'],
  'ripple-computer': ['home', 'projects', 'credit'],
  'ripple-llm': ['home', 'projects', 'credit'],
  // Footer links to the source on GitHub only.
  shor: ['home', 'projects', 'credit'],
  sunken: ['home', 'projects', 'credit'],
  'three-lefts': ['home', 'projects', 'credit'],
  'tidal-locking': ['home', 'projects', 'credit'],
  'tube-sim': ['home', 'projects', 'credit'],
  verdant: ['home', 'projects', 'credit'],
  // Links to one project page (/projects/calc-gpt); the name is only in code comments.
  'water-gpt': ['home', 'projects', 'credit'],
  // Footer "← Anders Hafreager" links to /.
  'water-logic': ['projects'],
  'water-tanks': ['home', 'projects', 'credit'],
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

test('every demo links to the main page and to the other projects and credits the owner, except as listed', () => {
  const problems: string[] = []
  for (const name of demos) {
    const missing = missingRequirements(join(demosDir, name))
    const allowed = NOT_YET_COMPLIANT[name] ?? []
    const broken = missing.filter((requirement: Requirement) => !allowed.includes(requirement))
    const fixed = allowed.filter((requirement) => !missing.includes(requirement))
    if (broken.length > 0) problems.push(`demos/${name} is missing: ${broken.join(', ')} (see "Every sub app" in AGENTS.md)`)
    if (fixed.length > 0) problems.push(`demos/${name} now has: ${fixed.join(', ')}; remove that from NOT_YET_COMPLIANT`)
  }
  assert.deepEqual(problems, [])
})

test('the list of exceptions names only existing demos and known requirements', () => {
  for (const [name, missing] of Object.entries(NOT_YET_COMPLIANT)) {
    assert.ok(demos.includes(name), `${name} is listed but is not a demo`)
    assert.ok(missing.length > 0, `${name} is listed with nothing missing`)
    for (const requirement of missing) assert.ok(REQUIREMENTS.includes(requirement), `${name}: ${requirement}`)
  }
})

test('the language map, the reference demo, meets the whole rule', () => {
  assert.deepEqual(missingRequirements(join(demosDir, 'language-map')), [])
  assert.equal(NOT_YET_COMPLIANT['language-map'], undefined)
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
  assert.ok(copies >= 1, 'the language map keeps a copy')
})
