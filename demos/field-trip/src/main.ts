import './style.css';
import { startDiagram } from './diagram.ts';
import { Input, type Action } from './input.ts';
import { look, probes, setMode, step, type Mode, type Player } from './player.ts';
import { Renderer, type FrameParams } from './renderer.ts';
import { Resolution } from './resolution.ts';
import { SpeedTest, gpuName } from './speedtest.ts';
import { clockText, skyState } from './sky.ts';
import { usage } from './usage.ts';
import { CEILING } from './world.ts';
import { cityTables, generateCity } from './citygen.ts';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const canvas = $<HTMLCanvasElement>('view');
const intro = $('intro');
const startButton = $<HTMLButtonElement>('start');
const startNote = $('start-note');
const fatal = $('fatal');
const toast = $('toast');
const legend = $('legend');
const lockHint = $('lock-hint');
const clock = $('clock');
const slider = $<HTMLInputElement>('time-slider');
const playButton = $<HTMLButtonElement>('time-play');
const skyIcon = $('sky-icon');
const stats = $('stats');
const keys = $('keys');
const viewSelect = $<HTMLSelectElement>('view-select');
const qualitySelect = $<HTMLSelectElement>('quality-select');
const touchUi = $('touch');
const fade = $('fade');

const params = new URLSearchParams(location.search);
const numberParam = (name: string, fallback: number) => {
  const v = Number(params.get(name));
  return params.has(name) && Number.isFinite(v) ? v : fallback;
};
const isTouch = window.matchMedia('(pointer: coarse)').matches;

const VIEWS = ['picture', 'steps', 'normals', 'distance'] as const;
const QUALITIES = ['low', 'medium', 'high'] as const;
/** A full day passes in this many seconds. */
const DAY_SECONDS = 600;

function fail(title: string, text: string, reason: 'no-webgl2' | 'shader' | 'context-lost', detail?: string): void {
  $('fatal').querySelector('h1')!.textContent = title;
  $('fatal-text').textContent = text;
  if (detail) {
    const pre = document.createElement('pre');
    pre.textContent = detail;
    $('fatal-text').after(pre);
  }
  fatal.hidden = false;
  intro.hidden = true;
  usage.failed(reason);
}

// The city's street plan, grown here once (a few hundred milliseconds).
const cityPlan = generateCity();
const cityStart = cityPlan.spawn;

let renderer: Renderer;
try {
  renderer = new Renderer(canvas);
  renderer.setCity(cityTables(cityPlan));
} catch {
  fail(
    'Field Trip needs WebGL 2',
    'This world is computed on the graphics card, and this browser did not give the page one to work with. A recent Chrome, Edge, Firefox or Safari on a computer or phone from the last few years should work.',
    'no-webgl2',
  );
  throw new Error('no WebGL2');
}

// ---------------------------------------------------------------- state

// Start on the pavement by the waterfront park at golden hour: the skyline and the mountains ahead.
const startPos = (params.get('pos') ?? '').split(',').map(Number);
const player: Player = {
  pos: startPos.length === 3 && startPos.every(Number.isFinite) ? [startPos[0], startPos[1], startPos[2]] : cityStart.pos,
  vel: [0, 0, 0],
  yaw: (numberParam('yaw', cityStart.yaw) * Math.PI) / 180,
  pitch: (numberParam('pitch', 9) * Math.PI) / 180,
  mode: params.get('mode') === 'fly' ? 'fly' : 'walk',
  onGround: false,
};

let tod = numberParam('tod', 17.0);
let clockRunning = !params.has('tod');
let worldTime = 60;
let inIntro = params.get('intro') !== '0';
let started = false;
let view = Math.min(3, Math.max(0, Math.round(numberParam('view', 0))));
let quality = Math.min(2, Math.max(0, Math.round(numberParam('quality', isTouch ? 0 : 1))));
let exposure = 1;
let locked = false;
let sliderHeld = false;
const loadStart = performance.now();
const resolution = new Resolution(0.85);
// Set once the visitor picks a quality: from then on it is theirs, never changed for them.
let qualityPicked = false;
if (params.has('scale')) resolution.fix(numberParam('scale', 1));

// ---------------------------------------------------------------- small UI helpers

let toastTimer = 0;
function showToast(text: string, seconds = 3.5): void {
  toast.textContent = text;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => (toast.hidden = true), seconds * 1000);
}

function updateModeButtons(): void {
  $('mode-walk').setAttribute('aria-pressed', String(player.mode === 'walk'));
  $('mode-fly').setAttribute('aria-pressed', String(player.mode === 'fly'));
}

function changeMode(mode: Mode, how: 'key' | 'button'): void {
  if (player.mode === mode) return;
  setMode(player, mode);
  updateModeButtons();
  if (!renderer.canQuery && mode === 'walk') {
    showToast('Walking needs a feature this graphics card lacks, so you keep flying.');
    setMode(player, 'fly');
    updateModeButtons();
    return;
  }
  showToast(
    mode === 'fly'
      ? isTouch
        ? 'Flying. The arrows climb and descend.'
        : 'Flying. Space climbs, Q descends, Shift goes faster.'
      : 'Walking. You drop to whatever is below you.',
  );
  usage.modeChanged(mode, how);
}

const LEGENDS = [
  '',
  `<b>Ray steps.</b> How many times each pixel had to ask “how far is the nearest surface?” before it touched something. Open sky and flat ground are cheap; edges, treetops and rays that skim a surface are expensive.
   <div class="ramp" style="background:linear-gradient(90deg,#0a1433,#1ab3e6 33%,#ffd94d 100%)"></div>
   <div class="ends"><span>a few</span><span>a hundred or more</span></div>`,
  `<b>Surface directions.</b> The colour shows which way each surface faces: reddish towards east, green upwards, bluish towards north. It is the slope of the distance function, and it decides how light falls on the surface.`,
  `<b>Distance.</b> How far each ray travelled before it hit something.
   <div class="ramp" style="background:linear-gradient(90deg,#000,#e6f2ff)"></div>
   <div class="ends"><span>near</span><span>far</span></div>`,
];

function changeView(next: number, how: 'key' | 'button' | 'auto'): void {
  view = next;
  viewSelect.value = String(view);
  legend.innerHTML = LEGENDS[view];
  legend.hidden = view === 0;
  if (how !== 'auto') usage.viewChanged(VIEWS[view], how);
}

/** Lowest, comfortable and highest render scale for the quality level (see resolution.ts). */
function applyResolutionRange(): void {
  // Sharpness comes first: the picture never drops far below one rendered pixel per CSS
  // pixel. Lower quality levels save time with fewer effects, not with fewer pixels.
  if (quality === 0) resolution.setRange(0.75, 0.85, 1);
  else if (quality === 1) resolution.setRange(0.85, 1, 1.5);
  else resolution.setRange(1, 1.25, 2);
}

function changeQuality(next: number, how: 'button' | 'auto'): void {
  quality = next;
  qualitySelect.value = String(quality);
  applyResolutionRange();
  usage.qualityChanged(QUALITIES[quality], how);
}

function updateLockHint(): void {
  lockHint.hidden = inIntro || locked || isTouch;
}

// ---------------------------------------------------------------- input

const input = new Input(canvas, {
  onLook: (dx, dy) => look(player, dx, dy),
  onLockChange: (isLocked) => {
    locked = isLocked;
    updateLockHint();
    keys.classList.toggle('quiet', locked);
  },
  onAction: (action: Action) => {
    if (action === 'toggle-mode') changeMode(player.mode === 'walk' ? 'fly' : 'walk', 'key');
    else if (action === 'time-back') scrub(-0.25);
    else if (action === 'time-forward') scrub(0.25);
    else if (action === 'time-pause') setClockRunning(!clockRunning);
    else if (action === 'view-next') changeView((view + 1) % 4, 'key');
    else if (action === 'help') openIntro();
    else if (action === 'speed-test') runSpeedTest();
  },
});

function scrub(hours: number): void {
  tod = (((tod + hours) % 24) + 24) % 24;
}

function setClockRunning(on: boolean): void {
  clockRunning = on;
  playButton.textContent = on ? '❚❚' : '▶';
  playButton.setAttribute('aria-label', on ? 'Pause time' : 'Let time run');
}

$('mode-walk').addEventListener('click', () => changeMode('walk', 'button'));
$('mode-fly').addEventListener('click', () => changeMode('fly', 'button'));
viewSelect.addEventListener('change', () => {
  changeView(Number(viewSelect.value), 'button');
  viewSelect.blur();
});
qualitySelect.addEventListener('change', () => {
  qualityPicked = true;
  changeQuality(Number(qualitySelect.value), 'button');
  qualitySelect.blur();
});
playButton.addEventListener('click', () => {
  setClockRunning(!clockRunning);
  playButton.blur();
});
slider.addEventListener('pointerdown', () => (sliderHeld = true));
window.addEventListener('pointerup', () => {
  if (sliderHeld) {
    sliderHeld = false;
    slider.blur();
    usage.timeScrubbed();
  }
});
slider.addEventListener('input', () => {
  tod = Number(slider.value) % 24;
});
$('help').addEventListener('click', () => openIntro());

// ---------------------------------------------------------------- intro

function openIntro(): void {
  if (inIntro) return;
  inIntro = true;
  input.enabled = false;
  document.exitPointerLock?.();
  document.body.classList.add('in-intro');
  intro.hidden = false;
  $('intro-close').hidden = false;
  startButton.textContent = 'Back to the world';
  startNote.textContent = '';
  startButton.focus();
  usage.introReopened();
}

function closeIntro(fromClick: boolean): void {
  if (!inIntro || startButton.disabled) return;
  const first = !started;
  const go = () => {
    inIntro = false;
    started = true;
    input.enabled = true;
    document.body.classList.remove('in-intro');
    intro.hidden = true;
    touchUi.hidden = !isTouch;
    updateLockHint();
    canvas.focus();
    fade.classList.remove('on');
  };
  if (first) {
    usage.exploringStarted((performance.now() - loadStart) / 1000, isTouch);
    // The title screen flies a camera around the city; cut to the player through black.
    fade.classList.add('on');
    intro.hidden = true;
    if (fromClick && !isTouch) input.lock();
    window.setTimeout(go, 450);
  } else {
    go();
    if (fromClick && !isTouch) input.lock();
  }
}

startButton.addEventListener('click', () => closeIntro(true));
$('intro-close').addEventListener('click', () => closeIntro(true));
intro.addEventListener('click', (e) => {
  if (e.target === intro && started) closeIntro(true);
});
window.addEventListener('keydown', (e) => {
  if (!inIntro) return;
  if (e.key === 'Escape' && started) closeIntro(false);
});
startDiagram($<HTMLCanvasElement>('diagram'), () => inIntro && !intro.hidden);

document.body.classList.toggle('in-intro', inIntro);
intro.hidden = !inIntro;
canvas.tabIndex = 0;
changeView(view, 'auto');
qualitySelect.value = String(quality);
applyResolutionRange();
updateModeButtons();
setClockRunning(clockRunning);

// ---------------------------------------------------------------- frame loop

function frameParams(): FrameParams {
  const sky = skyState(tod);
  sky.exposure = exposure;
  let camera = { pos: player.pos, yaw: player.yaw, pitch: player.pitch, fov: (62 * Math.PI) / 180 };
  if (inIntro && !started) {
    // Title screen: a slow circle around the city.
    const a = worldTime * 0.022 + 3.6;
    const r = 1250;
    const pos: [number, number, number] = [Math.sin(a) * r, 210 + 40 * Math.sin(worldTime * 0.05), -Math.cos(a) * r * 0.9 - 60];
    camera = { pos, yaw: Math.atan2(-pos[0], 60 - pos[2]), pitch: -0.075, fov: (58 * Math.PI) / 180 };
  }
  return { camera, sky, time: worldTime, quality, debug: view, cloudCover: numberParam('cloud', 0.5), haze: numberParam('haze', 1), accumulate: params.get('taa') !== '0' };
}

// The speed test (T, or a click on the readout): see speedtest.ts.
const speedTest = new SpeedTest(gpuName(renderer.gl), (results) => {
  usage.speedTestFinished(results[0].ms, results[1].ms);
});
const SPEED_TEST_SCALE = 0.6;
function runSpeedTest(): void {
  if (inIntro || speedTest.active) return;
  speedTest.start();
}
stats.addEventListener('click', runSpeedTest);
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !speedTest.active) speedTest.close();
});
stats.title = 'Run a speed test';

let last = performance.now();
let lastClock = '';
let statsTimer = 0;
let slowSeconds = 0;
let workMs = 0;

function frame(now: number): void {
  const dtMs = now - last;
  last = now;
  const dt = Math.min(0.1, dtMs / 1000);
  worldTime += dt;
  if (clockRunning && !sliderHeld) {
    // On the title screen the afternoon lingers.
    tod = (tod + (dt * 24) / DAY_SECONDS * (inIntro && !started ? 0.3 : 1)) % 24;
  }

  const cssW = window.innerWidth;
  const cssH = window.innerHeight;
  const outScale = Math.min(window.devicePixelRatio || 1, 2, 2560 / cssW);
  renderer.setOutputSize(Math.round(cssW * outScale), Math.round(cssH * outScale));
  const testing = speedTest.active;
  if (!testing) resolution.frame(dtMs, workMs);
  const scale = Math.min(testing ? SPEED_TEST_SCALE : resolution.scale, outScale);
  renderer.setSceneSize(cssW * scale, cssH * scale);

  const workStart = performance.now();
  const f = frameParams();
  const target = skyState(tod).exposure;
  exposure += (target - exposure) * (1 - Math.exp(-dt * 2.5));
  f.sky.exposure = exposure;
  if (testing) speedTest.apply(f, renderer.sceneSize);

  if (!inIntro && !testing) {
    const [body, head] = probes(player);
    const around = renderer.query(f, body, head);
    step(player, input.controls(), around, dt, { ceiling: CEILING });
    f.camera.pos = player.pos;
  }
  renderer.render(f);
  renderer.sync();
  workMs = performance.now() - workStart;
  if (testing) speedTest.record(workMs);

  // The clock and the slider follow the sun.
  const text = clockText(tod);
  if (text !== lastClock) {
    lastClock = text;
    clock.textContent = text;
    skyIcon.textContent = f.sky.sunDir[1] > -0.02 ? '☀' : '☾';
  }
  if (!sliderHeld) slider.value = tod.toFixed(2);

  statsTimer += dtMs;
  if (statsTimer > 500) {
    statsTimer = 0;
    const [w, h] = renderer.sceneSize;
    // The line break only shows on touch screens, where the readout is narrow.
    stats.textContent = `${Math.round(resolution.fps)} fps · ${Math.round(resolution.workMs)} ms\n${w}×${h}`;
    // If even the smallest picture cannot hold 30 frames per second, drop a quality level, once per level.
    slowSeconds = resolution.atFloor && resolution.target === 30 ? slowSeconds + 0.5 : 0;
    // Only while the visitor has not chosen a quality themselves.
    if (slowSeconds >= 4 && quality > 0 && !inIntro && !qualityPicked) {
      slowSeconds = 0;
      changeQuality(quality - 1, 'auto');
      showToast(`Switched to ${QUALITIES[quality]} quality (fewer effects, same sharpness) to keep things smooth.`);
    }
  }
  requestAnimationFrame(frame);
}

canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault();
  fail('The graphics card stopped answering', 'The browser took the graphics context away from this page. Reloading usually brings it back.', 'context-lost');
});

// Debug and capture hooks (used by tools/shot.cjs).
(window as unknown as { __ft: unknown }).__ft = {
  renderer,
  player,
  async still(o: { pos: [number, number, number]; yaw: number; pitch: number; tod: number; width: number; height: number; agl?: number; time?: number; quality?: number; debug?: number; fov?: number; cloud?: number; haze?: number; tiles?: number; frames?: number; sceneScale?: number; step?: { pos?: [number, number, number]; yaw?: number; pitch?: number; time?: number } }): Promise<string> {
    await renderer.ready();
    renderer.setOutputSize(o.width, o.height);
    const sceneScale = o.sceneScale ?? 1;
    renderer.setSceneSize(o.width * sceneScale, o.height * sceneScale);
    const sky = skyState(o.tod, o.haze ?? 1);
    if (o.agl !== undefined) {
      // Place the camera a given height above whatever is below it.
      const probe: [number, number, number] = [o.pos[0], 3000, o.pos[2]];
      const q = renderer.query({ camera: { pos: probe, yaw: 0, pitch: 0, fov: 1 }, sky, time: o.time ?? 100, quality: 2, debug: 0, cloudCover: 0, haze: 1 }, probe, probe);
      if (q) o.pos = [o.pos[0], Math.max(q.ground, 0) + o.agl, o.pos[2]];
    }
    // Several frames of the same view, each with the rays shifted within the pixel, add up to a smooth still.
    renderer.resetHistory();
    for (let i = 0; i < (o.frames ?? 1); i++) {
      // For testing motion: the camera and the clock advance by "step" every frame.
      const k = o.step ? i : 0;
      const st = o.step ?? {};
      const pos: [number, number, number] = [o.pos[0] + k * (st.pos?.[0] ?? 0), o.pos[1] + k * (st.pos?.[1] ?? 0), o.pos[2] + k * (st.pos?.[2] ?? 0)];
      renderer.render({
        camera: { pos, yaw: ((o.yaw + k * (st.yaw ?? 0)) * Math.PI) / 180, pitch: ((o.pitch + k * (st.pitch ?? 0)) * Math.PI) / 180, fov: ((o.fov ?? 62) * Math.PI) / 180 },
        sky,
        time: (o.time ?? 100) + k * (st.time ?? 0),
        quality: o.quality ?? 2,
        debug: o.debug ?? 0,
        cloudCover: o.cloud ?? 0.5,
        haze: o.haze ?? 1,
        tiles: o.tiles ?? Math.ceil(o.height / 8),
        accumulate: (o.frames ?? 1) > 1,
      });
    }
    renderer.gl.finish();
    return canvas.toDataURL('image/png');
  },
};

renderer
  .ready()
  .then(() => {
    startButton.disabled = false;
    startButton.textContent = 'Start exploring';
    startNote.textContent = isTouch ? 'Best in landscape.' : 'Click, then use W A S D and the mouse.';
    if (!renderer.canQuery) setMode(player, 'fly');
    updateModeButtons();
    if (!inIntro) {
      started = true;
      input.enabled = true;
      touchUi.hidden = !isTouch;
      updateLockHint();
    }
    if (!params.has('still')) requestAnimationFrame(frame);
  })
  .catch((error: unknown) => {
    fail('The world failed to build', 'The graphics driver rejected the program that draws this world. Another browser, or updated graphics drivers, may help.', 'shader', String(error instanceof Error ? error.message : error).slice(0, 4000));
  });
