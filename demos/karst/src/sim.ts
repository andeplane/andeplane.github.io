// Karst: slow flow through a crystal that keeps dissolving and regrowing.
// Pure simulation, no DOM, so it can be tested in Node.
//
//  * Fluid: lattice Boltzmann (D2Q9, linearised for creeping/Stokes flow), pushed
//    by a pump that holds the total flux constant while its direction wanders.
//  * Permeability: crystal cells are not perfectly sealed. They are "grey" cells
//    with a tiny permeability (partial bounce-back), so a thin wall under a big
//    pressure difference seeps, and seeping walls erode until the flow breaks through.
//  * Percolation: the medium is kept near its percolation threshold, so the flow
//    is carried by a sparse backbone of channels that open and close.
//  * Crystal growth by neighbour counting (a kinetic Monte Carlo crystal, the same
//    kind of rule as the Game of Life): a free atom next to the crystal attaches
//    more readily the more crystal neighbours the site has; a crystal atom
//    detaches more readily the fewer neighbours hold it, and faster where fluid
//    drags on it. Atoms are conserved: every dissolved cell becomes one free atom.
//  * Atoms: Brownian particles carried by the flow (overdamped Langevin dynamics).

const W0 = 4 / 9, W1 = 1 / 9, W2 = 1 / 36

export interface KarstParams {
  /** Reflectivity of a crystal cell (1 = sealed). Permeability ~ (1 - ns) / (12 ns). */
  ns: number
  /** Target mean flux (lattice units) held by the pump. */
  q0: number
  /** Superficial speed of the atoms, cells per second, at flux q0. */
  v0: number
  vMax: number
  /** Brownian diffusion of free atoms, cells^2 per second. */
  diffusion: number
  /** Detachment rate (per second) of an atom on a flat face (5 crystal neighbours). */
  detach: number
  /** Bond strength: each extra neighbour divides the detachment rate by e^bond. */
  bond: number
  /** Attachment rate (per second) for a free atom at a site with n crystal neighbours. */
  attach: number[]
  /** Fluid speed next to a crystal atom (units of q0) that doubles its detachment rate. */
  shearScale: number
  /** Seepage: a crystal cell forced to carry flow at this speed (units of q0) is washed out at seepRate per second. */
  seepScale: number
  seepRate: number
  /** Flow speed (units of q0) above which atoms no longer settle. */
  settleSpeed: number
  /** Chance per second that two free atoms sharing a cell nucleate a new crystal. */
  nucleate: number
  solidFraction: number
  atomsPerPoreCell: number
}

export const DEFAULT_PARAMS: KarstParams = {
  ns: 0.996,
  q0: 0.002,
  v0: 0.9,
  vMax: 20,
  diffusion: 0.06,
  detach: 0.004,
  bond: 0.9,
  attach: [0, 0.005, 0.016, 0.04, 0.08, 0.16, 0.26, 0.4, 0.5],
  shearScale: 16,
  seepScale: 4,
  seepRate: 0.5,
  settleSpeed: 8,
  nucleate: 0,
  solidFraction: 0.41,
  atomsPerPoreCell: 0.18,
}

function mulberry32(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export class KarstSim {
  readonly nx: number
  readonly ny: number
  readonly n: number
  readonly p: KarstParams
  solid: Uint8Array
  /** Crystal neighbours (0-8) of every cell. */
  nb: Uint8Array
  private f: Float32Array
  private f2: Float32Array
  ux: Float32Array
  uy: Float32Array
  rho: Float32Array
  /** Fading marks where an atom just attached / detached (for rendering). */
  born: Float32Array
  died: Float32Array
  /** Crystal field eased in time so changes fade instead of popping. */
  soft: Float32Array

  readonly maxAtoms: number
  ax: Float32Array
  ay: Float32Array
  /** Previous positions, for drawing short streaks. */
  avx: Float32Array
  avy: Float32Array
  atoms = 0

  time = 0
  /** Pump force and direction. */
  force = 1e-5
  angle = 0
  flux = 0
  /** User controls: multipliers on detachment (solubility) and attachment (growth). */
  solubility = 1
  growth = 1
  /** Fixed pump direction (radians), or null to let it wander. */
  fixedAngle: number | null = null
  /** Event counters since the last read. */
  stats = { attached: 0, detached: 0, washed: 0 }
  private rand: () => number
  private lbmDebt = 0
  private occupancy: Int32Array
  /** Extra detachment near the pointer (cells), set by the renderer. */
  heatX = -1e4
  heatY = -1e4
  heat = 0

  constructor(nx: number, ny: number, params: Partial<KarstParams> = {}, seed = (Math.random() * 2 ** 32) >>> 0) {
    this.nx = nx; this.ny = ny; this.n = nx * ny
    this.p = { ...DEFAULT_PARAMS, ...params }
    this.rand = mulberry32(seed)
    const n = this.n
    this.solid = new Uint8Array(n)
    this.nb = new Uint8Array(n)
    this.f = new Float32Array(n * 9)
    this.f2 = new Float32Array(n * 9)
    this.ux = new Float32Array(n); this.uy = new Float32Array(n); this.rho = new Float32Array(n)
    this.born = new Float32Array(n); this.died = new Float32Array(n); this.soft = new Float32Array(n)
    this.occupancy = new Int32Array(n)
    this.maxAtoms = Math.min(6000, Math.round(n * 0.25))
    this.ax = new Float32Array(this.maxAtoms); this.ay = new Float32Array(this.maxAtoms)
    this.avx = new Float32Array(this.maxAtoms); this.avy = new Float32Array(this.maxAtoms)
    this.angle = this.targetAngle()
    this.seedMedium()
  }

  /** A blobby random medium: smoothed noise cut at the wanted crystal fraction. */
  private seedMedium() {
    const { nx, ny, n } = this
    let a = new Float32Array(n), b = new Float32Array(n)
    for (let i = 0; i < n; i++) a[i] = this.rand()
    for (let it = 0; it < 5; it++) {
      for (let y = 0; y < ny; y++) {
        const yn = ((y + 1) % ny) * nx, ys = ((y + ny - 1) % ny) * nx, y0 = y * nx
        for (let x = 0; x < nx; x++) {
          const xe = (x + 1) % nx, xw = (x + nx - 1) % nx
          b[y0 + x] = (4 * a[y0 + x] + 2 * (a[y0 + xe] + a[y0 + xw] + a[yn + x] + a[ys + x])
            + a[yn + xe] + a[yn + xw] + a[ys + xe] + a[ys + xw]) / 16
        }
      }
      const t = a; a = b; b = t
    }
    const sorted = Float32Array.from(a).sort()
    const cut = sorted[Math.floor(n * (1 - this.p.solidFraction))]
    let pores = 0
    for (let i = 0; i < n; i++) { this.solid[i] = a[i] > cut ? 1 : 0; this.soft[i] = this.solid[i]; if (!this.solid[i]) pores++ }
    this.countNeighbours()
    const want = Math.min(this.maxAtoms, Math.round(pores * this.p.atomsPerPoreCell))
    while (this.atoms < want) {
      const c = Math.floor(this.rand() * n)
      if (this.solid[c]) continue
      this.addAtom((c % nx) + this.rand(), Math.floor(c / nx) + this.rand())
    }
  }

  private addAtom(x: number, y: number) {
    if (this.atoms >= this.maxAtoms) return false
    const i = this.atoms++
    this.ax[i] = x; this.ay[i] = y; this.avx[i] = 0; this.avy[i] = 0
    return true
  }

  private countNeighbours() {
    const { nx, ny, solid, nb } = this
    for (let y = 0; y < ny; y++) {
      const yn = ((y + 1) % ny) * nx, ys = ((y + ny - 1) % ny) * nx, y0 = y * nx
      for (let x = 0; x < nx; x++) {
        const xe = (x + 1) % nx, xw = (x + nx - 1) % nx
        nb[y0 + x] = solid[y0 + xe] + solid[y0 + xw] + solid[yn + x] + solid[ys + x]
          + solid[yn + xe] + solid[yn + xw] + solid[ys + xe] + solid[ys + xw]
      }
    }
  }

  private setSolid(c: number, value: 0 | 1) {
    const { nx, ny, solid, nb } = this
    if (solid[c] === value) return
    solid[c] = value
    const d = value ? 1 : -1
    const x = c % nx, y = (c - x) / nx
    const xe = (x + 1) % nx, xw = (x + nx - 1) % nx
    const yn = ((y + 1) % ny) * nx, ys = ((y + ny - 1) % ny) * nx, y0 = y * nx
    nb[y0 + xe] += d; nb[y0 + xw] += d; nb[yn + x] += d; nb[ys + x] += d
    nb[yn + xe] += d; nb[yn + xw] += d; nb[ys + xe] += d; nb[ys + xw] += d
  }

  /** The pump direction wanders slowly so the channel network has to keep rearranging. */
  private targetAngle() {
    const t = this.time
    return 0.55 * Math.sin(t / 47) + 0.35 * Math.sin(t / 113 + 1.3)
  }

  /** One lattice Boltzmann step (omega = 1, linear equilibrium, partial bounce-back). */
  private lbm() {
    const { nx, ny, f, f2, solid, ux, uy, rho } = this
    const NS = this.p.ns
    const fx = this.force * Math.cos(this.angle), fy = this.force * Math.sin(this.angle)
    let qx = 0, qy = 0
    for (let y = 0; y < ny; y++) {
      const y0 = y * nx, yn = ((y + 1) % ny) * nx, ys = ((y + ny - 1) % ny) * nx
      for (let x = 0; x < nx; x++) {
        const c = y0 + x, b = c * 9
        const g0 = f[b], g1 = f[b + 1], g2 = f[b + 2], g3 = f[b + 3], g4 = f[b + 4]
        const g5 = f[b + 5], g6 = f[b + 6], g7 = f[b + 7], g8 = f[b + 8]
        const dr = g0 + g1 + g2 + g3 + g4 + g5 + g6 + g7 + g8
        const jx = g1 - g3 + g5 - g6 - g7 + g8, jy = g2 - g4 + g5 + g6 - g7 - g8
        const vx = jx + 0.5 * fx, vy = jy + 0.5 * fy
        rho[c] = dr; ux[c] = vx; uy[c] = vy
        qx += vx; qy += vy
        const ex = 3 * (jx + fx), ey = 3 * (jy + fy)
        let o0 = W0 * dr
        let o1 = W1 * (dr + ex), o3 = W1 * (dr - ex), o2 = W1 * (dr + ey), o4 = W1 * (dr - ey)
        let o5 = W2 * (dr + ex + ey), o7 = W2 * (dr - ex - ey), o6 = W2 * (dr - ex + ey), o8 = W2 * (dr + ex - ey)
        if (solid[c]) {
          o1 += NS * (g3 - o1); o3 += NS * (g1 - o3); o2 += NS * (g4 - o2); o4 += NS * (g2 - o4)
          o5 += NS * (g7 - o5); o7 += NS * (g5 - o7); o6 += NS * (g8 - o6); o8 += NS * (g6 - o8)
        }
        const xe = (x + 1) % nx, xw = (x + nx - 1) % nx
        f2[b] = o0
        f2[(y0 + xe) * 9 + 1] = o1
        f2[(yn + x) * 9 + 2] = o2
        f2[(y0 + xw) * 9 + 3] = o3
        f2[(ys + x) * 9 + 4] = o4
        f2[(yn + xe) * 9 + 5] = o5
        f2[(yn + xw) * 9 + 6] = o6
        f2[(ys + xw) * 9 + 7] = o7
        f2[(ys + xe) * 9 + 8] = o8
      }
    }
    this.f = f2; this.f2 = f
    // Pump: steer the force so the flux along the pump direction stays at q0.
    const q = (qx * Math.cos(this.angle) + qy * Math.sin(this.angle)) / this.n
    this.flux = q
    const ratio = q / this.p.q0
    this.force *= Math.min(1.03, Math.max(0.97, 1 + 0.03 * (1 - ratio)))
    this.force = Math.min(0.02, Math.max(1e-7, this.force))
  }

  /** Bilinear flow velocity at a point (cell units), in units of the target flux. */
  velocityAt(x: number, y: number, out: [number, number]) {
    const { nx, ny, ux, uy, solid } = this
    const gx = x - 0.5, gy = y - 0.5
    const x0f = Math.floor(gx), y0f = Math.floor(gy)
    const tx = gx - x0f, ty = gy - y0f
    const x0 = ((x0f % nx) + nx) % nx, y0 = ((y0f % ny) + ny) % ny
    const x1 = (x0 + 1) % nx, y1 = (y0 + 1) % ny
    const c00 = y0 * nx + x0, c10 = y0 * nx + x1, c01 = y1 * nx + x0, c11 = y1 * nx + x1
    const w00 = (1 - tx) * (1 - ty) * (1 - solid[c00]), w10 = tx * (1 - ty) * (1 - solid[c10])
    const w01 = (1 - tx) * ty * (1 - solid[c01]), w11 = tx * ty * (1 - solid[c11])
    const s = 1 / this.p.q0
    out[0] = (ux[c00] * w00 + ux[c10] * w10 + ux[c01] * w01 + ux[c11] * w11) * s
    out[1] = (uy[c00] * w00 + uy[c10] * w10 + uy[c01] * w01 + uy[c11] * w11) * s
  }

  private moveAtoms(dt: number) {
    const { nx, ny, solid, ax, ay, avx, avy, p } = this
    const sigma = Math.sqrt(2 * p.diffusion * dt)
    const v: [number, number] = [0, 0]
    const rand = this.rand
    this.occupancy.fill(-1)
    for (let i = 0; i < this.atoms; i++) {
      let x = ax[i], y = ay[i]
      this.velocityAt(x, y, v)
      let vx = v[0] * p.v0, vy = v[1] * p.v0
      const sp = Math.hypot(vx, vy)
      if (sp > p.vMax) { vx *= p.vMax / sp; vy *= p.vMax / sp }
      // Brownian kick (sum of uniforms is close enough to a Gaussian).
      const kx = (rand() + rand() + rand() - 1.5) * 2 * sigma, ky = (rand() + rand() + rand() - 1.5) * 2 * sigma
      let tx = x + vx * dt + kx, ty = y + vy * dt + ky
      tx -= nx * Math.floor(tx / nx); ty -= ny * Math.floor(ty / ny)
      const here = solid[Math.floor(y) * nx + Math.floor(x)]
      if (!here && solid[Math.floor(ty) * nx + Math.floor(tx)]) {
        // Blocked by crystal: slide along it if possible.
        if (!solid[Math.floor(y) * nx + Math.floor(tx)]) ty = y
        else if (!solid[Math.floor(ty) * nx + Math.floor(x)]) tx = x
        else { tx = x; ty = y }
      }
      avx[i] += (vx - avx[i]) * Math.min(1, dt * 6); avy[i] += (vy - avy[i]) * Math.min(1, dt * 6)
      ax[i] = tx; ay[i] = ty
    }
  }

  /** Attachment and detachment by neighbour counting. */
  private crystal(dt: number) {
    const { nx, ny, n, solid, nb, ux, uy, p, born, died } = this
    const rand = this.rand
    const invQ = 1 / p.q0
    // Detachment: crystal atoms with an exposed side.
    const table = new Float64Array(9)
    for (let k = 0; k < 9; k++) table[k] = this.solubility * p.detach * Math.exp(-p.bond * (k - 5)) * dt
    table[8] = 0
    const heatR2 = 36
    for (let c = 0; c < n; c++) {
      if (!solid[c]) continue
      const k = nb[c]
      if (k === 8) continue
      const x = c % nx, y = (c - x) / nx
      const xe = (x + 1) % nx, xw = (x + nx - 1) % nx
      const y0 = y * nx, yn = ((y + 1) % ny) * nx, ys = ((y + ny - 1) % ny) * nx
      // Shear: the fastest fluid touching this atom.
      let s2 = 0
      let o = y0 + xe; if (!solid[o]) s2 = Math.max(s2, ux[o] * ux[o] + uy[o] * uy[o])
      o = y0 + xw; if (!solid[o]) s2 = Math.max(s2, ux[o] * ux[o] + uy[o] * uy[o])
      o = yn + x; if (!solid[o]) s2 = Math.max(s2, ux[o] * ux[o] + uy[o] * uy[o])
      o = ys + x; if (!solid[o]) s2 = Math.max(s2, ux[o] * ux[o] + uy[o] * uy[o])
      const shear = s2 * invQ * invQ / (p.shearScale * p.shearScale)
      // Seepage: flow forced through the crystal cell itself.
      const seep = (ux[c] * ux[c] + uy[c] * uy[c]) * invQ * invQ / (p.seepScale * p.seepScale)
      const thermal = table[k] * (1 + shear), washed = p.seepRate * dt * Math.min(1, seep * seep)
      let prob = thermal + washed
      if (this.heat > 0) {
        let dx = x + 0.5 - this.heatX, dy = y + 0.5 - this.heatY
        dx -= nx * Math.round(dx / nx); dy -= ny * Math.round(dy / ny)
        const d2 = dx * dx + dy * dy
        if (d2 < heatR2) prob += this.heat * dt * (1 - d2 / heatR2)
      }
      if (rand() < prob && this.atoms < this.maxAtoms) {
        if (washed > thermal) this.stats.washed++; else this.stats.detached++
        this.setSolid(c, 0)
        died[c] = 1
        this.addAtom((c % nx) + 0.5, Math.floor(c / nx) + 0.5)
      }
    }
    // Attachment: free atoms touching the crystal, in slow fluid.
    for (let i = this.atoms - 1; i >= 0; i--) {
      const c = Math.floor(this.ay[i]) * nx + Math.floor(this.ax[i])
      if (solid[c]) continue
      const k = nb[c]
      let rate = p.attach[k] * this.growth
      if (k === 0) {
        // Nucleation: two free atoms meeting in open fluid can start a new crystal.
        if (p.nucleate > 0 && this.occupancy[c] >= 0) rate = p.nucleate
        this.occupancy[c] = i
        if (rate === 0) continue
      }
      const speed = Math.hypot(ux[c], uy[c]) * invQ / p.settleSpeed
      if (rand() < rate * dt * Math.exp(-speed * speed)) {
        this.stats.attached++
        this.setSolid(c, 1)
        born[c] = 1
        const j = --this.atoms
        this.ax[i] = this.ax[j]; this.ay[i] = this.ay[j]; this.avx[i] = this.avx[j]; this.avy[i] = this.avy[j]
      }
    }
  }

  /** Advance by dt seconds of wall time. */
  step(dt: number, lbmRate = 60, maxLbmSteps = 8) {
    this.time += dt
    // Ease the pump direction towards its target (wandering, or set by the user).
    const target = this.fixedAngle ?? this.targetAngle()
    let d = target - this.angle
    d -= 2 * Math.PI * Math.round(d / (2 * Math.PI))
    this.angle += d * Math.min(1, dt)
    this.lbmDebt += dt * lbmRate
    const steps = Math.min(maxLbmSteps, Math.floor(this.lbmDebt))
    this.lbmDebt -= Math.floor(this.lbmDebt)
    for (let s = 0; s < steps; s++) this.lbm()
    this.moveAtoms(dt)
    this.crystal(dt)
    const { n, solid, soft, born, died } = this
    const ease = Math.min(1, dt * 2.5), fade = Math.exp(-dt / 1.6)
    for (let c = 0; c < n; c++) {
      soft[c] += (solid[c] - soft[c]) * ease
      born[c] *= fade; died[c] *= fade
    }
  }

  /** Let the flow settle before the first frame (no crystal changes). */
  settle(steps: number) {
    for (let s = 0; s < steps; s++) this.lbm()
  }

  /** Turn the pore cells in a disc into crystal (atoms caught inside stay trapped until it dissolves). */
  paintCrystal(cx: number, cy: number, r: number) {
    const { nx, ny } = this
    for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) {
      if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 > r * r) continue
      const c = (((y % ny) + ny) % ny) * nx + (((x % nx) + nx) % nx)
      if (!this.solid[c]) { this.setSolid(c, 1); this.born[c] = 1 }
    }
  }

  /** Darcy permeability in lattice units (cells^2): k = q nu / F, with nu = 1/6 for omega = 1. */
  permeability() {
    return this.flux / (6 * this.force)
  }

  /** Share of the total flow carried by the fastest 10% of the pore cells (channelling). */
  channelling() {
    const speeds: number[] = []
    let total = 0
    for (let c = 0; c < this.n; c++) {
      if (this.solid[c]) continue
      const s = Math.hypot(this.ux[c], this.uy[c])
      speeds.push(s); total += s
    }
    if (!speeds.length || total === 0) return 0
    speeds.sort((a, b) => b - a)
    let top = 0
    const k = Math.max(1, Math.floor(speeds.length * 0.1))
    for (let i = 0; i < k; i++) top += speeds[i]
    return top / total
  }

  porosity() {
    let s = 0
    for (let c = 0; c < this.n; c++) s += this.solid[c]
    return 1 - s / this.n
  }
}
