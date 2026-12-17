# Writing a chapter of To Orbit

Read `docs/learning-path.md` first: it fixes what each chapter teaches and how. This file is
how a chapter is put together. **Chapter 1 is the reference**: `thrust/index.html`,
`src/chapters/thrust/main.ts`, `src/chapters/thrust/model.ts`, `tests/thrust.test.ts`.
Open them before you write anything and copy their structure.

## Files of a chapter

| File | What it is |
|---|---|
| `<slug>/index.html` | The page: prose, plates, questions, sources. Static HTML. |
| `src/chapters/<slug>/main.ts` | Sets up the page's experiments. Imports the shared UI. |
| `src/chapters/<slug>/model.ts` | The physics, as pure functions in SI units. No DOM. |
| `src/chapters/<slug>/*.ts` | Anything else the chapter needs (data with sources, drawing). |
| `tests/<slug>.test.ts` | Tests of `model.ts` against the dossier's numeric test cases. |

The chapter must already be declared in `src/series.ts` (all twelve are). A chapter touches
**only its own files**. Do not edit shared files (`src/ui`, `src/shell`, `src/physics`,
`src/styles`, `src/series.ts`, `vite.config.ts`, `package.json`). If something shared is
missing or wrong, work around it inside your chapter and say so in your report.

## The page

Copy the skeleton of `thrust/index.html`. The build fills in the shell:

    <!--shell:head-->  <!--shell:header-->  <!--shell:title-->  <!--shell:pager-->  <!--shell:footer-->

`<!--shell:title-->` writes the title block, the `<h1>` (the chapter's question) and the lede
from `series.ts`. Do not write your own `<h1>`.

Order of a chapter, top to bottom:

1. `<!--shell:title-->`
2. Two or three opening paragraphs: the everyday picture, and why the question is a real one.
3. `<aside class="predict">`: the guess, before the first experiment.
4. Sections of prose (`<h2>`) with plates (`<figure class="plate">`) where the dossier marks a
   simulation. Two to three plates per chapter; the first should be usable within seconds.
5. `<section class="equation">`: the one equation, each symbol tied to a control.
6. `<details class="derivation">`: the optional maths.
7. `<aside class="limits">`: what the models leave out.
8. `<section class="check">`: three questions.
9. `<section class="handover">`: what the reader can now explain, and the question that leads
   to the next chapter. Its last paragraph should point at the next chapter's question
   (see `series.ts`) without repeating it word for word.
10. `<!--shell:pager-->`
11. `<section class="sources">`: numbered list.

Maths is written as TeX and typeset at build time: `<x-tex>\dot m v_e</x-tex>` inline,
`<x-tex block>F = \dot m v_e</x-tex>` on its own line. A TeX error fails the build. In
HTML, write `&lt;` and `&amp;` inside TeX as usual.

Links to other chapters: `href="~/nozzle/"`. To the index: `href="~/"`.

Numbers in running text: `<span class="num">845 kN</span>`. Meaning colours in text:
`<span class="fuel">`, `<span class="ox">`, `<span class="hot">`.

Citations: `<sup class="cite"><a href="#src-3">3</a></sup>` after the sentence, and
`<li id="src-3">…</li>` in the sources list. Tables: `<div class="table-wrap"><table class="data">`
with `class="n"` on numeric cells.

### Prediction

    <aside class="predict" data-id="air" data-answer="c" data-next="Locked in. …">
      <p class="predict-kicker">Predict first</p>
      <p class="predict-q">…</p>
      <ul class="options">
        <li><button type="button" data-opt="a">…</button></li> …
      </ul>
      <div class="predict-after" hidden><p>…the explanation…</p></div>
    </aside>

The reader taps a guess; it locks. The answer is shown when the experiment has demonstrated
it: call `chapter.reveal('air')` from `main.ts` at that moment (for example when a slider
passes the telling value). A "Show the answer" button is the fallback. One prediction per
chapter is right; two at most.

### Check yourself

    <div class="check-q" data-id="astronaut" data-answer="b">
      <p>…question…</p>
      <ul class="options"> …buttons with data-opt… </ul>
      <div class="check-why" hidden><p>…why…</p></div>
    </div>

### A plate

    <figure class="plate" id="cart">
      <div class="plate-head">
        <h3 class="plate-title">A cart in empty space</h3>
        <span class="plate-fig">Experiment 1.1</span>
      </div>
      <div class="plate-stage" data-label="…what the picture shows, for screen readers…"></div>
      <div class="plate-readouts"></div>
      <div class="plate-controls"></div>
      <figcaption><strong>Try this.</strong> …two or three concrete things to do and what to look for…</figcaption>
    </figure>

Number experiments by chapter: 4.1, 4.2. The caption always tells the reader what to do
and what to notice. A plate without a task is a decoration.

## The script

    import { initChapter } from '../../shell/chapter.ts';
    const chapter = initChapter('nozzle');           // once, first

    const { stage: stageElement, controls, readouts } = plateParts('shape');
    const out = readout(readouts, { label: 'Thrust', unit: 'kN', tone: 'hot' });
    slider(controls, { label: '…', min, max, step, value, unit, tone, onInput });
    const stage = createStage(stageElement, { aspect: 2.2, narrowAspect: 1.0, step, draw });

Shared modules (read their header comments; they are short):

- `ui/stage.ts`: `createStage` gives a canvas that is sharp, resizes, and animates only
  while visible. `draw(ctx, w, h)` in CSS pixels. Pass `step(dt)` only if the model moves
  on its own; a figure that changes only with controls needs no `step` and calls
  `stage.redraw()`. `stage.narrow` is true below 560 px of width: draw a compact layout.
- `ui/controls.ts`: `slider` (with `log: true` for ranges over decades), `choice`
  (one-of-several buttons), `button`, `actions`, `readout`, `plateParts`.
- `ui/plot.ts`: `drawPlot` for line graphs with axes, marker, reference lines;
  `plotScales` to convert pointer positions.
- `ui/art.ts`: `arrow`, `label`, and an engine outline (`drawEngine`, `engineOutline`,
  `engineRadius`).
- `ui/palette.ts`: `STAGE` colours, `alpha`, `heat(kelvin)`.
- `ui/format.ts`: `fixed`, `sig`, `si`, `duration`, `clamp`, `lerp`.
- `physics/constants.ts`, `rocket.ts`, `nozzle.ts`, `atmosphere.ts`, `orbit.ts`: tested
  shared physics. Use them instead of rewriting them.
- `usage.ts`: `track('Experiment Outcome', { chapter, experiment, outcome })` for the one
  or two outcomes worth knowing (reached orbit, melted the wall). Ids only, never text a
  reader typed. `initChapter` already reports predictions, answers, first use of each
  plate, opened derivations and finished chapters.

If a plate is better as SVG than canvas (a plumbing diagram), build the SVG with DOM calls
inside `.plate-stage`; the plate styles apply either way. Give it `role="img"` and an
`aria-label`.

## Rules for experiments

- **Every number is computed or sourced.** Readouts come from `model.ts`. A real engine's
  figure comes from the dossier with status `verified`, and is cited. Figures the dossier
  marks `recalled, not re-read` or `unverified` are **not printed as fact**: leave them
  out, or describe the thing without the number. Never invent a figure to fill a gap.
- Real-engine data lives in one typed file in the chapter (like
  `src/chapters/thrust/engines.ts`) with the source in a comment, not scattered in drawing
  code.
- Colour means the same thing everywhere: fuel `STAGE.fuel`, oxidizer `STAGE.ox`, hot gas
  and exhaust `STAGE.hot`. Thrust and "good" outcomes `STAGE.ok`; failure `STAGE.bad`.
  Structure `STAGE.metal`. Do not use fuel, ox or hot for anything else.
- If something is drawn on a compressed or logarithmic scale, say so on the plate.
- Works with touch only. Nothing depends on hover. Dragging on a canvas must not trap the
  page scroll: use `pointerdown`/`pointermove` with `touch-action: pan-y` (already set on
  the stage) and only for horizontal drags, or use sliders.
- Works on a phone: lay out for 320 px wide first. Canvas text is never under 11 px
  (`label()` enforces it). Use `stage.narrow` to stack things vertically. Controls are
  44 px high (the shared ones are).
- Starts in an interesting but calm state. No sound. Nothing flashes.
- A reader with reduced motion gets a paused stage with a Play button (handled by
  `createStage`). A figure must make sense as a still picture.

## Writing

The voice is the site owner's: first person where natural, plain, concrete, physically
careful. Short paragraphs. Everyday picture first, then the physical statement, then the
number. No hype, no "let's dive in", no rhetorical questions as filler, no exclamation
marks. Use the dossier's draft prose as the base and tighten it; do not pad it. Say what a
model leaves out. Do not use em dashes; use a comma, a colon or two sentences.

Use the same words for the same things across the series: thrust, exhaust speed (not
"exhaust velocity" in running text), specific impulse, mass flow, chamber pressure, throat,
propellant (fuel and oxidizer together), stage.

## Before you report

Several chapters are written at the same time in this folder, so build and check **only
your own chapter**, into your own output folder:

    npx tsc --noEmit                                   # ignore errors in other chapters' files
    node --experimental-strip-types --no-warnings --test tests/<slug>.test.ts
    ONLY=<slug> npx vite build --outDir dist-<slug>
    node tools/shots.mjs <slug> --dist dist-<slug> --out shots/<slug>
    node tools/shots.mjs <slug> --dist dist-<slug> --out shots/<slug> --scheme dark --sizes phone

Look at the pictures (phone 390, narrow 320, landscape 740x360, desktop): the top of the
page, the full page, and each plate. Fix overlapping text, clipped labels, sideways
scrolling, and anything under 44 px that is meant to be tapped (the tool reports those).
Then drive the experiments with a short Playwright script of your own (copy how
`tools/shots.mjs` serves the pages and launches Chrome; keep the script in
`tools/<slug>-drive.mjs`) and look again with the controls at their extremes: nothing may
overflow, divide by zero, or print NaN.

Do not run git. Do not run `npm run build` (it rebuilds everything into the shared
`dist/`). Do not install packages.
