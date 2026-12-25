/** A segmented control: a row of radio buttons with a thumb that slides to the chosen one. */
import { el } from './dom.ts';

export interface Segment<T extends string> {
  /** Show `value` as chosen; options for which `enabled` is false cannot be picked. */
  update(value: T, enabled?: (value: T) => boolean): void;
}

export function buildSegment<T extends string>(
  host: HTMLElement,
  name: string,
  options: readonly { value: T; label: string }[],
  onChange: (value: T) => void,
): Segment<T> {
  host.style.setProperty('--n', String(options.length));
  host.toggleAttribute('data-none', true);
  const inputs = options.map(({ value, label }) => {
    const input = el('input', { attrs: { type: 'radio', name, value } });
    input.disabled = true;
    input.addEventListener('change', () => {
      if (input.checked) onChange(value);
    });
    host.append(el('label', {}, [input, el('span', { text: label })]));
    return input;
  });
  return {
    update(value, enabled = () => true) {
      let index = -1;
      inputs.forEach((input, i) => {
        input.checked = options[i]!.value === value;
        input.disabled = !enabled(options[i]!.value);
        if (input.checked && !input.disabled) index = i;
      });
      // The thumb slides to the chosen option, or hides when nothing can be chosen.
      host.toggleAttribute('data-none', index < 0);
      if (index >= 0) host.style.setProperty('--i', String(index));
    },
  };
}
