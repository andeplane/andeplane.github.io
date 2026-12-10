import type { ProjectMeta } from '../types/index.ts'

export const projectCategories = [
  { id: 'physics', label: 'Physics' },
  { id: 'space', label: 'Space' },
  { id: 'computer-science', label: 'Computer science' },
  { id: 'hardware', label: 'Hardware' },
  { id: 'games', label: 'Games' },
  { id: 'ai-tools', label: 'AI & tools' },
  { id: 'other', label: 'Other' },
] as const

export function matchesCategory(project: ProjectMeta, category: string): boolean {
  const physics = project.tags.some(tag => ['Physics', 'Finite Elements', 'Quantum Computing', 'LAMMPS', 'Fluid Dynamics'].includes(tag))
  // A project can be in several categories at once: a rocket simulation is Physics and Space.
  const space = project.tags.includes('Space')
  const computerScience = project.tags.includes('Computer Science')
  const hardware = project.tags.includes('Hardware')
  const games = project.tags.includes('Game') || project.slug === 'lunarlander'
  const tools = project.tags.some(tag => ['AI', 'Machine Learning', 'LLM', 'SaaS'].includes(tag))
  switch (category) {
    case 'physics': return physics
    case 'space': return space
    case 'computer-science': return computerScience
    case 'hardware': return hardware
    case 'games': return games
    case 'ai-tools': return tools
    case 'other': return !physics && !space && !computerScience && !hardware && !games && !tools
    default: return true
  }
}
