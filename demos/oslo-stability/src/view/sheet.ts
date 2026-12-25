/**
 * The frame of a detail: a bottom sheet on a phone that can be dragged taller or away,
 * a panel on wide screens (see style.css). Every kind of statistic fills it with its own
 * content; the frame owns arriving, leaving, dragging, and keeping place on a re-render.
 */
import { el, prefersReducedMotion } from './dom.ts';

export interface SheetContent {
  readonly title: string;
  /** A line under the title in the serif face: a language's own name. */
  readonly native?: HTMLElement | null;
  /** The small line that says what the numbers are. */
  readonly context: string;
  readonly body: readonly (HTMLElement | null)[];
  /** The element to focus again after a re-render, looked up in the new content; default the title. */
  refocus?(sheet: HTMLElement, previous: HTMLElement | null): HTMLElement | null;
}

/** How long the sheet takes to leave, in milliseconds (the CSS transition of `.is-leaving`). */
const LEAVE_MS = 280;

export class SheetFrame {
  private readonly sheet: HTMLElement;
  /** True in the stacked layout, where the detail is a bottom sheet that can be dragged. */
  private readonly isSheet: () => boolean;
  private leaving = 0;
  /** What the close button and a drag away do; set by whoever fills the sheet. */
  onClose: () => void = () => {};

  constructor(sheet: HTMLElement, isSheet: () => boolean) {
    this.sheet = sheet;
    this.isSheet = isSheet;
    this.enableDrag();
  }

  get element(): HTMLElement {
    return this.sheet;
  }

  get title(): HTMLElement | null {
    return this.sheet.querySelector<HTMLElement>('#sheet-title');
  }

  /** True while the detail is on screen (including while it slides away). */
  get visible(): boolean {
    return !this.sheet.hidden;
  }

  /**
   * The sheet follows the finger: down to dismiss, up to make it tall. Dragging starts
   * on the grab bar or the header, never on the scrolling content.
   */
  private enableDrag(): void {
    const sheet = this.sheet;
    let startY = 0;
    let lastY = 0;
    let lastAt = 0;
    let speed = 0;
    let pointer = -1;
    sheet.addEventListener('pointerdown', (event) => {
      const target = event.target as HTMLElement;
      if (!this.isSheet() || !target.closest('.sheet-grab, .sheet-head') || target.closest('button')) return;
      pointer = event.pointerId;
      startY = lastY = event.clientY;
      lastAt = performance.now();
      speed = 0;
      sheet.setPointerCapture(pointer);
    });
    sheet.addEventListener('pointermove', (event) => {
      if (event.pointerId !== pointer) return;
      const now = performance.now();
      speed = speed * 0.5 + ((event.clientY - lastY) / Math.max(1, now - lastAt)) * 0.5;
      lastY = event.clientY;
      lastAt = now;
      const dy = event.clientY - startY;
      if (dy < -36 && !sheet.classList.contains('is-tall')) {
        sheet.classList.add('is-tall');
        startY = event.clientY;
        return;
      }
      sheet.classList.add('is-dragging');
      // Upwards the sheet resists; downwards it follows.
      sheet.style.setProperty('--drag', `${dy > 0 ? dy : dy / 5}px`);
    });
    const end = (event: PointerEvent) => {
      if (event.pointerId !== pointer) return;
      pointer = -1;
      const dy = event.clientY - startY;
      sheet.classList.remove('is-dragging');
      if (event.type === 'pointerup' && (dy > 120 || (dy > 30 && speed > 0.55))) {
        if (sheet.classList.contains('is-tall') && dy < 260 && speed <= 0.55) {
          // A short pull on the tall sheet brings it back to its normal height.
          sheet.classList.remove('is-tall');
          sheet.style.removeProperty('--drag');
        } else {
          this.onClose();
        }
      } else {
        sheet.style.removeProperty('--drag');
      }
    };
    sheet.addEventListener('pointerup', end);
    sheet.addEventListener('pointercancel', end);
  }

  private hide(): void {
    this.sheet.hidden = true;
    this.sheet.classList.remove('is-leaving', 'is-entering', 'is-tall', 'is-dragging');
    this.sheet.style.removeProperty('--drag');
    this.sheet.replaceChildren();
  }

  /** Slide away from wherever the finger left it, then clear. `now` skips the slide. */
  dismiss(now = false): void {
    if (this.sheet.hidden || this.leaving) {
      if (now && this.leaving) {
        window.clearTimeout(this.leaving);
        this.leaving = 0;
        this.hide();
      }
      return;
    }
    if (now || prefersReducedMotion()) {
      this.hide();
      return;
    }
    this.sheet.classList.add('is-leaving');
    this.sheet.style.removeProperty('--drag');
    this.leaving = window.setTimeout(() => {
      this.leaving = 0;
      this.hide();
    }, LEAVE_MS);
  }

  /** Put content into the sheet; it slides in when it was not on screen. */
  show(content: SheetContent): void {
    if (this.leaving) {
      window.clearTimeout(this.leaving);
      this.leaving = 0;
      this.sheet.classList.remove('is-leaving');
    }
    const arriving = this.sheet.hidden;
    const close = el('button', { class: 'icon-button', attrs: { type: 'button', 'aria-label': 'Close' } });
    close.innerHTML =
      '<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d="M5 5l10 10M15 5L5 15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
    close.addEventListener('click', () => this.onClose());

    const active = document.activeElement as HTMLElement | null;
    const hadFocus = this.sheet.contains(active);
    const scroll = this.sheet.querySelector('.sheet-body')?.scrollTop ?? 0;
    this.sheet.replaceChildren(
      el('div', { class: 'sheet-grab', attrs: { 'aria-hidden': 'true' } }),
      el('div', { class: 'sheet-head' }, [
        el('div', {}, [
          el('h2', { text: content.title, attrs: { id: 'sheet-title', tabindex: '-1' } }),
          content.native ?? null,
          el('p', { class: 'sheet-context', text: content.context }),
        ]),
        close,
      ]),
      el('div', { class: 'sheet-body' }, content.body),
    );
    if (arriving && !prefersReducedMotion()) {
      // Start off-screen, then let the transition bring it in.
      this.sheet.classList.add('is-entering');
      this.sheet.hidden = false;
      void this.sheet.offsetHeight;
      this.sheet.classList.remove('is-entering');
    }
    this.sheet.hidden = false;
    // A re-render (another language of the country, another metric) keeps place and focus.
    if (hadFocus) {
      this.sheet.querySelector('.sheet-body')!.scrollTop = scroll;
      (content.refocus?.(this.sheet, active) ?? this.title)?.focus({ preventScroll: true });
    }
  }
}
