import { useEffect, useRef, useState } from 'react'
import Scene from './Scene'
import { playbackFrame, restorePeople } from './story'
import { MOVIE_SECONDS } from './clock.ts'
import { listenForSoundUnlock, startAudibleSound } from './sound.ts'
import './constellation.css'

function loadPeople() {
  try {
    return restorePeople(
      JSON.parse(localStorage.getItem('the-light-we-leave-v2') ?? 'null'),
      JSON.parse(localStorage.getItem('the-light-we-leave-v1') ?? 'null'),
    )
  } catch { return restorePeople(null, null) }
}

type Sound = 'loading' | 'playing' | 'blocked' | 'error' | 'finished'

export default function Constellation() {
  const [people] = useState(loadPeople)
  const [frame, setFrame] = useState({ progress: 0, opacity: 0, afterEnding: 0 })
  const [size, setSize] = useState({ width: window.innerWidth, height: window.innerHeight })
  const [sound, setSound] = useState<Sound>('loading')
  const [motion] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)'))
  const [reducedMotion, setReducedMotion] = useState(motion.matches)
  const root = useRef<HTMLElement>(null)
  const music = useRef<HTMLAudioElement>(null)

  useEffect(() => {
    const previousTitle = document.title
    document.title = 'The light we leave · Anders Hafreager'
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      if (width && height) setSize({ width, height })
    })
    observer.observe(root.current!)
    const audio = music.current!
    let elapsed = 0
    let previous = performance.now()
    let request = 0
    let active = true
    let pending = false
    let hasSound = false
    let resumeSound = false
    let soundFailed = false

    async function ensureSound() {
      if (!active || document.hidden || pending || !audio.paused || audio.ended || audio.error) return
      pending = true
      const started = await startAudibleSound(audio, elapsed, !hasSound)
      pending = false
      if (!active || document.hidden || audio.ended || soundFailed) return
      if (started) {
        hasSound = true
        setSound('playing')
      } else setSound(audio.error ? 'error' : 'blocked')
    }

    function tick(now: number) {
      if (document.hidden) return
      const duration = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : MOVIE_SECONDS
      // A cached failure can precede the component's media event handlers.
      // Keep the silent clock running even if play() never settles.
      if (audio.error && !soundFailed) {
        soundFailed = true
        setSound('error')
      }
      if (!audio.paused && !soundFailed) elapsed = audio.currentTime
      else elapsed += Math.max(0, now - previous) / 1000
      previous = now
      setFrame({ ...playbackFrame(elapsed, duration), afterEnding: Math.max(0, elapsed - duration) })
      request = requestAnimationFrame(tick)
    }
    function visibility() {
      cancelAnimationFrame(request)
      if (document.hidden) {
        resumeSound = !audio.paused
        audio.pause()
      } else {
        previous = performance.now()
        if (resumeSound || !hasSound) void ensureSound()
        request = requestAnimationFrame(tick)
      }
    }
    function motionChanged() { setReducedMotion(motion.matches) }
    motion.addEventListener('change', motionChanged)
    document.addEventListener('visibilitychange', visibility)
    const removeSoundUnlock = listenForSoundUnlock(document, ensureSound)
    void ensureSound()
    request = requestAnimationFrame(tick)
    return () => {
      active = false
      cancelAnimationFrame(request)
      observer.disconnect()
      audio.pause()
      removeSoundUnlock()
      motion.removeEventListener('change', motionChanged)
      document.removeEventListener('visibilitychange', visibility)
      document.title = previousTitle
    }
  }, [motion])

  return <main ref={root} className="cl-app" aria-label="The light we leave"
    data-progress={frame.progress.toFixed(3)} data-sound={sound} style={{ opacity: frame.opacity }}>
    <audio ref={music} src="/projects/constellation/music/life-goes-on-memorial.mp3"
      preload="auto" onPlaying={() => setSound('playing')} onEnded={() => setSound('finished')}
      aria-hidden="true" />
    <Scene people={people} {...frame} {...size} reducedMotion={reducedMotion}>
      {sound === 'blocked' && frame.progress < .85 && (
        <button className="cl-sound-prompt" type="button">
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
            <path d="M11 5 6 9H3v6h3l5 4V5Zm5 3c3 2 3 6 0 8m3-11c5 4 5 10 0 14"
              fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Play with sound
        </button>
      )}
      {sound === 'error' && frame.progress < .10 && <div className="cl-audio-error" role="status">Sound unavailable</div>}
    </Scene>
  </main>
}
