/**
 * A forwarding address: a tiny static page that sends a visitor (and a crawler) from an
 * address that has moved to the one that replaced it.
 *
 * GitHub Pages serves files and nothing else, so a moved address needs a real file at
 * the old place. The page forwards in three ways, strongest first: a script that keeps
 * the query and the fragment (so a shared link still opens the same view), a meta
 * refresh for browsers without script, and a plain link. It names the new address as
 * canonical, so search engines move their index.
 *
 * Used for demos that were renamed (demo-redirects.mjs, written by build-demos.mjs) and
 * for pages of the site itself (routes.mjs, written by build-seo.mjs).
 *
 * Everything here is pure (strings in, strings out) so it can be tested without a build.
 */
import { OWNER, SITE_ORIGIN } from './demo-rules.mjs'

/**
 * The query string to forward with: what the old address had, with `defaults` added in
 * front for parameters it lacks. This function is also written into the page as it
 * stands (see `redirectPage`), so it must depend on nothing outside itself.
 */
export function forwardedQuery(search, defaults) {
  var given = new URLSearchParams(search)
  var out = new URLSearchParams()
  Object.keys(defaults || {}).forEach(function (key) {
    if (!given.has(key)) out.set(key, defaults[key])
  })
  given.forEach(function (value, key) {
    out.append(key, value)
  })
  var text = out.toString()
  return text ? '?' + text : ''
}

/** The address an old address forwards to. `to` is a path on this site ending in `/`. */
export function forwardedAddress(to, search = '', hash = '', defaults = {}) {
  return to + forwardedQuery(search, defaults) + hash
}

const escapeHtml = (text) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** Attribute that marks a forwarding page, holding the path it forwards to. */
export const REDIRECT_MARKER = 'data-forwards-to'

/**
 * The page. `to` is the new path (`/demos/world-statistics/`), `defaults` are query
 * parameters added when the old address does not have them, `title` names what moved
 * and `label` is the text of the link for a visitor whose browser does not forward.
 */
export function redirectPage({ to, defaults = {}, title, label }) {
  if (!/^\/[a-z0-9/-]*\/$/.test(to)) throw new Error(`a forwarding address must lead to a path on this site ending in "/", not "${to}"`)
  const plain = forwardedAddress(to, '', '', defaults)
  const script =
    `(function(){var q=(${forwardedQuery.toString()})(location.search,${JSON.stringify(defaults)});` +
    `location.replace(${JSON.stringify(to)}+q+location.hash)})()`
  return [
    '<!doctype html>',
    `<html lang="en" ${REDIRECT_MARKER}="${escapeHtml(to)}">`,
    '<head>',
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    `<title>${escapeHtml(title)}</title>`,
    '<meta name="robots" content="noindex">',
    `<link rel="canonical" href="${escapeHtml(SITE_ORIGIN + plain)}">`,
    `<script>${script}</script>`,
    `<noscript><meta http-equiv="refresh" content="0; url=${escapeHtml(plain)}"></noscript>`,
    '</head>',
    '<body>',
    `<p>This page has moved: <a href="${escapeHtml(plain)}">${escapeHtml(label)}</a>.</p>`,
    `<p><a href="/">${OWNER}</a> · <a href="/projects">See my other projects</a></p>`,
    '</body>',
    '</html>',
    '',
  ].join('\n')
}

/** The path a forwarding page leads to, or null when the page is not one. */
export function forwardsTo(html) {
  const match = new RegExp(`<html[^>]* ${REDIRECT_MARKER}="([^"]*)"`).exec(html)
  return match ? match[1] : null
}
