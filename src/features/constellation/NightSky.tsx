import { memo, useLayoutEffect, useRef } from 'react'
import { smooth } from './clock.ts'

// A fixed seed keeps the same sky on replay. Only the camera moves during
// playback. Gas and dust are sampled once at low resolution, stars at full DPR.
function paintSky(canvas: HTMLCanvasElement, width: number, height: number) {
  const ctx = canvas.getContext('2d', { alpha: false })
  if (!ctx) return
  const scale = Math.min(window.devicePixelRatio || 1, 2, 2400 / Math.max(width, height))
  canvas.width = Math.round(width * scale)
  canvas.height = Math.round(height * scale)

  let seed = 741
  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const lattice = Float32Array.from({ length: 256 * 256 }, () => random() - .5)
  const sample = (x: number, y: number) => lattice[((y & 255) << 8) | (x & 255)]
  function noise(x: number, y: number) {
    const i = Math.floor(x), j = Math.floor(y)
    const u = smooth(x - i), v = smooth(y - j)
    return (sample(i, j) * (1 - u) + sample(i + 1, j) * u) * (1 - v)
      + (sample(i, j + 1) * (1 - u) + sample(i + 1, j + 1) * u) * v
  }
  function cloud(x: number, y: number) {
    let sum = 0, amplitude = 1
    for (let i = 0; i < 6; i++) {
      sum += noise(x, y) * amplitude
      amplitude *= .60
      const nextX = x * 1.6 - y * 1.3
      y = x * 1.3 + y * 1.6
      x = nextX
    }
    return sum
  }

  const mist = document.createElement('canvas')
  const resolution = 480 / Math.max(width, height)
  const w = mist.width = Math.ceil(width * resolution)
  const h = mist.height = Math.ceil(height * resolution)
  const gas = mist.getContext('2d')!
  const pixels = gas.createImageData(w, h)
  const band = (x: number) => .34 - .44 * (x - .5) + .034 * Math.cos(7 * x)
  const bell = (d: number) => Math.exp(-d * d)
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const x = i / w, y = j / h
      const n = cloud(i / 84, j / 61 + 15)
      const d = (y - band(x) + .065 * n) * Math.min(1.6, h / w + .35)
      const dust = cloud(i / 36 + n, j / 31 - n)
      const rim = bell((d - .036) * 12) * Math.max(0, .64 + n + dust * .38)
      const lane = bell((d + .013 + dust * .036) * 38)
      const light = (.54 * bell(d * 5) + rim) * (.6 + .42 * dust) * (1 - .64 * lane)
      const amber = bell((x - .31) * 4) * bell(d * 8) * (.55 + n * .4)
      const blue = bell((x - .72) * 2.3) * bell((y - .28) * 3)
      const sky = (1 - smooth((y - .45) / .49)) * (.63 + .37 * Math.sin(x * Math.PI))
      const p = (j * w + i) * 4
      pixels.data[p] = 4 + sky * (3 + 43 * light + 47 * amber + 7 * blue)
      pixels.data[p + 1] = 8 + sky * (8 + 61 * light + 17 * amber + 16 * blue)
      pixels.data[p + 2] = 18 + sky * (14 + 77 * light + 9 * amber + 25 * blue)
      pixels.data[p + 3] = 255
    }
  }
  gas.putImageData(pixels, 0, 0)
  ctx.drawImage(mist, 0, 0, canvas.width, canvas.height)

  const count = Math.round(Math.min(24000, width * height / 62))
  const colors = ['#ffe3bb', '#acf0fc', '#bccfff', '#eef5ff']
  ctx.scale(scale, scale)
  ctx.globalCompositeOperation = 'lighter'
  for (let i = 0; i < count; i++) {
    const x = random()
    const y = i % 2 ? random() : band(x) + (random() + random() + random() - 1.5) * .15
    const intensity = random() ** 6
    const size = .35 + intensity * (i % 2 ? 1.26 : .56)
    ctx.fillStyle = colors[Math.floor(random() * colors.length)]
    ctx.globalAlpha = (.13 + intensity * .63) * (1 - .9 * smooth((y - .4) / .52))
    ctx.beginPath()
    ctx.arc(x * width, y * height, size / 2, 0, Math.PI * 2)
    ctx.fill()
    if (size > 1.52) {
      ctx.globalAlpha *= .12
      ctx.beginPath()
      ctx.arc(x * width, y * height, size * 1.7, 0, Math.PI * 2)
      ctx.fill()
    }
  }
}

export const NightSky = memo(function NightSky({ width, height }: { width: number; height: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useLayoutEffect(() => {
    if (ref.current) paintSky(ref.current, width, height)
  }, [width, height])
  return <canvas className="cl-night" aria-hidden="true" ref={ref} />
})
