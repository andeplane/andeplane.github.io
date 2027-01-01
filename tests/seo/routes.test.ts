import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readdir } from 'node:fs/promises'
import { siteRedirects, siteRoutes, routerPaths } from '../../scripts/routes.mjs'
import { forwardsTo, redirectPage } from '../../scripts/redirect-page.mjs'

const routes = await siteRoutes()
const paths = new Set(routes.map((r) => r.path))

// The whole point of the shells: a route the router serves but build-seo does
// not emit is a 404 on direct load and is invisible to a crawler.
test('every router path has a shell to be served from', async () => {
  for (const declared of await routerPaths()) {
    const path = '/' + declared
    if (!path.includes(':')) {
      assert.ok(paths.has(path), `router serves ${path} but no shell is generated for it`)
      continue
    }
    const prefix = path.slice(0, path.indexOf('/:'))
    assert.ok(
      routes.some((r) => r.path.startsWith(prefix + '/')),
      `router serves ${path} but no shell is generated under ${prefix}/`
    )
  }
})

test('every blog post and project gets its own URL', async () => {
  const blog = (await readdir(new URL('../../src/content/blog/', import.meta.url))).filter((f) => f.endsWith('.md'))
  const projects = (await readdir(new URL('../../src/content/projects/', import.meta.url))).filter((f) => f.endsWith('.ts'))

  for (const file of blog) assert.ok(paths.has(`/blog/${file.replace(/\.md$/, '')}`), file)
  assert.equal(routes.filter((r) => r.path.startsWith('/projects/')).length, projects.length)
})

test('shells carry a title and description, and the homepage keeps the ones in index.html', () => {
  assert.ok(paths.has('/'))
  for (const route of routes) {
    if (route.path === '/') {
      assert.equal(route.title, null)
      continue
    }
    assert.match(route.title, /andeplane/, `${route.path} title`)
    assert.ok(route.description.length > 20, `${route.path} has no usable description`)
  }
})

test('paths are unique', () => {
  assert.equal(paths.size, routes.length)
})

// A page that moved keeps its old address as a forwarding page (GitHub Pages
// has no redirects), so links already shared do not end in a 404.
test('addresses that moved forward to a page of the site, in one step', async () => {
  const redirects = await siteRedirects()
  assert.ok(redirects.some((r) => r.from === '/projects/language-map' && r.to === '/projects/world-statistics'))
  assert.ok(redirects.some((r) => r.from === '/projects/listelusk' && r.to === '/projects/housemouse'))
  const moved = new Set(redirects.map((r) => r.from))
  for (const redirect of redirects) {
    assert.ok(!paths.has(redirect.from), `${redirect.from} is still a page`)
    assert.ok(paths.has(redirect.to), `${redirect.from} forwards to ${redirect.to}, which is not a page`)
    assert.ok(!moved.has(redirect.to), `${redirect.from} forwards to an address that forwards on`)
    const html = redirectPage({ to: `${redirect.to}/`, title: 'x', label: 'x' })
    assert.equal(forwardsTo(html), `${redirect.to}/`)
    assert.ok(html.includes(`<link rel="canonical" href="https://andeplane.github.io${redirect.to}/">`))
  }
})

test('the project that the Language Similarity Map became has a page', () => {
  assert.ok(paths.has('/projects/world-statistics'))
  assert.ok(!paths.has('/projects/language-map'))
})

// Chat apps and social sites show a link preview only for a modest JPG/PNG;
// an SVG, a GIF or a multi-MB screenshot gives a bare link.
test('every page has a small 1200x630 link-preview picture that exists', async () => {
  const { statSync, readFileSync } = await import('node:fs')
  const publicDir = new URL('../../public/', import.meta.url).pathname
  for (const route of routes) {
    assert.match(route.image, /^\/thumbs\/og\/.+\.jpg(\?.*)?$/, `${route.path} preview ${route.image}`)
    const file = publicDir + route.image.slice(1).split("?")[0]
    const size = statSync(file).size
    assert.ok(size < 300_000, `${route.image} is ${size} bytes; keep previews under 300 KB`)
    const jpg = readFileSync(file)
    // Width and height from the JPEG's SOF marker.
    let i = 2
    while (i < jpg.length && !(jpg[i] === 0xff && jpg[i + 1] >= 0xc0 && jpg[i + 1] <= 0xc2)) i += 2 + jpg.readUInt16BE(i + 2)
    assert.deepEqual([jpg.readUInt16BE(i + 7), jpg.readUInt16BE(i + 5)], [1200, 630], `${route.image} size`)
  }
})
