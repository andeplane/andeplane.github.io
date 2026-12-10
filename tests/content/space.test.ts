// The Space page lists the chapters of the rocket series, which lives in its own
// package under demos/rockets. This keeps the two lists identical.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { CHAPTERS, PARTS, SERIES_PATH } from '../../demos/rockets/src/series.ts'

const page = readFileSync(new URL('../../src/pages/Space.tsx', import.meta.url), 'utf8')

test('the Space page lists every chapter of To Orbit, in order, under the right part', () => {
  const slugs = [...page.matchAll(/slug: '([a-z-]+)'/g)].map((m) => m[1])
  assert.deepEqual(slugs, CHAPTERS.map((chapter) => chapter.slug))
  const questions = [...page.matchAll(/question: (?:'((?:[^'\\]|\\.)*)'|"([^"]*)")/g)].map((m) => (m[1] ?? m[2]).replace(/\\'/g, "'"))
  assert.deepEqual(questions, CHAPTERS.map((chapter) => chapter.question))
  const titles = [...page.matchAll(/title: '([^']+)',\n\s+chapters:/g)].map((m) => m[1])
  assert.deepEqual(titles, PARTS.map((part) => part.title))
  assert.match(page, new RegExp(`SERIES_URL = '${SERIES_PATH}'`))
})
