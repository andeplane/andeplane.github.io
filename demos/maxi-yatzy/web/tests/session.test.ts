import assert from "node:assert/strict";
import { test } from "node:test";
import { NO_HOLD, type Action } from "../src/engine.ts";
import {
  appendAction,
  createSession,
  currentState,
  decodeAction,
  decodeShare,
  describeNode,
  encodeAction,
  encodeShare,
  fromCompact,
  nextCursor,
  parentCursor,
  pathToCursor,
  seekSession,
  sessionLog,
  toCompact,
} from "../src/session.ts";

const ROLL: Action = { type: "roll", hold: [...NO_HOLD] };
const HOLD3: Action = { type: "roll", hold: [true, true, true, false, false, false] };

test("Back then the same roll gives the same dice (the RNG is game state)", () => {
  let session = createSession(123);
  session = appendAction(session, ROLL, "player");
  session = appendAction(session, HOLD3, "player");
  const first = currentState(session).dice;
  session = seekSession(session, parentCursor(session));
  session = appendAction(session, HOLD3, "player");
  assert.deepEqual(currentState(session).dice, first);
  assert.equal(session.data.nodes.length, 3, "Back keeps the earlier branch");
  assert.deepEqual(pathToCursor(session), [1, 3]);
  session = seekSession(session, 1);
  assert.equal(nextCursor(session), 3, "Replay next follows the latest branch");
});

test("actions round-trip through their compact codes", () => {
  for (const action of [
    ROLL,
    HOLD3,
    { type: "score", category: "maxiYatzy" },
    { type: "strike", category: "ones" },
  ] as Action[])
    assert.deepEqual(decodeAction(encodeAction(action)), action);
  assert.throws(() => decodeAction("r64"));
  assert.throws(() => decodeAction("s20"));
  assert.throws(() => decodeAction("q1"));
});

test("sessions survive save and share, and forged logs are refused", async () => {
  let session = createSession(99);
  session = appendAction(session, ROLL, "player");
  session = appendAction(session, { type: "score", category: "chance" }, "computer");
  session = appendAction(session, ROLL, "player");
  session = seekSession(session, 1);
  const saved = fromCompact(JSON.parse(JSON.stringify(toCompact(session))));
  assert.deepEqual(saved.data, session.data);
  assert.deepEqual(currentState(saved), currentState(session));
  const hash = await encodeShare(session);
  assert.match(hash, /^#game=v1\.[A-Za-z0-9_-]+$/);
  const shared = await decodeShare(hash);
  assert.deepEqual(shared.data, session.data);
  // Scoring before rolling is illegal: the log must not load.
  assert.throws(() => fromCompact({ v: 1, seed: 1, cursor: 1, nodes: [[0, 0, "s3"]] }));
  assert.throws(() => fromCompact({ v: 1, seed: 1, cursor: 2, nodes: [[0, 0, "r0"]] }));
  await assert.rejects(decodeShare("#game=v1.not*base64"));
});

test("history lines and the downloadable log", () => {
  let session = createSession(5);
  session = appendAction(session, ROLL, "player");
  const rolled = currentState(session);
  session = appendAction(session, { type: "score", category: "chance" }, "player");
  const line = describeNode(rolled, currentState(session), { type: "score", category: "chance" });
  assert.match(line, /^Turn 1: Chance for \d+ · 2 saved$/);
  assert.match(describeNode(session.states[0], rolled, ROLL), /^Turn 1: rolled [1-6]( [1-6]){5}$/);
  const log = sessionLog(session);
  assert.equal(log.seed, 5);
  assert.equal(log.tree.length, 2);
  assert.equal(log.currentLine.length, 2);
});
