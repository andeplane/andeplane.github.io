// Pre-builds the HTML of the main pages at build time (scripts/build-seo.mjs),
// so a visitor on a slow connection sees the page before the script arrives,
// and a crawler reads real text instead of an empty <div id="root">.
// main.tsx then hydrates that HTML instead of drawing the page from scratch.
import { StrictMode } from 'react'
import { prerenderToNodeStream } from 'react-dom/static'
import { createStaticHandler, createStaticRouter, StaticRouterProvider } from 'react-router-dom'
import { routes } from '@/router/routes'

const handler = createStaticHandler(routes)

export async function render(path: string): Promise<string> {
  const context = await handler.query(new Request(`https://andeplane.github.io${path}`))
  if (context instanceof Response) throw new Error(`${path} answered with a redirect`)
  const router = createStaticRouter(handler.dataRoutes, context)
  const { prelude } = await prerenderToNodeStream(
    <StrictMode>
      <StaticRouterProvider router={router} context={context} hydrate={false} />
    </StrictMode>,
  )
  let html = ''
  for await (const chunk of prelude) html += chunk
  return html
}
