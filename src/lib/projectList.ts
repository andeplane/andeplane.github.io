import { projectCaptions } from '../content/projectCaptions.ts'
import type { ProjectMeta } from '../types/index.ts'
import { matchesCategory, projectCategories, type ProjectCategoryId } from './projectCategories.ts'

export const sortOptions = [
  { id: 'featured', label: 'Featured' },
  { id: 'newest', label: 'Newest' },
  { id: 'name', label: 'A–Z' },
  { id: 'category', label: 'Category' },
] as const

export type SortId = (typeof sortOptions)[number]['id']

export function parseSort(value: string | null): SortId {
  return sortOptions.find(option => option.id === value)?.id ?? 'featured'
}

/** The first category a project belongs to, in menu order ("other" if none). */
export function primaryCategory(project: ProjectMeta): ProjectCategoryId {
  return projectCategories.find(c => c.id !== 'other' && matchesCategory(project, c.id))?.id ?? 'other'
}

const byName = (a: ProjectMeta, b: ProjectMeta) => a.title.localeCompare(b.title, 'en', { sensitivity: 'base' })
const byNewest = (a: ProjectMeta, b: ProjectMeta) => b.date.localeCompare(a.date) || byName(a, b)

export function byFeatured(featured: readonly string[]) {
  const rank = new Map(featured.map((slug, index) => [slug, index]))
  return (a: ProjectMeta, b: ProjectMeta) =>
    (rank.get(a.slug) ?? featured.length) - (rank.get(b.slug) ?? featured.length) || byNewest(a, b)
}

/** Every word of the query must appear in the title, caption, description, tags or category. */
export function matchesQuery(project: ProjectMeta, query: string): boolean {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  if (!words.length) return true
  const category = projectCategories.filter(c => c.id !== 'other' && matchesCategory(project, c.id)).map(c => c.label)
  const haystack = [project.title, projectCaptions[project.slug], project.description, ...project.tags, ...category].join(' ').toLowerCase()
  return words.every(word => haystack.includes(word))
}

export function sortProjects(projects: ProjectMeta[], sort: SortId, featured: readonly string[]): ProjectMeta[] {
  const sorted = [...projects]
  if (sort === 'newest') return sorted.sort(byNewest)
  if (sort === 'name') return sorted.sort(byName)
  const featuredOrder = byFeatured(featured)
  if (sort === 'category') {
    const order = new Map(projectCategories.map((c, index) => [c.id as string, index]))
    return sorted.sort((a, b) => order.get(primaryCategory(a))! - order.get(primaryCategory(b))! || featuredOrder(a, b))
  }
  return sorted.sort(featuredOrder)
}

/** Groups an already-sorted list by primary category, keeping menu order. */
export function groupByCategory(projects: ProjectMeta[]) {
  return projectCategories
    .map(category => ({ category, projects: projects.filter(p => primaryCategory(p) === category.id) }))
    .filter(group => group.projects.length > 0)
}
