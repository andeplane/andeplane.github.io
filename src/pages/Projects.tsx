import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Search, X } from 'lucide-react'
import { matchesCategory, projectCategories } from '@/lib/projectCategories'
import { groupByCategory, matchesQuery, parseSort, sortOptions, sortProjects, type SortId } from '@/lib/projectList'
import { featuredSlugs } from '@/content/featured'
import { useProjects } from '@/hooks/useProjects'
import ProjectCard from '@/components/projects/ProjectCard'
import type { ProjectMeta } from '@/types'
import './projects.css'

function ProjectGrid({ projects, grouped }: { projects: ProjectMeta[]; grouped?: boolean }) {
  return (
    <div className="project-grid">
      {projects.map((p) => <ProjectCard key={p.slug} project={p} grouped={grouped} />)}
    </div>
  )
}

export default function Projects() {
  const [params, setParams] = useSearchParams()
  const searchRef = useRef<HTMLInputElement>(null)
  const category = projectCategories.find(item => item.id === params.get('category'))
  const urlQuery = params.get('q') ?? ''
  // The box keeps its own text so fast typing never waits on the URL; the URL
  // follows it (for sharing and Back), and a change from elsewhere flows back.
  const [query, setQuery] = useState(urlQuery)
  // A router transition can finish after the next keystroke. Only navigation
  // from elsewhere (e.g. Back) should replace the text we just entered.
  const written = useRef(urlQuery)
  useEffect(() => {
    if (urlQuery !== written.current) {
      written.current = urlQuery
      setQuery(urlQuery)
    }
  }, [urlQuery])

  // A sort or category change can finish while the visitor is still typing.
  // Restart the pending URL update with the latest filters in that case.
  useEffect(() => {
    if (query === urlQuery) return
    const timer = window.setTimeout(() => {
      written.current = query
      setParams(prev => {
        const next = new URLSearchParams(prev)
        if (query) next.set('q', query)
        else next.delete('q')
        return next
      }, { replace: true, preventScrollReset: true })
    }, 250)
    return () => window.clearTimeout(timer)
  }, [query, urlQuery, setParams])
  const deferredQuery = useDeferredValue(query)
  const sort = parseSort(params.get('sort'))
  const all = useProjects()

  const projects = useMemo(
    () => sortProjects(all.filter(p => matchesCategory(p, category?.id ?? 'all') && matchesQuery(p, deferredQuery)), sort, featuredSlugs),
    [all, category?.id, deferredQuery, sort],
  )

  // Press "/" anywhere on the page to jump to the filter box.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return
      if (target && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))) return
      e.preventDefault()
      searchRef.current?.focus()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const update = (changes: Record<string, string | null>, replace = false) => {
    setParams(prev => {
      const next = new URLSearchParams(prev)
      for (const [key, value] of Object.entries(changes)) {
        if (value) next.set(key, value)
        else next.delete(key)
      }
      return next
    }, { replace, preventScrollReset: true })
  }

  // Clear the current history entry immediately, even when a category is
  // opened before the typing delay expires and Back is pressed afterwards.
  const setText = (value: string) => {
    setQuery(value)
    if (!value && urlQuery) {
      written.current = ''
      update({ q: null }, true)
    }
  }

  const linkTo = (categoryId: string | null) => {
    const next = new URLSearchParams(params)
    if (query) next.set('q', query)
    else next.delete('q')
    if (categoryId) next.set('category', categoryId)
    else next.delete('category')
    const search = next.toString()
    return search ? `/projects?${search}` : '/projects'
  }

  const setSort = (id: SortId) => update({ sort: id === 'featured' ? null : id, q: query || null })
  const filtered = query.trim() !== '' || !!category

  return (
    <div>
      <div style={{ marginBottom: '2.5rem' }}>
        <h1 style={{ fontSize: '2.25rem', fontWeight: 800, color: '#fff', margin: '0 0 0.75rem', letterSpacing: '-0.02em' }}>
          {category?.label ?? 'Projects'}
        </h1>
        <p style={{ color: 'var(--color-text-muted)', fontSize: '1.05rem', margin: 0, maxWidth: '55ch' }}>
          Browse my simulations, games, tools and experiments. Search by topic or technology.
        </p>
      </div>

      <div className="project-toolbar">
        <div className="project-search">
          <Search size={18} aria-hidden="true" />
          <input
            ref={searchRef}
            type="search"
            value={query}
            onChange={e => setText(e.target.value)}
            onKeyDown={e => { if (e.key === 'Escape' && query) { e.preventDefault(); setText('') } }}
            placeholder="Filter projects…"
            aria-label="Filter projects by name, description or tag"
            autoComplete="off"
            spellCheck={false}
          />
          {query ? (
            <button type="button" className="project-search-clear" onClick={() => { setText(''); searchRef.current?.focus() }} aria-label="Clear filter">
              <X size={16} aria-hidden="true" />
            </button>
          ) : <kbd aria-hidden="true">/</kbd>}
        </div>

        <div className="project-sort" role="group" aria-label="Sort projects">
          <span className="project-sort-label" aria-hidden="true">Sort</span>
          {sortOptions.map(option => (
            <button
              key={option.id}
              type="button"
              aria-pressed={sort === option.id}
              onClick={() => setSort(option.id)}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      <nav className="project-filters" aria-label="Filter projects by category">
        <Link to={linkTo(null)} aria-current={!category ? 'page' : undefined}>All</Link>
        {projectCategories.map(item => <Link key={item.id} to={linkTo(item.id)} aria-current={category?.id === item.id ? 'page' : undefined}>{item.label}</Link>)}
      </nav>

      <p className="project-count" aria-live="polite">
        {projects.length === all.length ? `${all.length} projects` : `${projects.length} of ${all.length} projects`}
      </p>

      {projects.length === 0 ? (
        <div className="project-empty">
          <p>No projects match {query.trim() ? <>“{query.trim()}”</> : 'this filter'}{category && query.trim() ? <> in {category.label}</> : null}.</p>
          {filtered && <Link to="/projects" onClick={() => setQuery('')} className="project-empty-reset">Show all projects</Link>}
        </div>
      ) : sort === 'category' ? (
        groupByCategory(projects).map(group => (
          <section key={group.category.id} className="project-group" aria-labelledby={`group-${group.category.id}`}>
            <h2 id={`group-${group.category.id}`}>
              {group.category.label}
              <span>{group.projects.length}</span>
            </h2>
            <ProjectGrid projects={group.projects} grouped />
          </section>
        ))
      ) : (
        <ProjectGrid projects={projects} />
      )}
    </div>
  )
}
