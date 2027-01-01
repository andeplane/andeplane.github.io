// Project pages that moved: old slug → the slug it has now.
//
// A project page's address is /projects/<slug>, and links to it are out in the
// world. When a project is renamed, add its old slug here. The app then sends
// /projects/<old> on to /projects/<new> (ProjectDetail), and the build writes a
// static forwarding page at the old address (scripts/build-seo.mjs), because
// GitHub Pages has no redirects of its own and would answer with a 404.
export const PROJECT_REDIRECTS: Readonly<Record<string, string>> = {
  // The Language Similarity Map became one statistic of World Statistics.
  'language-map': 'world-statistics',
  // teslacode.dev grew into Workalong (workalong.dev).
  teslacode: 'workalong',
  // Maxi Yatzy became Yahtzee (with Maxi as a mode).
  'maxi-yatzy': 'yahtzee',
  listelusk: 'housemouse',
}
