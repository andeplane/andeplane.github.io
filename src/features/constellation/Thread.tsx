import { smooth } from './clock.ts'

interface Light {
  x: number
  y: number
  visible: boolean
}

// A cradle forms under the same part of each generation's life. Follow the
// outer lights, since a child can be between the parents or beside them.
const cradles = [
  { start: 5.2, end: 11.8, family: ['dad', 'mom', 'self'] },
  { start: 35.5, end: 39, family: ['self', 'partner', 'child'] },
  { start: 74, end: 81, family: ['child', 'child-partner', 'grandchild-1', 'grandchild-2'] },
]

export function Thread({ lights, seconds, id, height, unit }: {
  lights: Map<string, Light>
  seconds: number
  id: string
  height: number
  unit: number
}) {
  const cradle = cradles.find(c => seconds >= c.start && seconds < c.end)
  const memory = seconds >= 48 && seconds < 54
  if (!cradle && !memory) return null

  let path: string
  let t: number
  if (cradle) {
    const group = cradle.family.map(name => lights.get(name))
    if (!group.every((light): light is Light => !!light?.visible)) return null
    const left = Math.min(...group.map(light => light.x))
    const right = Math.max(...group.map(light => light.x))
    const y = group[0].y
    const depth = Math.min(height * .15, 104 * unit)
    const reach = Math.min(height * .13, 66 * unit)
    path = `M${left} ${y} C${left - reach} ${y + depth} ${right + reach} ${y + depth} ${right} ${y}`
    t = (seconds - cradle.start) / (cradle.end - cradle.start)
  } else {
    // Once he has risen, a single thread reaches down to the younger sibling.
    const a = lights.get('brother'), b = lights.get('self')
    if (!a?.visible || !b?.visible) return null
    // Leave his star sideways, clear of his name. Only lift the curve
    // on short screens where it would otherwise run through Son.
    const lift = Math.max(0, 112 * unit - (b.y - a.y))
    path = `M${a.x} ${a.y} Q${b.x} ${a.y - lift} ${b.x} ${b.y}`
    t = (seconds - 48) / 6
  }

  // Normalise by path length so both arms meet in the middle at any size.
  const draw = smooth(t / .56)
  const opacity = smooth(t / .15) * (1 - smooth((t - .67) / .33))
  const dash = cradle ? `${draw / 2} ${1 - draw} ${draw / 2} 1` : `${draw} 1`
  return <g data-thread={cradle ? 'cradle' : 'memory'} opacity={opacity} pointerEvents="none"
    fill="none" strokeLinecap="round" strokeDasharray={dash}>
    <defs>
      <linearGradient id={id} x1="0" y1="0" x2="1" y2="0">
        <stop stopColor="#a5e2ff" />
        <stop offset=".5" stopColor="#fff6da" />
        <stop offset="1" stopColor="#ffd596" />
      </linearGradient>
    </defs>
    <path d={path} pathLength={1} stroke="#ffe1b0" strokeWidth={6 * unit} opacity=".09" />
    <path d={path} pathLength={1} stroke={`url(#${id})`} strokeWidth={1.35 * unit} opacity=".86" />
  </g>
}
