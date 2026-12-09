// Short celebrations: a Yahtzee (or Maxi Yahtzee), the upper bonus, and a big final score.
// A burst of confetti on a 2D canvas (about 1.6 s, any tap ends it), a toast,
// and a glow on the table. With reduced motion only the toast shows, still.
import { useEffect, useRef, useState } from "react";
import { bonus, isGameOver, rulesOf, totalScore, type GameState } from "../engine.ts";
import { emitGameFx, type CelebrationKind } from "./gameEvents.ts";

/** A final score at or above this is celebrated (optimal play averages 496.6 in Maxi, 254.6 in Yahtzee). */
export const BIG_SCORE = 500;
export const bigScore = (state: GameState): number => (rulesOf(state).id === "maxi" ? BIG_SCORE : 300);

interface Moment {
  id: number;
  kind: CelebrationKind;
  title: string;
  detail: string;
}

/** The box filled between two states one step apart, or -1. */
function filledBox(before: GameState, after: GameState): number {
  let changed = -1;
  for (let i = 0; i < after.scores.length; i++) {
    if (before.scores[i] === after.scores[i]) continue;
    if (before.scores[i] !== null || changed !== -1) return -1;
    changed = i;
  }
  return changed;
}

/** What to celebrate after a step from `before` to `after`, most important first. */
export function momentsOf(before: GameState, after: GameState): Omit<Moment, "id">[] {
  const box = filledBox(before, after);
  if (box < 0) return [];
  const moments: Omit<Moment, "id">[] = [];
  const rules = rulesOf(after);
  if (box === rules.jackpotIndex && (after.scores[box] ?? 0) > 0)
    moments.push({ kind: "maxiYatzy", title: `${rules.categories[box].name}!`, detail: `+${after.scores[box]}` });
  if ((after.yahtzeeBonus ?? 0) > (before.yahtzeeBonus ?? 0))
    moments.push({ kind: "maxiYatzy", title: "Yahtzee bonus!", detail: `+${after.yahtzeeBonus - before.yahtzeeBonus}` });
  if (bonus(before) === 0 && bonus(after) > 0)
    moments.push({ kind: "bonus", title: "Bonus!", detail: `+${bonus(after)}` });
  if (isGameOver(after) && totalScore(after) >= bigScore(after))
    moments.push({ kind: "bigScore", title: "Big score!", detail: `${totalScore(after)} points` });
  return moments;
}

const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export function Celebrations({ state, seed }: { state: GameState; seed: number }) {
  const previous = useRef<{ seed: number; state: GameState } | null>(null);
  const [moment, setMoment] = useState<Moment | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const counter = useRef(0);

  useEffect(() => {
    const before = previous.current;
    previous.current = { seed, state };
    if (!before || before.seed !== seed || before.state === state) return;
    const box = filledBox(before.state, state);
    if (box >= 0) emitGameFx({ type: "score", points: state.scores[box] ?? 0 });
    const found = momentsOf(before.state, state);
    if (!found.length) return;
    const top = found[0];
    setMoment({ ...top, id: ++counter.current });
    emitGameFx({ type: "celebrate", kind: top.kind });
  }, [state, seed]);

  useEffect(() => {
    if (!moment) return;
    document.body.dataset.celebrate = moment.kind;
    const still = reducedMotion();
    const stopConfetti = still || !canvas.current ? () => {} : confetti(canvas.current, moment.kind);
    const end = () => {
      stopConfetti();
      setMoment((m) => (m?.id === moment.id ? null : m));
    };
    const timer = setTimeout(end, moment.kind === "bonus" ? 1700 : 2300);
    const skip = () => end();
    // Any tap ends it early; listening does not stop the tap from doing its job.
    window.addEventListener("pointerdown", skip, { passive: true });
    window.addEventListener("keydown", skip);
    return () => {
      clearTimeout(timer);
      stopConfetti();
      window.removeEventListener("pointerdown", skip);
      window.removeEventListener("keydown", skip);
      delete document.body.dataset.celebrate;
    };
  }, [moment]);

  return (
    <>
      <canvas ref={canvas} className="confetti-canvas" aria-hidden="true" hidden={!moment} />
      {moment && (
        <div key={moment.id} className={`celebration celebration-${moment.kind}`} aria-hidden="true" data-celebration={moment.kind}>
          <strong>{moment.title}</strong>
          <span>{moment.detail}</span>
        </div>
      )}
    </>
  );
}

// ------------------------------------------------------------------ confetti

const PALETTES: Record<CelebrationKind, string[]> = {
  maxiYatzy: ["#f6d57a", "#ffeeb5", "#e0a93b", "#fffaf0", "#c8323f", "#2f8f6b"],
  bonus: ["#f6d57a", "#ffeeb5", "#e0a93b", "#fff8e1"],
  bigScore: ["#f6d57a", "#fffaf0", "#2f8f6b", "#7fd1ae", "#e0a93b", "#c8323f"],
};

interface Bit {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  spin: number;
  size: number;
  color: string;
  round: boolean;
  flip: number;
}

/** Starts a burst on `canvas`; returns a function that stops it. */
function confetti(canvas: HTMLCanvasElement, kind: CelebrationKind): () => void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return () => {};
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = innerWidth;
  const h = innerHeight;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  ctx.scale(dpr, dpr);
  const colors = PALETTES[kind];
  const bits: Bit[] = [];
  const add = (x: number, y: number, count: number, angle: number, spread: number, speed: number) => {
    for (let i = 0; i < count; i++) {
      const a = angle + (Math.random() - 0.5) * spread;
      const v = speed * (0.55 + Math.random() * 0.6);
      bits.push({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        angle: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 14,
        size: 5 + Math.random() * 6,
        color: colors[(Math.random() * colors.length) | 0],
        round: Math.random() < 0.3,
        flip: Math.random() * Math.PI * 2,
      });
    }
  };
  const scale = Math.min(1.4, Math.max(0.8, w / 500));
  if (kind === "bonus") {
    const bar = document.querySelector(".play-page:not([hidden]) .bonus-track")?.getBoundingClientRect();
    const visible = bar && bar.bottom > 0 && bar.top < h;
    const x = visible ? bar.left + bar.width / 2 : w / 2;
    const y = visible ? bar.top : h * 0.35;
    add(x, y, 70, -Math.PI / 2, Math.PI * 0.9, 620 * scale);
  } else {
    const tray = document.querySelector(".play-page .game")?.getBoundingClientRect();
    const y = tray && tray.bottom > 0 ? Math.min(h * 0.45, tray.top + tray.height * 0.55) : h * 0.3;
    add(w / 2, y, kind === "maxiYatzy" ? 150 : 90, -Math.PI / 2, Math.PI * 1.1, 760 * scale);
    if (kind === "bigScore" || kind === "maxiYatzy") {
      add(-10, h * 0.8, 45, -Math.PI / 3, 0.5, 900 * scale);
      add(w + 10, h * 0.8, 45, (-Math.PI * 2) / 3, 0.5, 900 * scale);
    }
  }
  let frame = 0;
  let last = performance.now();
  const started = last;
  const LIFE = 1.9;
  const step = (now: number) => {
    const dt = Math.min(0.033, (now - last) / 1000);
    last = now;
    const age = (now - started) / 1000;
    ctx.clearRect(0, 0, w, h);
    const fade = age > LIFE - 0.5 ? Math.max(0, (LIFE - age) / 0.5) : 1;
    for (const b of bits) {
      b.vy += 900 * dt;
      b.vx *= 1 - 1.6 * dt;
      b.vy *= 1 - 1.1 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.angle += b.spin * dt;
      b.flip += 9 * dt;
      ctx.save();
      ctx.globalAlpha = fade;
      ctx.translate(b.x, b.y);
      ctx.rotate(b.angle);
      ctx.scale(1, Math.abs(Math.cos(b.flip)) * 0.85 + 0.15);
      ctx.fillStyle = b.color;
      if (b.round) {
        ctx.beginPath();
        ctx.arc(0, 0, b.size * 0.45, 0, Math.PI * 2);
        ctx.fill();
      } else ctx.fillRect(-b.size / 2, -b.size * 0.3, b.size, b.size * 0.6);
      ctx.restore();
    }
    if (age < LIFE) frame = requestAnimationFrame(step);
    else ctx.clearRect(0, 0, w, h);
  };
  frame = requestAnimationFrame(step);
  return () => {
    cancelAnimationFrame(frame);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  };
}
