/**
 * The hint solver, off the main thread. Values of later turns come from the
 * solver table (valueTable.ts): before each request the worker fetches the
 * few shards the position needs. If they cannot be loaded (offline, for
 * example), that request is answered with the provisional source instead and
 * the result says so (source "provisional").
 */
import type { Action, GameState } from "./engine.ts";
import { computeHint, evaluateAction, prepareHint, setValueSource, valueSource } from "./hints.ts";
import { createProvisionalSource } from "./provisionalValue.ts";
import { fetchLoader, TableValueSource } from "./valueTable.ts";

export type SolverRequest =
  | { id: number; type: "hint"; state: GameState }
  | { id: number; type: "evaluate"; state: GameState; action: Action };

const table = new TableValueSource(
  fetchLoader(new URL(`${import.meta.env.BASE_URL}values/`, self.location.origin).href),
);
const provisional = createProvisionalSource();
setValueSource(table);

function answer(request: SolverRequest) {
  return request.type === "hint"
    ? computeHint(request.state)
    : evaluateAction(request.state, request.action);
}

// Requests are answered one at a time, in order.
let queue: Promise<void> = Promise.resolve();

self.onmessage = (event: MessageEvent<SolverRequest>) => {
  const request = event.data;
  queue = queue.then(async () => {
    try {
      let result;
      try {
        if (valueSource() !== table) setValueSource(table);
        await prepareHint(request.state);
        result = answer(request);
      } catch (error) {
        console.warn("Hint data unavailable, using provisional hints:", error);
        setValueSource(provisional);
        result = answer(request);
      }
      self.postMessage({ id: request.id, result });
    } catch (error) {
      self.postMessage({
        id: request.id,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  });
};
