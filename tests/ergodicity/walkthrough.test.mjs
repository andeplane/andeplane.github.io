import test from 'node:test'
import assert from 'node:assert/strict'
import { billiard, gasHistory, offset, radius } from '../../public/slides/ergodicity/physics.js'
import { papers, slides } from '../../public/slides/ergodicity/slides.js'

const tolerance = 1e-8
const close = (a, b) => assert.ok(Math.abs(a - b) < tolerance, a + ' differs from ' + b)

for (const periodic of [false, true]) {
  test(
    'Elastic collisions preserve energy and keep the disks apart ' + (periodic ? 'on the torus' : 'in a box'),
    () => {
      const { frames, hz, seconds, rad } = gasHistory(periodic)
      const total = (frame, fn) => frame.reduce((sum, b) => sum + fn(b), 0)
      const energy = (frame) => total(frame, (b) => b.vx ** 2 + b.vy ** 2) / 2
      const displacement = (x) => (periodic ? x - Math.round(x) : x)
      assert.equal(frames.length, hz * seconds + 1)
      const edge = periodic ? 0 : rad
      for (const frame of frames) {
        close(energy(frame), energy(frames[0]))
        for (const axis of ['x', 'y']) {
          assert.ok(frame.every((b) => b[axis] >= edge - tolerance && b[axis] <= 1 - edge + tolerance))
          const momentum = (b) => b['v' + axis]
          if (periodic) close(total(frame, momentum), total(frames[0], momentum))
        }
        for (const [i, b] of frame.entries())
          for (let j = 0; j < i; j++) {
            const dx = displacement(b.x - frame[j].x),
              dy = displacement(b.y - frame[j].y)
            assert.ok(dx ** 2 + dy ** 2 >= (2 * rad) ** 2 - tolerance)
          }
      }
    },
  )
}
test('A diameter remains a period-two orbit on both tables', () => {
  for (const twoArcs of [false, true]) {
    const hits = billiard(twoArcs, 90, 1600)
    assert.equal(hits.length, 1600)
    for (const [i, p] of hits.entries()) {
      close(p.y, 0)
      close(p.x, i % 2 ? -1 : twoArcs ? radius - offset : 1)
      close(p.theta, Math.PI / 2)
    }
  }
})

test('The circular table preserves the outgoing angle and advances twice that angle', () => {
  for (const angle of [15, 54, 64, 128, 165]) {
    const theta = (angle * Math.PI) / 180
    const hits = billiard(false, angle, 1600)
    assert.equal(hits.length, 1600)
    for (const [i, p] of hits.entries()) {
      close(p.theta, theta)
      close(p.x, Math.cos(Math.PI + 2 * (i + 1) * theta))
      close(p.y, Math.sin(Math.PI + 2 * (i + 1) * theta))
    }
  }
})

test('A two-arc trajectory stays inside both disks and changes angle between arcs', () => {
  const hits = billiard(true, 64, 1600)
  assert.equal(hits.length, 1600)
  assert.ok(hits.some((p) => p.cap))
  assert.ok(hits.some((p) => Math.abs(p.theta - hits[0].theta) > 0.1))
  for (const { x, y, cap } of hits) {
    const small = Math.hypot(x, y),
      large = Math.hypot(x + offset, y)
    assert.ok(small <= 1 + tolerance && large <= radius + tolerance)
    if (cap) close(large, radius)
    else close(small, 1)
  }
})

test('Project deep links land on chapter starts, and all lessons have notes, descriptions and guide pages', () => {
  assert.deepEqual(
    slides.flatMap((s, i) => (s.ch !== slides[i - 1]?.ch ? [i + 1] : [])),
    [1, 4, 11, 20, 28],
  )
  assert.equal(new Set(slides.map((s) => s.id)).size, slides.length)
  for (const s of slides) {
    assert.ok(s.page >= 1 && s.page <= 33 && s.alt)
    if (s.id !== 'start') assert.ok(s.note)
    for (const key of s.refs ?? []) assert.ok(papers[key])
  }
})
