import { KarstSim } from './sim'
import { Renderer } from './render'

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T

let view = $<HTMLCanvasElement>('view')
const MAX_CELLS = 30000
const MIN_CELL_PX = 5

type Tool = 'dissolve' | 'build'
let tool: Tool = 'dissolve'
let speed = 1
let paused = false
let started = false
let sim: KarstSim
let renderer: Renderer | undefined
let porosityTarget = 0.59

function newRock() {
  const w = Math.max(1, view.clientWidth), h = Math.max(1, view.clientHeight)
  const cell = Math.max(MIN_CELL_PX, Math.sqrt((w * h) / MAX_CELLS))
  const nx = Math.max(16, Math.round(w / cell)), ny = Math.max(16, Math.round(h / cell))
  const old = sim
  sim = new KarstSim(nx, ny, { solidFraction: 1 - porosityTarget })
  if (old) { sim.solubility = old.solubility; sim.growth = old.growth; sim.fixedAngle = old.fixedAngle; sim.p.q0 = old.p.q0 }
  sim.force = 4e-4
  sim.settle(300)
  history.length = 0
  renderer?.dispose()
  // A WebGL context belongs to its canvas: start a fresh one for the new grid.
  if (renderer) {
    const fresh = view.cloneNode(false) as HTMLCanvasElement
    view.replaceWith(fresh)
    view = fresh
    attachPointer(view)
  }
  sizeCanvasOf(view)
  renderer = new Renderer(view, sim)
  renderer.showAtoms = $<HTMLInputElement>('c-atoms').checked
  renderer.render()
}

function sizeCanvasOf(c: HTMLCanvasElement) {
  const scale = Math.min(window.devicePixelRatio || 1, 2)
  c.width = Math.max(1, Math.round(c.clientWidth * scale))
  c.height = Math.max(1, Math.round(c.clientHeight * scale))
}

// ---- pointer tools ----------------------------------------------------------
const pointer = { x: 0, y: 0, down: false }
function toCells(clientX: number, clientY: number): [number, number] {
  const r = view.getBoundingClientRect()
  return [((clientX - r.left) / r.width) * sim.nx, (1 - (clientY - r.top) / r.height) * sim.ny]
}
function applyTool() {
  if (!pointer.down || !sim) return
  const [cx, cy] = toCells(pointer.x, pointer.y)
  if (tool === 'build') {
    sim.paintCrystal(cx, cy, 2.2)
    sim.heat = 0
  } else {
    sim.heatX = cx; sim.heatY = cy; sim.heat = 8
  }
}
function attachPointer(c: HTMLCanvasElement) {
  c.addEventListener('pointerdown', e => {
    c.setPointerCapture(e.pointerId)
    pointer.down = true; pointer.x = e.clientX; pointer.y = e.clientY
    applyTool()
    if (paused || !started) renderer!.render()
  })
  c.addEventListener('pointermove', e => {
    pointer.x = e.clientX; pointer.y = e.clientY
    if (pointer.down && tool === 'build') { applyTool(); if (paused || !started) renderer!.render() }
  })
  const up = () => { pointer.down = false; if (sim) sim.heat = 0 }
  c.addEventListener('pointerup', up)
  c.addEventListener('pointercancel', up)
}
attachPointer(view)

// ---- readouts ---------------------------------------------------------------
const history: number[] = []
const spark = $<HTMLCanvasElement>('spark')
let readoutTimer = 0
let attached = 0, detached = 0, windowTime = 0

function fmtPerm(k: number) {
  if (!Number.isFinite(k) || k <= 0) return '–'
  return k < 0.01 ? k.toExponential(1) : k < 1 ? k.toFixed(3) : k.toFixed(2)
}

function drawSpark() {
  const ctx = spark.getContext('2d')!
  const scale = Math.min(window.devicePixelRatio || 1, 2)
  const w = spark.clientWidth, h = spark.clientHeight
  if (spark.width !== Math.round(w * scale)) { spark.width = Math.round(w * scale); spark.height = Math.round(h * scale) }
  ctx.setTransform(scale, 0, 0, scale, 0, 0)
  ctx.clearRect(0, 0, w, h)
  ctx.strokeStyle = 'rgba(255,255,255,0.07)'
  ctx.beginPath(); ctx.moveTo(0, h - 0.5); ctx.lineTo(w, h - 0.5); ctx.stroke()
  if (history.length < 2) return
  const max = Math.max(...history) * 1.1, min = Math.min(...history) * 0.9
  const x = (i: number) => (i / (240 - 1)) * w
  const y = (v: number) => h - 3 - ((v - min) / Math.max(1e-12, max - min)) * (h - 8)
  ctx.beginPath()
  history.forEach((v, i) => (i ? ctx.lineTo(x(i), y(v)) : ctx.moveTo(x(i), y(v))))
  ctx.lineTo(x(history.length - 1), h); ctx.lineTo(0, h); ctx.closePath()
  ctx.fillStyle = 'rgba(109,139,255,0.16)'; ctx.fill()
  ctx.beginPath()
  history.forEach((v, i) => (i ? ctx.lineTo(x(i), y(v)) : ctx.moveTo(x(i), y(v))))
  ctx.strokeStyle = '#6d8bff'; ctx.lineWidth = 1.5; ctx.stroke()
  const lx = x(history.length - 1), ly = y(history[history.length - 1])
  ctx.fillStyle = '#c9d4ff'; ctx.beginPath(); ctx.arc(lx, ly, 2.5, 0, Math.PI * 2); ctx.fill()
}

function updateReadouts(dt: number) {
  attached += sim.stats.attached; detached += sim.stats.detached + sim.stats.washed
  sim.stats.attached = sim.stats.detached = sim.stats.washed = 0
  windowTime += dt
  readoutTimer += dt
  if (readoutTimer < 0.5) return
  readoutTimer = 0
  const k = sim.permeability()
  history.push(k)
  if (history.length > 240) history.shift()
  $('r-perm').textContent = fmtPerm(k)
  $('r-poro').textContent = `${(sim.porosity() * 100).toFixed(1)}%`
  $('r-chan').textContent = `${(sim.channelling() * 100).toFixed(0)}%`
  $('r-atoms').textContent = sim.atoms.toLocaleString('en')
  // Rates per second of simulated time.
  $('r-att').textContent = (attached / windowTime).toFixed(0)
  $('r-det').textContent = (detached / windowTime).toFixed(0)
  attached = detached = 0; windowTime = 0
  drawSpark()
}

// ---- loop -------------------------------------------------------------------
let raf = 0, last = 0
function tick(now: number) {
  raf = requestAnimationFrame(tick)
  if (!last) { last = now; return }
  const dt = Math.min(0.1, (now - last) / 1000)
  if (dt < 1 / 62) return
  last = now
  if (!paused) {
    applyTool()
    const simDt = dt * speed
    const parts = Math.max(1, Math.ceil(simDt / 0.05))
    for (let i = 0; i < parts; i++) sim.step(simDt / parts, 60 / speed, 4)
    updateReadouts(simDt)
  }
  renderer!.render()
}
function run() { if (!raf && !document.hidden) { last = 0; raf = requestAnimationFrame(tick) } }
function stop() { cancelAnimationFrame(raf); raf = 0 }
document.addEventListener('visibilitychange', () => (document.hidden ? stop() : started && run()))

// ---- controls ---------------------------------------------------------------
function track(event: string, props?: Record<string, string | number | boolean>) {
  window.siteTrack?.(event, props)
}

document.querySelectorAll<HTMLButtonElement>('#tools [data-tool]').forEach(b => b.addEventListener('click', () => {
  tool = b.dataset.tool as Tool
  document.querySelectorAll('#tools [data-tool]').forEach(o => o.setAttribute('aria-pressed', String(o === b)))
  track('Tool Selected', { tool })
}))
$('pause').addEventListener('click', () => {
  paused = !paused
  $('pause').setAttribute('aria-pressed', String(paused))
  $('pause').textContent = paused ? 'Resume' : 'Pause'
})
document.querySelectorAll<HTMLButtonElement>('.speed [data-speed]').forEach(b => b.addEventListener('click', () => {
  speed = Number(b.dataset.speed)
  document.querySelectorAll('.speed [data-speed]').forEach(o => o.setAttribute('aria-pressed', String(o === b)))
  track('Speed Changed', { speed })
}))

function bindSlider(id: string, out: string, apply: (v: number) => string) {
  const input = $<HTMLInputElement>(id)
  const update = () => { $(out).textContent = apply(Number(input.value)) }
  input.addEventListener('input', update)
  input.addEventListener('change', () => track('Control Changed', { control: id.replace('c-', '') }))
  update()
}
const BASE_Q0 = 0.002
bindSlider('c-flow', 'o-flow', v => { if (sim) sim.p.q0 = BASE_Q0 * v; return `${v.toFixed(1)}×` })
bindSlider('c-sol', 'o-sol', v => { if (sim) sim.solubility = v; return `${v.toFixed(1)}×` })
bindSlider('c-grow', 'o-grow', v => { if (sim) sim.growth = v; return `${v.toFixed(1)}×` })
bindSlider('c-poro', 'o-poro', v => { porosityTarget = v; return `${Math.round(v * 100)}%` })
const arrows = ['→', '↗', '↑', '↖', '←', '↙', '↓', '↘']
bindSlider('c-dir', 'o-dir', v => {
  if (sim && !$<HTMLInputElement>('c-wander').checked) sim.fixedAngle = (v * Math.PI) / 180
  return arrows[((Math.round(v / 45) % 8) + 8) % 8]
})
$<HTMLInputElement>('c-wander').addEventListener('change', e => {
  const wander = (e.target as HTMLInputElement).checked
  const dir = $<HTMLInputElement>('c-dir')
  dir.disabled = wander
  if (wander) sim.fixedAngle = null
  else { dir.value = String(Math.round((sim.angle * 180) / Math.PI)); dir.dispatchEvent(new Event('input')) }
})
$<HTMLInputElement>('c-atoms').addEventListener('change', e => {
  renderer!.showAtoms = (e.target as HTMLInputElement).checked
  if (paused || !started) renderer!.render()
})
$('reset').addEventListener('click', () => {
  newRock()
  track('Rock Reset', { porosity: porosityTarget })
})

const panel = $('panel')
const toggle = $<HTMLButtonElement>('panel-toggle')
toggle.addEventListener('click', () => {
  const collapsed = panel.classList.toggle('collapsed')
  toggle.setAttribute('aria-expanded', String(!collapsed))
})
if (window.matchMedia('(max-width: 760px)').matches) { panel.classList.add('collapsed'); toggle.setAttribute('aria-expanded', 'false') }

// ---- dialogs ------------------------------------------------------------------
const intro = $('intro'), guide = $('guide')
function start() {
  intro.hidden = true
  if (!started) { started = true; track('Simulation Started') }
  run()
}
function openGuide() {
  guide.hidden = false
  $('guide-close').focus()
  track('Guide Opened')
}
function closeGuide() {
  guide.hidden = true
  if (!started) $('start').focus()
}
$('start').addEventListener('click', start)
$('intro-more').addEventListener('click', openGuide)
$('explain').addEventListener('click', openGuide)
$('guide-close').addEventListener('click', closeGuide)
guide.addEventListener('click', e => { if (e.target === guide) closeGuide() })
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return
  if (!guide.hidden) closeGuide()
  else if (!intro.hidden) start()
})

// ---- boot -------------------------------------------------------------------
try {
  newRock()
  $('start').focus()
} catch (error) {
  console.warn(error)
  intro.hidden = true
  $('unsupported').hidden = false
}

let resizeTimer = 0
window.addEventListener('resize', () => {
  window.clearTimeout(resizeTimer)
  resizeTimer = window.setTimeout(() => { sizeCanvasOf(view); renderer!.render() }, 200)
})
