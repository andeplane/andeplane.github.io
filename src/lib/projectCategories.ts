import { categoriesBySlug } from '../content/projectCaptions.ts'
import type { ProjectMeta } from '../types/index.ts'

export const projectCategories = [
  { id: 'physics', label: 'Physics' },
  { id: 'computer-science', label: 'Computer science' },
  { id: 'hardware', label: 'Hardware' },
  { id: 'games', label: 'Games' },
  { id: 'ai-tools', label: 'AI & tools' },
  { id: 'space', label: 'Space' },
  { id: 'other', label: 'Other' },
] as const

export type ProjectCategoryId = (typeof projectCategories)[number]['id']

/** New projects can still be discovered before a short card caption is written. */
function inferCategories(tags: string[]): ProjectCategoryId[] {
  const ids: ProjectCategoryId[] = []
  if (tags.some(tag => ['Physics', 'Finite Elements', 'Quantum Computing', 'LAMMPS', 'Fluid Dynamics'].includes(tag))) ids.push('physics')
  if (tags.includes('Space')) ids.push('space')
  if (tags.includes('Computer Science')) ids.push('computer-science')
  if (tags.includes('Hardware')) ids.push('hardware')
  if (tags.includes('Game') || tags.includes('Games')) ids.push('games')
  if (tags.some(tag => ['AI', 'Machine Learning', 'LLM', 'SaaS', 'Coding agents'].includes(tag))) ids.push('ai-tools')
  return ids.length ? ids : ['other']
}

export function matchesCategory(project: ProjectMeta, category: string): boolean {
  const filter = projectCategories.find(c => c.id === category)
  if (!filter) return true
  return (categoriesBySlug[project.slug] ?? inferCategories(project.tags)).includes(filter.id)
}
