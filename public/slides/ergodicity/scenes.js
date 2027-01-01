import { billiard, gasHistory, randomSource, zeta, offset, radius } from './physics.js'

const { sin, cos, PI, abs, asin, sqrt, min, max } = Math,
  tau = 2 * PI
const cap = (x) => Math.min(1, Math.max(0, x))
const mix = (a, b, t) => a + (b - a) * t
const wave = (t) => 0.5 - 0.5 * cos(t)
const ping = (t) => 1 - Math.abs(2 * (((t % 1) + 1) % 1) - 1)
const at = (x, y, r, a) => [x + r * cos(a), y + r * sin(a)]
const between = (a, b, q) => a.map((x, i) => mix(x, b[i], q))
let ctx, ink, soft, mint, gold, base, grid, light, labelScale
function path(ps, color, w = 2, fill = null, dash = []) {
  ctx.beginPath()
  ps.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
  if (fill) {
    ctx.fillStyle = fill
    ctx.fill()
  }
  if (color) {
    ctx.strokeStyle = color
    ctx.lineWidth = w
    ctx.setLineDash(dash)
    ctx.stroke()
  }
}
function line(a, b, color, w = 2, dash = []) {
  path([a, b], color, w, null, dash)
}
function arrow(a, b, c, w = 2.7) {
  const ang = Math.atan2(b[1] - a[1], b[0] - a[0])
  line(a, b, c, w)
  path([at(...b, 11, ang + 2.52), b, at(...b, 11, ang - 2.52)], c, w)
}
function disc(x, y, r, color, edge, w = 2) {
  ctx.beginPath()
  ctx.arc(x, y, r, 0, tau)
  if (color) {
    ctx.fillStyle = color
    ctx.fill()
  }
  if (edge) {
    ctx.lineWidth = w
    ctx.strokeStyle = edge
    ctx.setLineDash([])
    ctx.stroke()
  }
}
function rect(x, y, w, h, c, edge) {
  if (c) {
    ctx.fillStyle = c
    ctx.fillRect(x, y, w, h)
  }
  if (edge) {
    ctx.strokeStyle = edge
    ctx.lineWidth = 1.6
    ctx.setLineDash([])
    ctx.strokeRect(x, y, w, h)
  }
}
function text(str, x, y, color = soft, size = 20, align = 'center', font = 'Jet') {
  ctx.fillStyle = color
  ctx.textAlign = align
  ctx.textBaseline = 'middle'
  ctx.font = '530 ' + size * labelScale + 'px ' + font + ', sans-serif'
  ctx.fillText(str, x, y)
}
function glow(x, y, r, c, strength = 0.3) {
  if (light) return
  const g = ctx.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, c)
  g.addColorStop(1, c + '00')
  ctx.save()
  ctx.globalAlpha *= strength
  disc(x, y, r, g)
  ctx.restore()
}
function ball(x, y, r, c = mint) {
  glow(x, y, r * 2.7, c, 0.26)
  const g = ctx.createRadialGradient(x - 0.34 * r, y - 0.45 * r, 0, x - 0.14 * r, y - 0.2 * r, r * 1.22)
  g.addColorStop(0, '#faffff')
  g.addColorStop(0.26, c)
  g.addColorStop(0.65, c)
  g.addColorStop(1, light ? '#0a3541' : '#12313b')
  disc(x, y, r, g, c, 0.9)
}
function marker(x, y, c = gold, r = 6) {
  glow(x, y, 5 * r, c, 0.45)
  disc(x, y, r, c)
  disc(x, y, r * 0.5, light ? '#ffffff' : '#fffbe6')
}
function ticks(x, y, r, n = 100) {
  for (let i = 0; i < n; i++)
    line(at(x, y, r, (tau * i) / n), at(x, y, r + (i % 5 ? 4 : 11), (tau * i) / n), i % 5 ? grid : soft, 1.4)
}
function graphGrid(x, y, w, h, n = 8) {
  for (let i = 0; i <= n; i++) {
    line([x, y + (h * i) / n], [x + w, y + (h * i) / n], grid, 1)
    line([x + (w * i) / n, y], [x + (w * i) / n, y + h], grid, 1)
  }
}
const dust = Array.from({ length: 420 }, (_, i) => [
  (sin(i * 21) + sin(i * 2.313)) * 204,
  (cos(i * 16) + cos(i * 2.713)) * 204,
  (i % 9) / 8,
])
function cover(t) {
  // A constant angular step gives a polygonal orbit with an inner caustic.
  // Keep a sliding window of the actual chords, fading the oldest first.
  const cx = 380,
    cy = 380,
    r = 315,
    theta = PI * 0.30901699437
  const speed = t * 0.74,
    head = Math.floor(speed),
    fraction = speed - head
  const pos = (k) => at(cx, cy, r, -2.13 + 2 * theta * k)
  glow(cx, cy, 373, '#226872', 0.23)
  for (const [x, y, size] of dust) disc(cx + x, cy + y, 0.4 + size * 0.8, '#abe9ef44')
  disc(cx, cy, 361, null, grid, 1)
  ticks(cx, cy, 329, 180)
  for (let k = 0; k < 4; k++) {
    const a = (k * PI) / 2
    line(at(cx, cy, 341, a), at(cx, cy, 370, a), soft, 1.1)
    disc(...at(cx, cy, 361, a), 3, gold)
  }
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  for (let i = 95; i > 0; i--) {
    const a = pos(head - i),
      b = pos(head - i + 1)
    const s = 1 - (i - 1 + fraction) / 96
    ctx.globalAlpha = s ** 1.4 * 0.84
    line(a, b, '#49e9cf', 0.75 + s * 0.9)
    disc(...a, 1.9 + s * 1.7, '#79f9dd')
  }
  ctx.restore()
  disc(cx, cy, r, null, '#76f1d4aa', 1.5)
  disc(cx, cy, r * cos(theta), null, '#76f1d440', 1)
  const a = pos(head),
    p = between(a, pos(head + 1), fraction)
  for (let i = 1; i <= 3; i++) line(pos(head - i), pos(head - i + 1), gold, [0.74, 0.44, 0.15][i - 1] * 2.3)
  line(a, p, gold, 3)
  glow(...a, 42, gold, 0.6)
  disc(...a, 5, '#fff2ce')
  glow(...p, 50, gold, 0.58)
  ball(...p, 11, gold)
  line([372, 380], [388, 380], soft, 1.3)
  line([380, 372], [380, 388], soft, 1.3)
}
function detector(t) {
  const k = t * 0.38 + 0.64,
    phase = k % 1,
    q = ping(k),
    x = 60 + 540 * q
  // At phase zero the particle is on the left wall and moves right.
  const share = (Math.floor(k) * 0.5 + min(phase, 0.25) + max(0, phase - 0.75)) / k
  text('ONE PARTICLE', 52, 51, soft, 22, 'left')
  text((100 * share).toFixed(1) + '%', 606, 51, mint, 30, 'right')
  rect(50, 86, 560, 83, null, soft)
  rect(50, 86, 280, 83, q < 0.5 ? mint + '33' : mint + '10')
  line([330, 86], [330, 169], mint, 2, [5, 6])
  for (let i = 1; i < 18; i++) disc(60 + 540 * ping(k - 0.003 * i), 128, 8 - i * 0.38, gold + '66')
  ball(x, 128, 13, gold)
  for (let i = 0; i < 100; i++) {
    const v = ping(k - 0.76 + i * 0.0076)
    rect(50 + i * 5.62, 194, 4.5, 18, v < 0.5 ? mint : grid)
  }
  text('100 COPIES', 52, 279, soft, 22, 'left')
  text('50.0%', 606, 279, mint, 30, 'right')
  for (let i = 0; i < 100; i++) {
    const x = 52 + (i % 20) * 28,
      y = 316 + Math.floor(i / 20) * 29
    rect(x, y, 24, 24, null, grid)
    const v = ping(k + ((i * 37) % 100) / 100)
    disc(x + 5 + v * 14, y + 12, 4.5, v < 0.5 ? mint : soft)
  }
}
function wall(t, open) {
  const x = 67,
    y = 68,
    w = 526,
    h = 341
  rect(x, y, w / 2, h, mint + '0e')
  rect(x, y, w, h, null, soft)
  if (!open) line([330, 68], [330, 409], ink, 5)
  for (let i = 0; i < 42; i++) {
    const a = t * (0.09 + 0.05 * cos(i * 2)) + 0.13 + i * 0.264
    const b = ping(t * (0.125 + 0.036 * sin(i)) + i * 0.186)
    const px = open ? x + 13 + (w - 26) * ping(a) : x + 13 + (w / 2 - 26) * ping(a) + ((i % 2) * w) / 2
    ball(px, y + 13 + (h - 26) * b, i ? 7.5 : 13, i ? (i % 2 ? soft : mint) : gold)
  }
  text(open ? 'Open passage' : 'No crossing', 330, 451, ink, 23)
}
const histories = new Map()
function gas(t, periodic) {
  if (!histories.has(periodic)) histories.set(periodic, gasHistory(periodic))
  const { frames, hz, seconds, rad } = histories.get(periodic)
  const frame = Math.round(hz * (periodic ? t % seconds : t)),
    states = frames[frame]
  const w = 399,
    x = 330 - w / 2,
    y = 41
  rect(x, y, w, w, base + '4d', soft)
  ctx.save()
  ctx.beginPath()
  ctx.rect(x, y, w, w)
  ctx.clip()
  if (periodic) {
    graphGrid(x, y, w, w)
    // Fade through the restart instead of drawing a fictitious connecting flight.
    const alpha = cap(min(frame, frames.length - 1 - frame) / (hz * 0.52))
    for (let i = 0; i < min(frame + 1, 92); i++) {
      const s = frames[frame - i][7]
      ctx.globalAlpha = (1 - i / 92) * 0.84 * alpha
      disc(x + s.x * w, y + s.y * w, 4 * (1 - i / 100), gold)
    }
    ctx.globalAlpha = alpha
  }
  for (const [i, s] of states.entries()) {
    const c = periodic ? (i === 7 ? gold : mint) : i % 6 < 3 ? gold : mint
    const px = x + s.x * w,
      py = y + s.y * w,
      r = w * rad
    ball(px, py, r, c)
    if (periodic)
      for (const a of [-1, 0, 1])
        for (const b of [-1, 0, 1]) {
          if ((a || b) && s.x + a > -rad && s.x + a < 1 + rad && s.y + b > -rad && s.y + b < 1 + rad)
            ball(px + w * a, py + w * b, r, c)
        }
  }
  ctx.restore()
  if (periodic) {
    for (let i = 0; i < 3; i++) {
      const d = (i - 1) * 73
      arrow([x - 32, 240 + d], [x - 5, 240 + d], mint, 2)
      arrow([x + w + 4, 240 + d], [x + w + 31, 240 + d], mint, 2)
    }
    text('Opposite edges meet', 330, 470, soft, 19)
  } else {
    text('t = ' + t.toFixed(2) + ' s', 330, 470, ink, 21)
  }
}
function relative(t) {
  const k = ping(t / 7),
    d = 152 * (k - 0.5),
    n = [-0.8, -0.6],
    r = 30
  const a = [300 - 48 + d + (d > 0 ? -0.64 * d : 0), 127 - 36 + (d > 0 ? -0.48 * d : 0)]
  const b = [300 + max(d, 0) * 0.64, 127 + max(d, 0) * 0.48]
  text('LAB FRAME', 28, 38, soft, 18, 'left')
  line([176, 91], [252, 91], gold, 2, [4, 6])
  line([252, 91], [280, 54], gold, 2, [4, 6])
  ball(...a, r, gold)
  ball(...b, r, mint)
  text('A', a[0] - 14, a[1] - 39, gold, 22)
  text('B', b[0] + 47, b[1], mint, 22)
  line([30, 212], [630, 212], grid, 1.5)
  text('RELATIVE TO B', 28, 252, soft, 18, 'left')
  const m = 1.44,
    c = [375, 392],
    p = [c[0] + m * (a[0] - b[0]), c[1] + m * (a[1] - b[1])]
  const contact = [c[0] + r * 2 * n[0] * m, c[1] + r * 2 * n[1] * m]
  disc(...c, 2 * r * m, mint + '13', mint)
  arrow([contact[0] - 76 * m, contact[1]], contact, gold)
  arrow(contact, [contact[0] - 0.28 * 76 * m, contact[1] - 0.96 * 76 * m], gold)
  line(c, contact, soft, 2, [4, 4])
  text('B', c[0], c[1], mint, 27)
  text('2r', 358, 350, ink, 22)
  marker(...p, gold, 9)
}
function reflection(t, id, v) {
  const center = [417, 246],
    r = 136,
    start = [68, 246],
    angleLimit = asin(r / (417 - 68))
  disc(...center, r, mint + '0d', mint, 2)
  ticks(...center, r + 8, 72)
  function trace(a, bright) {
    const d = 349 * cos(a) - sqrt(max(0, r * r - (349 * sin(a)) ** 2))
    const hit = at(...start, d, a),
      nx = (hit[0] - 417) / r,
      ny = (hit[1] - 246) / r
    const dot = cos(a) * nx + sin(a) * ny,
      out = [cos(a) - 2 * nx * dot, sin(a) - 2 * ny * dot]
    const end = [hit[0] + out[0] * 148, hit[1] + out[1] * 148]
    const c = bright ? gold : soft
    if (!bright) {
      line(start, at(...start, 552, a), c, 1.5, [5, 7])
      return
    }
    arrow(start, hit, c)
    arrow(hit, end, c)
    if (id === 'normals') {
      line(center, hit, mint, 2, [5, 7])
      arrow(hit, [hit[0] + 81 * nx, hit[1] + 81 * ny], mint, 3.4)
      text('n', hit[0] + 100 * nx, hit[1] + 100 * ny - 17, mint, 25)
    }
    const step = (t * 0.43) % 1
    marker(
      ...(step < 0.68 ? between(start, hit, step / 0.68) : between(hit, end, (step - 0.68) / 0.32)),
      gold,
      8,
    )
    disc(...hit, 5.4, c)
  }
  for (let a of [-angleLimit, angleLimit]) trace(a, false)
  trace(id === 'rays' ? (v ? 1 : -1) * angleLimit : (-v * PI) / 180, true)
  disc(...start, 6, ink)
  text(id === 'rays' ? 'Grazing   ·   Δu = 0' : 'Contact normal', 418, 245, ink, 19)
}
function nudge(t, v) {
  const r = 116,
    xc = 418,
    yc = 254
  disc(xc, yc, r, mint + '0b', mint, 2)
  ticks(xc, yc, r + 8, 64)
  for (let j = 0; j < 2; j++) {
    const y = yc - 43 - (v ? j * 39 : 0),
      start = [52 + (v ? 0 : 86) * j, y]
    const hit = [xc - sqrt(r * r - (y - yc) ** 2), y]
    const nx = (hit[0] - xc) / r,
      ny = (y - yc) / r
    const out = [1 - 2 * nx * nx, -2 * nx * ny],
      end = [hit[0] + out[0] * 133, hit[1] + out[1] * 133]
    const c = j ? gold : mint
    line(start, hit, c, 2, j ? [8, 5] : [])
    arrow(hit, end, c)
    const d = ping(t / 6) * 430 + j * (v ? 0 : 86),
      distance = d - (hit[0] - 52)
    const p = distance < 0 ? [52 + d, y] : [hit[0] + out[0] * distance, hit[1] + out[1] * distance]
    if (p[1] > 12) marker(...p, c, 8)
  }
  text(v ? 'Different normals' : 'Same normal', 330, 443, ink, 23)
}
function exception(t, v) {
  graphGrid(60, 52, 540, 367)
  const f = (x) => 215 + 66 * sin(x * 0.011)
  const g = (x) => (v ? 215 + (x - 305) * 0.55 : f(x) + 0.0027 * max(0, abs(x - 330) - 83) ** 2)
  const points = (h) => Array.from({ length: 541 }, (_, i) => [60 + i, h(60 + i)])
  path(points(f), mint, 5)
  path(points(g), gold, 3, null, [8, 6])
  for (let i = 0; i < 12; i++) {
    const x = 60 + ((t * 58 + i * 45) % 540)
    marker(x, f(x), abs(f(x) - g(x)) < 4 ? gold : mint, 4.5)
  }
  text('Past singularity', 70, 25, mint, 21, 'left')
  text('Future degeneracy', 589, 456, gold, 21, 'right')
}
function freeze(t) {
  for (let i = 0; i < 4; i++) {
    const x = 93 + 157 * i,
      y = 229,
      a = i === 3 ? -0.35 + wave(t) * 1.46 : 1.1 + i * 1.6
    const c = i === 3 ? gold : mint
    ctx.save()
    ctx.globalAlpha = 0.42 + 0.58 * cap(t * 1.6 - i + 0.6)
    disc(x, y, 69, c + '0b', grid)
    arrow(at(x, y, 55, a + PI), [x, y], soft)
    arrow([x, y], at(x, y, 56, i === 3 ? -a - 1 : a - 1.67), c, 4)
    disc(x, y, 5, ink)
    text(i === 3 ? 'n₀' : String(i + 1), x, 115, c, 30)
    text(i === 3 ? 'turns' : 'fixed', x, 341, c, 22)
    ctx.restore()
  }
  line([23, 389], [476, 389], mint)
  line([495, 389], [634, 389], gold)
}
function dilute(t, k) {
  const count = 12 * 4 ** k,
    r = 25 / 2 ** k,
    rand = randomSource(7595)
  text('N = ' + count, 45, 41, ink, 25, 'left')
  text('ε = ε₀ / ' + 2 ** k, 615, 41, gold, 23, 'right')
  for (let i = 0; i < count; i++) {
    const x = 65 + 530 * ping(rand() + t * (rand() - 0.5) * 0.09)
    const y = 110 + 205 * ping(rand() + t * (rand() - 0.5) * 0.14)
    if (k > 1) disc(x, y, r, mint + 'a8')
    else ball(x, y, r, mint)
  }
  for (const [i, label] of ['Target area', 'Volume'].entries()) {
    const y = 392 + 57 * i,
      c = i ? gold : mint
    text(label, 39, y, soft, 22, 'left')
    rect(221, y - 6, 280, 12, grid)
    rect(221, y - 6, 280 / (i ? 2 ** k : 1), 12, c)
    text(100 / (i ? 2 ** k : 1) + '%', 616, y, c, 22, 'right')
  }
}
function swap(t) {
  const u = ping(t / 7) * 1.72 - 0.86,
    hit = [285, 245],
    p = [hit[0] + 135 * min(u, 0), 245 - 45 * u],
    q = [375 + 135 * max(u, 0), 245 - 90 * u]
  line([169, 284], hit, soft, 2, [6, 7])
  line(hit, [285, 206], soft, 2, [6, 7])
  path(
    [
      [375, 322],
      [375, 245],
      [491, 168],
    ],
    soft,
    2,
    null,
    [6, 7],
  )
  for (let i = 0; i < 2; i++) {
    const pos = i ? q : p,
      c = i ? mint : gold,
      dx = i === Number(u >= 0) ? 3 : 0,
      dy = i ? 2 : 1
    ball(...pos, 45, c)
    arrow(pos, [pos[0] + dx * 29, pos[1] - dy * 29], ink, 3)
    text('(' + dx + ', ' + dy + ')', i ? 491 : 169, 367, c, 28)
  }
  text(u < 0 ? 'BEFORE CONTACT' : 'AFTER CONTACT', 330, 67, ink, 24)
}
function bins(t) {
  const heights = [55, 122, 199, 242, 194, 116, 58, 33],
    go = t % 4 < 2,
    q = (t % 2) / 2
  for (let i = 0; i < 8; i++) {
    const h = heights[i] + (i === 4 ? 28 * ping(t / 4) : i === 7 ? -28 * ping(t / 4) : 0)
    rect(51 + i * 71, 384 - h, 56, h, i === 4 ? mint + 'aa' : grid, i === 4 ? mint : soft)
  }
  const s = go ? q : 1 - q
  marker(576 - 213 * s, 351 - 171 * s - 192 * sin(PI * s), gold, 10)
  text(go ? 'Gain   +1' : 'Loss   −1', 330, 50, gold, 23)
  text('velocity bins', 330, 433, soft, 22)
}
function tree(t, selective, v) {
  const depth = selective ? 3 : 4
  const dx = 535 / depth
  for (let i = 0; i <= depth; i++) {
    const x = 62 + i * dx
    line([x, 65], [x, 427], grid, 1.4, [4, 6])
    text(i === 0 ? 'start' : i === depth ? 'now' : i, x, 35, soft, 20)
  }
  function branch(k, p, dy, err) {
    const c = selective && err ? gold : mint
    if (k < depth && (!selective || err || v)) {
      for (let s of [-1, 1]) {
        const target = [p[0] - dx, p[1] + s * dy]
        const f = cap((t % 6) * 1.26 - k)
        const col = selective && err && s > 0 ? gold : mint
        line(p, target, col + '66', 1.8)
        line(p, between(p, target, f), col, 2.7)
        if (f > 0 && f < 1) marker(...between(p, target, f), col)
        branch(k + 1, target, dy * 0.5, err && s > 0)
      }
    }
    disc(...p, selective ? 9 : 5.6, cap((t % 6) * 1.26 - k + 1) ? c : soft)
    if (selective) text(err ? 'E' : 'g', p[0] + 18, p[1], c, 19)
  }
  branch(0, [597, 243], 92, true)
  text(selective ? 'g  ·  one particle' : 'Earlier', 46, 464, mint, 19, 'left')
  text(selective ? 'E  ·  error' : 'One final particle', 609, 464, selective ? gold : soft, 19, 'right')
}
function loops(t, v) {
  const h = 0.08 + 0.17 * wave(t * 1.1),
    d = 370,
    a = h * d
  ctx.save()
  ctx.translate(145, 45)
  graphGrid(0, 0, d, d)
  const strip = [
    [0, d - a],
    [d - a, 0],
    [d, 0],
    [d, a],
    [a, d],
    [0, d],
    [0, d - a],
  ]
  const common = v
    ? strip
    : [
        [0, a],
        [d - a, d],
        [d, d],
        [d, d - a],
        [a, 0],
        [0, 0],
        [0, a],
      ]
  const b = d / 2
  path(strip, mint, 2.5, mint + '44')
  path(common, gold, 2, gold + '33')
  if (!v)
    path(
      [
        [b - a, b],
        [b, b - a],
        [b + a, b],
        [b, b + a],
      ],
      null,
      0,
      gold,
    )
  ctx.restore()
  text('Overlap   ' + (100 * (v ? 2 * h - h * h : 2 * h * h)).toFixed(1) + '%', 330, 458, ink, 23)
  text('h = ' + h.toFixed(2), 330, 20, soft, 20)
}
function box(t, open) {
  const ys = [134, 239, 344]
  for (let y of ys) arrow([30, y], [629, y], mint, 2.1)
  for (let x of [58, 111, 166, 495, 548, 601]) {
    const k = x < 200 ? x - 58 : x - 495
    const i = k === 53 ? 1 : 0,
      j = k === 0 ? 1 : 2
    line([x, ys[i]], [x, ys[j]], gold, 2.4)
    for (let l of [i, j]) disc(x, ys[l], 7, gold)
  }
  for (let i = 0; i < 19; i++) {
    const x = 206 + i * 13.7,
      k = i % 2
    line([x, ys[k]], [x, ys[k + 1]], gold, 2)
    for (let l of [k, k + 1]) disc(x, ys[l], 5, gold)
  }
  for (let y of ys) marker(31 + ((t * 114 + y) % 590), y, mint, 6)
  if (!open) {
    rect(191, 94, 278, 290, base, gold)
    rect(191, 94, 278, 290, gold + '0a')
    for (let i = 0; i < 3; i++) {
      const u = t + i * 2.1
      ball(330 + 56 * cos(u), 206 + 36 * sin(u * 2), 16, gold)
    }
    text('One test', 330, 295, ink, 30, 'center', 'Fraunces')
    text('Can it occur?', 330, 335, soft, 20)
  }
  text('Entry', 108, 64, soft, 20)
  text('Exit', 548, 64, soft, 20)
  text('Time  →', 330, 442, soft, 20)
}
function limit(t, v) {
  const x = 72,
    y = 402,
    w = 525,
    h = 314
  graphGrid(x, y - h, w, h, 9)
  rect(x, y - h, (w * v) / 9, h, mint + '0e')
  line([x, y - h / 2], [x + w, y - h / 2], soft, 1.7, [5, 6])
  text('1', 46, y - h / 2, ink, 20)
  text('ε exp(t)   ·   illustrative error', 330, 33, soft, 20)
  for (let i = 0; i < 3; i++) {
    const c = [gold, ink, mint][i],
      points = [],
      k = 3 + 2.5 * i
    for (let j = 0; j <= 180; j++) {
      const s = j / 20,
        err = Math.exp(s - k)
      if (err > 2) break
      points.push([x + (w * s) / 9, y - h * 0.5 * err])
    }
    path(points, c, 3)
    marker(...points[Math.floor(((t % 3) / 3) * points.length)], c, 5)
    text('ε = e', x + (w * k) / 9 - 9, 67, c, 18)
    text('−' + k, x + (w * k) / 9 + 30, 59, c, 14)
  }
  line([x + (w * v) / 9, y - h], [x + (w * v) / 9, y], mint, 2.2, [8, 5])
  for (let i = 0; i < 10; i++) text(i, x + (i * w) / 9, y + 26, soft, 18)
  text('Time', 330, 465, soft, 18)
}
function circle(t, v) {
  const x = 330,
    y = 241,
    r = 198,
    angle = (v * PI) / 180
  ticks(x, y, r, 90)
  disc(x, y, r, mint + '08', mint)
  const k = Math.floor(t * 1.65),
    p = (i) => at(x, y, r, PI + 2 * i * angle)
  for (let j = k - 49; j < k; j++) {
    ctx.globalAlpha = (j - k + 50) / 56
    line(p(j), p(j + 1), mint, 1.85)
  }
  ctx.globalAlpha = 1
  const q = between(p(k), p(k + 1), t * 1.65 - k)
  line(p(k), q, gold, 3.5)
  marker(...q, gold, 10)
  disc(x, y, r * abs(cos(angle)), null, soft, 1)
}
function lemon(t) {
  const r = 185,
    cx = 300,
    cy = 239,
    a = 0.83,
    x = cx + r * cos(a),
    d = r * sin(a),
    R = 485
  const X = x - sqrt(R * R - d * d),
    b = asin(d / R)
  disc(cx, cy, r, null, grid, 2)
  ctx.beginPath()
  ctx.arc(cx, cy, r, a, tau - a)
  ctx.arc(X, cy, R, -b, b)
  ctx.closePath()
  ctx.fillStyle = mint + '12'
  ctx.fill()
  ctx.strokeStyle = mint
  ctx.lineWidth = 3
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(X, cy, R, -b, b)
  ctx.strokeStyle = gold
  ctx.lineWidth = 5
  ctx.stroke()
  for (const y of [cy + d, cy - d]) {
    disc(x, y, 7, ink)
    line([x, y], [540, y], soft, 1.5)
  }
  text('corner', 552, cy - d, soft, 20, 'left')
  text('corner', 552, cy + d, soft, 20, 'left')
  const p = at(X, cy, R, sin(t * 1.25) * b * 0.91)
  line([cx, cy], p, mint, 2, [5, 6])
  disc(cx, cy, 5, mint)
  line([X + 160, cy + ((p[1] - cy) * 160) / (p[0] - X)], p, gold, 2.6)
  disc(...p, 8, gold)
  text('Enlarged deformation', 330, 464, soft, 20)
}
let orbitAngle, orbits
function portrait(t, v) {
  if (v !== orbitAngle) {
    orbitAngle = v
    orbits = [billiard(false, v, 1600), billiard(true, v, 1600)]
  }
  for (let j = 0; j < 2; j++) {
    const y = 131 + 238 * j,
      x = 124,
      r = 96,
      rows = orbits[j]
    const n = min(rows.length, Math.floor(80 + t * 148))
    const R = radius * r,
      b = asin(sin(zeta) / radius)
    if (!j) disc(x, y, r, null, soft)
    else {
      ctx.beginPath()
      ctx.arc(x, y, r, zeta, tau - zeta)
      ctx.strokeStyle = soft
      ctx.lineWidth = 2
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(x - offset * r, y, R, -b, b)
      ctx.strokeStyle = gold
      ctx.lineWidth = 3.6
      ctx.stroke()
    }
    const p = (i) => [x + rows[i].x * r, y + rows[i].y * r]
    const k = Math.floor(t * 2.4) % max(1, rows.length - 1)
    for (let i = k; i < min(k + 22, rows.length - 1); i++) line(p(i), p(i + 1), mint + 'a6', 1.45)
    if (rows.length > 1) marker(...between(p(k), p(k + 1), (t * 2.4) % 1), gold, 5.8)
    graphGrid(275, y - 84, 353, 168, 4)
    text('90°', 270, y, soft, 16, 'right')
    for (let i = 0; i < n; i++) {
      const s = rows[i]
      disc(275 + (s.position / tau) * 353, y + 84 - (168 * s.theta) / PI, 1.85, s.cap ? gold : mint)
    }
    text(j ? 'Two arcs' : 'Circle', 275, y - 100, ink, 19, 'left')
    text(n + ' hits', 628, y - 100, soft, 18, 'right')
  }
}
function section(t) {
  const seq = 'RrrrrRRrRrrrR',
    marks = [3, 7, 10],
    idx = Math.floor(t * 2) % seq.length
  for (let i = 0; i < seq.length; i++) {
    const x = 42 + 48 * i,
      active = marks.includes(i)
    disc(x, 212, 19, active ? mint : base, seq[i] === 'r' ? mint : gold)
    text(seq[i], x, 212, active ? base : ink, 19)
    if (active) {
      arrow([x, 288], [x, 243], mint, 2)
      text('' + (i + 1), x, 310, mint, 20)
    }
    if (idx === i) marker(x, 173, gold)
  }
  ctx.beginPath()
  for (let i = 0; i < 2; i++) {
    const a = 42 + 48 * marks[i],
      b = 42 + 48 * marks[i + 1]
    ctx.moveTo(a, 180)
    ctx.quadraticCurveTo((a + b) / 2, 12, b, 180)
  }
  ctx.strokeStyle = mint
  ctx.stroke()
  text('r   main arc', 203, 400, mint, 22)
  text('R   short arc', 448, 400, gold, 22)
}
function shear(t, v) {
  for (let j = 0; j < 2; j++) {
    const x = 160 + j * 340,
      y = 235,
      p = v + j * 2
    for (let sign of [-1, 1])
      path(
        [
          [x, y],
          [x + sign * 130, y - sign * 130],
          [x + sign * 130, y],
        ],
        null,
        0,
        mint + '24',
      )
    line([x - 142, y], [x + 142, y], soft, 1.4)
    line([x, y + 149], [x, y - 149], soft, 1.4)
    const k = 138 / Math.hypot(p, 1),
      a = [x - k * p, y + k],
      b = [x + k * p, y - k]
    line(a, b, j ? mint : gold, 4)
    marker(...between(a, b, wave(t * 2)), j ? mint : gold, 6)
    text(j ? 'AFTER' : 'BEFORE', x, 45, soft, 21)
    text(p === 0 ? 'vertical' : 'slope ' + (1 / p).toFixed(2), x, 445, ink, 22)
  }
  arrow([307, 235], [352, 235], ink)
}
function hopf(t) {
  // Local leaves of the linear saddle in adapted coordinates.
  const a = [120, 129],
    b = [467, 129],
    c = [467, 370]
  for (let x = 33; x < 630; x += 87) line([x, 50], [x, 440], grid, 1.6)
  for (let y = 50; y < 442; y += 80) line([33, y], [630, y], grid, 1.6)
  line(a, b, mint, 4)
  line(b, c, gold, 4)
  text('stable', 293, 93, mint, 23)
  text('unstable', 543, 248, gold, 23)
  const k = (t * 0.29) % 2
  marker(...(k < 1 ? between(a, b, k) : between(b, c, k - 1)), ink, 8)
  for (const [i, p] of [a, b, c].entries()) {
    disc(...p, 7, ink)
    text('ABC'[i], p[0] + (i ? 21 : -23), p[1] + (i === 2 ? 22 : -23), ink, 26)
  }
  text('A  =  B  =  C   ·   averages', 330, 470, soft, 19)
}
function crossings(t, v) {
  const x = 41,
    w = 578,
    y = 62,
    h = 343
  rect(x, y, w, h, null, grid)
  ctx.save()
  ctx.beginPath()
  ctx.rect(x, y, w, h)
  ctx.clip()
  for (let j = 0; j < 2; j++)
    for (let i = -3; i < 5; i++) {
      const a = [x, y + h / 2 + i * 119 + (j ? 182 : -182)],
        b = [x + w, y + h / 2 + i * 119 + (j ? -182 : 182)]
      ctx.globalAlpha = v === 2 || v === j ? 1 : 0.18
      line(a, b, j ? mint : gold, 2.3)
    }
  ctx.restore()
  if (v === 2) {
    for (let i = -3; i <= 3; i++)
      for (let j = -3; j <= 3; j++) {
        const px = x + w * (0.5 + ((j - i) * 119) / 728),
          py = y + h / 2 + (i + j) * 59.5
        if (px > x && px < x + w && py > y && py < y + h) disc(px, py, 5.5, gold)
      }
    const pts = Array.from({ length: 121 }, (_, i) => [60 + 4.5 * i, 264 + 57 * sin(i / 17 + 1.5)])
    path(pts, ink, 3, null, [6, 5])
    marker(...pts[Math.floor((t * 26) % pts.length)], ink, 8)
  }
  text('P  ·  past', 177, 446, gold, 20)
  text('Q  ·  future', 462, 446, mint, 20)
}
const toss = randomSource(19)
const tape = Array.from({ length: 4096 }, () => (toss() > 0.5 ? 1 : 0))
function shift(t) {
  const phase = t * 0.95,
    k = Math.floor(phase),
    slide = cap((phase - k - 0.7) / 0.3)
  ctx.save()
  ctx.beginPath()
  ctx.rect(0, 146, 660, 158)
  ctx.clip()
  for (let i = 0; i < 14; i++) {
    const x = 330 + (i - 6 - wave(slide * PI)) * 69,
      symbol = tape[(k + i) % tape.length],
      c = symbol ? mint : gold
    disc(x, 229, 25, c + '16', c, 2)
    text(symbol, x, 229, c, 24)
  }
  ctx.restore()
  rect(296, 175, 68, 108, null, ink)
  arrow([330, 112], [330, 158], ink, 2.1)
  text('fixed window', 330, 82, ink, 22)
  text('shift by one', 330, 380, soft, 22)
  arrow([416, 335], [244, 335], soft)
}
export function draw(c, id, t, v, isLight) {
  ctx = c
  light = isLight
  ;[ink, soft, mint, gold, base, grid] = light
    ? ['#0a2831', '#3c5c65', '#007266', '#ad4515', '#edf2ec', '#bacdcb']
    : ['#f4f3ea', '#9eb5bd', '#68edd4', '#ffb976', '#091921', '#334752']
  const hero = id === 'start' || id === 'finish',
    w = hero ? 760 : 660,
    h = hero ? 760 : 490
  const { width, height } = ctx.canvas,
    s = min(width / w, height / h)
  // Keep annotations legible as the drawing shrinks on a phone.
  labelScale = min(1.24, max(1, (0.7 * min(window.devicePixelRatio || 1, 2)) / s))
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.clearRect(0, 0, width, height)
  ctx.setTransform(s, 0, 0, s, (width - s * w) / 2, (height - s * h) / 2)
  ctx.lineJoin = ctx.lineCap = 'round'
  ctx.save()
  switch (id) {
    case 'start':
    case 'finish':
      cover(t)
      break
    case 'detector':
      detector(t)
      break
    case 'wall':
      wall(t, v)
      break
    case 'gas':
    case 'reverse':
      gas(t, id === 'gas')
      break
    case 'relative':
      relative(t)
      break
    case 'nudge':
      nudge(t, v)
      break
    case 'exception':
      exception(t, v)
      break
    case 'freeze':
      freeze(t)
      break
    case 'rays':
    case 'normals':
      reflection(t, id, v)
      break
    case 'dilute':
      dilute(t, v)
      break
    case 'swap':
      swap(t)
      break
    case 'bins':
      bins(t)
      break
    case 'tree':
    case 'memory':
      tree(t, id === 'memory', v)
      break
    case 'loops':
      loops(t, v)
      break
    case 'box':
      box(t, v)
      break
    case 'limit':
      limit(t, v)
      break
    case 'circle':
      circle(t, v)
      break
    case 'lemon':
      lemon(t)
      break
    case 'portrait':
      portrait(t, v)
      break
    case 'section':
      section(t)
      break
    case 'shear':
      shear(t, v)
      break
    case 'hopf':
      hopf(t)
      break
    case 'crossings':
      crossings(t, v)
      break
    case 'shift':
      shift(t)
      break
  }
  ctx.restore()
}
