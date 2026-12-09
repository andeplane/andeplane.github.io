// The dice on the table: 3D dice when WebGL works, the flat dice otherwise.
// One button lies over each column (five or six) either way; they carry the hold state,
// the labels for screen readers and a hit area the full height of the tray.
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { GAME_TITLE } from "../app.ts";
import { DieFace } from "../GameIcon.tsx";
import { emitGameFx } from "../effects/gameEvents.ts";
import { rollSettled, setTrayActive } from "./rollSync.ts";
import type { DiceScene } from "./scene.ts";

interface Props {
  /** The engine's dice, or null before the first roll of a turn. */
  dice: readonly number[] | null;
  /** Which dice show as held. */
  held: readonly boolean[];
  /** The roll in progress: `dice[i]` is true for each die that was rolled. */
  rolling: { id: number; dice: readonly boolean[] } | null;
  /** Whether tapping a die toggles its hold. */
  canToggle: boolean;
  onToggle: (index: number) => void;
  /** Best move's advice for a reroll: true for each die to hold, false for each to reroll. */
  suggest?: readonly boolean[] | null;
  /** Number of dice: 5 (Yahtzee) or 6 (Maxi). */
  count?: number;
}

/** Room above the tray where tossed dice may fly, in CSS pixels. */
const BLEED = 30;

let loading: Promise<DiceScene | null> | null = null;
const loadScene = () =>
  (loading ??= import("./scene.ts").then((m) => m.diceScene()).catch(() => null));

const motionQuery = () => matchMedia("(prefers-reduced-motion: reduce)");
function useReducedMotion() {
  return useSyncExternalStore(
    (change) => {
      const query = motionQuery();
      query.addEventListener("change", change);
      return () => query.removeEventListener("change", change);
    },
    () => motionQuery().matches,
  );
}

export function DiceTray({ dice, held, rolling, canToggle, onToggle, suggest = null, count = 6 }: Props) {
  const stage = useRef<HTMLDivElement>(null);
  const [scene, setScene] = useState<DiceScene | null>(null);
  const [animating, setAnimating] = useState(false);
  const lastRoll = useRef<number | null>(rolling?.id ?? null);
  const latest = useRef({ dice, held });
  latest.current = { dice, held };
  const reduce = useReducedMotion();

  useEffect(() => {
    let alive = true;
    void loadScene().then((s) => alive && s?.usable && setScene(s));
    return () => {
      alive = false;
    };
  }, []);

  useLayoutEffect(() => {
    const host = stage.current;
    if (!scene || !host) return;
    scene.setCount(count);
    scene.attach(host);
    scene.events = {
      onRolling: (rolling) => {
        setAnimating(rolling);
        // While dice fly the score sheet hides what they will score, and the
        // controls, though briefly busy, do not dim.
        document.body.toggleAttribute("data-dice-rolling", rolling);
      },
      onRollSettled: () => {
        rollSettled();
        emitGameFx({ type: "settle" });
      },
      onLand: () => emitGameFx({ type: "land" }),
      onLost: () => setScene(null), // flat dice until the tray is shown again with a working context
    };
    const resize = () => {
      const r = host.getBoundingClientRect();
      scene.setSize(Math.round(r.width), Math.round(r.height), BLEED);
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    scene.show(latest.current.dice, latest.current.held, false);
    setTrayActive(true);
    return () => {
      observer.disconnect();
      scene.events = {};
      scene.detach(host);
      setTrayActive(false);
      setAnimating(false);
      document.body.removeAttribute("data-dice-rolling");
      rollSettled();
    };
    // The tray is remounted when the game changes, so count is fixed per scene attachment.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene]);

  const diceKey = dice?.join("") ?? "";
  const heldKey = held.map(Number).join("");
  useEffect(() => {
    if (!scene) return;
    if (rolling && rolling.id !== lastRoll.current && dice) {
      lastRoll.current = rolling.id;
      if (!reduce) {
        scene.roll(dice, held, rolling.dice, rolling.id);
        emitGameFx({ type: "roll", count: rolling.dice.filter(Boolean).length });
        return;
      }
    }
    scene.show(dice, held, !reduce);
    // dice and held are named by their keys
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene, diceKey, heldKey, rolling?.id, reduce]);

  const three = scene !== null;
  return (
    <div
      className={`dice-tray ${three ? "tray-3d" : "tray-flat"} ${dice ? "" : "tray-empty"}`}
      data-mark={GAME_TITLE}
      style={{ ["--dice-count" as string]: count }}
    >
      <div className="dice-stage" ref={stage} style={{ top: three ? -BLEED : 0 }} aria-hidden="true" />
      <div className="dice" role="group" aria-label="Dice">
        {Array.from({ length: count }, (_, i) => {
          const value = dice?.[i] ?? null;
          const isHeld = value !== null && held[i];
          const tumbling = !three && rolling?.dice[i];
          // Best move's advice, shown under the die instead of "Held".
          const advice = value !== null && suggest ? (suggest[i] ? "keep" : "reroll") : null;
          return (
            <button
              key={i}
              type="button"
              className={`die ${isHeld ? "held" : ""} ${tumbling ? "rolling" : ""} ${value === null ? "blank" : ""} ${advice ? `advice-${advice}` : ""}`}
              data-die={i}
              data-value={value ?? ""}
              data-advice={advice ?? undefined}
              aria-pressed={value !== null ? isHeld : undefined}
              aria-label={
                value === null
                  ? `Die ${i + 1}, not rolled`
                  : `Die ${i + 1}: ${value}${isHeld ? ", held" : ""}${advice ? `; best move: ${advice === "keep" ? "hold it" : "reroll it"}` : ""}`
              }
              disabled={!canToggle}
              onClick={() => {
                if (!canToggle) return;
                emitGameFx({ type: "hold", held: !held[i] });
                onToggle(i);
              }}
            >
              {!three && (
                <span className="die-art" key={tumbling ? rolling!.id : 0}>
                  <DieFace value={value} />
                </span>
              )}
              {advice ? (
                <span className={`advice-label advice-label-${advice}`} aria-hidden="true">
                  {advice === "keep" ? "Hold" : "Reroll"}
                </span>
              ) : (
                <span className="held-label" aria-hidden="true">
                  {isHeld ? "Held" : ""}
                </span>
              )}
            </button>
          );
        })}
      </div>
      {three && animating && (
        <div className="tray-skip" aria-hidden="true" onPointerDown={() => scene.skip()} data-skip-roll />
      )}
    </div>
  );
}
