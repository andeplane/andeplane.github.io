import { test } from 'node:test'
import assert from 'node:assert/strict'
import { BIRTH_SECOND, CAPTIONS, DEDICATION_TEXT, DEATH_SECOND, MOVIE_SECONDS, TEXT_BUDGET, playbackFrame, progressAtAge, storyAge, storyMessage } from '../../src/features/constellation/clock.ts'

test('two minutes includes one second per year and thirty seconds after death', () => {
  assert.equal(MOVIE_SECONDS, 120)
  assert.equal(storyAge(0), -2)
  assert.equal(storyAge(BIRTH_SECOND / 120), 0)
  assert.equal(storyAge(DEATH_SECOND / 120), 85)
  assert.equal(MOVIE_SECONDS - DEATH_SECOND, 30)
  for (let age = 0; age <= 85; age++) assert.ok(Math.abs(progressAtAge(age) * 120 - (age + 5)) < 1e-10)
  for (let age = -2; age <= 100; age++) assert.ok(Math.abs(storyAge(progressAtAge(age)) - age) < 1e-10)
})

test('the story never resets or fades to black after its ending', () => {
  for (const elapsed of [120, 180, 300, 3600]) assert.deepEqual(playbackFrame(elapsed), { progress: 1, opacity: 1 })
  assert.equal(storyAge(playbackFrame(1000).progress),211.25)
})

test('seven brief cues leave room to watch the family without reading', () => {
  const words = CAPTIONS.map(c => c.text).join(' ').split(/\s+/)
  assert.equal(CAPTIONS.length, TEXT_BUDGET.cards)
  assert.ok(words.length <= TEXT_BUDGET.words)
  assert.doesNotMatch(words.join(' '), /Mikael|my brother|dedicat/i)
  assert.equal(storyMessage(0), null)
  assert.equal(storyMessage(.6 / 120)!.opacity, 0)
  assert.ok(storyMessage(1.2 / 120)!.opacity > 0 && storyMessage(1.2 / 120)!.opacity < 1)
  assert.ok(CAPTIONS[2].from - CAPTIONS[1].to >= 19)
  for (const [i, cue] of CAPTIONS.entries()) {
    assert.ok(cue.from >= (CAPTIONS[i - 1]?.to ?? 0))
    assert.equal(storyMessage((cue.from + cue.to) / 240)!.opacity, 1)
    assert.ok(cue.to - cue.from >= cue.text.split(' ').length * .65)
  }
  for (const second of [30, 42, 43, 90, 100, 114]) assert.equal(storyMessage(second / 120), null)
})

test('the younger sibling overtakes his brother only after forty', () => {
  const at = (age: number) => storyMessage(progressAtAge(age))?.lines[0]
  assert.equal(at(-1), 'He’s two years old.')
  assert.equal(at(2), 'You make him a big brother.')
  assert.equal(at(33), 'Your son makes him an uncle.')
  assert.equal(at(39), 'He stays forty.')
  assert.equal(at(40.9), 'He stays forty.')
  assert.equal(at(41.5), 'Now you’re older than he ever was.')
  assert.equal(at(72), 'You tell your grandchildren about him.')
  assert.equal(storyMessage(110 / 120)!.lines[0], 'He’s still your big brother.')
})

test('the dedication arrives one line at a time, then stays after the score', () => {
  assert.equal(DEDICATION_TEXT, 'To my brother, Mikael. I miss you every day.')
  const first = storyMessage(117 / 120)!
  assert.equal(first.opacity, 1)
  assert.equal(first.secondLineOpacity, 0)
  assert.ok(Math.abs(storyMessage(119 / 120)!.secondLineOpacity! - .5) < 1e-8)
  for (const time of [0, 12, 300]) {
    const dedication = storyMessage(1, time)!
    assert.deepEqual(dedication.lines, ['To my brother, Mikael.', 'I miss you every day.'])
    assert.equal(dedication.opacity, 1)
    assert.equal(dedication.secondLineOpacity, 1)
  }
})
