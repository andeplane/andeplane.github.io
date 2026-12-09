/**
 * The hint solver, off the main thread. Values of later turns come from the
 * solver table (valueTable.ts): before each request the worker loads the few
 * shards the position needs. If they cannot be loaded (offline, for
 * example), that request is answered with the provisional source instead and
 * the result says so (source "provisional").
 *
 * On the web the worker fetches the shards itself. In the iOS app (build mode
 * "app") the page asks the main thread for them (`ShardRequest`): the app
 * serves its bundled files through a custom URL scheme, and a fetch from the
 * page is the path WKWebView is known to route through it.
 */
import type { Action, GameState } from "./engine.ts";
import { computeHint, evaluateAction, prepareHint, setValueSource, setYahtzeeLoader, valueSource } from "./hints.ts";
import { createProvisionalSource } from "./provisionalValue.ts";
import { fetchLoader, TableValueSource, type ShardLoader } from "./valueTable.ts";

export type SolverRequest =
  | { id: number; type: "hint"; state: GameState }
  | { id: number; type: "evaluate"; state: GameState; action: Action };
/** Worker → page: please load this shard file (app build). */
export interface ShardRequest {
  shard: { id: number; name: string };
}
/** Page → worker: the shard's bytes, or why they could not be loaded. */
export interface ShardReply {
  type: "shard";
  id: number;
  bytes?: ArrayBuffer;
  error?: string;
}

const shardRequests = new Map<number, { resolve: (bytes: Uint8Array) => void; reject: (error: Error) => void }>();
let nextShard = 1;
const hostLoader: ShardLoader = (name) =>
  new Promise((resolve, reject) => {
    const id = nextShard++;
    shardRequests.set(id, { resolve, reject });
    self.postMessage({ shard: { id, name } } satisfies ShardRequest);
  });

const table = new TableValueSource(
  import.meta.env.MODE === "app"
    ? hostLoader
    : fetchLoader(new URL(`${import.meta.env.BASE_URL}values/`, self.location.origin).href),
);
const provisional = createProvisionalSource();
setValueSource(table);
setYahtzeeLoader(
  import.meta.env.MODE === "app"
    ? hostLoader
    : fetchLoader(new URL(`${import.meta.env.BASE_URL}values/`, self.location.origin).href),
);

function answer(request: SolverRequest) {
  return request.type === "hint"
    ? computeHint(request.state)
    : evaluateAction(request.state, request.action);
}

// Requests are answered one at a time, in order.
let queue: Promise<void> = Promise.resolve();

self.onmessage = (event: MessageEvent<SolverRequest | ShardReply>) => {
  const message = event.data;
  if (message.type === "shard") {
    const pending = shardRequests.get(message.id);
    shardRequests.delete(message.id);
    if (message.bytes) pending?.resolve(new Uint8Array(message.bytes));
    else pending?.reject(new Error(message.error ?? "Could not load hint data"));
    return;
  }
  const request = message;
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
