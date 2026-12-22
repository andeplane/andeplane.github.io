// Unit squares, unit masses. Drawing and the presentation clock are independent
// of the simulation, so stepping backward follows the very same encounters.
export function randomSource(seed) {
  return () => {
    seed = (1664525 * seed + 1013904223) >>> 0
    return seed / 4294967296
  }
}

export function gasHistory(periodic) {
  const rng = randomSource(24825)
  const rad = 0.033,
    hz = 40,
    seconds = 13
  const bodies = Array.from({ length: 36 }, (_, i) => {
    const angle = rng() * 2 * Math.PI,
      speed = 0.18 + 0.29 * rng()
    return {
      x: 0.075 + 0.17 * (i % 6),
      y: 0.075 + 0.17 * Math.floor(i / 6),
      vx: speed * Math.cos(angle),
      vy: speed * Math.sin(angle),
    }
  })
  const minimal = (d) => (periodic ? d - Math.round(d) : d)
  function advance(dt) {
    // No body travels even half a box per frame. For a periodic pair only
    // its nearest image at the start of this short step can be in range.
    while (dt > 1e-10) {
      let until = dt,
        first,
        second,
        wall
      for (const [i, a] of bodies.entries()) {
        if (!periodic) {
          for (const axis of ['x', 'y']) {
            const v = a['v' + axis],
              hit = ((v > 0 ? 1 - rad : rad) - a[axis]) / v
            if (hit >= -1e-9 && hit < until) {
              until = Math.max(hit, 0)
              first = a
              wall = axis
            }
          }
        }
        for (let j = 0; j < i; j++) {
          const b = bodies[j],
            x = minimal(a.x - b.x),
            y = minimal(a.y - b.y)
          const vx = a.vx - b.vx,
            vy = a.vy - b.vy,
            dot = x * vx + y * vy
          if (dot >= 0) continue
          const speed2 = vx * vx + vy * vy,
            discriminant = dot * dot - speed2 * (x * x + y * y - 4 * rad * rad)
          if (discriminant <= 0) continue
          const hit = (-dot - Math.sqrt(discriminant)) / speed2
          if (hit >= -1e-9 && hit < until) {
            until = Math.max(0, hit)
            first = a
            second = b
            wall = null
          }
        }
      }
      for (const b of bodies) {
        b.x += b.vx * until
        b.y += b.vy * until
        if (periodic) {
          b.x -= Math.floor(b.x)
          b.y -= Math.floor(b.y)
        }
      }
      dt -= until
      if (!first) break
      if (wall) {
        first['v' + wall] *= -1
        continue
      }
      const x = minimal(first.x - second.x),
        y = minimal(first.y - second.y)
      const impulse = ((first.vx - second.vx) * x + (first.vy - second.vy) * y) / (x * x + y * y)
      first.vx -= impulse * x
      first.vy -= impulse * y
      second.vx += impulse * x
      second.vy += impulse * y
    }
  }
  const frames = [bodies.map((b) => ({ ...b }))]
  for (let i = 0; i < hz * seconds; i++) {
    advance(1 / hz)
    frames.push(bodies.map((b) => ({ ...b })))
  }
  return { frames, rad, hz, seconds }
}

export const zeta = 0.3,
  radius = 12
export const offset = Math.sqrt(radius ** 2 - Math.sin(zeta) ** 2) - Math.cos(zeta)

// Intersect the ray with the boundary of each disk. Its first exit from either
// disk is the first exit from their intersection, the asymmetric lemon.
export function billiard(twoArcs, degrees, count) {
  const angle = (degrees * Math.PI) / 180,
    hits = []
  let x = -1,
    y = 0,
    vx = Math.sin(angle),
    vy = degrees === 90 ? 0 : -Math.cos(angle)
  function exit(cx, r) {
    const h = (x - cx) * vx + y * vy
    return -h + Math.sqrt(Math.max(0, h * h + r * r - (x - cx) ** 2 - y * y))
  }
  for (let i = 0; i < count; i++) {
    const small = exit(0, 1),
      large = twoArcs ? exit(-offset, radius) : Infinity
    const step = Math.min(small, large)
    if (Math.abs(small - large) < 1e-9 || step < 1e-10) break // corner or grazing limit
    const cap = large < small
    x += step * vx
    y += step * vy
    let nx = x + (cap ? offset : 0),
      ny = y
    const length = Math.hypot(nx, ny)
    nx /= length
    ny /= length
    const dot = vx * nx + vy * ny
    vx -= 2 * nx * dot
    vy -= 2 * ny * dot
    const speed = Math.hypot(vx, vy)
    vx /= speed
    vy /= speed
    const theta = Math.acos(Math.max(-1, Math.min(1, nx * vy - ny * vx)))
    hits.push({ x, y, theta, cap, position: (Math.atan2(y, x) + 2 * Math.PI) % (2 * Math.PI) })
  }
  return hits
}
