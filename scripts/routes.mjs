// Every URL the router can serve, with the title and description that page
// should ship in its HTML. GitHub Pages has no server-side rewrite, so each of
// these needs a real file on disk (build-seo.mjs) or it 404s on direct load —
// which is also why a crawler could never index the site while it used hashes.
import { readdir, readFile } from 'node:fs/promises'
import { ogImageFor } from '../src/lib/thumbnail.ts'

export const SITE_URL = 'https://andeplane.github.io'
const SUFFIX = 'Anders Hafreager (andeplane)'

const CONTENT = new URL('../src/content/', import.meta.url)

/** The site's own card (scripts/build-og-cards.py), for pages without a picture of their own. */
export const DEFAULT_OG_IMAGE = '/thumbs/og/home.jpg'

const STATIC_ROUTES = [
  {
    path: '/experiments/constellation',
    title: 'The light we leave',
    description: 'An interactive short story about family, time, and the people who become part of our sky. Make a constellation of your own.',
    image: '/projects/constellation/preview.jpg',
  },
  {
    path: '/experiments/pendulum-writer',
    title: 'Pendulum Writer',
    description: 'Type a name or draw a shape, and fit the swings of a frame hung with pendulums so its pencil writes it. Edit the oscillations and watch the drawing change.',
    image: '/projects/pendulum-writer/preview.png',
  },
  {
    path: '/hardware',
    title: 'Hardware',
    description: 'Printed mechanisms and robots, with editable CAD, component lists, assembly guides, and physical prototype experiments.',
    image: '/hardware/kiwi/concept.webp',
  },
  {
    path: '/hardware/kiwi',
    title: 'Kiwi · Home robot',
    description: 'Choose a vision-only 29 cm omni-wheel robot: one front camera, three cameras or a stereo pair, each with its own CAD, parts and NOK budget.',
    image: '/hardware/kiwi/concept.webp',
  },
  ...[
    ['front-camera', 'One front camera', 'A basic front-facing USB camera on a three-wheel robot. Separate CAD, printable files, parts list and a complete NOK budget.'],
    ['three-cameras', 'Front, left and right cameras', 'Three inexpensive USB cameras for wider coverage. A distinct robot model, powered USB hub, printable parts and a complete NOK budget.'],
    ['stereo', 'Stereo camera pair', 'A synchronized stereo camera pair for host-computed depth. Separate CAD, print files, calibration plan, parts and a complete NOK budget.'],
  ].map(([id, title, description]) => ({ path: `/hardware/kiwi/${id}`, title: `Kiwi · ${title}`, description, image: '/hardware/kiwi/concept.webp' })),
  {
    path: '/games',
    title: 'Games',
    description: 'Play Broadside, Fuse Riders, and more browser games: pirate treasures, neon races, tower defence, and playful worlds.',
    image: '/projects/broadside/preview.jpg',
  },
  {
    path: '/projects',
    title: 'Projects',
    description:
      'Browser-native simulations and tools: finite elements, molecular dynamics, ray tracing, acoustics and games, each running entirely in a tab.',
  },
  {
    path: '/blog',
    title: 'Writing',
    description:
      'Posts on physics, numerical methods, graphics and music — each one built around something interactive you can poke at.',
  },
  {
    path: '/about',
    title: 'About',
    description:
      'Anders Hafreager (andeplane) — Vice President of Engineering at Cognite, with a PhD in computational physics from the University of Oslo.',
  },
  {
    path: '/interests',
    title: 'Interests',
    description: 'Maths, physics, space, 3D rendering and music, explored through things that run in a browser.',
  },
  {
    path: '/interests/physics',
    title: 'Physics',
    description: 'Molecular dynamics, statistical mechanics and relativity, as interactive experiments rather than equations on a page.',
  },
  {
    path: '/interests/space',
    title: 'Space',
    description: 'How rockets work, from first principles to orbit: thrust, the rocket equation, nozzles, engine cycles, SpaceX Merlin and Raptor, and the flight to orbit, as experiments you run.',
    image: '/projects/rockets/preview.png',
  },
  {
    path: '/interests/music',
    title: 'Music',
    description: 'Intervals, tuning and wind-instrument acoustics, taught through simulations you can play.',
  },
  {
    path: '/interests/3d-rendering',
    title: '3D rendering',
    description: 'Ray tracing, implicit surfaces and GPU rendering — from a sphere in a pixel shader to a quartic torus.',
  },
  {
    path: '/interests/neural-operators/fno-sketch',
    title: 'One FNO layer, from a student’s sketch',
    description:
      'A hand-drawn notebook page on one Fourier Neural Operator layer, brought to life on a 5×5 grid: lift, Fourier transform, truncation, R(k) mixing, inverse and projection, every number computed live.',
  },
]

// Mirrors the `tabs` array in src/features/neural-operators/NeuralOperators.tsx.
const NEURAL_OPERATOR_TABS = [
  ['overview', 'Start here'],
  ['labs', 'Learning labs'],
  ['concepts', 'Concepts'],
  ['graph', 'Literature graph'],
  ['timeline', 'Timeline'],
  ['reading', 'Papers & reading'],
]

function frontmatter(raw) {
  const block = /^---\r?\n([\s\S]*?)\r?\n---/.exec(raw)
  if (!block) return {}
  const data = {}
  for (const line of block[1].split(/\r?\n/)) {
    const sep = line.indexOf(':')
    if (sep === -1) continue
    const key = line.slice(0, sep).trim()
    if (!key) continue
    try {
      data[key] = JSON.parse(line.slice(sep + 1).trim())
    } catch {
      data[key] = line.slice(sep + 1).trim()
    }
  }
  return data
}

async function blogRoutes() {
  const dir = new URL('blog/', CONTENT)
  const files = (await readdir(dir)).filter((f) => f.endsWith('.md'))
  return Promise.all(
    files.map(async (file) => {
      const slug = file.replace(/\.md$/, '')
      const { title, description, date } = frontmatter(await readFile(new URL(file, dir), 'utf8'))
      return {
        path: `/blog/${slug}`,
        title: title ?? slug,
        description: description ?? '',
        image: `/thumbs/og/blog/${slug}.jpg`,
        date,
      }
    })
  )
}

/**
 * Addresses that moved: the old path and the path it forwards to. build-seo.mjs
 * writes a forwarding page at each old path (GitHub Pages has no redirects), and
 * the old paths stay out of the sitemap.
 */
export async function siteRedirects() {
  const { PROJECT_REDIRECTS } = await import(new URL('redirects.ts', CONTENT).href)
  return Object.entries(PROJECT_REDIRECTS).map(([from, to]) => ({
    from: `/projects/${from}`,
    to: `/projects/${to}`,
  }))
}

async function projectRoutes() {
  const dir = new URL('projects/', CONTENT)
  const files = (await readdir(dir)).filter((f) => f.endsWith('.ts'))
  return Promise.all(
    files.map(async (file) => {
      // Type stripping lets us read the real module instead of regexing it, so
      // a renamed field breaks the build rather than silently emptying a tag.
      const { default: project } = await import(new URL(file, dir).href)
      return {
        path: `/projects/${project.slug}`,
        title: project.title,
        description: project.description.replace(/\s+/g, ' ').trim(),
        image: project.screenshot,
      }
    })
  )
}

/** Every indexable route, homepage first. */
export async function siteRoutes() {
  const [blog, projects] = await Promise.all([blogRoutes(), projectRoutes()])
  const neural = NEURAL_OPERATOR_TABS.map(([id, label], i) => ({
    path: i === 0 ? '/interests/neural-operators' : `/interests/neural-operators/${id}`,
    title: `${label} · Neural operators`,
    description:
      'A reading path through neural operators: what the papers establish, what they do not, and interactive labs for the mechanisms behind them.',
  }))

  return [
    { path: '/', title: null, description: null }, // index.html already carries these
    ...STATIC_ROUTES,
    ...neural,
    ...projects.sort((a, b) => a.path.localeCompare(b.path)),
    ...blog.sort((a, b) => a.path.localeCompare(b.path)),
  ].map((r) => ({
    ...r,
    title: r.title ? `${r.title} · ${SUFFIX}` : null,
    // Chat apps and social sites want a 1200x630 JPG or PNG, not an SVG, GIF or a 5 MB screenshot.
    image: r.image?.startsWith('/thumbs/og/') ? r.image : r.image && !r.image.endsWith('.svg') ? ogImageFor(r.image) : DEFAULT_OG_IMAGE,
  }))
}

/** Route paths declared in the router, with `:param` segments expanded. */
export async function routerPaths() {
  const src = await readFile(new URL('../src/router/routes.tsx', import.meta.url), 'utf8')
  return [...src.matchAll(/path: '([^']+)'/g)].map((m) => m[1]).filter((p) => p !== '/' && p !== '*')
}
