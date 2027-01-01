export interface Pointer {
  /** CSS px from the top-left of the viewport. */
  x: number
  y: number
  /** CSS px per second. */
  vx: number
  vy: number
  /** Whether the pointer is over the page (mouse) or touching (touch). */
  active: boolean
}

export interface BackgroundSim {
  /** Advance the simulation by dt seconds of wall time. */
  frame(dt: number): void
  /** Draw the current state. `full` skips the fade-in. */
  render(full?: boolean): void
  pointer(p: Pointer): void
  resize(width: number, height: number): void
  dispose(): void
}
