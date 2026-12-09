import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { largeFor, ogImageFor, thumbnailFor, videoFor } from '../../src/lib/thumbnail.ts'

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

test('every project screenshot has a page-size WebP (and a video for GIFs)', () => {
  for (const src of screenshots) {
    if (src.endsWith('.svg')) continue
    for (const derived of [largeFor(src), videoFor(src)]) {
      if (!derived) continue
      const path = join(root, 'public', derived.split('?')[0])
      assert.ok(existsSync(path), `missing ${derived}: run python3 scripts/build-thumbnails.py`)
      assert.ok(statSync(path).size < 2_000_000, `${derived} is larger than 2 MB`)
    }
  }
})

test('derived picture paths', () => {
  assert.equal(largeFor('/projects/a/preview.png'), '/thumbs/large/projects/a/preview.webp')
  assert.equal(videoFor('/projects/a/preview.gif'), '/thumbs/large/projects/a/preview.mp4')
  assert.equal(videoFor('/projects/a/preview.png'), undefined)
  assert.equal(ogImageFor('/projects/a/preview.png?v=2'), '/thumbs/og/projects/a/preview.jpg?v=2')
})
