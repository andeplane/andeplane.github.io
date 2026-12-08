/** The MaxiYatzySolver of solverTypes.ts, answered by solver.worker.ts. */
import type { Action, GameState } from "./engine.ts";
import type { Evaluation, HintResult } from "./hints.ts";
import type { Hint, MaxiYatzySolver } from "./solverTypes.ts";
import type { ShardReply, ShardRequest, SolverRequest } from "./solver.worker.ts";

type Distribute<T> = T extends unknown ? Omit<T, "id"> : never;
type Message = Distribute<SolverRequest>;
type Pending = { message: Message; resolve: (value: never) => void; reject: (error: Error) => void };

/** Loads a shard of hint data for the worker, from the page (app build). */
async function loadShard(worker: Worker, { id, name }: ShardRequest["shard"]) {
  try {
    const response = await fetch(new URL(`${import.meta.env.BASE_URL}values/${name}`, location.href));
    if (!response.ok) throw new Error(`Could not load hint data (${response.status})`);
    const bytes = await response.arrayBuffer();
    worker.postMessage({ type: "shard", id, bytes } satisfies ShardReply, [bytes]);
  } catch (error) {
    worker.postMessage({ type: "shard", id, error: error instanceof Error ? error.message : String(error) } satisfies ShardReply);
  }
}

export class WorkerSolver implements MaxiYatzySolver {
  private readonly worker: Worker | null;
  private readonly pending = new Map<number, Pending>();
  private nextId = 1;
  /** Set when the worker cannot run: requests are then answered on the main thread. */
  private local: Promise<typeof import("./localSolver.ts")> | null = null;

  constructor() {
    let worker: Worker | null = null;
    try {
      worker = new Worker(new URL("./solver.worker.ts", import.meta.url), { type: "module" });
    } catch (error) {
      console.warn("The hint worker could not start; hints run on the page:", error);
    }
    this.worker = worker;
    if (!worker) {
      this.local = import("./localSolver.ts");
      return;
    }
    worker.onmessage = (event: MessageEvent<{ id: number; result?: unknown; error?: string } | ShardRequest>) => {
      if ("shard" in event.data) {
        void loadShard(worker, event.data.shard);
        return;
      }
      const pending = this.pending.get(event.data.id);
      if (!pending) return;
      this.pending.delete(event.data.id);
      if (event.data.error !== undefined) pending.reject(new Error(event.data.error));
      else pending.resolve(event.data.result as never);
    };
    worker.onerror = (event) => {
      // The worker failed (for example, it could not be loaded): answer on the page instead.
      event.preventDefault?.();
      console.warn("The hint worker stopped; hints run on the page:", event.message);
      this.local ??= import("./localSolver.ts");
      const waiting = [...this.pending.values()];
      this.pending.clear();
      for (const { message, resolve, reject } of waiting)
        this.answerLocally(message).then(resolve as (value: unknown) => void, reject);
    };
  }

  private answerLocally(message: Message): Promise<unknown> {
    return this.local!.then((module) => module.solveLocally(message));
  }

  private request<T>(message: Message): Promise<T> {
    if (this.local || !this.worker) return this.answerLocally(message) as Promise<T>;
    const id = this.nextId++;
    return new Promise<T>((resolve, reject) => {
      this.pending.set(id, { message, resolve: resolve as (value: never) => void, reject });
      this.worker!.postMessage({ ...message, id });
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
    this.worker?.terminate();
  }
}
