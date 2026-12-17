/**
 * A canvas that looks after itself: sharp on any screen, sized by its container, and
 * animated only while someone can see it.
 *
 *     const stage = createStage(plate.querySelector('.plate-stage')!, {
 *       aspect: 16 / 9,
 *       narrowAspect: 4 / 3,
 *       step(dt, t) { ...advance the model by dt seconds... },
 *       draw(ctx, w, h) { ...draw in CSS pixels... },
 *     });
 *
 * - `step` is called with the real time since the last frame, capped at 50 ms, only
 *   while the stage is running, on screen, and the tab is visible.
 * - `draw` is called after every step and whenever something asks for a redraw
 *   (`stage.redraw()`): a control changed, the size changed. Coordinates are CSS pixels.
 * - A reader who has asked their system for reduced motion gets a stage that starts
 *   paused, with the Play button to start it. Pages that only redraw on input (no
 *   `step`) get no button.
 */
export interface StageOptions {
  /** Width divided by height on wide screens. */
  aspect: number;
  /** Width divided by height below 560 CSS pixels of width; defaults to `aspect`. */
  narrowAspect?: number;
  /** Advance the model. Omit for a figure that changes only when a control does. */
  step?: (dt: number, t: number) => void;
  draw: (ctx: CanvasRenderingContext2D, width: number, height: number) => void;
  /** Start paused even without reduced motion (the reader presses Play). */
  startPaused?: boolean;
  /** Called when the reader pauses or resumes. */
  onRunningChange?: (running: boolean) => void;
}

export interface Stage {
  readonly canvas: HTMLCanvasElement;
  readonly width: number;
  readonly height: number;
  /** True below 560 CSS pixels of width: draw the compact layout. */
  readonly narrow: boolean;
  readonly running: boolean;
  /** Seconds of model time the stage has stepped through. */
  readonly time: number;
  redraw(): void;
  setRunning(running: boolean): void;
  /** Pointer position in CSS pixels relative to the canvas. */
  point(event: PointerEvent | MouseEvent): { x: number; y: number };
}

export const reducedMotion = (): boolean =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export function createStage(container: HTMLElement, options: StageOptions): Stage {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('role', 'img');
  const label = container.getAttribute('data-label');
  if (label) canvas.setAttribute('aria-label', label);
  container.prepend(canvas);
  const context = canvas.getContext('2d');
  if (!context) throw new Error('This browser cannot draw on a canvas');
  const ctx = context;

  let width = 0;
  let height = 0;
  let narrow = false;
  let running = Boolean(options.step) && !options.startPaused && !reducedMotion();
  let onScreen = false;
  let frame = 0;
  let last = 0;
  let time = 0;
  let dirty = true;

  let button: HTMLButtonElement | null = null;
  if (options.step) {
    button = document.createElement('button');
    button.type = 'button';
    button.className = 'plate-run';
    container.append(button);
    button.addEventListener('click', () => setRunning(!running));
  }
  const labelButton = () => {
    if (!button) return;
    button.textContent = running ? 'Pause' : 'Play';
    button.setAttribute('aria-label', running ? 'Pause the animation' : 'Play the animation');
  };
  labelButton();

  function resize() {
    const available = container.clientWidth;
    if (available === 0) return;
    narrow = available < 560;
    const aspect = narrow ? (options.narrowAspect ?? options.aspect) : options.aspect;
    width = available;
    height = Math.round(available / aspect);
    const ratio = Math.min(window.devicePixelRatio || 1, 2.5);
    canvas.style.height = `${height}px`;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    dirty = true;
    schedule();
  }

  function tick(now: number) {
    frame = 0;
    const active = running && onScreen && !document.hidden;
    if (active && options.step) {
      const dt = last === 0 ? 0 : Math.min(0.05, (now - last) / 1000);
      last = now;
      time += dt;
      options.step(dt, time);
      dirty = true;
    } else {
      last = 0;
    }
    if (dirty && width > 0) {
      dirty = false;
      ctx.clearRect(0, 0, width, height);
      options.draw(ctx, width, height);
    }
    if (active) schedule();
  }

  function schedule() {
    if (frame === 0) frame = requestAnimationFrame(tick);
  }

  function setRunning(next: boolean) {
    if (running === next) return;
    running = next;
    labelButton();
    options.onRunningChange?.(running);
    schedule();
  }

  new ResizeObserver(resize).observe(container);
  new IntersectionObserver(
    (entries) => {
      onScreen = entries.some((entry) => entry.isIntersecting);
      if (onScreen) schedule();
    },
    { rootMargin: '120px' },
  ).observe(container);
  document.addEventListener('visibilitychange', schedule);
  // Web fonts change text metrics; draw again once they have arrived.
  void document.fonts?.ready.then(() => {
    dirty = true;
    schedule();
  });
  resize();

  return {
    canvas,
    get width() {
      return width;
    },
    get height() {
      return height;
    },
    get narrow() {
      return narrow;
    },
    get running() {
      return running;
    },
    get time() {
      return time;
    },
    redraw() {
      dirty = true;
      schedule();
    },
    setRunning,
    point(event) {
      const box = canvas.getBoundingClientRect();
      return { x: event.clientX - box.left, y: event.clientY - box.top };
    },
  };
}
