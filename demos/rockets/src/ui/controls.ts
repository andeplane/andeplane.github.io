/**
 * The controls and readouts of a plate. Each function adds one element to a parent
 * (normally the plate's `.plate-controls` or `.plate-readouts`) and returns a handle.
 *
 * Every control is a real form control: sliders are `<input type="range">` with a
 * visible label and value, so they work with a keyboard and a screen reader, and their
 * touch targets are at least 44 CSS pixels high.
 */

export type Tone = 'fuel' | 'ox' | 'hot' | 'ok' | 'bad';

export interface SliderOptions {
  label: string;
  min: number;
  max: number;
  step: number;
  value: number;
  unit?: string;
  /** Text for the value; defaults to the number as the step implies. */
  format?: (value: number) => string;
  /** Colour by meaning, see `palette.ts`. */
  tone?: Tone;
  /**
   * Map the slider's own 0..1 position to a value, for ranges that span decades. When
   * given, `min`, `max` and `value` are still in real units and `step` is ignored.
   */
  log?: boolean;
  onInput?: (value: number) => void;
}

export interface Slider {
  readonly element: HTMLElement;
  value: number;
  setDisabled(disabled: boolean): void;
}

let uid = 0;

const decimalsOf = (step: number): number => {
  const text = String(step);
  const dot = text.indexOf('.');
  return dot < 0 ? 0 : text.length - dot - 1;
};

export function slider(parent: HTMLElement, options: SliderOptions): Slider {
  const id = `ctl-${++uid}`;
  const wrap = document.createElement('div');
  wrap.className = 'ctl';
  if (options.tone) wrap.dataset.tone = options.tone;

  const name = document.createElement('label');
  name.className = 'ctl-name';
  name.htmlFor = id;
  name.textContent = options.label;

  const output = document.createElement('output');
  output.className = 'ctl-value';
  output.htmlFor.add(id);

  const input = document.createElement('input');
  input.type = 'range';
  input.id = id;

  const log = options.log === true;
  const STEPS = 400;
  const toPosition = (value: number) =>
    log ? (Math.log(value / options.min) / Math.log(options.max / options.min)) * STEPS : value;
  const fromPosition = (position: number) =>
    log ? options.min * Math.pow(options.max / options.min, position / STEPS) : position;

  if (log) {
    input.min = '0';
    input.max = String(STEPS);
    input.step = '1';
  } else {
    input.min = String(options.min);
    input.max = String(options.max);
    input.step = String(options.step);
  }

  const decimals = decimalsOf(options.step);
  const format = options.format ?? ((value: number) => value.toFixed(decimals));
  let current = options.value;

  const show = () => {
    output.textContent = '';
    output.append(format(current));
    if (options.unit) {
      const unit = document.createElement('small');
      unit.textContent = options.unit;
      output.append(unit);
    }
    input.setAttribute('aria-valuetext', `${format(current)}${options.unit ? ` ${options.unit}` : ''}`);
  };

  input.value = String(toPosition(current));
  show();
  input.addEventListener('input', () => {
    current = fromPosition(Number(input.value));
    show();
    options.onInput?.(current);
  });

  wrap.append(name, output, input);
  parent.append(wrap);

  return {
    element: wrap,
    get value() {
      return current;
    },
    set value(next: number) {
      current = Math.min(options.max, Math.max(options.min, next));
      input.value = String(toPosition(current));
      show();
    },
    setDisabled(disabled) {
      input.disabled = disabled;
    },
  };
}

export interface ChoiceOptions<T extends string> {
  /** Shown above the buttons; also the group's accessible name. */
  label: string;
  options: { id: T; label: string }[];
  value: T;
  onChange?: (value: T) => void;
}

export interface Choice<T extends string> {
  readonly element: HTMLElement;
  value: T;
}

/** A row of buttons of which exactly one is pressed. */
export function choice<T extends string>(parent: HTMLElement, options: ChoiceOptions<T>): Choice<T> {
  const group = document.createElement('div');
  group.className = 'seg';
  group.setAttribute('role', 'group');
  group.setAttribute('aria-label', options.label);
  const name = document.createElement('span');
  name.className = 'seg-name';
  name.textContent = options.label;
  group.append(name);

  let current = options.value;
  const buttons = new Map<T, HTMLButtonElement>();
  const show = () => {
    for (const [id, button] of buttons) button.setAttribute('aria-pressed', String(id === current));
  };
  for (const option of options.options) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = option.label;
    button.addEventListener('click', () => {
      if (current === option.id) return;
      current = option.id;
      show();
      options.onChange?.(current);
    });
    buttons.set(option.id, button);
    group.append(button);
  }
  show();
  parent.append(group);

  return {
    element: group,
    get value() {
      return current;
    },
    set value(next: T) {
      current = next;
      show();
    },
  };
}

export interface ButtonOptions {
  label: string;
  primary?: boolean;
  onClick: () => void;
}

/** A button. Put several in an `actions(parent)` row. */
export function button(parent: HTMLElement, options: ButtonOptions): HTMLButtonElement {
  const element = document.createElement('button');
  element.type = 'button';
  element.className = 'plate-button';
  if (options.primary) element.dataset.kind = 'primary';
  element.textContent = options.label;
  element.addEventListener('click', options.onClick);
  parent.append(element);
  return element;
}

/** A row for buttons inside `.plate-controls`. */
export function actions(parent: HTMLElement): HTMLElement {
  const row = document.createElement('div');
  row.className = 'plate-actions';
  parent.append(row);
  return row;
}

export interface ReadoutOptions {
  label: string;
  unit?: string;
  tone?: Tone;
}

export interface Readout {
  readonly element: HTMLElement;
  /** Set the value text, and optionally a unit that changes with the value (kN, MN). */
  set(value: string, unit?: string): void;
}

/** A labelled number in the plate's readout strip. */
export function readout(parent: HTMLElement, options: ReadoutOptions): Readout {
  const element = document.createElement('div');
  element.className = 'readout';
  if (options.tone) element.dataset.tone = options.tone;
  const label = document.createElement('span');
  label.className = 'readout-label';
  label.textContent = options.label;
  const value = document.createElement('span');
  value.className = 'readout-value';
  const number = document.createTextNode('–');
  const unit = document.createElement('span');
  unit.className = 'readout-unit';
  unit.textContent = options.unit ?? '';
  value.append(number, unit);
  element.append(label, value);
  parent.append(element);
  return {
    element,
    set(text, nextUnit) {
      if (number.data !== text) number.data = text;
      if (nextUnit !== undefined && unit.textContent !== nextUnit) unit.textContent = nextUnit;
    },
  };
}

/** The parts of a plate, found by class. Throws with a clear message if one is missing. */
export function plateParts(id: string): { plate: HTMLElement; stage: HTMLElement; controls: HTMLElement; readouts: HTMLElement } {
  const plate = document.getElementById(id);
  if (!plate) throw new Error(`No plate with id "${id}" on this page`);
  const find = (name: string): HTMLElement => {
    const element = plate.querySelector<HTMLElement>(`.${name}`);
    if (!element) throw new Error(`Plate "${id}" has no .${name}`);
    return element;
  };
  return { plate, stage: find('plate-stage'), controls: find('plate-controls'), readouts: find('plate-readouts') };
}
