import { Link } from 'react-router-dom'

/** Shown for any address the site does not have, inside the normal page frame. */
export default function NotFound() {
  return (
    <div style={{ textAlign: 'center', padding: '4rem 0' }}>
      <p style={{ fontSize: '0.85rem', letterSpacing: '0.1em', color: 'var(--color-text-muted)', margin: '0 0 0.75rem' }}>404</p>
      <h1 style={{ fontSize: '2rem', fontWeight: 800, color: '#fff', margin: '0 0 1rem' }}>This page doesn't exist</h1>
      <p style={{ color: 'var(--color-text-muted)', margin: '0 auto 2rem', maxWidth: '45ch', lineHeight: 1.6 }}>
        The link may be old or mistyped. The projects, games and posts are all still here.
      </p>
      <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap' }}>
        <Link to="/projects" className="button-primary">See all projects</Link>
        <Link to="/" className="button-secondary">Go to the homepage</Link>
      </div>
    </div>
  )
}
