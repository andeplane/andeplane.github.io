// Picks the resolution the world is raymarched at. Every pixel costs the same hundreds
// of distance evaluations, so the number of pixels is the one knob that trades sharpness
// for speed on any graphics card.
//
// It is steered by the time the graphics card actually needed for a frame (the page
// waits for the finished picture once per frame to measure it), not by the time between
// frames. The time between frames is rounded up to the display's rhythm and some
// browsers hold it at 30 per second for reasons that have nothing to do with the card,
// so it cannot tell a card with room to spare from one that is only just keeping up.

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Milliseconds of graphics work that fit a frame at 60 and at 30 per second. */
const BUDGET_60 = 12;
const BUDGET_30 = 26;

export class Resolution {
  /** Rendered pixels per CSS pixel, along each axis. */
  scale: number;
  /** Frames shown per second. */
  fps = 60;
  /** Milliseconds of graphics work per frame. */
  workMs = 0;
  /** The frame rate being aimed for: 60 where that leaves a decent picture, otherwise 30. */
  target: 60 | 30 = 60;
  /** True when the scale cannot go lower and the card still cannot keep up. */
  atFloor = false;
  private min = 0.4;
  private comfort = 0.6;
  private max = 1;
  private fixed = false;
  private accDt = 0;
  private accWork = 0;
  private count = 0;
  private skip = 8;
  private warmMs = 0;

  constructor(initial: number) {
    this.scale = initial;
  }

  /**
   * The lowest and highest scale, and the "comfort" scale in between: rather than go
   * below it at 60 frames per second, the picture is kept sharper at 30.
   */
  setRange(min: number, comfort: number, max: number): void {
    this.min = min;
    this.comfort = comfort;
    this.max = max;
    if (!this.fixed) this.scale = clamp(this.scale, min, max);
  }

  /** Pin the scale (for screenshots and tests). */
  fix(scale: number): void {
    this.fixed = true;
    this.scale = scale;
  }

  /**
   * Feed one frame: the time since the previous frame and the time the graphics card
   * worked on this one, both in milliseconds.
   */
  frame(dtMs: number, workMs: number): void {
    // A gap of seconds is a hidden tab, not the cost of a frame.
    if (dtMs > 2000 || dtMs <= 0) return;
    // The first frames, and the first after a change of size, include warm-up.
    if (this.skip > 0 && this.warmMs < 1500) {
      this.skip--;
      this.warmMs += dtMs;
      return;
    }
    this.skip = 0;
    this.warmMs = 0;
    this.accDt += dtMs;
    this.accWork += Math.max(0, workMs);
    this.count++;
    if (this.accDt < 400 || (this.count < 4 && this.accDt < 1200)) return;
    const dt = this.accDt / this.count;
    const work = this.accWork / this.count;
    this.accDt = 0;
    this.accWork = 0;
    this.count = 0;
    this.fps = 1000 / dt;
    this.workMs = work;
    if (this.fixed) return;

    // If frames arrive slowly although little work was measured, the measurement missed
    // the work (a driver that does not wait); fall back on the time between frames.
    const cost = Math.max(0.5, work < 0.6 * dt && dt > 45 ? dt * 0.8 : work);
    // Cost grows with the pixel count, the square of the scale. The scale that would
    // bring the work to nine tenths of a budget:
    const fit = (budget: number) => this.scale * Math.sqrt((budget * 0.9) / cost);

    if (this.target === 60 && cost > BUDGET_60 && fit(BUDGET_60) < this.comfort * 0.97) this.target = 30;
    else if (this.target === 30 && fit(BUDGET_60) >= this.comfort * 1.2) this.target = 60;
    const budget = this.target === 60 ? BUDGET_60 : BUDGET_30;
    const want = clamp(fit(budget), this.min, this.max);

    const before = this.scale;
    if (cost > budget * 1.08) {
      // Too slow: go most of the way down at once.
      this.scale = Math.max(want, this.scale * 0.6);
    } else if (want > this.scale * 1.12 || (want >= this.max && this.scale < this.max)) {
      // Room to spare: go up, a little short of the estimate.
      this.scale = Math.min(this.scale + (want - this.scale) * 0.7, this.scale * 1.3);
      if (this.scale > this.max * 0.97) this.scale = this.max;
    }
    this.scale = clamp(this.scale, this.min, this.max);
    this.atFloor = this.scale <= this.min * 1.001 && cost > budget * 1.08;
    if (this.scale !== before) this.skip = 2;
  }
}
