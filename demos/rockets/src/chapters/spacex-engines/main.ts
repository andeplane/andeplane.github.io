/**
 * Chapter 8, "What makes Merlin and Raptor what they are?": three experiments.
 *
 *   axes    engines on the same axes, every bar dated and attributed (HTML chart)
 *   cards   Merlin and Raptor choice by choice: what each buys and costs (HTML)
 *   ascent  one engine from the pad to space, by the fitted nozzle model (canvas)
 *
 * Every real-world figure comes from engines.ts and is shown only if its status is
 * verified or derived. Everything the third experiment prints is a model output.
 */
import './spacex.css';
import { standardAtmosphere } from '../../physics/atmosphere.ts';
import { G0 } from '../../physics/constants.ts';
import { areaRatio, machFromPressureRatio } from '../../physics/nozzle.ts';
import { initChapter } from '../../shell/chapter.ts';
import { arrow, drawEngine, engineOutline, engineRadius, engineStations, label, type EngineShape } from '../../ui/art.ts';
import { choice, plateParts, readout, slider } from '../../ui/controls.ts';
import { clamp, fixed, sig } from '../../ui/format.ts';
import { STAGE, alpha } from '../../ui/palette.ts';
import { drawPlot, plotScales, type Series } from '../../ui/plot.ts';
import { createStage } from '../../ui/stage.ts';
import { track } from '../../usage.ts';
import { CARD_ROWS, commas } from './cards.ts';
import {
  ENGINES,
  MODEL_ENGINES,
  RAPTOR1_INSTALLED,
  RAPTOR2_INSTALLED,
  RAPTOR3_INSTALLED,
  RAPTOR3_RELIABLE,
  RAPTOR_2026_PRESSURE,
  SOURCES,
  THROTTLE,
  VEHICLES,
  engine,
  modelEngine,
  pick,
  publishedFloor,
  publishedGain,
  shown,
  type EngineFacts,
  type EngineId,
  type Fact,
  type Kind,
  type ModelEngine,
} from './engines.ts';
import { engineState, exitArea, shareOfVacuumThrust, thrustPerBaseArea, tonnesForce, type EngineState } from './model.ts';

const chapter = initChapter('spacex-engines');
const SLUG = 'spacex-engines';

const cites = (fact: Fact): string =>
  fact.sources.length ? `<sup class="cite">${fact.sources.map((id) => `<a href="#src-${SOURCES[id]}">${SOURCES[id]}</a>`).join(', ')}</sup>` : '';
const whoLine = (fact: Fact): string => `${fact.who}, ${fact.date}${fact.kind === 'claim' ? ' · <em>builder’s claim</em>' : ''}${cites(fact)}`;
const tf = (newtons: number): string => `${fixed(newtons / tonnesForce(1), 0)} tf`;

// ------------------------------------------------------------- 8.1 the same axes
{
  type Metric = 'thrust' | 'pressure' | 'tw' | 'isp';
  interface BarRow {
    id: string;
    name: string;
    role: string;
    group: EngineFacts['builder'];
    /** In the axis unit; null for "not published". */
    value: number | null;
    valueText: string;
    sub?: string;
    kind: Kind;
    who: string;
    marker?: number;
    extra?: { value: number; text: string };
  }
  const AXES: Record<Metric, { max: number; ticks: number[]; name: string; tick: (v: number) => string }> = {
    thrust: { max: 7000, ticks: [0, 2000, 4000, 6000], name: 'Thrust, kilonewtons. One bar per engine.', tick: (v) => commas(v) },
    pressure: { max: 400, ticks: [0, 100, 200, 300, 400], name: 'Main chamber pressure, bar (1 bar is about one atmosphere).', tick: (v) => String(v) },
    tw: { max: 200, ticks: [0, 50, 100, 150, 200], name: 'Thrust divided by the engine’s own weight, at sea level.', tick: (v) => String(v) },
    isp: { max: 500, ticks: [0, 100, 200, 300, 400, 500], name: 'Specific impulse in vacuum, seconds. Raptor 1 to 3: SpaceX’s “specific impulse”, which Musk gave in 2019 as the vacuum figure of the sea-level engine.', tick: (v) => String(v) },
  };

  const { plate, stage, controls, readouts } = plateParts('axes');
  // The chart is long on a phone: put its switches above it, where they are seen first.
  plate.insertBefore(controls, stage);
  controls.classList.add('sx-controls-top');
  let metric: Metric = 'thrust';
  let rating: 'rated' | 'reliable' = 'rated';

  const root = document.createElement('div');
  root.className = 'sx-chart';
  root.innerHTML = `<ul class="sx-legend" aria-label="Key">
      <li><span class="sx-swatch" style="background:${STAGE.ink}"></span>SpaceX</li>
      <li><span class="sx-swatch" style="background:${STAGE.metalLight}"></span>for comparison</li>
      <li><span class="sx-swatch sx-bar" data-kind="claim" style="position:static;--sx-bar-color:${STAGE.ink}"></span>stated in a post on X</li>
    </ul><p class="sx-axis-name"></p><div class="sx-body"></div>`;
  stage.append(root);
  const axisName = root.querySelector<HTMLElement>('.sx-axis-name')!;
  const body = root.querySelector<HTMLElement>('.sx-body')!;

  const raptor3Thrust = (): Fact => (rating === 'reliable' && shown(RAPTOR3_RELIABLE) ? RAPTOR3_RELIABLE : engine('raptor3').thrust[0]);
  const installed: Partial<Record<EngineId, Fact>> = { raptor1: RAPTOR1_INSTALLED, raptor2: RAPTOR2_INSTALLED, raptor3: RAPTOR3_INSTALLED };

  const gap = (item: EngineFacts, fact: Fact, text: string): BarRow => ({
    id: item.id,
    name: item.name,
    role: item.role,
    group: item.builder,
    value: null,
    valueText: 'not published',
    kind: 'document',
    who: `${fact.note ?? text}${fact.sources.length ? `, ${fact.date}${cites(fact)}` : ''}`,
  });

  function rows(): BarRow[] {
    const out: BarRow[] = [];
    for (const item of ENGINES) {
      if (metric === 'thrust') {
        const base = pick(item.thrust);
        if (!base) continue;
        const fact = item.id === 'raptor3' ? raptor3Thrust() : base;
        if (fact.value === null) {
          out.push(gap(item, fact, 'not published'));
          continue;
        }
        const kn = fact.value / 1e3;
        const small = kn < 10;
        const where = 'where' in fact ? (fact as { where: string }).where : base.where;
        const sub = item.id.startsWith('raptor') ? `${tf(fact.value)}, ${where === 'not stated' ? '' : where}` : [where === 'not stated' ? '' : where, fact.note].filter(Boolean).join(', ');
        const row: BarRow = {
          id: item.id,
          name: item.name,
          role: item.role,
          group: item.builder,
          value: kn,
          valueText: small ? `${fixed(fact.value, 0)}\u00a0N` : `${commas(kn)}\u00a0kN`,
          sub: small ? 'too small to see here' : sub.replace(/, $/, ''),
          kind: fact.kind,
          who: whoLine(fact),
        };
        if (item.id === 'raptor3') {
          const other = rating === 'rated' ? RAPTOR3_RELIABLE : base;
          if (shown(other) && other.value !== null) {
            row.marker = other.value / 1e3;
            row.who += rating === 'rated' ? `<br>Mark: about 230 tf, “reliably”, ${whoLine(other)}` : `<br>Mark: 280 tf, the rating, ${whoLine(other)}`;
          }
          row.sub = rating === 'rated' ? '280 tf, the stated rating' : '230 tf, “reliably”';
        }
        out.push(row);
      } else if (metric === 'pressure') {
        const fact = pick(item.chamberPressure);
        if (!fact) continue;
        if (fact.value === null) {
          out.push(gap(item, fact, 'not published'));
          continue;
        }
        out.push({
          id: item.id,
          name: item.name,
          role: item.role,
          group: item.builder,
          value: fact.value / 1e5,
          valueText: `${fixed(fact.value / 1e5, fact.value / 1e5 < 100 ? 1 : 0)}\u00a0bar`,
          sub: fact.note,
          kind: fact.kind,
          who: whoLine(fact),
        });
        if (item.id === 'raptor3' && shown(RAPTOR_2026_PRESSURE) && RAPTOR_2026_PRESSURE.value !== null) {
          out.push({
            id: 'raptor-2026',
            name: 'Raptor',
            role: 'version not named',
            group: 'spacex',
            value: RAPTOR_2026_PRESSURE.value / 1e5,
            valueText: `${fixed(RAPTOR_2026_PRESSURE.value / 1e5, 0)}\u00a0bar`,
            sub: '“main chamber pressure”',
            kind: 'claim',
            who: whoLine(RAPTOR_2026_PRESSURE),
          });
        }
      } else if (metric === 'tw') {
        const mass = pick(item.mass);
        const thrust = item.id === 'raptor3' ? raptor3Thrust() : pick(item.thrust);
        if (!mass || !thrust) continue;
        if (mass.value === null) {
          out.push(gap(item, mass, 'mass not published'));
          continue;
        }
        if (thrust.value === null || ('where' in thrust && (thrust as { where: string }).where !== 'sea level')) continue;
        const ratio = thrust.value / (mass.value * G0);
        const claim = thrust.kind === 'claim' || mass.kind === 'claim';
        const sameSource = thrust.who === mass.who && thrust.date === mass.date;
        const row: BarRow = {
          id: item.id,
          name: item.name,
          role: item.role,
          group: item.builder,
          value: ratio,
          valueText: fixed(ratio, 0),
          sub: `${item.id.startsWith('raptor') ? tf(thrust.value) : `${commas(thrust.value / 1e3)} kN`} ÷ ${commas(mass.value)} kg`,
          kind: claim ? 'claim' : 'derived',
          who: sameSource ? `Arithmetic on ${whoLine(thrust)}` : `Arithmetic on: thrust, ${whoLine(thrust)}; mass, ${whoLine(mass)}`,
        };
        const extra = installed[item.id];
        if (shown(extra) && extra.value !== null) {
          const withAll = thrust.value / (extra.value * G0);
          row.extra = { value: withAll, text: `${fixed(withAll, 0)} with everything the vehicle carries for it (${commas(extra.value)} kg)` };
        }
        out.push(row);
      } else {
        const fact = pick(item.ispVacuum);
        if (!fact) continue;
        if (fact.value === null) {
          out.push(gap(item, fact, 'not published'));
          continue;
        }
        out.push({
          id: item.id,
          name: item.name,
          role: item.role,
          group: item.builder,
          value: fact.value,
          valueText: `${fixed(fact.value, fact.value % 1 ? 1 : 0)}\u00a0s`,
          sub: fact.note,
          kind: fact.kind,
          who: whoLine(fact),
        });
      }
    }
    return out;
  }

  const pct = (value: number) => `${clamp((100 * value) / AXES[metric].max, 0, 100)}%`;
  const grid = () => AXES[metric].ticks.map((t) => `<span class="sx-grid" style="left:${pct(t)}"></span>`).join('');

  function render() {
    const axis = AXES[metric];
    axisName.textContent = axis.name;
    const list = rows();
    let html = '';
    for (const group of ['spacex', 'other'] as const) {
      const members = list.filter((row) => row.group === group);
      if (!members.length) continue;
      html += `<p class="sx-group">${group === 'spacex' ? 'SpaceX' : 'For comparison'}</p><ul class="sx-rows">`;
      for (const row of members) {
        const color = group === 'spacex' ? STAGE.ink : STAGE.metalLight;
        const track =
          row.value === null
            ? '<span class="sx-gap"></span>'
            : `${grid()}<span class="sx-bar" data-kind="${row.kind}" style="width:${pct(row.value)};--sx-bar-color:${color}"></span>${row.marker !== undefined ? `<span class="sx-marker" style="left:${pct(row.marker)}"></span>` : ''}`;
        const extra = row.extra
          ? `<div class="sx-track" style="height:0.4rem;margin-top:0">${grid()}<span class="sx-bar" data-kind="${row.kind}" style="width:${pct(row.extra.value)};--sx-bar-color:${STAGE.metal}"></span></div>`
          : '';
        html += `<li class="sx-bar-row">
          <div class="sx-bar-head"><span class="sx-bar-name">${row.name}</span><span class="sx-bar-value"${row.value === null ? ' data-missing' : ''}>${row.valueText}</span></div>
          <div class="sx-bar-sub"><span>${row.role}</span>${row.sub ? `<span>${row.sub}</span>` : ''}</div>
          <div class="sx-track">${track}</div>${extra}
          <div class="sx-bar-who">${row.extra ? `${row.extra.text}.<br>` : ''}${row.who}</div>
        </li>`;
      }
      html += '</ul>';
    }
    body.innerHTML = `<div class="sx-scale" aria-hidden="true">${axis.ticks.map((t) => `<span style="left:${pct(t)}">${axis.tick(t)}</span>`).join('')}</div>${html}`;

    // Ratios, only between figures that are shown.
    const valueOf = (id: string) => list.find((row) => row.id === id)?.value ?? null;
    const ratio = (a: number | null, b: number | null): [string, string] => (a !== null && b !== null && b > 0 ? [sig(a / b, 2), '×'] : ['–', 'no figure for both']);
    const r3 = valueOf('raptor3');
    merlinOut.set(...ratio(r3, valueOf('merlin1d')));
    f1Out.set(...ratio(r3, valueOf('f1')));
  }

  const merlinOut = readout(readouts, { label: 'Raptor 3 against Merlin 1D' });
  const f1Out = readout(readouts, { label: 'Raptor 3 against the F-1' });

  choice<Metric>(controls, {
    label: 'Compare',
    options: [
      { id: 'thrust', label: 'Thrust' },
      { id: 'pressure', label: 'Chamber pressure' },
      { id: 'tw', label: 'Thrust ÷ weight' },
      { id: 'isp', label: 'Specific impulse' },
    ],
    value: metric,
    onChange: (id) => {
      metric = id;
      render();
    },
  });
  choice<'rated' | 'reliable'>(controls, {
    label: 'Raptor 3 at',
    options: [
      { id: 'rated', label: '280 tf: SpaceX, 2024' },
      { id: 'reliable', label: '230 tf: Musk, 2026' },
    ],
    value: rating,
    onChange: (id) => {
      rating = id;
      render();
    },
  });
  render();
}

// --------------------------------------------------------- 8.2 choice by choice
{
  const plate = document.getElementById('cards')!;
  const stage = plate.querySelector<HTMLElement>('.plate-stage')!;
  const root = document.createElement('div');
  root.className = 'sx-cards';
  root.innerHTML = `<div class="sx-card-heads">
      <div class="sx-card-head"><strong>Merlin 1D</strong><span>Falcon 9 · kerosene</span></div>
      <div class="sx-card-head"><strong>Raptor 3</strong><span>Starship · methane</span></div>
    </div>`;
  const cell = (c: { text: string; small?: string; missing?: boolean }) => `<span class="sx-cell"${c.missing ? ' data-missing' : ''}>${c.text}${c.small ? `<small>${c.small}</small>` : ''}</span>`;
  let opened = 0;
  for (const row of CARD_ROWS) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'sx-choice';
    button.setAttribute('aria-expanded', 'false');
    button.setAttribute('aria-controls', `sx-why-${row.id}`);
    // The citation links live in the panel and in the cells' second lines; inside a
    // button they would not be reachable, so cells carry plain text and the panel the links.
    const plain = (html: string) => html.replace(/<sup class="cite">[\s\S]*?<\/sup>/g, '');
    button.innerHTML = `<span class="sx-choice-label">${row.label}</span>${cell({ ...row.merlin, small: row.merlin.small && plain(row.merlin.small) })}${cell({ ...row.raptor, small: row.raptor.small && plain(row.raptor.small) })}`;
    const why = document.createElement('div');
    why.className = 'sx-why';
    why.id = `sx-why-${row.id}`;
    why.hidden = true;
    const said = [row.merlin.small?.includes('<sup') ? `Merlin: ${row.merlin.small}` : '', row.raptor.small?.includes('<sup') ? `Raptor: ${row.raptor.small}` : ''].filter(Boolean).join('. ');
    why.innerHTML = `<div>${row.whyMerlin.replace('<b>', '<b>Merlin · ')}</div><div>${row.whyRaptor.replace('<b>', '<b>Raptor · ')}</div><p class="sx-why-both">${row.both}</p>${said ? `<p class="sx-why-both sx-why-src">${said}.</p>` : ''}`;
    button.addEventListener('click', () => {
      const open = button.getAttribute('aria-expanded') !== 'true';
      button.setAttribute('aria-expanded', String(open));
      why.hidden = !open;
      if (open) {
        opened++;
        if (opened === CARD_ROWS.length) track('Experiment Outcome', { chapter: SLUG, experiment: 'cards', outcome: 'opened-every-row' });
      }
    });
    root.append(button, why);
  }
  stage.append(root);
}

// ------------------------------------------------------- 8.3 from the pad to space
{
  const { stage: stageElement, controls, readouts } = plateParts('ascent');

  let focus: ModelEngine = modelEngine('f1');
  let altitude = 0; // m
  const throttles = new Map<ModelEngine['id'], number>(MODEL_ENGINES.map((item) => [item.id, 1]));
  const floors = new Map(MODEL_ENGINES.map((item) => [item.id, publishedFloor(item)]));
  const reported = new Set<string>();
  const report = (outcome: string) => {
    if (reported.has(outcome)) return;
    reported.add(outcome);
    track('Experiment Outcome', { chapter: SLUG, experiment: 'ascent', outcome });
  };

  const stateOf = (item: ModelEngine, throttle: number, pa: number): EngineState => engineState(item.model, throttle, pa, floors.get(item.id));

  const thrustOut = readout(readouts, { label: 'Thrust (model)', unit: 'kN', tone: 'ok' });
  const ispOut = readout(readouts, { label: 'Specific impulse (model)', unit: 's' });
  const lostOut = readout(readouts, { label: 'Taken by the air', unit: '% of vacuum' });
  const airOut = readout(readouts, { label: 'Outside pressure', unit: 'kPa', tone: 'ox' });

  // Curves: altitude (km) against share of vacuum thrust (%), only where the flow holds.
  const KM_MAX = 60;
  const curve = (item: ModelEngine, throttle: number): { points: [number, number][]; separatedBelow: number } => {
    const points: [number, number][] = [];
    let separatedBelow = 0;
    for (let km = 0; km <= KM_MAX + 1e-9; km += 0.25) {
      const pa = standardAtmosphere(km * 1000).pressure;
      const s = stateOf(item, throttle, pa);
      if (s.flow === 'separated') {
        separatedBelow = km + 0.25;
        continue;
      }
      points.push([km, 100 * shareOfVacuumThrust(item.model, throttle, pa)]);
    }
    return { points, separatedBelow: points.length ? separatedBelow : KM_MAX };
  };

  // Status lines: [short, for a phone; long].
  const STATUS: Record<EngineState['flow'], (s: EngineState) => { text: [string, string]; color: string }> = {
    attached: (s) =>
      !Number.isFinite(s.peOverPa)
        ? { text: ['Vacuum: the jet spreads freely', 'In vacuum: the jet spreads freely'], color: STAGE.soft }
        : s.peOverPa > 1.05
          ? { text: ['Gas leaves above air pressure', 'Gas leaves above the air’s pressure: the jet keeps spreading'], color: STAGE.soft }
          : s.peOverPa >= 0.95
            ? { text: ['Gas leaves at air pressure', 'Gas leaves at the air’s pressure: matched'], color: STAGE.ok }
            : { text: ['Gas leaves below air pressure', 'Gas leaves below the air’s pressure: the air pinches the jet'], color: STAGE.soft },
    held: () => ({ text: ['Below the 0.4 rule, yet published', 'Below the 0.4 rule of thumb, but the builder runs it here'], color: STAGE.ink }),
    marginal: () => ({ text: ['Below the 0.4 rule: may separate', 'Below the 0.4 rule of thumb: the flow may leave the wall'], color: STAGE.bad }),
    separated: () => ({ text: ['Flow torn off the wall', 'Flow torn off the wall: the ideal numbers mean nothing here'], color: STAGE.bad }),
  };

  const show = () => {
    const pa = standardAtmosphere(altitude).pressure;
    const throttle = throttles.get(focus.id)!;
    const s = stateOf(focus, throttle, pa);
    if (s.flow === 'separated') {
      thrustOut.set('–', 'separated');
      ispOut.set('–', '');
      lostOut.set('–', '');
      report('saw-separation');
    } else {
      thrustOut.set(commas(s.thrust / 1e3), 'kN');
      if (s.isp === null) ispOut.set('–', 'none published');
      else ispOut.set(fixed(s.isp, 0), 's');
      lostOut.set(fixed(100 * (1 - shareOfVacuumThrust(focus.model, throttle, pa)), 1), '% of vacuum');
    }
    airOut.set(pa >= 1000 ? sig(pa / 1000, 3) : fixed(pa / 1000, 2));
    if (altitude >= 30000) {
      chapter.reveal('gain');
      report('reached-space');
    }
    updateNote();
    stage.redraw();
  };

  choice<ModelEngine['id']>(controls, {
    label: 'Engine',
    options: MODEL_ENGINES.map((item) => ({ id: item.id, label: item.name })),
    value: focus.id,
    onChange: (id) => {
      focus = modelEngine(id);
      throttleSlider.value = 100 * throttles.get(id)!;
      throttleSlider.setDisabled(focus.fixedThrottle === true);
      show();
    },
  });
  slider(controls, {
    label: 'Altitude',
    min: 0,
    max: KM_MAX,
    step: 0.5,
    value: 0,
    unit: 'km',
    tone: 'ox',
    format: (value) => fixed(value, 1),
    onInput: (value) => {
      altitude = value * 1000;
      show();
    },
  });
  const throttleSlider = slider(controls, {
    label: 'Throttle (chamber pressure)',
    min: 40,
    max: 100,
    step: 1,
    value: 100,
    unit: '%',
    onInput: (value) => {
      throttles.set(focus.id, value / 100);
      show();
    },
  });
  const note = document.createElement('p');
  note.className = 'sx-throttle-note';
  const basis = document.createElement('p');
  basis.className = 'sx-throttle-note sx-basis';
  controls.append(note, basis);
  throttleSlider.setDisabled(focus.fixedThrottle === true);
  function updateNote() {
    basis.textContent = `Model basis. ${focus.basis}`;
    const throttle = throttles.get(focus.id)!;
    const min = focus.minThrottle;
    if (focus.fixedThrottle) {
      note.textContent = `${focus.minNote}.`;
      note.dataset.warn = 'false';
      return;
    }
    if (min === null) {
      note.textContent = `${focus.minNote}, so this range is only for exploring.`;
      note.dataset.warn = 'false';
      return;
    }
    const below = throttle < min - 0.005;
    note.textContent = `${focus.minNote}: ${fixed(100 * min, 0)}% in this model.${below ? ' You are below it.' : ''}`;
    note.dataset.warn = String(below);
  }

  // Drawing geometry from the model: throat and exit radii in metres, a bell length of
  // 80 % of a 15° cone. Not drawings of the hardware.
  const geometry = (item: ModelEngine) => {
    const rt = Math.sqrt(item.model.At / Math.PI);
    const re = rt * Math.sqrt(item.model.eps);
    const nozzle = (0.8 * (re - rt)) / Math.tan((15 * Math.PI) / 180);
    const chamberRadius = 1.7 * rt;
    const chamberLength = 3 * rt;
    return { rt, re, nozzle, chamberRadius, chamberLength, length: chamberLength + 0.9 * chamberRadius + nozzle };
  };
  const GEOMETRY = new Map(MODEL_ENGINES.map((item) => [item.id, geometry(item)]));
  const maxRadius = Math.max(...[...GEOMETRY.values()].map((g) => g.re));
  const maxLength = Math.max(...[...GEOMETRY.values()].map((g) => g.length));

  const stage = createStage(stageElement, {
    aspect: 2.05,
    narrowAspect: 0.64,
    draw(ctx, w, h) {
      const narrow = stage.narrow;
      const pa = standardAtmosphere(altitude).pressure;
      const throttle = throttles.get(focus.id)!;
      const s = stateOf(focus, throttle, pa);
      const scene = narrow ? { x: 0, y: 0, w, h: Math.round(h * 0.54) } : { x: 0, y: 0, w: Math.round(w * 0.47), h };
      const pad = narrow ? 12 : 18;

      // Title and status.
      label(ctx, focus.name, scene.x + pad, scene.y + 20, { size: 13, bold: true });
      const status = STATUS[s.flow](s);
      label(ctx, status.text[scene.w < 420 ? 0 : 1], scene.x + pad, scene.y + 37, { size: 11, color: status.color });

      // Pressure gauges at the bottom of the scene.
      const gaugeTop = scene.y + scene.h - (narrow ? 62 : 74);
      const gx = scene.x + pad;
      const gw = scene.w - 2 * pad;
      const P_MAX = 110e3;
      const gauge = (row: number, value: number, color: string, name: string) => {
        const y = gaugeTop + row * (narrow ? 30 : 34);
        label(ctx, name, gx, y + 11, { size: 11, color: STAGE.soft });
        const text = `${value >= 1000 ? sig(value / 1000, 3) : fixed(value / 1000, 2)} kPa`;
        label(ctx, text, gx + gw, y + 11, { size: 11, color, align: 'right' });
        ctx.fillStyle = STAGE.raised;
        ctx.fillRect(gx, y + 16, gw, 8);
        ctx.fillStyle = color;
        ctx.fillRect(gx, y + 16, Math.max(value > 0 ? 1.5 : 0, (gw * Math.min(value, P_MAX)) / P_MAX), 8);
      };
      gauge(0, s.pe, STAGE.hot, 'gas leaving the bell (model)');
      gauge(1, pa, STAGE.ox, 'air outside');

      // The engine, to one scale for all four (the largest is Merlin Vacuum).
      const areaTop = scene.y + 46;
      const areaBottom = gaugeTop - 10;
      const cy = (areaTop + areaBottom) / 2;
      const scale = Math.min((areaBottom - areaTop - 6) / (2 * maxRadius), (scene.w * 0.68) / maxLength);
      const g = GEOMETRY.get(focus.id)!;
      const shape: EngineShape = {
        x: scene.x + pad + 4,
        y: cy,
        chamberLength: g.chamberLength * scale,
        chamberRadius: g.chamberRadius * scale,
        throatRadius: g.rt * scale,
        nozzleLength: g.nozzle * scale,
        exitRadius: g.re * scale,
      };
      const { exit } = engineStations(shape);

      // Where the flow leaves the wall (separated, or marginal): Summerfield's 0.4.
      let sepX = exit;
      if (s.flow === 'separated' || s.flow === 'marginal') {
        const ratio = areaRatio(machFromPressureRatio(clamp((0.4 * pa) / s.pc, 1e-6, 0.5), focus.model.gamma), focus.model.gamma);
        const rSep = g.rt * Math.sqrt(Math.max(1, ratio)) * scale;
        for (let x = engineStations(shape).throat; x <= exit; x += 0.5) {
          if (engineRadius(shape, x) >= rSep) {
            sepX = x;
            break;
          }
        }
      }
      const jetR = engineRadius(shape, sepX);

      // Plume.
      const right = scene.x + scene.w - 4;
      const ratio = s.peOverPa;
      const plumeR = (x: number): number => {
        const d = (x - sepX) / Math.max(20, right - sepX);
        if (!Number.isFinite(ratio)) return jetR + (x - sepX) * 0.9;
        if (ratio > 1.05) return jetR * (1 + d * clamp(Math.log10(ratio) * 1.2, 0.08, 2.4));
        if (ratio >= 0.95) return jetR * (1 + d * 0.05);
        const neck = 0.45 + 0.5 * clamp(ratio, 0, 1);
        return jetR * (1 - (1 - neck) * Math.sin(Math.min(Math.PI / 2, d * 4.5)));
      };
      const gradient = ctx.createLinearGradient(sepX, 0, right, 0);
      gradient.addColorStop(0, alpha(STAGE.hot, 0.7));
      gradient.addColorStop(1, alpha(STAGE.hot, 0));
      ctx.save();
      ctx.beginPath();
      ctx.rect(scene.x, areaTop - 6, scene.w, areaBottom - areaTop + 12);
      ctx.clip();
      ctx.fillStyle = gradient;
      ctx.beginPath();
      for (let x = sepX; x <= right; x += 2) ctx.lineTo(x, cy - plumeR(x));
      for (let x = right; x >= sepX; x -= 2) ctx.lineTo(x, cy + plumeR(x));
      ctx.closePath();
      ctx.fill();
      // Shock diamonds in an over-expanded jet.
      if (Number.isFinite(ratio) && ratio < 0.95) {
        ctx.strokeStyle = alpha(STAGE.hot, 0.85);
        ctx.lineWidth = 1.2;
        const step = clamp(jetR * 1.5, 14, Math.max(14, (right - sepX) / 4.2));
        for (let x0 = sepX + step * 0.35, i = 0; x0 + step < right && i < 4; x0 += step, i++) {
          const r = plumeR(x0 + step / 2) * 0.75;
          ctx.globalAlpha = 1 - i * 0.22;
          ctx.beginPath();
          ctx.moveTo(x0, cy);
          ctx.lineTo(x0 + step / 2, cy - r);
          ctx.lineTo(x0 + step, cy);
          ctx.lineTo(x0 + step / 2, cy + r);
          ctx.closePath();
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
      ctx.restore();

      // Gas inside the engine; beyond a separation point only a core jet, with air
      // pulled back into the bell around it.
      ctx.save();
      engineOutline(ctx, shape);
      ctx.clip();
      ctx.fillStyle = alpha(STAGE.hot, 0.32);
      ctx.fillRect(shape.x - 2, cy - shape.exitRadius - 2, sepX - shape.x + 2, 2 * shape.exitRadius + 4);
      if (sepX < exit) {
        ctx.fillStyle = alpha(STAGE.ox, 0.18);
        ctx.fillRect(sepX, cy - shape.exitRadius - 2, exit - sepX + 2, 2 * shape.exitRadius + 4);
        ctx.fillStyle = alpha(STAGE.hot, 0.45);
        ctx.fillRect(sepX, cy - jetR, exit - sepX + 2, 2 * jetR);
      }
      ctx.restore();
      drawEngine(ctx, shape, { wall: Math.max(1.5, Math.min(3, shape.throatRadius / 3)) });
      if (sepX < exit) {
        const color = s.flow === 'separated' ? STAGE.bad : alpha(STAGE.bad, 0.8);
        ctx.fillStyle = color;
        for (const sign of [-1, 1]) {
          ctx.beginPath();
          ctx.arc(sepX, cy + sign * engineRadius(shape, sepX), 3, 0, Math.PI * 2);
          ctx.fill();
        }
        const tagY = cy - shape.exitRadius - 8;
        label(ctx, s.flow === 'separated' ? 'flow leaves the wall here' : 'may leave the wall here', Math.min(sepX, right - 150), Math.max(areaTop + 6, tagY), { size: 11, color });
      }

      // Scale bar: one metre.
      const barY = areaBottom - 2;
      const barX = scene.x + scene.w - pad - scale;
      ctx.strokeStyle = STAGE.soft;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(barX, barY - 4);
      ctx.lineTo(barX, barY);
      ctx.lineTo(barX + scale, barY);
      ctx.lineTo(barX + scale, barY - 4);
      ctx.stroke();
      label(ctx, '1 m', barX + scale / 2, barY - 6, { size: 11, color: STAGE.soft, align: 'center' });
      label(ctx, 'model shapes, one scale', scene.x + pad, barY, { size: 11, color: STAGE.soft });

      // Thrust arrow, length by the share of vacuum thrust kept.
      if (s.flow !== 'separated') {
        const share = shareOfVacuumThrust(focus.model, throttle, pa);
        const len = 18 + 60 * clamp((share - 0.7) / 0.3, 0, 1);
        // Top right, clear of the engine and its labels; it points the way the engine is pushed.
        const ax = scene.x + scene.w - pad - 46;
        const ay = scene.y + 16;
        arrow(ctx, ax, ay, ax - len, ay, STAGE.ok, 2.5);
        label(ctx, 'thrust', ax + 6, ay + 4, { size: 11, color: STAGE.ok });
      }

      // The graph.
      const rect = narrow ? { x: 4, y: scene.h + 6, w: w - 10, h: h - scene.h - 10 } : { x: scene.w + 6, y: 12, w: w - scene.w - 18, h: h - 24 };
      ctx.strokeStyle = STAGE.line;
      ctx.beginPath();
      if (narrow) {
        ctx.moveTo(0, scene.h + 0.5);
        ctx.lineTo(w, scene.h + 0.5);
      } else {
        ctx.moveTo(scene.w + 0.5, 0);
        ctx.lineTo(scene.w + 0.5, h);
      }
      ctx.stroke();

      const plotOptions = {
        xLabel: 'altitude (km)',
        yLabel: 'thrust, % of the engine’s own vacuum thrust',
        xRange: [0, KM_MAX] as [number, number],
        yRange: [70, 100] as [number, number],
        compact: narrow,
      };
      const series: Series[] = [];
      const tags: { text: string; x: number; y: number; color: string }[] = [];
      const scales = plotScales(rect, plotOptions);
      let focusSeparatedBelow = 0;
      for (const item of MODEL_ENGINES) {
        const isFocus = item.id === focus.id;
        const c = curve(item, isFocus ? throttle : 1);
        if (isFocus) focusSeparatedBelow = c.separatedBelow;
        if (!c.points.length) continue;
        series.push({ points: c.points, color: isFocus ? STAGE.ok : alpha(STAGE.soft, 0.85), width: isFocus ? 2.6 : 1.4, dashed: !isFocus });
        const [x0, y0] = c.points[0];
        if (y0 >= 70) tags.push({ text: item.name, x: scales.x(x0) + 5, y: scales.y(y0) - 5, color: isFocus ? STAGE.ok : STAGE.soft });
      }
      // Draw the focused curve last so it sits on top.
      series.sort((a, b) => (a.color === STAGE.ok ? 1 : 0) - (b.color === STAGE.ok ? 1 : 0));
      if (focusSeparatedBelow > 0) {
        const x0 = scales.inner.x;
        const x1 = scales.x(Math.min(KM_MAX, focusSeparatedBelow));
        ctx.fillStyle = alpha(STAGE.bad, 0.12);
        ctx.fillRect(x0, scales.inner.y, x1 - x0, scales.inner.h);
        if (x1 - x0 > 60) label(ctx, 'flow separated', (x0 + x1) / 2, scales.inner.y + scales.inner.h - 8, { size: 11, color: STAGE.bad, align: 'center' });
      }
      drawPlot(ctx, rect, {
        ...plotOptions,
        series,
        marker: { x: altitude / 1000, color: STAGE.ink, dots: true },
        hLines: [{ y: 100, color: STAGE.soft }],
        yTick: (v) => `${v}%`,
      });
      // Curve names at their low ends, pushed apart so they never overlap.
      tags.sort((a, b) => a.y - b.y);
      for (let i = 1; i < tags.length; i++) if (tags[i].y - tags[i - 1].y < 16) tags[i].y = tags[i - 1].y + 16;
      // A patch of background behind each name keeps it readable over the curves it crosses.
      for (const tag of tags) label(ctx, tag.text, tag.x + 2, Math.min(tag.y, scales.inner.y + scales.inner.h - 4), { size: 11, color: tag.color, backed: true });
    },
  });
  show();
}

// ------------------------------------------------------- figures in the running text
{
  const set = (name: string, text: string) => {
    for (const element of document.querySelectorAll<HTMLElement>(`[data-fact="${name}"]`)) element.textContent = text;
  };
  const rs25 = modelEngine('rs25');
  const f1 = modelEngine('f1');
  const mvac = modelEngine('mvac');
  // From the builders' two published thrusts: no model involved.
  set('gain-f1', `${fixed(100 * publishedGain('f1'), 1)}%`);
  set('gain-rs25', `${fixed(100 * publishedGain('rs25'), 1)}%`);
  set('share-f1', `${fixed(100 / (1 + publishedGain('f1')), 0)}%`);
  set('share-rs25', `${fixed(100 / (1 + publishedGain('rs25')), 0)}%`);
  // Model outputs.
  set('pe-f1', `${fixed(engineState(f1.model, 1, 0).pe / 1000, 0)} kPa`);
  set('pe-rs25', `${fixed(engineState(rs25.model, 1, 0).pe / 1000, 0)} kPa`);
  set('mvac-pe', `${fixed(engineState(mvac.model, 1, 0).pe / 1000, 1)} kPa`);
  set('rs25-exit', `${fixed(2 * Math.sqrt(exitArea(rs25.model) / Math.PI), 2)} m`);
  set('f1-exit', `${fixed(2 * Math.sqrt(exitArea(f1.model) / Math.PI), 2)} m`);
  const merlinThrust = engine('merlin1d').thrust[0].value!;
  if (shown(THROTTLE.merlin1dMin) && THROTTLE.merlin1dMin.value) set('merlin-min', `${fixed((100 * THROTTLE.merlin1dMin.value) / merlinThrust, 0)}%`);
  const f9 = VEHICLES.falcon9;
  const sh = VEHICLES.superHeavyV3;
  const rated = 33 * (engine('raptor3').thrust[0].value ?? NaN);
  set('f9-thrust', `${fixed(f9.liftoffThrust.value! / 1e6, 2)} MN`);
  set('sh-thrust', `${fixed(rated / 1e6, 1)} MN`);
  set('f9-area', `${fixed(thrustPerBaseArea(f9.liftoffThrust.value!, f9.diameter.value!) / 1e6, 2)} MN`);
  set('sh-area', `${fixed(thrustPerBaseArea(rated, sh.diameter.value!) / 1e6, 2)} MN`);
  set('sh-thrust-230', `${fixed((33 * RAPTOR3_RELIABLE.value!) / 1e6, 1)} MN`);
  set('faa-per-engine', `${fixed(VEHICLES.superHeavyUpgraded.thrust.value! / VEHICLES.superHeavyUpgraded.engines.value! / tonnesForce(1), 0)} tonnes-force`);
}
