// Moments of the game as events, for haptics and sound in an app wrapper.
//
// The web page itself does nothing with them. An app (for example the
// Capacitor build) can subscribe:
//
//   import { onGameFx, hapticFor } from "./effects/gameEvents.ts";
//   onGameFx((event) => {
//     const kind = hapticFor(event);
//     if (kind === "selection") Haptics.selectionChanged();
//     else if (kind === "success") Haptics.notification({ type: NotificationType.Success });
//     else if (kind) Haptics.impact({ style: kind === "heavy" ? ImpactStyle.Heavy : kind === "medium" ? ImpactStyle.Medium : ImpactStyle.Light });
//   });
//
// or, without importing this module, listen for the DOM event
// `window.addEventListener("game-fx", (e) => e.detail)`.

export type GameFxEvent =
  /** Dice leave the felt: `count` dice were rolled. */
  | { type: "roll"; count: number }
  /** The first die of a roll hits the felt. */
  | { type: "land" }
  /** All rolled dice are at rest. */
  | { type: "settle" }
  /** A die was tapped to hold or release it. */
  | { type: "hold"; held: boolean }
  /** A box was filled (0 points for a strike). */
  | { type: "score"; points: number }
  /** A celebration started. */
  | { type: "celebrate"; kind: CelebrationKind };

export type CelebrationKind = "maxiYatzy" | "bonus" | "bigScore";

export type HapticKind = "light" | "medium" | "heavy" | "selection" | "success";

type Listener = (event: GameFxEvent) => void;
const listeners = new Set<Listener>();

export function onGameFx(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function emitGameFx(event: GameFxEvent) {
  for (const listener of listeners) {
    try {
      listener(event);
    } catch {
      /* a failing listener must never break the game */
    }
  }
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent<GameFxEvent>("game-fx", { detail: event }));
}

/** A suggested haptic for each event, or null for none. */
export function hapticFor(event: GameFxEvent): HapticKind | null {
  switch (event.type) {
    case "roll":
      return "light";
    case "land":
      return "medium";
    case "hold":
      return "selection";
    case "score":
      return event.points > 0 ? "light" : null;
    case "celebrate":
      return event.kind === "maxiYatzy" ? "heavy" : "success";
    default:
      return null;
  }
}
