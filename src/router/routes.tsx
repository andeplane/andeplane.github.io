import { lazy, Suspense } from 'react'
import type { ReactNode } from 'react'
import type { RouteObject } from 'react-router-dom'
import Layout from '@/components/layout/Layout'
import Home from '@/pages/Home'
import Projects from '@/pages/Projects'
import NotFound from '@/components/errors/NotFound'
import RouteError from '@/components/errors/RouteError'

// Only the homepage and the projects list ship in the first script. Every
// other page, and the Markdown/KaTeX renderer most of them use, loads when
// it is first opened.
const ProjectDetail = lazy(() => import('@/pages/ProjectDetail'))
const Blog = lazy(() => import('@/pages/Blog'))
const BlogPost = lazy(() => import('@/pages/BlogPost'))
const About = lazy(() => import('@/pages/About'))
const Music = lazy(() => import('@/pages/Music'))
const Rendering = lazy(() => import('@/pages/Rendering'))

const Games = lazy(() => import('@/pages/Games'))
const Hardware = lazy(() => import('@/pages/Hardware'))
const Kiwi = lazy(() => import('@/features/kiwi/Kiwi'))
const Interests = lazy(() => import('@/pages/Interests'))
const Physics = lazy(() => import('@/pages/Physics'))
const Space = lazy(() => import('@/pages/Space'))
const NeuralOperators = lazy(() => import('@/features/neural-operators/NeuralOperators'))
const FnoSketch = lazy(() => import('@/features/fno-sketch/FnoSketch'))
const Constellation = lazy(() => import('@/features/constellation/Constellation'))
const PendulumWriter = lazy(() => import('@/features/pendulum-writer/PendulumWriter'))

// Holds the page's height while its code loads, so the footer doesn't jump up.
function Page({ children }: { children: ReactNode }) {
  return <Suspense fallback={<div aria-hidden="true" style={{ minHeight: '60vh' }} />}>{children}</Suspense>
}

export const routes: RouteObject[] = [
  { path: 'experiments/constellation', errorElement: <RouteError />, element: <Suspense fallback={<div aria-hidden="true" style={{ background: '#080e1b', minHeight: '100svh' }} />}><Constellation /></Suspense> },
  {
    path: '/',
    element: <Layout />,
    errorElement: <RouteError />,
    children: [
      { index: true, element: <Home /> },
      { path: 'projects', element: <Projects /> },
      { path: 'experiments/pendulum-writer', element: <Suspense fallback={<p>Loading the pendulum writer…</p>}><PendulumWriter /></Suspense> },
      { path: 'games', element: <Suspense fallback={<p>Loading games…</p>}><Games /></Suspense> },
      { path: 'hardware', element: <Suspense fallback={<p>Loading hardware…</p>}><Hardware /></Suspense> },
      { path: 'hardware/kiwi', element: <Suspense fallback={<p>Loading Kiwi…</p>}><Kiwi /></Suspense> },
      { path: 'hardware/kiwi/:variant', element: <Suspense fallback={<p>Loading Kiwi…</p>}><Kiwi /></Suspense> },
      { path: 'interests', element: <Suspense fallback={<p>Loading interests…</p>}><Interests /></Suspense> },
      { path: 'interests/physics', element: <Suspense fallback={<p>Loading physics…</p>}><Physics /></Suspense> },
      { path: 'interests/space', element: <Suspense fallback={<p>Loading space…</p>}><Space /></Suspense> },
      { path: 'interests/music', element: <Page><Music /></Page> },
      { path: 'interests/3d-rendering', element: <Page><Rendering /></Page> },
      { path: 'interests/neural-operators/fno-sketch', element: <Suspense fallback={<p>Loading…</p>}><FnoSketch /></Suspense> },
      { path: 'interests/neural-operators/:tab?', element: <Suspense fallback={<p>Loading research…</p>}><NeuralOperators /></Suspense> },
      { path: 'projects/:slug', element: <Page><ProjectDetail /></Page> },
      { path: 'blog', element: <Page><Blog /></Page> },
      { path: 'blog/:slug', element: <Page><BlogPost /></Page> },
      { path: 'about', element: <Page><About /></Page> },
      { path: '*', element: <NotFound /> },
    ],
  },
]
