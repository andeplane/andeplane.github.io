import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { thumbnailFor } from '../../src/lib/thumbnail.ts'

const root = new URL('../../', import.meta.url).pathname
const files = readdirSync(join(root, 'src/content/projects')).map(f => join(root, 'src/content/projects', f))
const screenshots = files.flatMap(f => [...readFileSync(f, 'utf8').matchAll(/screenshot:\s*['"]([^'"]+)['"]/g)].map(m => m[1]))

test('every project screenshot has a small card thumbnail', () => {
  assert.ok(screenshots.length > 20)
  for (const src of screenshots) {
    const thumb = thumbnailFor(src).split('?')[0]
    if (thumb.endsWith('.svg')) continue
    const path = join(root, 'public', thumb)
    assert.ok(existsSync(path), `missing ${thumb}: run python3 scripts/build-thumbnails.py`)
    assert.ok(statSync(path).size < 150_000, `${thumb} is larger than 150 KB`)
  }
})

test('thumbnailFor maps originals to webp thumbs and keeps cache-busting queries', () => {
  assert.equal(thumbnailFor('/projects/a/preview.png'), '/thumbs/projects/a/preview.webp')
  assert.equal(thumbnailFor('/projects/a/preview.jpg?v=1'), '/thumbs/projects/a/preview.webp?v=1')
  assert.equal(thumbnailFor('/blog/x/preview.svg'), '/blog/x/preview.svg')
})
