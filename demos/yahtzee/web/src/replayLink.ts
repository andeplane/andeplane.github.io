/**
 * "Replay this game" links for games recorded by the native simulator
 * (src/stats.cpp). A recorded game is its seed and its actions in the share
 * format's compact codes (r<hold bits>, s<box>, x<box>); the link is the same
 * #game=v1. fragment that Share makes, so the game opens finished, and Back
 * and History step through every roll and box exactly as it was played.
 */
import { appendAction, createSession, decodeAction, encodeShare, type Session } from "./session.ts";

/** The game as a session whose moves are marked as made by the computer. */
export function recordedSession(seed: number, actions: string): Session {
  let session = createSession(seed);
  for (const code of actions.trim().split(/\s+/)) session = appendAction(session, decodeAction(code), "computer");
  return session;
}

/** Address of the game view with the recorded game loaded. */
export async function replayHref(base: string, seed: number, actions: string): Promise<string> {
  const hash = await encodeShare(recordedSession(seed, actions));
  return `${base}?game=maxi&seed=${seed}${hash}`;
}
