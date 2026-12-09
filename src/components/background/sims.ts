// Loaded lazily, after the page has rendered, so the background never delays content.
import { createFlow } from './flow'
import { createLjLife } from './ljlife'
import { createPorous } from './porous'
import type { BackgroundChoice } from './choice'
import type { BackgroundSim } from './types'

export function createBackground(choice: BackgroundChoice, canvas: HTMLCanvasElement): BackgroundSim | null {
  switch (choice) {
    case 'porous': return createPorous(canvas)
    case 'flow': return createFlow(canvas, 'none')
    case 'flow-lenia': return createFlow(canvas, 'lenia')
    case 'flow-gray-scott': return createFlow(canvas, 'gray-scott')
    case 'lj-life': return createLjLife(canvas)
    default: return null
  }
}
