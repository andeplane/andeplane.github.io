import assert from 'node:assert/strict'
import { readdirSync } from 'node:fs'
import { test } from 'node:test'
import { featuredSlugs } from '../../src/content/featured.ts'
import { projectCaptions } from '../../src/content/projectCaptions.ts'
import { matchesCategory } from '../../src/lib/projectCategories.ts'
import { groupByCategory, matchesQuery, parseSort, primaryCategory, sortProjects } from '../../src/lib/projectList.ts'
import type { ProjectMeta } from '../../src/types/index.ts'

const dir = new URL('../../src/content/projects/', import.meta.url)
const projects: ProjectMeta[] = await Promise.all(
  readdirSync(dir).filter(f => f.endsWith('.ts')).map(async f => (await import(new URL(f, dir).href)).default),
)

test('every project has a valid start date', () => {
  for (const p of projects) assert.match(p.date ?? '', /^\d{4}-\d{2}-\d{2}$/, p.slug)
})

test('every featured slug names a real project, once', () => {
  const slugs = new Set(projects.map(p => p.slug))
  for (const slug of featuredSlugs) assert.ok(slugs.has(slug), `${slug} is not a project`)
  assert.equal(new Set(featuredSlugs).size, featuredSlugs.length)
})

test('featured order puts the featured list first, then the newest', () => {
  const sorted = sortProjects(projects, 'featured', featuredSlugs)
  assert.deepEqual(sorted.slice(0, featuredSlugs.length).map(p => p.slug), featuredSlugs)
  const rest = sorted.slice(featuredSlugs.length).map(p => p.date)
  assert.deepEqual(rest, [...rest].sort().reverse())
})

test('newest and name orders', () => {
  const newest = sortProjects(projects, 'newest', featuredSlugs).map(p => p.date)
  assert.deepEqual(newest, [...newest].sort().reverse())
  const names = sortProjects(projects, 'name', featuredSlugs).map(p => p.title.toLowerCase())
  for (let i = 1; i < names.length; i++) assert.ok(names[i - 1].localeCompare(names[i], 'en', { sensitivity: 'base' }) <= 0)
})

test('category order groups every project exactly once', () => {
  const sorted = sortProjects(projects, 'category', featuredSlugs)
  const groups = groupByCategory(sorted)
  assert.equal(groups.reduce((n, g) => n + g.projects.length, 0), projects.length)
  assert.deepEqual(groups.flatMap(g => g.projects), sorted)
  assert.equal(primaryCategory(projects.find(p => p.slug === 'atomify')!), 'physics')
})

test('published cards have a project and can be found using their caption', () => {
  for (const [slug, caption] of Object.entries(projectCaptions)) {
    const project = projects.find(p => p.slug === slug)
    assert.ok(project, slug)
    assert.ok(caption.trim(), slug)
    assert.ok(matchesQuery(project, caption), slug)
  }
})

test('games and coding tools remain in their categories when technology tags change', () => {
  for (const [slug, category] of [['yahtzee', 'games'], ['la-belle-lucie', 'games'], ['workalong', 'ai-tools']]) {
    const project = projects.find(p => p.slug === slug)!
    assert.equal(primaryCategory(project), category, slug)
    assert.ok(!matchesCategory(project, 'other'), slug)
    assert.ok(matchesCategory({ ...project, tags: [] }, category), slug)
  }
  const water = projects.find(p => p.slug === 'water-gpt')!
  assert.ok(matchesCategory(water, 'physics'))
  assert.ok(matchesCategory(water, 'ai-tools'))
})

test('filter matches title, tags and category words, all words required', () => {
  const atomify = projects.find(p => p.slug === 'atomify')!
  assert.ok(matchesQuery(atomify, ''))
  assert.ok(matchesQuery(atomify, 'ATOM'))
  assert.ok(matchesQuery(atomify, 'lammps physics'))
  assert.ok(!matchesQuery(atomify, 'lammps zzz'))
})

test('unknown sort values fall back to featured', () => {
  assert.equal(parseSort(null), 'featured')
  assert.equal(parseSort('bogus'), 'featured')
  assert.equal(parseSort('newest'), 'newest')
})
