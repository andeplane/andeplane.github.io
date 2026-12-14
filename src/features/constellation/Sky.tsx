import { useRef } from 'react'
import { continuingYear, MOVIE_SECONDS, smooth } from './clock.ts'
import { flowingPath } from './curves.ts'
import { descendantCanopy, futureAbstraction, futureFlow } from './futureFlow.ts'
import { StableLabelLayout } from './labels.ts'
import { constellationSegments, memorialState } from './memorial.ts'
import { cameraAmount, futureLives, projectPoint, projectPerson } from './projection.ts'
import {
  ageAxis, attentionOpacity, birthHighlight, brotherMoment, personAppearance,
  personLabelOpacity, personName, starPosition, trailPoints, YEAR_SPACING, type Person,
} from './story.ts'
import { Thread } from './Thread'

interface Props {
  people: Person[]
  progress: number
  width: number
  viewHeight: number
  afterEnding: number
  scripted: boolean
  reducedMotion?: boolean
}

export default function Sky({ people, progress, width, viewHeight, afterEnding, scripted, reducedMotion }: Props) {
  const age = continuingYear(progress, afterEnding)
  const seconds = progress * MOVIE_SECONDS + afterEnding
  const unit = 800 / width
  const tilt = cameraAmount(progress)
  const abstraction = futureAbstraction(age)
  const farewell = scripted ? brotherMoment(progress) : 0
  const axis = ageAxis(progress, afterEnding)
  const project = (point: Parameters<typeof projectPoint>[0]) => projectPoint(point, progress, viewHeight, age)
  const stars = people.map((p, i) => {
    const point = starPosition(p, i, people.length, progress, people, afterEnding)
    const pos = { ...point, ...projectPerson(point, p, progress, viewHeight, afterEnding) }
    const memorial = memorialState(p, progress, afterEnding)
    const ended = memorial.since >= 0
    const focus = scripted ? attentionOpacity(p, progress) : 1
    // Fade the moving light at the edge, leaving its trail to pass through.
    const light = p.motion
      ? smooth(Math.min(pos.x - 104, 794 - pos.x) / (24 * unit))
      : scripted ? 1 - memorial.absence : 1
    const opacity = personLabelOpacity(p, progress, people)
    const label = {
      id: p.id, name: personName(p, progress), x: pos.x, y: pos.y, opacity,
      singleLine: !!p.motion && p.motion !== 'weave',
      foreground: p.id === 'self' || seconds >= 99,
      memorial: ended && memorial.since > (memorial.hold || .7),
      visible: pos.visible && opacity > .002,
    }
    const a = personAppearance(p, progress)
    const parent = p.id === 'mom' || p.id === 'dad'
    const opening = parent ? Math.min(1, width / 520) * (1 - smooth((seconds - 5) / 5)) : 0
    const recall = ended ? opacity * smooth((seconds - 98) / 2) : 0
    const emphasis = Math.max(opening, recall, p.id === 'self' ? .55 : 0, p.id === 'brother' ? farewell : 0)
    return { p, pos, a, label, ended, focus, emphasis, memorial, light }
  })
  const lights = new Map(stars.map(star => [star.p.id, star.pos]))
  const stable = useRef(new StableLabelLayout())
  const previous = useRef(seconds)
  const labels = stable.current.update(stars.map(s => s.label), width, viewHeight, seconds - previous.current)
  previous.current = seconds

  const axisFont = Math.min(34, 12 * unit)
  const axisY = (year: number) => project({ x: 80, y: axis.y + (age - year) * YEAR_SPACING, year }).y
  const currentY = axisY(age)
  const tickYs = [currentY]
  const ticks = axis.ticks.map(t => ({ ...t, y: axisY(t.age) })).filter(t => {
    if (t.age < 0 || t.y < 44 * unit || t.y > viewHeight * .755 || tickYs.some(y => Math.abs(y - t.y) < axisFont * 2.2)) return false
    tickYs.push(t.y)
    return true
  })
  const lives = abstraction < 1 ? futureLives(progress, afterEnding, people) : []
  const roots = people.filter(p => p.id === 'self' || p.id === 'partner').map(p => p.id)
  const hasDescendants = roots.includes('self') && (lights.has('grandchild-1') || lights.has('grandchild-2'))
  const flow = hasDescendants && !reducedMotion ? futureFlow(age, seconds, viewHeight) : []
  const canopy = hasDescendants ? descendantCanopy(age, viewHeight, roots, tilt, seconds) : []
  const constellation = constellationSegments(people, progress, afterEnding)

  return <svg className="cl-sky-svg" viewBox={`0 0 800 ${viewHeight}`} role="img"
    aria-label="The paths of family and friends. When a life ends, its light rises to join a constellation."
    xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="cl-fade" x2="0" y2="1">
        <stop stopColor="white" />
        <stop offset=".64" stopColor="white" />
        <stop offset=".80" stopColor="#292929" />
        <stop offset="1" stopColor="black" />
      </linearGradient>
      <mask id="cl-mask">
        <rect x="104" width="690" height={viewHeight * (1 - .25 * tilt)} fill="url(#cl-fade)" />
      </mask>
      <clipPath id="cl-bounds"><rect x="104" width="690" height={viewHeight * .76} /></clipPath>
      <linearGradient id="cl-link">
        <stop stopColor="#ffd990" />
        <stop offset="1" stopColor="#b6efff" />
      </linearGradient>
      {stars.map(({ p, a }) => <radialGradient key={p.id} id={`cl-glow-${p.id}`}>
        <stop stopColor={p.color} stopOpacity=".92" />
        <stop offset=".14" stopColor={p.color} stopOpacity={a.glowOpacity * 1.5} />
        <stop offset=".42" stopColor={p.color} stopOpacity=".10" />
        <stop offset="1" stopColor={p.color} stopOpacity="0" />
      </radialGradient>)}
    </defs>

    <g className="cl-age-axis" opacity={axis.opacity * smooth(age + .3)} pointerEvents="none"
      fontSize={axisFont} fill="#b7c7db" textAnchor="end">
      <path d={`M80 ${32 * unit}V${viewHeight * .755}`} stroke="#b4cadf" strokeOpacity=".23" strokeWidth={unit} />
      <text x={Math.max(84, 41 * unit)} y={19 * unit} fontSize={axisFont * .9} letterSpacing={axisFont * .08}>{age < 85 ? 'AGE' : 'YEARS'}</text>
      {ticks.map(t => <g key={t.age} opacity={smooth((Math.abs(t.y - currentY) / axisFont - 2.2) / 1.4) * smooth((viewHeight * .755 - t.y) / (20 * unit))}>
        <path d={`M${80 - 4 * unit} ${t.y}h${4 * unit}`} stroke="#a4afbd" strokeOpacity=".65" strokeWidth={unit} />
        <text fontSize={Math.min(axisFont, 31)} x={80 - 6 * unit} y={t.y} dy=".35em">{t.age}</text>
      </g>)}
      <circle cx="80" cy={currentY} r={2.6 * unit} fill="#ffda99" />
      <text className="cl-current-age" x={80 - 6 * unit} y={currentY} dy=".32em"
        fontSize={Math.min(age < 100 ? 53 : 36, 25 * unit)} fill="#ffe2ac">{Math.max(0, Math.floor(age))}</text>
    </g>

    <g mask="url(#cl-mask)" fill="none" strokeLinecap="round">
      {lives.map(life => {
        const head = project(life.head)
        return <g key={life.id} data-future-life={life.id} opacity={life.opacity * (1 - abstraction)}>
          <path d={flowingPath(life.points.map(project))} stroke={life.color} strokeWidth={unit} opacity=".42" />
          <circle cx={head.x} cy={head.y} r={1.35 * unit} fill={life.color} opacity=".8" />
        </g>
      })}
      {abstraction < 1 && stars.map(({ p, pos, a, ended, focus, emphasis }, i) => {
        const since = age - (p.end ?? age)
        const tail = ended ? (1 - smooth(since / 8)) * (1 - tilt) + .14 * tilt : 1
        const opacity = pos.opacity * tail * focus * (1 - abstraction)
        if (opacity <= .001) return null
        // In the flat view, points older than 13 years are below the frame.
        const path = flowingPath(trailPoints(p, i, people.length, progress, people, afterEnding, tilt ? 110 : 13).map(project))
        return <g key={p.id} data-living-trail={p.id} stroke={a.color} opacity={opacity}>
          <path d={path} strokeWidth={12 * unit} opacity=".045" />
          <path d={path} strokeWidth={4 * unit} opacity=".18" />
          <path d={path} strokeWidth={(1.38 + emphasis * .55) * (1 - .45 * tilt) * unit} opacity=".94" />
        </g>
      })}
    </g>
    <g data-descendant-canopy="true" fill="none" strokeWidth={1.15 * unit} pointerEvents="none">
      {canopy.map(branch => <path key={branch.id} data-ancestor={branch.from}
        d={branch.path} stroke={branch.color} opacity={branch.opacity} />)}
    </g>
    <g data-future-flow="true" fill="none" strokeLinecap="round" pointerEvents="none">
      {flow.map(ribbon => <g key={ribbon.id} stroke={ribbon.color} opacity={ribbon.opacity}>
        <path d={ribbon.path} strokeWidth={5 * unit} opacity=".035" />
        <path d={ribbon.path} strokeWidth={1.15 * unit} opacity=".32" />
      </g>)}
    </g>

    {scripted && !reducedMotion && <Thread lights={lights} seconds={seconds} height={viewHeight} unit={unit} id="cl-thread" />}
    <g data-memorial-constellation="true" fill="none">
      {constellation.map(({ from, to, draw }) => {
        const a = lights.get(from)!, b = lights.get(to)!
        const closing = from === 'brother' && to === 'self'
        return <path key={from} data-memorial-link={`${from}-${to}`}
          stroke={closing ? 'url(#cl-link)' : '#d1dced'} opacity={closing ? .95 : .52}
          strokeWidth={(closing ? 1.35 : .85) * unit}
          d={`M${a.x} ${a.y}L${a.x + (b.x - a.x) * draw} ${a.y + (b.y - a.y) * draw}`} />
      })}
    </g>
    <g clipPath="url(#cl-bounds)">
      {stars.map(({ p, pos, a, focus, emphasis, ended, memorial, light }) => {
        if (!pos.visible || (!ended && abstraction === 1)) return null
        const birth = birthHighlight(p, progress)
        const size = Math.max(.25, Math.min(1.2, pos.scale)) * unit
        const radius = Math.min(a.radius, 3.3) * (1 + emphasis * .32) * size
        const ray = (8 + 7 * emphasis) * size
        const opacity = pos.opacity * focus * light * (ended ? 1 : 1 - abstraction)
        const shine = Math.max(memorial.cross, emphasis * .85)
        return <g key={p.id} data-person={p.id} opacity={opacity}>
          <circle cx={pos.x} cy={pos.y} r={(a.glowRadius * 1.45 + emphasis * 24) * size} fill={`url(#cl-glow-${p.id})`} />
          {birth.opacity > 0 && !reducedMotion && <circle data-birth-highlight={p.id} cx={pos.x} cy={pos.y}
            r={birth.radius * unit} fill="none" stroke={p.color} strokeWidth={unit} opacity={birth.opacity * .7} />}
          {shine > 0 && <path transform={`translate(${pos.x} ${pos.y}) scale(${ray})`} opacity={shine}
            d="M0 -1.23 Q.044 -.06 1 0 Q.044 .06 0 1.23 Q-.044 .06 -1 0 Q-.044 -.06 0 -1.23Z" fill={p.color} />}
          <circle cx={pos.x} cy={pos.y} r={radius} fill={emphasis > 0 || ended ? '#fffdf2' : a.core} />
        </g>
      })}
    </g>
    {labels.map(label => {
      const { pos, a, label: item, focus, light } = stars.find(s => s.p.id === label.id)!
      return <g key={label.id} data-label={label.id} opacity={item.opacity * focus}>
        <path d={`M${pos.x} ${pos.y}L${label.leader.x} ${label.leader.y}`}
          fill="none" stroke={a.label} strokeWidth={.7 * unit} opacity={.42 * light} />
        <text className="cl-star-label" x={label.x} y={label.y} fill={a.label} textAnchor="middle"
          strokeWidth={3 * unit} fontSize={label.font}>
          {label.lines.map((line, n) => <tspan key={n} x={label.x} dy={n ? label.lineHeight : 0}>{line}</tspan>)}
        </text>
      </g>
    })}
  </svg>
}
