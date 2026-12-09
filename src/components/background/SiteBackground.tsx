import { useEffect, useRef, useState } from 'react'
import { BACKGROUNDS, readChoice, storeChoice, type BackgroundChoice } from './choice'
import type { BackgroundSim, Pointer } from './types'
import './background.css'

const FPS = 30
/** If frames arrive slower than this (seconds) on average, freeze into a still frame. */
const SLOW_FRAME = 1 / 14

/**
 * A faint, slow simulation behind the whole site. It never takes pointer events,
 * pauses when the tab is hidden, and shows a single still frame for visitors who
 * prefer reduced motion or whose device cannot keep up.
 */
export default function SiteBackground() {
  const [{ choice: initial, picker }] = useState(readChoice)
  const [choice, setChoice] = useState<BackgroundChoice>(initial)
  const [generation, setGeneration] = useState(0)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || choice === 'off') return
    let disposed = false
    let sim: BackgroundSim | null = null
    let raf = 0
    let last = 0
    let since = 0
    const startAspect = window.innerWidth / Math.max(1, window.innerHeight)
    const pointer: Pointer = { x: -1e4, y: -1e4, vx: 0, vy: 0, active: false }
    let raw = { x: -1e4, y: -1e4, t: 0 }
    const samples: number[] = []
    let frozen = false
    let stopped = false

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const nav = navigator as Navigator & { deviceMemory?: number }
    const weak = (nav.hardwareConcurrency ?? 8) <= 2 || (nav.deviceMemory ?? 8) <= 2

    const sizeCanvas = () => {
      if (choice === 'lj-life') return // the 2D canvas sizes itself
      const cap = choice === 'porous' ? 2 : 1.5
      const scale = Math.min(window.devicePixelRatio || 1, cap)
      canvas.width = Math.max(1, Math.round(canvas.clientWidth * scale))
      canvas.height = Math.max(1, Math.round(canvas.clientHeight * scale))
    }

    const still = (seconds: number) => {
      if (!sim) return
      for (let t = 0; t < seconds; t += 1 / FPS) sim.frame(1 / FPS)
      sim.render(true)
      canvas.classList.add('is-visible')
    }

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick)
      if (!sim) return
      if (!last) { last = now; return }
      const dt = (now - last) / 1000
      if (dt < 1 / (FPS + 2)) return
      last = now
      // Pointer velocity from movement since the last frame, eased so it decays when the pointer rests.
      const age = (now - raw.t) / 1000
      const k = Math.min(1, dt * 8)
      const tvx = age < 0.1 ? (raw.x - pointer.x) / dt : 0
      const tvy = age < 0.1 ? (raw.y - pointer.y) / dt : 0
      pointer.vx += (tvx - pointer.vx) * k
      pointer.vy += (tvy - pointer.vy) * k
      pointer.x = raw.x; pointer.y = raw.y
      sim.pointer(pointer)
      // Run fast while fading in, so the first thing a visitor sees is already developed.
      sim.frame(since < 2.5 ? Math.min(dt, 1 / 15) * 6 : Math.min(dt, 0.1))
      sim.render()
      // Watch the first seconds: a device that cannot keep up gets a still frame instead.
      since += dt
      if (since > 3 && since < 6) samples.push(dt)
      if (since >= 6 && samples.length && !frozen) {
        frozen = true
        const mean = samples.reduce((a, b) => a + b, 0) / samples.length
        if (mean > SLOW_FRAME) { cancelAnimationFrame(raf); raf = 0; sim.render(true); stopped = true }
      }
    }
    const start = () => {
      if (stopped || raf || document.hidden || !sim) return
      last = 0
      raf = requestAnimationFrame(tick)
    }
    const stop = () => { cancelAnimationFrame(raf); raf = 0 }
    const onVisibility = () => (document.hidden ? stop() : start())

    const onMove = (e: PointerEvent) => {
      raw = { x: e.clientX, y: e.clientY, t: performance.now() }
      if (pointer.x < -1e3) { pointer.x = e.clientX; pointer.y = e.clientY }
      pointer.active = e.pointerType === 'mouse' || e.buttons > 0
    }
    const onDown = (e: PointerEvent) => { onMove(e); pointer.active = true; pointer.x = e.clientX; pointer.y = e.clientY }
    const onUp = (e: PointerEvent) => { if (e.pointerType !== 'mouse') pointer.active = false }
    const onLeave = (e: MouseEvent) => { if (!e.relatedTarget) pointer.active = false }

    const resizeObserver = new ResizeObserver(() => {
      if (!sim) return
      const aspect = window.innerWidth / Math.max(1, window.innerHeight)
      if (Math.abs(aspect / startAspect - 1) > 0.3) { setGeneration(g => g + 1); return }
      sizeCanvas()
      sim.resize(canvas.clientWidth, canvas.clientHeight)
      if (raf === 0) sim.render(true)
    })

    const boot = () => {
      import('./sims').then(({ createBackground }) => {
        if (disposed) return
        sizeCanvas()
        try {
          sim = createBackground(choice, canvas)
        } catch (error) {
          console.warn('[background] could not start', error)
          sim = null
        }
        if (!sim) return
        if (reduced || weak) { still(reduced ? 8 : 3); stopped = true; return }
        // Development aid: ?bgwarp=60 pre-runs 60 simulated seconds (and never freezes).
        // Development aid: ?bgcapture exposes the simulation for frame-by-frame recording.
        if (new URLSearchParams(window.location.search).has('bgcapture')) {
          (window as unknown as { __bgSim: BackgroundSim }).__bgSim = sim
          canvas.classList.add('is-visible')
          return
        }
        const warp = Number(new URLSearchParams(window.location.search).get('bgwarp'))
        if (warp > 0) { frozen = true; since = 3; const t0 = performance.now(); for (let t = 0; t < warp; t += 1 / FPS) sim.frame(1 / FPS); console.log('[background] warp', warp, 's in', Math.round(performance.now() - t0), 'ms') }
        sim.render()
        canvas.classList.add('is-visible')
        start()
      }).catch(() => { /* offline or blocked: keep the plain background */ })
    }

    const idle = window.requestIdleCallback ?? ((cb: () => void) => window.setTimeout(cb, 200))
    const cancelIdle = window.cancelIdleCallback ?? window.clearTimeout
    const idleId = idle(boot, { timeout: 1500 })

    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener('pointerdown', onDown, { passive: true })
    window.addEventListener('pointerup', onUp, { passive: true })
    window.addEventListener('pointercancel', onUp, { passive: true })
    document.addEventListener('mouseout', onLeave)
    resizeObserver.observe(canvas)

    return () => {
      disposed = true
      cancelIdle(idleId as number)
      stop()
      sim?.dispose()
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerdown', onDown)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
      document.removeEventListener('mouseout', onLeave)
      resizeObserver.disconnect()
    }
  }, [choice, generation])

  return (
    <>
      {choice !== 'off' && <canvas key={`${choice}-${generation}`} ref={canvasRef} className="site-background" aria-hidden="true" />}
      {picker && (
        <div className="site-background-picker" role="group" aria-label="Background preview">
          <span>Background</span>
          {BACKGROUNDS.map(b => (
            <button key={b.id} type="button" aria-pressed={choice === b.id}
              onClick={() => { storeChoice(b.id); setChoice(b.id); setGeneration(g => g + 1) }}>
              {b.label}
            </button>
          ))}
        </div>
      )}
    </>
  )
}
