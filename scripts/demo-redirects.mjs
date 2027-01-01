/**
 * Demos that were renamed: the old address forwards to the new one.
 *
 * A demo's address is its folder name (`demos/<name>/` is served at `/demos/<name>/`),
 * and links to it are out in the world. When a demo is renamed, add a line here:
 * `build-demos.mjs` then writes a forwarding page (redirect-page.mjs) to the old address
 * every time the demos are staged, so `public/demos/` can still be wiped and rebuilt.
 *
 * A forwarding address is not a sub app. It has no interface, nobody stays on it, and
 * there is nothing on it to track or to credit: the rule for sub apps (AGENTS.md) applies
 * to the demo it forwards to, which is tracked and sees the old address as the page its
 * visitor came from. That is why an entry here must not be a demo folder, and must lead
 * to one; tests/demos/redirects.test.ts and the packaged check hold both.
 */
import { redirectPage } from './redirect-page.mjs'

export const DEMO_REDIRECTS = {
  // The Language Similarity Map became one statistic of World Statistics on 2026-12-07.
  // Its own parameters (lang, metric, script, via, country, detail) are kept as they are;
  // `stat` is added, so that even the bare old address opens the language map and not
  // the gallery.
  'language-map': {
    to: 'world-statistics',
    defaults: { stat: 'language-similarity' },
    title: 'Language similarity — World Statistics',
    label: 'the language similarity map, now part of World Statistics',
  },
  // Maxi Yatzy became Yahtzee, with Maxi as one of its two games, on 2026-12-09. Old
  // links (games, seeds, statistics) are Maxi games, so they open in Maxi.
  'maxi-yatzy': {
    to: 'yahtzee',
    defaults: { game: 'maxi' },
    title: 'Yahtzee',
    label: 'Maxi Yatzy, now the Maxi game of Yahtzee',
  },
  listelusk: {
    to: 'housemouse',
    title: 'Housemouse',
    label: 'Housemouse',
  },
}

/** The path a renamed demo forwards to. */
export function demoRedirectPath(name) {
  return `/demos/${DEMO_REDIRECTS[name].to}/`
}

/** The forwarding page written to `/demos/<name>/index.html`. */
export function demoRedirectPage(name) {
  const redirect = DEMO_REDIRECTS[name]
  if (!redirect) throw new Error(`"${name}" is not a renamed demo`)
  return redirectPage({ to: demoRedirectPath(name), defaults: redirect.defaults, title: redirect.title, label: redirect.label })
}

/**
 * What is wrong with the list, given the demo folders that exist: an old name that is
 * still a demo, a target that is not one, or a target that itself forwards on.
 */
export function demoRedirectProblems(demos) {
  const problems = []
  for (const [name, redirect] of Object.entries(DEMO_REDIRECTS)) {
    if (!/^[a-z0-9][a-z0-9-]*$/.test(name)) problems.push(`"${name}" is not a demo name`)
    if (demos.includes(name)) problems.push(`demos/${name}/ exists, so /demos/${name}/ cannot also forward to ${redirect.to}`)
    if (!demos.includes(redirect.to)) problems.push(`"${name}" forwards to "${redirect.to}", which is not a demo`)
    if (Object.hasOwn(DEMO_REDIRECTS, redirect.to)) problems.push(`"${name}" forwards to "${redirect.to}", which forwards on: point it at the final demo`)
  }
  return problems
}
