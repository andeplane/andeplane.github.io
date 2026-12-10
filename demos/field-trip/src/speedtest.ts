// A speed test that runs on the visitor's own graphics card: the same view is drawn
// with one feature after another switched off, and the time the card needs for each
// is listed. It shows at a glance what a given machine finds expensive (press P).

import { OFF, type FrameParams } from './renderer.ts';

interface Case {
  name: string;
  apply: (f: FrameParams) => void;
}

const CASES: Case[] = [
  { name: 'Everything on', apply: () => {} },
  { name: 'Ray march only, no shading', apply: (f) => (f.debug = 3) },
  { name: 'No cars', apply: (f) => (f.off = OFF.cars) },
  { name: 'No people', apply: (f) => (f.off = OFF.people) },
  { name: 'No street lamps', apply: (f) => (f.off = OFF.lamps) },
  { name: 'No trees', apply: (f) => (f.off = OFF.trees) },
  { name: 'No shadows', apply: (f) => (f.off = OFF.shadows) },
  { name: 'No ambient occlusion', apply: (f) => (f.off = OFF.occlusion) },
  { name: 'No water reflections', apply: (f) => (f.off = OFF.reflections) },
  { name: 'No rooms in windows', apply: (f) => (f.off = OFF.rooms) },
  { name: 'No road markings', apply: (f) => (f.off = OFF.markings) },
  { name: 'No lamp light', apply: (f) => (f.off = OFF.lampLight) },
  { name: 'No buildings, cars or lamps', apply: (f) => (f.off = OFF.city) },
  { name: 'No temporal upsampling', apply: (f) => (f.accumulate = false) },
  { name: 'Quality Low', apply: (f) => (f.quality = 0) },
  { name: 'Quality High', apply: (f) => (f.quality = 2) },
];

const WARM = 6;
const MEASURE = 14;

export class SpeedTest {
  active = false;
  private index = 0;
  private frame = 0;
  private times: number[] = [];
  private results: { name: string; ms: number }[] = [];
  private camera: FrameParams['camera'] | null = null;
  private time = 0;
  private size = '';
  private readonly panel: HTMLDivElement;
  private readonly gpu: string;
  private readonly onDone: (results: { name: string; ms: number }[]) => void;

  constructor(gpu: string, onDone: (results: { name: string; ms: number }[]) => void) {
    this.gpu = gpu;
    this.onDone = onDone;
    this.panel = document.createElement('div');
    this.panel.id = 'speedtest';
    this.panel.setAttribute('role', 'dialog');
    this.panel.setAttribute('aria-label', 'Speed test');
    this.panel.hidden = true;
    document.body.append(this.panel);
  }

  start(): void {
    this.active = true;
    this.index = 0;
    this.frame = 0;
    this.times = [];
    this.results = [];
    this.camera = null;
    this.panel.hidden = false;
    this.panel.innerHTML = '<b>Speed test</b><p>Drawing the same view with one feature after another switched off. Keep still for about twenty seconds.</p><p id="st-progress"></p>';
  }

  close(): void {
    this.active = false;
    this.panel.hidden = true;
  }

  /** Change this frame's parameters for the case being measured. */
  apply(f: FrameParams, sceneSize: [number, number]): void {
    if (!this.camera) {
      this.camera = { ...f.camera, pos: [...f.camera.pos] as [number, number, number] };
      this.time = f.time;
    }
    f.camera = this.camera;
    f.time = this.time;
    f.off = 0;
    CASES[this.index].apply(f);
    this.size = `${sceneSize[0]}×${sceneSize[1]}`;
    const p = this.panel.querySelector('#st-progress');
    if (p) p.textContent = `${this.index + 1} of ${CASES.length}: ${CASES[this.index].name}`;
  }

  /** The time the card needed for this frame. */
  record(ms: number): void {
    this.frame++;
    if (this.frame <= WARM) return;
    this.times.push(ms);
    if (this.times.length < MEASURE) return;
    const sorted = [...this.times].sort((a, b) => a - b);
    this.results.push({ name: CASES[this.index].name, ms: sorted[Math.floor(sorted.length / 2)] });
    this.times = [];
    this.frame = 0;
    this.index++;
    if (this.index >= CASES.length) this.finish();
  }

  private finish(): void {
    this.active = false;
    const all = this.results[0].ms;
    const rows = this.results
      .map((r, i) => {
        const diff = i === 0 ? '' : `${r.ms - all >= 0 ? '+' : '−'}${Math.abs(r.ms - all).toFixed(1)}`;
        return `<tr><td>${r.name}</td><td>${r.ms.toFixed(1)} ms</td><td>${diff}</td></tr>`;
      })
      .join('');
    this.panel.innerHTML = `<b>Speed test</b>
      <p>${this.gpu} · ${this.size} pixels</p>
      <table>${rows}</table>
      <p class="st-note">A screenshot of this table shows exactly where this machine spends its time.</p>
      <button type="button" id="st-close">Close</button>`;
    this.panel.querySelector('#st-close')!.addEventListener('click', () => this.close());
    this.onDone(this.results);
  }
}

/** The graphics card's name, where the browser tells it. */
export function gpuName(gl: WebGL2RenderingContext): string {
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const name = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : String(gl.getParameter(gl.RENDERER));
  return name.replace(/</g, '&lt;').slice(0, 80);
}
