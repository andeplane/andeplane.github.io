/**
 * What every chapter page does besides its own experiments: predictions, check-yourself
 * questions, reading progress, and the usage events that go with them.
 *
 * A chapter's script calls `initChapter('thrust')` once, then sets up its plates.
 *
 * Markup this module looks for (see `docs/authoring.md`):
 *
 *   <aside class="predict" data-id="push" data-answer="b"> … buttons[data-opt] …
 *     <div class="predict-after" hidden> … </div></aside>
 *
 *   <div class="check-q" data-id="q1" data-answer="c"> … buttons[data-opt] …
 *     <div class="check-why" hidden> … </div></div>
 *
 *   <section class="handover"> … </section>          end of the chapter
 *   <details class="derivation"> … </details>        the optional maths
 *   <figure class="plate" id="cart"> … </figure>     an experiment
 */
import { track } from '../usage.ts';
import { finish } from './progress.ts';

export interface ChapterHandle {
  /**
   * Show the answer to a prediction, once the reader has made a choice and the
   * experiment has shown what happens. Does nothing before a choice is made; the
   * prediction then reveals itself as soon as one is.
   */
  reveal(predictionId: string): void;
}

interface Prediction {
  chosen: string | null;
  demonstrated: boolean;
  revealed: boolean;
  show(): void;
}

export function initChapter(slug: string): ChapterHandle {
  const predictions = new Map<string, Prediction>();

  for (const box of document.querySelectorAll<HTMLElement>('.predict')) {
    const id = box.dataset.id ?? 'prediction';
    const answer = box.dataset.answer ?? '';
    const buttons = [...box.querySelectorAll<HTMLButtonElement>('button[data-opt]')];
    const after = box.querySelector<HTMLElement>('.predict-after');
    const status = document.createElement('p');
    status.className = 'predict-status';
    status.setAttribute('role', 'status');
    const revealButton = document.createElement('button');
    revealButton.type = 'button';
    revealButton.className = 'reveal-button';
    revealButton.textContent = 'Show the answer';
    revealButton.hidden = true;
    (after ?? box).before(status, revealButton);

    const state: Prediction = {
      chosen: null,
      demonstrated: false,
      revealed: false,
      show() {
        if (state.revealed || state.chosen === null) return;
        state.revealed = true;
        for (const button of buttons) {
          const option = button.dataset.opt;
          if (option === answer) button.dataset.state = 'right';
          else if (option === state.chosen) button.dataset.state = 'wrong';
          else delete button.dataset.state;
        }
        status.textContent = state.chosen === answer ? 'You called it.' : 'Not what you expected. That is the useful kind of result.';
        revealButton.hidden = true;
        if (after) after.hidden = false;
      },
    };
    predictions.set(id, state);

    for (const button of buttons) {
      button.addEventListener('click', () => {
        if (state.chosen !== null) return;
        state.chosen = button.dataset.opt ?? '';
        button.dataset.state = 'chosen';
        for (const other of buttons) other.disabled = true;
        track('Prediction Made', { chapter: slug, prediction: id, choice: state.chosen, correct: state.chosen === answer });
        if (state.demonstrated) {
          state.show();
        } else {
          status.textContent = box.dataset.next ?? 'Locked in. Now run the experiment below and see.';
          revealButton.hidden = false;
        }
      });
    }
    revealButton.addEventListener('click', () => state.show());
  }

  for (const box of document.querySelectorAll<HTMLElement>('.check-q')) {
    const id = box.dataset.id ?? 'question';
    const answer = box.dataset.answer ?? '';
    const buttons = [...box.querySelectorAll<HTMLButtonElement>('button[data-opt]')];
    const why = box.querySelector<HTMLElement>('.check-why');
    for (const button of buttons) {
      button.addEventListener('click', () => {
        const chosen = button.dataset.opt ?? '';
        for (const other of buttons) {
          other.disabled = true;
          if (other.dataset.opt === answer) other.dataset.state = 'right';
          else if (other === button) other.dataset.state = 'wrong';
        }
        if (why) why.hidden = false;
        track('Question Answered', { chapter: slug, question: id, correct: chosen === answer });
      });
    }
  }

  for (const details of document.querySelectorAll<HTMLDetailsElement>('details.derivation')) {
    details.addEventListener(
      'toggle',
      () => {
        if (details.open) track('Derivation Opened', { chapter: slug });
      },
      { once: true },
    );
  }

  // First use of each experiment's controls.
  for (const plate of document.querySelectorAll<HTMLElement>('figure.plate[id]')) {
    const report = () => {
      track('Experiment Used', { chapter: slug, experiment: plate.id });
      plate.removeEventListener('input', report);
      plate.removeEventListener('click', onClick);
    };
    const onClick = (event: Event) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest('button, input, canvas, svg')) report();
    };
    plate.addEventListener('input', report);
    plate.addEventListener('click', onClick);
  }

  // The chapter counts as read when its hand-over section has been on screen.
  const end = document.querySelector('.handover');
  if (end) {
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      observer.disconnect();
      if (finish(slug)) track('Chapter Finished', { chapter: slug });
    });
    observer.observe(end);
  }

  // Reading progress along the masthead.
  const masthead = document.querySelector<HTMLElement>('.masthead');
  if (masthead) {
    let queued = false;
    const update = () => {
      queued = false;
      const total = document.documentElement.scrollHeight - window.innerHeight;
      masthead.style.setProperty('--read', total > 0 ? String(Math.min(1, window.scrollY / total)) : '0');
    };
    const onScroll = () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(update);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    update();
  }

  return {
    reveal(predictionId) {
      const state = predictions.get(predictionId);
      if (!state) return;
      state.demonstrated = true;
      state.show();
    },
  };
}
