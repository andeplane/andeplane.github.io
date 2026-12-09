// Picks the resolution the world is raymarched at so the frame rate holds. Every pixel
// costs the same hundreds of distance evaluations, so the number of pixels is the one
// knob that trades sharpness for speed on any graphics card.

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export class Resolution {
  /** Rendered pixels per CSS pixel, along each axis. */
  scale: number;
  fps = 60;
  /** True when the scale cannot go lower. */
  atFloor = false;
  private min = 0.3;
  private max = 1;
  private fixed = false;
  private acc = 0;
  private count = 0;
  private good = 0;
  private cooldown = 0;
  private backoff = 5;
  private probing = false;
  private warmup = 8;

  constructor(initial: number) {
    this.scale = initial;
  }

  setRange(min: number, max: number): void {
    this.min = min;
    this.max = max;
    if (!this.fixed) this.scale = clamp(this.scale, min, max);
  }

  /** Pin the scale (for screenshots and tests). */
  fix(scale: number): void {
    this.fixed = true;
    this.scale = scale;
  }

  /** Feed the time the last frame took, in milliseconds. */
  frame(dtMs: number): void {
    // A gap of seconds is a hidden tab, not the cost of a frame. Anything shorter counts,
    // or a card that needs half a second per frame would never be given fewer pixels.
    if (dtMs > 2000 || dtMs <= 0) return;
    // The first frames include shader warm-up and say nothing about the steady cost.
    if (this.warmup > 0) {
      this.warmup--;
      return;
    }
    this.acc += dtMs;
    this.count++;
    if (this.acc < 500) return;
    const avg = this.acc / this.count;
    this.acc = 0;
    this.count = 0;
    this.fps = 1000 / avg;
    if (this.fixed) return;
    this.cooldown -= 0.5;
    if (avg > 21) {
      if (this.probing) {
        // The last step up was too much: wait longer before trying again.
        this.backoff = Math.min(this.backoff * 2, 60);
        this.cooldown = this.backoff;
        this.probing = false;
      }
      // Cost grows with the pixel count, the square of the scale.
      this.scale *= clamp(Math.sqrt(17.5 / avg), 0.72, 0.96);
      this.good = 0;
    } else if (avg < 18.2) {
      this.probing = false;
      this.good++;
      if (this.good >= 3 && this.cooldown <= 0 && this.scale < this.max) {
        this.scale *= 1.08;
        this.probing = true;
        this.good = 0;
      }
    } else {
      this.good = 0;
      this.probing = false;
    }
    this.scale = clamp(this.scale, this.min, this.max);
    this.atFloor = this.scale <= this.min * 1.001;
  }
}
