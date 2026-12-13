import { smooth } from './clock.ts'

interface Light {
  x: number
  y: number
  visible: boolean
}

// The same bowed line is drawn at the beginning of each new relationship.
// Reversing its direction in the last scene is the narrator remembering him.
const encounters = [
  { start: 5, from: 'brother', to: 'self', duration: 5 },
  { start: 35.6, from: 'child', to: 'brother', duration: 5 },
  { start: 48, from: 'brother', to: 'self', duration: 6 },
  { start: 74, from: 'self', to: 'brother', duration: 7 },
]

export function Thread({ lights, seconds, id, height, unit }: {
  lights: Map<string, Light>
  seconds: number
  id: string
  height: number
  unit: number
}) {
  const cue = encounters.find(c => c.start <= seconds && seconds < c.start + c.duration)
  if (!cue) return null
  const a = lights.get(cue.from), b = lights.get(cue.to)
  if (!a?.visible || !b?.visible) return null
  const t = (seconds - cue.start) / cue.duration
  const draw = smooth(t / .62)
  const fade = smooth(t / .15) * (1 - smooth((t - .63) / .37))
  // Subdivide the quadratic at the moving tip. SVG dash fractions instead
  // measure distance along the curve and would drift away from the light.
  const level = a.y === b.y
  const arch = level
    ? Math.min(height * .51, Math.abs(a.x - b.x) * .48 + 148 * unit)
    : Math.min(height * .28, Math.abs(a.x - b.x) * .55 + 43 * unit)
  const midY = Math.min(a.y, b.y) - arch
  const cx = a.x + (b.x - a.x) * draw / 2
  const cy = a.y + (midY - a.y) * draw
  const x = a.x + (b.x - a.x) * draw
  const y = (1 - draw) * cy + draw * (midY + (b.y - midY) * draw)
  const path = `M${a.x} ${a.y}Q${cx} ${cy} ${x} ${y}`
  return <g data-thread={cue.to} opacity={fade} pointerEvents="none">
    <defs>
      <linearGradient id={id} x1="0" y1="0" x2="1" y2="0">
        <stop stopColor="#a5e2ff" />
        <stop offset=".5" stopColor="#fff6da" />
        <stop offset="1" stopColor="#ffd596" />
      </linearGradient>
    </defs>
    <path d={path} fill="none" stroke="#d3eeff" strokeWidth={4 * unit} opacity=".085" />
    <path d={path} fill="none"
      stroke={`url(#${id})`} strokeWidth={unit} opacity=".65" />
    <circle cx={x} cy={y} r={1.9 * unit} fill="#fff7e2" />
    <circle cx={x} cy={y} r={6 * unit} fill="#fff2ce" opacity=".10" />
  </g>
}
