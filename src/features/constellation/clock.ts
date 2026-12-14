export const MOVIE_SECONDS = 120
export const BIRTH_SECOND = 5
export const DEATH_SECOND = 90
export const NARRATOR_END_AGE = 85
export const clamp = (value: number, min = 0, max = 1) => Math.max(min, Math.min(max, value))
export const smooth = (value: number) => { const t = clamp(value); return t * t * (3 - 2 * t) }

// Five seconds before birth, one second per year through 85, then thirty
// seconds to look beyond that life. The ending is a destination, not a loop.
export const FUTURE_ACCELERATION_SECOND=DEATH_SECOND
export const FUTURE_RAMP_SECONDS=5
export const FUTURE_YEARS_PER_SECOND=4.5
function yearAtSeconds(seconds:number) {
  if(seconds<BIRTH_SECOND)return -2+seconds*2/BIRTH_SECOND
  if(seconds<=DEATH_SECOND)return seconds-BIRTH_SECOND
  const t=seconds-DEATH_SECOND,u=Math.min(1,t/FUTURE_RAMP_SECONDS)
  // Integrating a smooth speed curve avoids a sudden change of pace at death.
  const rampDistance=FUTURE_RAMP_SECONDS*(u+(FUTURE_YEARS_PER_SECOND-1)*(u**3-u**4/2))
  return 85+rampDistance+Math.max(0,t-FUTURE_RAMP_SECONDS)*FUTURE_YEARS_PER_SECOND
}
export function storyAge(progress:number){return yearAtSeconds(clamp(progress)*MOVIE_SECONDS)}
export function elapsedAtYear(age:number) {
  if(age<=85)return Math.max(0,age<0?(age+2)*BIRTH_SECOND/2:BIRTH_SECOND+age)
  let low=DEATH_SECOND,high=Math.max(MOVIE_SECONDS,MOVIE_SECONDS+(age-100)/.5)
  for(let i=0;i<48;i++){const mid=(low+high)/2;if(yearAtSeconds(mid)<age)low=mid;else high=mid}
  return (low+high)/2
}
export function frameAtYear(age:number) {
  const seconds=elapsedAtYear(age)
  return {progress:clamp(seconds/MOVIE_SECONDS),afterEnding:Math.max(0,seconds-MOVIE_SECONDS)}
}
export function progressAtAge(age:number) {
  return clamp(elapsedAtYear(age)/MOVIE_SECONDS)
}
export function playbackFrame(elapsed: number, duration = MOVIE_SECONDS) {
  return { progress: clamp(elapsed / duration), opacity: smooth(elapsed / 1.2) }
}

// The music falls away at 39s. Leave the instant his path ends at 43s
// wordless, then wait for his star to land before reflecting on your age.
export const TEXT_BUDGET = { cards: 8, words: 43 } as const
export const CAPTIONS = [
  { from: .6, to: 5, text: 'Mom and Dad were children once.' },
  { from: 5.4, to: 12, text: 'Then they held you.' },
  { from: 35.4, to: 39, text: 'Now you hold your son.' },
  { from: 39, to: 42.8, text: 'Unfortunately, sometimes people die young.' },
  { from: 43.5, to: 48, text: 'Your big brother is gone.' },
  { from: 48.8, to: 55, text: 'Now you’re older than he ever was.' },
  { from: 74, to: 81, text: 'Your son holds his children.' },
  { from: 106, to: 113.5, text: 'Hold each other while you can.' },
]
export const DEDICATION_LINES = ['To my brother, Mikael.', 'I miss you every day.']
export const DEDICATION_TEXT = DEDICATION_LINES.join(' ')
export const DEDICATION_SECOND = 115

export function storyMessage(progress: number, afterEnding = 0) {
  const seconds = clamp(progress) * MOVIE_SECONDS + Math.max(0, afterEnding)
  if (seconds >= DEDICATION_SECOND) {
    return {
      kind: 'dedication' as const,
      lines: DEDICATION_LINES,
      opacity: smooth((seconds - DEDICATION_SECOND) / 2),
      secondLineOpacity: smooth((seconds - 118) / 2),
    }
  }
  const cue = CAPTIONS.find(item => seconds >= item.from && seconds < item.to)
  if (!cue) return null
  const fade = Math.min(1.1, (cue.to - cue.from) / 4)
  return {
    kind: 'caption' as const,
    lines: [cue.text],
    opacity: smooth((seconds - cue.from) / fade) * smooth((cue.to - seconds) / fade),
  }
}

// Animation time keeps advancing after the instrumental, with no camera follow
// and no replay of the viewer's life.
export function continuingYear(progress:number,afterEnding=0) {
  return yearAtSeconds(clamp(progress)*MOVIE_SECONDS+Math.max(0,afterEnding))
}
