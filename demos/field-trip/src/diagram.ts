// The explanation in the intro: a ray finding a surface by sphere tracing, in 2D.
// Each circle is one answer to "how far is the nearest surface?".

interface Pt {
  x: number;
  y: number;
}

// The little scene, in a 640 x 250 space: ground with a hill, a tower, a tree.
const GROUND = 214;
function sceneDistance(p: Pt): number {
  const ground = GROUND - p.y;
  const hill = Math.hypot(p.x - 300, p.y - 300) - 118;
  const bx = Math.abs(p.x - 455) - 30;
  const by = Math.abs(p.y - 150) - 64;
  const tower = Math.hypot(Math.max(bx, 0), Math.max(by, 0)) + Math.min(Math.max(bx, by), 0);
  const crown = Math.hypot(p.x - 575, p.y - 150) - 30;
  const tx = Math.abs(p.x - 575) - 4;
  const ty = Math.abs(p.y - 195) - 20;
  const trunk = Math.hypot(Math.max(tx, 0), Math.max(ty, 0)) + Math.min(Math.max(tx, ty), 0);
  return Math.min(ground, hill, tower, crown, trunk);
}

const EYE: Pt = { x: 46, y: 78 };
// Where the rays aim, chosen to show a near hit, a far hit and a graze.
const TARGETS: Pt[] = [
  { x: 455, y: 120 },
  { x: 300, y: 185 },
  { x: 575, y: 140 },
  { x: 180, y: 214 },
  { x: 640, y: 60 },
];

interface Trace {
  dir: Pt;
  steps: { p: Pt; d: number }[];
  hit: boolean;
}

function trace(target: Pt): Trace {
  const len = Math.hypot(target.x - EYE.x, target.y - EYE.y);
  const dir = { x: (target.x - EYE.x) / len, y: (target.y - EYE.y) / len };
  const steps: Trace['steps'] = [];
  let t = 0;
  let hit = false;
  for (let i = 0; i < 24; i++) {
    const p = { x: EYE.x + dir.x * t, y: EYE.y + dir.y * t };
    const d = sceneDistance(p);
    steps.push({ p, d });
    if (d < 1.2) {
      hit = true;
      break;
    }
    t += d;
    if (p.x > 660 || p.y < -20) break;
  }
  return { dir, steps, hit };
}

export function startDiagram(canvas: HTMLCanvasElement, isVisible: () => boolean): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const traces = TARGETS.map(trace);
  const STEP_TIME = 0.5;
  const HOLD = 1.8;
  const FADE = 0.7;
  const durations = traces.map((tr) => tr.steps.length * STEP_TIME + HOLD + FADE);
  const total = durations.reduce((a, b) => a + b, 0);
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const start = performance.now();

  const draw = (now: number) => {
    if (!isVisible()) {
      setTimeout(() => requestAnimationFrame(draw), 400);
      return;
    }
    const cssW = canvas.clientWidth || 640;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(cssW * dpr);
    const h = Math.round((cssW * 250 * dpr) / 640);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const s = w / 640;
    const font = Math.max(11 * dpr, 13 * s);
    ctx.setTransform(s, 0, 0, s, 0, 0);
    ctx.clearRect(0, 0, 640, 250);

    // Sky and scene.
    const sky = ctx.createLinearGradient(0, 0, 0, GROUND);
    sky.addColorStop(0, '#0b1524');
    sky.addColorStop(1, '#3a2b3d');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 640, 250);
    ctx.fillStyle = '#18222e';
    ctx.beginPath();
    ctx.arc(300, 300, 118, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(425, 86, 60, 128);
    ctx.fillRect(571, 175, 8, 40);
    ctx.beginPath();
    ctx.arc(575, 150, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(0, GROUND, 640, 250 - GROUND);
    ctx.strokeStyle = '#5c7186';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, GROUND);
    ctx.lineTo(640, GROUND);
    ctx.stroke();

    // Which ray, and how far along its story.
    // The first animation frame can carry a timestamp from just before 'start'.
    let time = reduced ? durations[0] - FADE - 0.1 : (Math.max(0, now - start) / 1000) % total;
    let index = 0;
    while (time > durations[index]) {
      time -= durations[index];
      index++;
    }
    const tr = traces[index];
    const shown = Math.min(tr.steps.length, time / STEP_TIME);
    const whole = Math.floor(shown);
    const tail = durations[index] - time;
    const alpha = Math.min(1, tail / FADE);
    const last = tr.steps[Math.min(whole, tr.steps.length - 1)];

    ctx.globalAlpha = alpha;
    // The ray so far.
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(EYE.x, EYE.y);
    ctx.lineTo(last.p.x, last.p.y);
    ctx.stroke();
    ctx.setLineDash([]);
    for (let i = 0; i < tr.steps.length && i <= whole; i++) {
      const step = tr.steps[i];
      // The newest circle grows in; older ones stay.
      const grow = i === whole ? Math.min(1, (shown - whole) * 1.6) : 1;
      const ease = 1 - (1 - grow) * (1 - grow);
      if (step.d > 1.2) {
        ctx.beginPath();
        ctx.arc(step.p.x, step.p.y, step.d * ease, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 197, 107, 0.07)';
        ctx.fill();
        ctx.strokeStyle = `rgba(255, 197, 107, ${0.35 + 0.5 * (i === whole ? 1 : 0.4)})`;
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(step.p.x, step.p.y, 3, 0, Math.PI * 2);
      ctx.fillStyle = '#ffc56b';
      ctx.fill();
    }
    const done = shown >= tr.steps.length;
    if (done) {
      const end = tr.steps[tr.steps.length - 1].p;
      if (tr.hit) {
        ctx.beginPath();
        ctx.arc(end.x, end.y, 7, 0, Math.PI * 2);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;

    // The eye.
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(EYE.x, EYE.y, 6, 0, Math.PI * 2);
    ctx.fill();

    // Labels, drawn at a readable size whatever the canvas is scaled to.
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.font = `600 ${font}px ui-sans-serif, system-ui, sans-serif`;
    ctx.fillStyle = '#f3f5f8';
    ctx.textBaseline = 'middle';
    ctx.fillText('your eye', (EYE.x - 30) * s, (EYE.y - 22) * s);
    ctx.fillStyle = '#ffc56b';
    const steps = Math.min(whole + 1, tr.steps.length);
    const caption = done
      ? tr.hit
        ? `Touched a surface after ${tr.steps.length} questions`
        : `Nothing out there: sky, after ${tr.steps.length} questions`
      : `Question ${steps}: nearest surface is ${Math.round(tr.steps[steps - 1].d / 4)} m away, jump that far`;
    ctx.textAlign = 'left';
    ctx.fillText(caption, 14 * s, (250 - 16) * s);
    requestAnimationFrame(draw);
  };
  requestAnimationFrame(draw);
}
