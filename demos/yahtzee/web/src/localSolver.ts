/**
 * The hint solver on the main thread: used only if the worker cannot run
 * (solverClient.ts). Same answers as solver.worker.ts, one request at a time;
 * each hint blocks the page for a moment, which is better than no hints.
 */
import type { Action, GameState } from "./engine.ts";
import { computeHint, evaluateAction, prepareHint, setValueSource, setYahtzeeLoader, valueSource } from "./hints.ts";
import { createProvisionalSource } from "./provisionalValue.ts";
import { fetchLoader, TableValueSource } from "./valueTable.ts";

const loader = fetchLoader(new URL(`${import.meta.env.BASE_URL}values/`, location.href).href);
const table = new TableValueSource(loader);
setYahtzeeLoader(loader);
const provisional = createProvisionalSource();
let queue: Promise<unknown> = Promise.resolve();

export function solveLocally(
  request: { type: "hint"; state: GameState } | { type: "evaluate"; state: GameState; action: Action },
): Promise<unknown> {
  const answer = () =>
    request.type === "hint" ? computeHint(request.state) : evaluateAction(request.state, request.action);
  const result = queue.then(async () => {
    try {
      if (valueSource() !== table) setValueSource(table);
      await prepareHint(request.state);
      return answer();
    } catch (error) {
      console.warn("Hint data unavailable, using provisional hints:", error);
      setValueSource(provisional);
      return answer();
    }
  });
  queue = result.catch(() => undefined);
  return result;
}
