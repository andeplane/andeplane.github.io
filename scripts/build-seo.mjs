// Runs after `vite build`. Copies dist/index.html to a real file at every route
// and rewrites the title/description/canonical/og tags for that page, then
// writes the sitemap. Without this, GitHub Pages answers /blog/<slug> with a
// 404 — a redirect shim would too, which is why we emit files instead.
//
// The main pages (home, projects, blog, about) also get their HTML pre-built
// into #root by src/entry-server.tsx (bundled to dist-ssr/ by `build:ssr`),
// so text shows before the script has arrived and crawlers read real content.
// Other pages (games, labs, hardware) keep an empty #root: they draw with
// WebGL/WebGPU and their markup would say little.
// It also writes 404.html (GitHub Pages serves it for unknown addresses) and
// rss.xml for the blog.
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { loadEnv } from 'vite'
import { injectTracker } from './demo-tracker.mjs'
import { redirectPage } from './redirect-page.mjs'
import { siteRedirects, siteRoutes, SITE_URL, DEFAULT_OG_IMAGE } from './routes.mjs'

const { render } = await import(new URL('../dist-ssr/entry-server.js', import.meta.url).href)

/** Pages whose HTML is pre-built. */
const PRERENDER = /^\/($|projects(\/|$)|blog(\/|$)|about$)/

async function withBody(html, path) {
  if (!PRERENDER.test(path)) return html
  const body = await render(path)
  if (!html.includes('<div id="root"></div>')) throw new Error('index.html has no empty <div id="root"></div>')
  return html.replace('<div id="root"></div>', () => `<div id="root" data-prerendered="${escape(path)}">${body}</div>`)
}

const DIST = new URL('../dist/', import.meta.url)

// The standalone deck bypasses the React shell and the demos/ build.
// Use the same tracker as demos, only in the packaged copy.
const deck = new URL('slides/ergodicity/index.html', DIST)
const enabled = Boolean(loadEnv('production', process.cwd(), 'VITE_').VITE_MIXPANEL_TOKEN)
await writeFile(deck, injectTracker(await readFile(deck, 'utf8'), { demo: 'ergodicity', enabled }))

const escape = (s) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

// GitHub Pages serves /blog/x/index.html and 301s /blog/x to /blog/x/, so the
// slashed form is the one to advertise: a canonical pointing at the redirect
// would make every crawled URL take an extra hop.
const canonical = (path) => SITE_URL + path + (path.endsWith('/') ? '' : '/')

/** Replace the content of a meta tag, matching however it is written. */
function setMeta(html, attr, name, value) {
  const re = new RegExp(`(<meta ${attr}="${name}" content=")[^"]*(")`)
  if (!re.test(html)) throw new Error(`index.html has no <meta ${attr}="${name}">`)
  return html.replace(re, `$1${escape(value)}$2`)
}

function shell(template, route) {
  const url = canonical(route.path)
  let html = template
    .replace(/(<title>)[^<]*(<\/title>)/, `$1${escape(route.title)}$2`)
    .replace(/(<link rel="canonical" href=")[^"]*(")/, `$1${url}$2`)
  html = setMeta(html, 'name', 'description', route.description)
  html = setMeta(html, 'property', 'og:title', route.title)
  html = setMeta(html, 'property', 'og:description', route.description)
  html = setMeta(html, 'property', 'og:url', url)
  html = setMeta(html, 'name', 'twitter:title', route.title)
  html = setMeta(html, 'name', 'twitter:description', route.description)
  if (route.image) {
    html = setMeta(html, 'property', 'og:image', SITE_URL + route.image)
    html = setMeta(html, 'name', 'twitter:image', SITE_URL + route.image)
  }
  // A blog post is an article, not the site's front page.
  if (route.path.startsWith('/blog/')) html = setMeta(html, 'property', 'og:type', 'article')
  return html
}

function sitemap(routes) {
  const urls = routes
    .map((r) => `  <url><loc>${escape(canonical(r.path))}</loc></url>`)
    .join('\n')
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`
}

function rss(routes) {
  const posts = routes
    .filter((r) => r.path.startsWith('/blog/') && r.date)
    .sort((a, b) => b.date.localeCompare(a.date))
  const items = posts
    .map((r) => {
      const title = r.title.replace(/ · Anders Hafreager \(andeplane\)$/, '')
      return [
        '    <item>',
        `      <title>${escape(title)}</title>`,
        `      <link>${escape(canonical(r.path))}</link>`,
        `      <guid>${escape(canonical(r.path))}</guid>`,
        `      <pubDate>${new Date(`${r.date}T12:00:00Z`).toUTCString()}</pubDate>`,
        `      <description>${escape(r.description)}</description>`,
        '    </item>',
      ].join('\n')
    })
    .join('\n')
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>Anders Hafreager · Writing</title>
    <link>${SITE_URL}/blog/</link>
    <atom:link href="${SITE_URL}/rss.xml" rel="self" type="application/rss+xml" />
    <description>Posts on physics, numerical methods, graphics and music, each built around something interactive.</description>
    <language>en</language>
${items}
  </channel>
</rss>
`
}

const template = await readFile(new URL('index.html', DIST), 'utf8')
const routes = await siteRoutes()

for (const route of routes) {
  if (route.path === '/') {
    // vite already wrote it with the right metadata; add the pre-built page.
    await writeFile(new URL('index.html', DIST), await withBody(template, '/'))
    continue
  }
  const dir = new URL(`.${route.path}/`, DIST)
  await mkdir(dir, { recursive: true })
  await writeFile(new URL('index.html', dir), await withBody(shell(template, route), route.path))
}

// GitHub Pages answers unknown addresses with /404.html (and a 404 status). The
// app's catch-all route draws the "page doesn't exist" screen; the robots tag
// keeps it out of search results.
{
  const notFoundBody = await render('/404')
  const notFound = { path: '/404', title: `Page not found · Anders Hafreager (andeplane)`, description: 'This page does not exist.', image: DEFAULT_OG_IMAGE }
  const html = shell(template, notFound)
    .replace(/<link rel="canonical"[^>]*>\n?\s*/, '')
    .replace('<meta name="author"', '<meta name="robots" content="noindex" />\n    <meta name="author"')
  await writeFile(new URL('404.html', DIST), html.replace('<div id="root"></div>', () => `<div id="root">${notFoundBody}</div>`))
}

// Addresses that moved get a forwarding page instead of a shell: a visitor (and
// a crawler) is sent on to the page that replaced them. They are not in the sitemap.
const redirects = await siteRedirects()
for (const redirect of redirects) {
  const target = routes.find((route) => route.path === redirect.to)
  if (!target) throw new Error(`${redirect.from} forwards to ${redirect.to}, which is not a page of the site`)
  if (routes.some((route) => route.path === redirect.from)) throw new Error(`${redirect.from} is a page of the site and cannot also forward`)
  const dir = new URL(`.${redirect.from}/`, DIST)
  await mkdir(dir, { recursive: true })
  await writeFile(new URL('index.html', dir), redirectPage({ to: `${redirect.to}/`, title: target.title, label: target.title }))
}

await writeFile(new URL('sitemap.xml', DIST), sitemap(routes))
await writeFile(new URL('rss.xml', DIST), rss(routes))

console.log(`build-seo: ${routes.length - 1} route shells + ${redirects.length} forwarding page(s) + sitemap.xml`)
