/** The MaxiYatzySolver of solverTypes.ts, answered by solver.worker.ts. */
import type { Action, GameState } from "./engine.ts";
import type { Evaluation, HintResult } from "./hints.ts";
import type { Hint, MaxiYatzySolver } from "./solverTypes.ts";
import type { SolverRequest } from "./solver.worker.ts";

type Pending = { resolve: (value: never) => void; reject: (error: Error) => void };
type Distribute<T> = T extends unknown ? Omit<T, "id"> : never;

export class WorkerSolver implements MaxiYatzySolver {
  private readonly worker: Worker;
  private readonly pending = new Map<number, Pending>();
  private nextId = 1;

  constructor() {
    this.worker = new Worker(new URL("./solver.worker.ts", import.meta.url), { type: "module" });
    this.worker.onmessage = (event: MessageEvent<{ id: number; result?: unknown; error?: string }>) => {
      const pending = this.pending.get(event.data.id);
      if (!pending) return;
      this.pending.delete(event.data.id);
      if (event.data.error !== undefined) pending.reject(new Error(event.data.error));
      else pending.resolve(event.data.result as never);
    };
    this.worker.onerror = () => {
      for (const pending of this.pending.values()) pending.reject(new Error("The hint solver stopped."));
      this.pending.clear();
    };
  }

  private request<T>(message: Distribute<SolverRequest>): Promise<T> {
    const id = this.nextId++;
    return new Promise<T>((resolve, reject) => {
      this.pending.set(id, { resolve: resolve as (value: never) => void, reject });
      this.worker.postMessage({ ...message, id });
    });
  }

  hintResult(state: GameState): Promise<HintResult> {
    return this.request<HintResult>({ type: "hint", state });
  }
  async hint(state: GameState): Promise<Hint> {
    return (await this.hintResult(state)).hint;
  }
  evaluate(state: GameState, action: Action): Promise<Evaluation | null> {
    return this.request<Evaluation | null>({ type: "evaluate", state, action });
  }
  terminate(): void {
    this.worker.terminate();
  }
}
