import { useMemo } from 'react'
import type { ProjectMeta } from '@/types'
import { featuredSlugs } from '@/content/featured'
import { sortProjects } from '@/lib/projectList'

const modules = import.meta.glob<{ default: ProjectMeta }>('/src/content/projects/*.ts', { eager: true })

/** All projects in featured order. Shared by the Projects page and the homepage Featured grid. */
export function useProjects(): ProjectMeta[] {
  return useMemo(() => sortProjects(Object.values(modules).map((m) => m.default), 'featured', featuredSlugs), [])
}

export function useProject(slug: string): ProjectMeta | undefined {
  return useMemo(() => {
    return Object.values(modules)
      .map((m) => m.default)
      .find((p) => p.slug === slug)
  }, [slug])
}
