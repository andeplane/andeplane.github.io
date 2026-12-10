import type { ReactNode } from 'react'
import { isRouteErrorResponse, Link, useRouteError } from 'react-router-dom'
import NotFound from './NotFound'

const RELOAD_KEY = 'route-error-reloaded'

/**
 * A page's code is fetched only when it is first opened. After a deploy, the
 * files an open tab expects are gone, and the fetch fails. Reloading once picks
 * up the new version; remembering when we last did so stops a reload loop if
 * the failure is something else, such as the network being down.
 */
function isStaleChunk(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error)
  return /dynamically imported module|Importing a module script failed|error loading dynamically imported module|Unable to preload CSS/i.test(message)
}

export default function RouteError() {
  const error = useRouteError()

  if (isRouteErrorResponse(error) && error.status === 404) return <ErrorFrame><NotFound /></ErrorFrame>

  const lastReload = Number(sessionStorage.getItem(RELOAD_KEY) ?? 0)
  if (isStaleChunk(error) && Date.now() - lastReload > 30_000) {
    sessionStorage.setItem(RELOAD_KEY, String(Date.now()))
    window.location.reload()
    return null
  }

  return (
    <ErrorFrame>
      <div style={{ textAlign: 'center', padding: '4rem 0' }}>
        <h1 style={{ fontSize: '2rem', fontWeight: 800, color: '#fff', margin: '0 0 1rem' }}>Something went wrong</h1>
        <p style={{ color: 'var(--color-text-muted)', margin: '0 auto 2rem', maxWidth: '45ch', lineHeight: 1.6 }}>
          This page didn't load properly. Reloading usually fixes it, especially if the site was just updated.
        </p>
        <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap' }}>
          <button type="button" className="button-primary" onClick={() => window.location.reload()}>Reload the page</button>
          <Link to="/" className="button-secondary" reloadDocument>Go to the homepage</Link>
        </div>
      </div>
    </ErrorFrame>
  )
}

// The error screen replaces the whole layout, so it draws its own minimal frame.
function ErrorFrame({ children }: { children: ReactNode }) {
  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <header style={{ borderBottom: '1px solid var(--color-border)', padding: '1.25rem 1.5rem' }}>
        <div style={{ maxWidth: '1200px', margin: '0 auto' }}>
          <a href="/" style={{ color: '#fff', fontWeight: 700, textDecoration: 'none', fontSize: '1.1rem' }}>andeplane</a>
        </div>
      </header>
      <main style={{ flex: 1, maxWidth: '1200px', width: '100%', margin: '0 auto', padding: '3rem 1.5rem' }}>{children}</main>
    </div>
  )
}
