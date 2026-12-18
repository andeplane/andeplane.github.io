// "Lennard-Jones Life": a real 2D Lennard-Jones gas (Langevin thermostat, cutoff
// 2.5 sigma) with Game-of-Life-like rules layered on the atoms:
//   * loneliness: an atom with no neighbours for a while fades away,
//   * birth: new atoms appear next to small clusters (2-3 neighbours),
//   * overcrowding: atoms buried in a big cluster heat up and boil off.
// So clusters grow, get crowded, burst, and the pattern never settles.

import type { BackgroundSim, Pointer } from './types'

const SIGMA_PX = 13
const DENSITY = 0.16
const DT = 0.004
const STEPS_PER_SECOND = 160
const CUTOFF = 2.5
const NEIGHBOUR = 1.5
const BOND = 1.3
const T_BASE = 0.4
const T_HOT = 1.6
const GAMMA = 1.0

export function createLjLife(canvas: HTMLCanvasElement): BackgroundSim | null {
  const ctx = canvas.getContext('2d', { alpha: false })
  if (!ctx) return null
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  let width = Math.max(1, canvas.clientWidth), height = Math.max(1, canvas.clientHeight)
  canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr)
  const Lx = width / SIGMA_PX, Ly = height / SIGMA_PX
  const cap = Math.min(1400, Math.round(Lx * Ly * DENSITY))

  const x = new Float32Array(cap), y = new Float32Array(cap)
  const vx = new Float32Array(cap), vy = new Float32Array(cap)
  const fx = new Float32Array(cap), fy = new Float32Array(cap)
  const nb = new Uint8Array(cap)
  const alive = new Float32Array(cap) // 0..1 opacity (birth fade-in / death fade-out)
  const dying = new Uint8Array(cap)
  const lonely = new Float32Array(cap)
  const crowded = new Float32Array(cap)
  const heat = new Float32Array(cap) // seconds of extra temperature left
  const glow = new Float32Array(cap) // smoothed neighbour count for colour
  let n = 0

  const cellsX = Math.max(3, Math.floor(Lx / CUTOFF)), cellsY = Math.max(3, Math.floor(Ly / CUTOFF))
  const cw = Lx / cellsX, ch = Ly / cellsY
  const head = new Int32Array(cellsX * cellsY)
  const next = new Int32Array(cap)
  const bonds: number[] = []

  const wrapX = (v: number) => v - Lx * Math.floor(v / Lx)
  const wrapY = (v: number) => v - Ly * Math.floor(v / Ly)
  const gauss = () => {
    let u = 0, v = 0
    while (u === 0) u = Math.random()
    while (v === 0) v = Math.random()
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v)
  }

  const add = (px: number, py: number) => {
    if (n >= cap) return -1
    const i = n++
    x[i] = wrapX(px); y[i] = wrapY(py)
    vx[i] = gauss() * Math.sqrt(T_BASE); vy[i] = gauss() * Math.sqrt(T_BASE)
    alive[i] = 0; dying[i] = 0; lonely[i] = 0; crowded[i] = Math.random() * -4; heat[i] = 0; glow[i] = 0
    return i
  }
  const remove = (i: number) => {
    const j = --n
    x[i] = x[j]; y[i] = y[j]; vx[i] = vx[j]; vy[i] = vy[j]
    alive[i] = alive[j]; dying[i] = dying[j]; lonely[i] = lonely[j]; crowded[i] = crowded[j]
    heat[i] = heat[j]; glow[i] = glow[j]; nb[i] = nb[j]
  }

  // Start as a sparse gas on a jittered grid so nothing overlaps.
  {
    const start = Math.round(cap * 0.75)
    const cols = Math.ceil(Math.sqrt(start * Lx / Ly)), rows = Math.ceil(start / cols)
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols && n < start; c++) {
      const i = add((c + 0.5 + (Math.random() - 0.5) * 0.3) * Lx / cols, (r + 0.5 + (Math.random() - 0.5) * 0.3) * Ly / rows)
      alive[i] = 1
    }
  }

  const pointer = { x: -1e4, y: -1e4, on: 0 }

  const buildCells = () => {
    head.fill(-1)
    for (let i = 0; i < n; i++) {
      const c = Math.min(cellsX - 1, Math.floor(x[i] / cw)) + Math.min(cellsY - 1, Math.floor(y[i] / ch)) * cellsX
      next[i] = head[c]; head[c] = i
    }
  }

  const forces = (collectBonds: boolean) => {
    buildCells()
    fx.fill(0, 0, n); fy.fill(0, 0, n); nb.fill(0, 0, n)
    if (collectBonds) bonds.length = 0
    const rc2 = CUTOFF * CUTOFF, nb2 = NEIGHBOUR * NEIGHBOUR, bond2 = BOND * BOND
    for (let cy = 0; cy < cellsY; cy++) for (let cx = 0; cx < cellsX; cx++) {
      for (let i = head[cx + cy * cellsX]; i >= 0; i = next[i]) {
        for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
          const ncx = (cx + ox + cellsX) % cellsX, ncy = (cy + oy + cellsY) % cellsY
          for (let j = head[ncx + ncy * cellsX]; j >= 0; j = next[j]) {
            if (j <= i) continue
            let dx = x[j] - x[i], dy = y[j] - y[i]
            dx -= Lx * Math.round(dx / Lx); dy -= Ly * Math.round(dy / Ly)
            const r2 = dx * dx + dy * dy
            if (r2 > rc2 || r2 < 1e-6) continue
            const ir2 = 1 / Math.max(r2, 0.64), ir6 = ir2 * ir2 * ir2
            const f = 24 * ir6 * (2 * ir6 - 1) * ir2 // force / r
            fx[i] -= f * dx; fy[i] -= f * dy; fx[j] += f * dx; fy[j] += f * dy
            if (r2 < nb2) { nb[i]++; nb[j]++ }
            if (collectBonds && r2 < bond2) bonds.push(i, j)
          }
        }
      }
    }
    if (pointer.on > 0.01) {
      const px = pointer.x / SIGMA_PX, py = pointer.y / SIGMA_PX
      for (let i = 0; i < n; i++) {
        let dx = x[i] - px, dy = y[i] - py
        dx -= Lx * Math.round(dx / Lx); dy -= Ly * Math.round(dy / Ly)
        const r2 = dx * dx + dy * dy
        if (r2 > 36) continue
        const f = 6 * pointer.on * Math.exp(-r2 / 9)
        fx[i] += f * dx; fy[i] += f * dy
      }
    }
  }

  const step = (collectBonds: boolean) => {
    forces(collectBonds)
    for (let i = 0; i < n; i++) {
      const T = heat[i] > 0 ? T_HOT : T_BASE
      const kick = Math.sqrt(2 * GAMMA * T * DT)
      vx[i] += (fx[i] - GAMMA * vx[i]) * DT + kick * gauss()
      vy[i] += (fy[i] - GAMMA * vy[i]) * DT + kick * gauss()
      const s = vx[i] * vx[i] + vy[i] * vy[i]
      if (s > 100) { const k = 10 / Math.sqrt(s); vx[i] *= k; vy[i] *= k }
      x[i] = wrapX(x[i] + vx[i] * DT); y[i] = wrapY(y[i] + vy[i] * DT)
    }
  }

  // The Life rules, applied in wall-clock time.
  const life = (dt: number) => {
    const births: number[] = []
    for (let i = n - 1; i >= 0; i--) {
      heat[i] = Math.max(0, heat[i] - dt)
      glow[i] += (nb[i] - glow[i]) * Math.min(1, dt * 3)
      if (dying[i]) {
        alive[i] -= dt / 2
        if (alive[i] <= 0) remove(i)
        continue
      }
      alive[i] = Math.min(1, alive[i] + dt / 2)
      lonely[i] = nb[i] === 0 ? lonely[i] + dt : 0
      if (lonely[i] > 5 + Math.random() * 4) dying[i] = 1
      crowded[i] = nb[i] >= 6 ? crowded[i] + dt : Math.max(-4, crowded[i] - dt * 0.5)
      if (crowded[i] > 6 && heat[i] === 0) { heat[i] = 2.5; crowded[i] = -6 }
      if ((nb[i] === 2 || nb[i] === 3) && Math.random() < dt * 0.06) births.push(i)
    }
    for (const i of births) {
      if (n >= cap) break
      const a = Math.random() * Math.PI * 2
      const px = x[i] + Math.cos(a) * 1.15, py = y[i] + Math.sin(a) * 1.15
      if (!crowdedAt(px, py)) add(px, py)
    }
    // Keep a little gas around so the world never empties.
    if (n < cap * 0.35 && Math.random() < dt * 4) {
      const px = Math.random() * Lx, py = Math.random() * Ly
      if (!crowdedAt(px, py)) add(px, py)
    }
  }

  const crowdedAt = (px: number, py: number) => {
    const cx = Math.min(cellsX - 1, Math.floor(wrapX(px) / cw)), cy = Math.min(cellsY - 1, Math.floor(wrapY(py) / ch))
    for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
      for (let j = head[(cx + ox + cellsX) % cellsX + ((cy + oy + cellsY) % cellsY) * cellsX]; j >= 0; j = next[j]) {
        if (j >= n) continue
        let dx = x[j] - px, dy = y[j] - py
        dx -= Lx * Math.round(dx / Lx); dy -= Ly * Math.round(dy / Ly)
        if (dx * dx + dy * dy < 0.95 * 0.95) return true
      }
    }
    return false
  }

  let debt = 0
  let fade = 0

  return {
    frame(dt) {
      dt = Math.min(dt, 0.5)
      fade = Math.min(1, fade + dt / 2.5)
      debt += dt * STEPS_PER_SECOND
      const steps = Math.floor(debt)
      debt -= steps
      for (let s = 0; s < steps; s++) step(s === steps - 1)
      if (pointer.on < 1) pointer.on *= 0.92
      life(dt)
    },
    render(full = false) {
      if (full) { fade = 1; if (bonds.length === 0) forces(true) }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.fillStyle = '#0a0a0a'
      ctx.fillRect(0, 0, width, height)
      const sx = width / Lx, sy = height / Ly
      ctx.lineWidth = 1
      ctx.strokeStyle = `rgba(129,140,248,${0.07 * fade})`
      ctx.beginPath()
      for (let b = 0; b < bonds.length; b += 2) {
        const i = bonds[b], j = bonds[b + 1]
        if (i >= n || j >= n) continue
        let dx = x[j] - x[i], dy = y[j] - y[i]
        if (Math.abs(dx) > Lx / 2 || Math.abs(dy) > Ly / 2) continue
        ctx.moveTo(x[i] * sx, y[i] * sy); ctx.lineTo(x[j] * sx, y[j] * sy)
      }
      ctx.stroke()
      const r = 0.2 * SIGMA_PX
      for (let i = 0; i < n; i++) {
        const g = Math.min(1, glow[i] / 5)
        const hot = Math.min(1, heat[i] / 2.5)
        // lonely: dim slate, bonded: indigo, crowded/hot: warm violet-rose
        const cr = 90 + 40 * g + 120 * hot, cg = 100 + 30 * g - 20 * hot, cb = 160 + 90 * g - 40 * hot
        const a = (0.11 + 0.17 * g + 0.12 * hot) * alive[i] * fade
        ctx.fillStyle = `rgba(${cr | 0},${cg | 0},${cb | 0},${a.toFixed(3)})`
        ctx.beginPath()
        ctx.arc(x[i] * sx, y[i] * sy, r * (1 + 0.3 * hot), 0, Math.PI * 2)
        ctx.fill()
      }
    },
    pointer(p: Pointer) {
      pointer.x = p.x; pointer.y = p.y
      pointer.on = p.active ? 1 : pointer.on
    },
    resize(w, h) {
      width = w; height = h
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr)
    },
    dispose() {},
  }
}
