import { type ReactNode, useMemo } from 'react'
import { continuingYear, smooth, storyMessage } from './clock.ts'
import { NightSky } from './NightSky'
import Sky from './Sky'
import { brotherMoment, followsStory, type Person } from './story.ts'

interface SceneProps {
  people: Person[]
  width: number
  height: number
  progress: number
  afterEnding: number
  reducedMotion?: boolean
  children?: ReactNode
}

export default function Scene({ people, width, height, progress, afterEnding, reducedMotion, children }: SceneProps) {
  const scripted = useMemo(() => followsStory(people), [people])
  const message = storyMessage(progress, afterEnding)
  const dedication = message?.kind === 'dedication'
  const farewell = scripted ? brotherMoment(progress) : 0
  const future = smooth((continuingYear(progress, afterEnding) - 85) / 100)

  return <>
    <div className="cl-heavens" aria-hidden="true" style={{
      opacity: 1 - .83 * farewell - .28 * future,
      transform: reducedMotion ? undefined : `translateY(${-3 * progress}%) scale(${1 + .065 * future})`,
    }}>
      <NightSky width={width} height={height} />
    </div>
    <div className="cl-canvas">
      <Sky people={people} progress={progress} width={width} viewHeight={800 * height / width}
        afterEnding={afterEnding} scripted={scripted} reducedMotion={reducedMotion} />
      {children}
      <div aria-live="polite" aria-atomic="true">
        {message && (scripted || dedication) && (
          <div className={dedication ? 'cl-story-message cl-story-dedication' : 'cl-story-message'} style={{ opacity: message.opacity }}>
            {message.lines[0]}
            {dedication && <div aria-hidden={!message.secondLineOpacity} style={{ opacity: message.secondLineOpacity }}>{message.lines[1]}</div>}
          </div>
        )}
      </div>
    </div>
  </>
}
