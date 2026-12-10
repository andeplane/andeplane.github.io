// Keyboard, mouse and touch, reduced to what the player module needs.
import type { Controls } from './player.ts';

export interface InputEvents {
  /** The view should turn by this many radians. */
  onLook(dx: number, dy: number): void;
  /** A key that is an action rather than a held control. */
  onAction(action: Action): void;
  /** The pointer was captured or released. */
  onLockChange(locked: boolean): void;
}

export type Action = 'toggle-mode' | 'time-back' | 'time-forward' | 'time-pause' | 'view-next' | 'help' | 'speed-test';

const MOUSE_SENS = 0.0022;
const TOUCH_SENS = 0.005;

export class Input {
  private keys = new Set<string>();
  private stick = { x: 0, y: 0 };
  private rise = 0;
  private touchJump = false;
  private dragging = false;
  enabled = false;
  private canvas: HTMLElement;
  private events: InputEvents;

  constructor(canvas: HTMLElement, events: InputEvents) {
    this.canvas = canvas;
    this.events = events;
    window.addEventListener('keydown', (e) => this.onKey(e, true));
    window.addEventListener('keyup', (e) => this.onKey(e, false));
    window.addEventListener('blur', () => this.keys.clear());
    document.addEventListener('pointerlockchange', () => {
      const locked = document.pointerLockElement === canvas;
      if (!locked) this.keys.clear();
      events.onLockChange(locked);
    });
    document.addEventListener('mousemove', (e) => {
      if (!this.enabled) return;
      if (document.pointerLockElement === canvas) {
        events.onLook(e.movementX * MOUSE_SENS, -e.movementY * MOUSE_SENS);
      } else if (this.dragging) {
        // No pointer lock (refused, or an embedded page): drag to look instead.
        events.onLook(e.movementX * MOUSE_SENS * 1.4, -e.movementY * MOUSE_SENS * 1.4);
      }
    });
    canvas.addEventListener('mousedown', (e) => {
      if (!this.enabled || e.button !== 0) return;
      this.dragging = true;
      this.lock();
    });
    window.addEventListener('mouseup', () => (this.dragging = false));
    this.bindTouch();
  }

  /** Capture the mouse for looking around. Browsers only allow this from a click. */
  lock(): void {
    if (document.pointerLockElement === this.canvas) return;
    try {
      const result = this.canvas.requestPointerLock() as unknown;
      if (result instanceof Promise) result.catch(() => {});
    } catch {
      // Dragging still works.
    }
  }

  private onKey(e: KeyboardEvent, down: boolean): void {
    if (!this.enabled || e.metaKey || e.ctrlKey || e.altKey) return;
    const target = e.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'SELECT' || target.tagName === 'TEXTAREA')) return;
    const code = e.code;
    const held = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'ShiftLeft', 'ShiftRight', 'KeyQ', 'KeyE', 'KeyC'];
    if (held.includes(code)) {
      if (down) this.keys.add(code);
      else this.keys.delete(code);
      e.preventDefault();
      return;
    }
    if (!down || e.repeat) {
      // Scrubbing time repeats while the key is held.
      if (down && (code === 'BracketLeft' || code === 'BracketRight')) this.events.onAction(code === 'BracketLeft' ? 'time-back' : 'time-forward');
      return;
    }
    const actions: Record<string, Action> = {
      KeyF: 'toggle-mode',
      BracketLeft: 'time-back',
      BracketRight: 'time-forward',
      KeyP: 'time-pause',
      KeyV: 'view-next',
      KeyH: 'help',
      KeyT: 'speed-test',
    };
    const action = actions[code];
    if (action) {
      this.events.onAction(action);
      e.preventDefault();
    }
  }

  private bindTouch(): void {
    const stickEl = document.getElementById('stick');
    const knob = document.getElementById('stick-knob');
    let stickId = -1;
    let lookId = -1;
    let lookX = 0;
    let lookY = 0;
    let origin = { x: 0, y: 0 };
    const radius = 48;
    stickEl?.addEventListener('pointerdown', (e) => {
      if (!this.enabled) return;
      stickId = e.pointerId;
      const r = stickEl.getBoundingClientRect();
      origin = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      stickEl.setPointerCapture(e.pointerId);
      e.preventDefault();
    });
    const moveStick = (e: PointerEvent) => {
      if (e.pointerId !== stickId) return;
      let dx = (e.clientX - origin.x) / radius;
      let dy = (e.clientY - origin.y) / radius;
      const len = Math.hypot(dx, dy);
      if (len > 1) {
        dx /= len;
        dy /= len;
      }
      this.stick = { x: dx, y: -dy };
      if (knob) knob.style.transform = `translate(${dx * radius}px, ${dy * radius}px)`;
    };
    const endStick = (e: PointerEvent) => {
      if (e.pointerId !== stickId) return;
      stickId = -1;
      this.stick = { x: 0, y: 0 };
      if (knob) knob.style.transform = '';
    };
    stickEl?.addEventListener('pointermove', moveStick);
    stickEl?.addEventListener('pointerup', endStick);
    stickEl?.addEventListener('pointercancel', endStick);

    // Dragging anywhere else on the picture turns the view.
    this.canvas.addEventListener('pointerdown', (e) => {
      if (!this.enabled || e.pointerType === 'mouse') return;
      lookId = e.pointerId;
      lookX = e.clientX;
      lookY = e.clientY;
      this.canvas.setPointerCapture(e.pointerId);
    });
    this.canvas.addEventListener('pointermove', (e) => {
      if (e.pointerId !== lookId) return;
      this.events.onLook((e.clientX - lookX) * TOUCH_SENS, (e.clientY - lookY) * -TOUCH_SENS);
      lookX = e.clientX;
      lookY = e.clientY;
    });
    const endLook = (e: PointerEvent) => {
      if (e.pointerId === lookId) lookId = -1;
    };
    this.canvas.addEventListener('pointerup', endLook);
    this.canvas.addEventListener('pointercancel', endLook);

    const hold = (id: string, set: (on: boolean) => void) => {
      const el = document.getElementById(id);
      if (!el) return;
      const on = (e: Event) => {
        set(true);
        e.preventDefault();
      };
      const off = () => set(false);
      el.addEventListener('pointerdown', on);
      el.addEventListener('pointerup', off);
      el.addEventListener('pointercancel', off);
      el.addEventListener('pointerleave', off);
    };
    hold('touch-up', (on) => {
      this.rise = on ? 1 : 0;
      this.touchJump = on;
    });
    hold('touch-down', (on) => (this.rise = on ? -1 : 0));
  }

  controls(): Controls {
    const k = this.keys;
    const axis = (pos: string[], neg: string[]) => (pos.some((c) => k.has(c)) ? 1 : 0) - (neg.some((c) => k.has(c)) ? 1 : 0);
    const forward = axis(['KeyW', 'ArrowUp'], ['KeyS', 'ArrowDown']) + this.stick.y;
    const strafe = axis(['KeyD', 'ArrowRight'], ['KeyA', 'ArrowLeft']) + this.stick.x;
    const rise = axis(['Space', 'KeyE'], ['KeyQ', 'KeyC']) + this.rise;
    // Pushing the stick all the way is a run.
    const fast = k.has('ShiftLeft') || k.has('ShiftRight') || Math.hypot(this.stick.x, this.stick.y) > 0.92;
    const clamp = (v: number) => Math.max(-1, Math.min(1, v));
    return { forward: clamp(forward), strafe: clamp(strafe), rise: clamp(rise), fast, jump: k.has('Space') || this.touchJump };
  }
}
