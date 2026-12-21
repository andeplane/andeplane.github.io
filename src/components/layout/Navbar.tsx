import { useEffect, useRef } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { ChevronDown } from 'lucide-react'
import { projectCategories } from '@/lib/projectCategories'
import './navbar.css'

const links = [
  { to: '/', label: 'Home' },
  { to: '/projects', label: 'Projects' },
  { to: '/interests', label: 'Interests' },
  { to: '/blog', label: 'Blog' },
  { to: '/about', label: 'About' },
]

export default function Navbar() {
  const location = useLocation()
  const projectsActive = /^\/(projects|hardware|games)(\/|$)/.test(location.pathname)
  const onProjects = /^\/projects\/?$/.test(location.pathname)
  const category = onProjects ? new URLSearchParams(location.search).get('category') : null
  const menu = useRef<HTMLDetailsElement>(null)
  const projects = useRef<HTMLDivElement>(null)
  const categories = useRef<HTMLDetailsElement>(null)
  const openedByHover = useRef(false)

  // Keep the disclosures native so links work in the prerendered page too.
  useEffect(() => {
    const close = () => {
      if (menu.current) menu.current.open = false
      if (categories.current) categories.current.open = false
      openedByHover.current = false
    }
    const outside = (event: Event) => {
      if (!(event.target instanceof Node)) return
      if (!menu.current?.contains(event.target) && !projects.current?.contains(event.target)) close()
    }
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      const open = menu.current?.open ? menu.current : categories.current
      if (open?.open && open.contains(document.activeElement)) open.querySelector('summary')?.focus()
      close()
    }
    const compact = window.matchMedia('(max-width: 45rem)')
    close()
    compact.addEventListener('change', close)
    document.addEventListener('pointerdown', outside)
    document.addEventListener('focusin', outside)
    document.addEventListener('keydown', escape)
    return () => {
      compact.removeEventListener('change', close)
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('focusin', outside)
      document.removeEventListener('keydown', escape)
    }
  }, [location])

  const categoryLinks = (
    <nav className="project-category-links" aria-label="Project categories">
      {projectCategories.map(({ id, label }) => (
        <Link key={id} to={`/projects?category=${id}`} aria-current={category === id ? 'page' : undefined}>
          {label}
        </Link>
      ))}
    </nav>
  )

  const pageLink = ({ to, label }: typeof links[number]) => to === '/projects' ? (
    <Link key={to} to={to} className={projectsActive ? 'is-active' : undefined}
      aria-current={onProjects && !category ? 'page' : undefined}>{label}</Link>
  ) : (
    <NavLink key={to} to={to} end={to === '/'}>{label}</NavLink>
  )

  return (
    <header className="site-header">
      <nav className="site-nav" aria-label="Main navigation">
        <Link className="site-brand" to="/">andeplane</Link>

        <details ref={menu} className="site-menu">
          <summary>Menu <ChevronDown size={16} aria-hidden="true" /></summary>
          <div className="site-menu-panel">
            {links.map(pageLink)}
            <div className="category-label">Project categories</div>
            {categoryLinks}
          </div>
        </details>

        <div className="site-links">
          {links.map(page => page.to === '/projects' ? (
            <div key={page.to} ref={projects} className="projects-nav"
              onPointerEnter={event => {
                if (event.pointerType !== 'mouse' || !categories.current || categories.current.open) return
                openedByHover.current = true
                categories.current.open = true
              }}
              onPointerLeave={event => {
                if (event.pointerType !== 'mouse' || !categories.current) return
                openedByHover.current = false
                if (!event.currentTarget.contains(document.activeElement)) categories.current.open = false
              }}>
              {pageLink(page)}
              <details ref={categories}>
                <summary aria-label="Show project categories" onClick={event => {
                  if (event.detail > 0 && openedByHover.current) event.preventDefault()
                  openedByHover.current = false
                }} onKeyDown={event => {
                  if (event.key !== 'ArrowDown' || !categories.current) return
                  event.preventDefault()
                  categories.current.open = true
                  categories.current.querySelector('a')?.focus()
                }}>
                  <ChevronDown size={16} aria-hidden="true" />
                </summary>
                <div className="projects-dropdown">
                  <Link to="/projects">All projects</Link>
                  {categoryLinks}
                </div>
              </details>
            </div>
          ) : pageLink(page))}
        </div>
      </nav>
    </header>
  )
}
