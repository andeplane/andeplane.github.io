/**
 * The hint solver, off the main thread. To plug in the native solver's table
 * of exact values, call setValueSource(...) here before answering requests
 * (see hints.ts and provisionalValue.ts for the ValueSource contract).
 */
import type { Action, GameState } from "./engine.ts";
import { computeHint, evaluateAction } from "./hints.ts";

export type SolverRequest =
  | { id: number; type: "hint"; state: GameState }
  | { id: number; type: "evaluate"; state: GameState; action: Action };

self.onmessage = (event: MessageEvent<SolverRequest>) => {
  const request = event.data;
  try {
    if (request.type === "hint")
      self.postMessage({ id: request.id, result: computeHint(request.state) });
    else
      self.postMessage({
        id: request.id,
        result: evaluateAction(request.state, request.action),
      });
  } catch (error) {
    self.postMessage({
      id: request.id,
      error: error instanceof Error ? error.message : String(error),
    });
  }
};
