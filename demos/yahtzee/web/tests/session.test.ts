import assert from "node:assert/strict";
import { test } from "node:test";
import { CATEGORY_IDS, NO_HOLD, type Action } from "../src/engine.ts";
import {
  anyBranch,
  appendAction,
  createSession,
  currentState,
  decodeAction,
  decodeShare,
  describeNode,
  encodeAction,
  encodeShare,
  fromCompact,
  isFinished,
  isOnLine,
  isUnfinished,
  markBestMoveShown,
  markUndoneAfterAlert,
  nextCursor,
  parentCursor,
  pathToCursor,
  rewindSession,
  sameGame,
  seekSession,
  sessionLog,
  toCompact,
  usedBestMove,
  wentBack,
  type Session,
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

/** Plays a whole game from `session`: roll, then write the first open box that scores (or strike one). */
function playToEnd(session: Session): Session {
  while (!isFinished(session)) {
    session = appendAction(session, ROLL, "player");
    const state = currentState(session);
    const open = state.scores.findIndex((s) => s === null);
    session = appendAction(session, { type: "strike", category: CATEGORY_IDS[open] }, "player");
  }
  return session;
}

test("going back is recorded: Back, History and branches, but not after the game is over", () => {
  let session = createSession(31);
  session = appendAction(session, ROLL, "player");
  session = appendAction(session, HOLD3, "player");
  assert.equal(wentBack(session), false, "a straight line");
  // Back without choosing again: no branch, but the dice of the next step were seen.
  const back = rewindSession(session, parentCursor(session));
  assert.equal(back.data.rewound, true);
  assert.equal(anyBranch(back), false);
  assert.equal(wentBack(back), true);
  // Replay forward is not a rewind; History to an earlier step is.
  const forward = rewindSession(seekSession(session, 1), 2);
  assert.equal(forward.data.rewound, undefined, "forward along the line");
  assert.equal(rewindSession(session, 0).data.rewound, true, "History to the start");
  assert.equal(rewindSession(session, 2).data.rewound, undefined, "the same step");
  // A branch shows going back even in a save made before rewinds were recorded.
  const branched = appendAction(seekSession(session, 1), { type: "roll", hold: [true, false, false, false, false, false] }, "player");
  assert.equal(anyBranch(branched), true);
  assert.equal(wentBack(branched), true);
  // Undo after an alert counts too.
  assert.equal(wentBack(markUndoneAfterAlert(session, 2)), true);
  // Once a line is finished, looking back at it is not a rewind.
  const done = playToEnd(createSession(32));
  assert.equal(isFinished(done), true);
  const reviewed = rewindSession(done, 3);
  assert.equal(reviewed.data.rewound, undefined);
  assert.equal(wentBack(reviewed), false);
  assert.equal(isOnLine(done, 0, done.data.cursor), true);
  assert.equal(isOnLine(branched, 2, branched.data.cursor), false, "a sibling branch");
});

test("the rewound flag survives save, share and the log; old saves without it load", async () => {
  let session = createSession(33);
  session = appendAction(session, ROLL, "player");
  session = rewindSession(session, 0);
  const compact = toCompact(session);
  assert.equal(compact.rewound, 1);
  const saved = fromCompact(JSON.parse(JSON.stringify(compact)));
  assert.equal(saved.data.rewound, true);
  assert.equal((await decodeShare(await encodeShare(session))).data.rewound, true);
  assert.equal(sessionLog(session).rewound, true);
  // Without the flag nothing is written, so old and new saves look the same.
  assert.equal("rewound" in toCompact(createSession(5)), false);
  assert.equal(sessionLog(createSession(5)).rewound, undefined);
  const old = fromCompact({ v: 1, seed: 1, cursor: 1, nodes: [[0, 0, "r0"]] });
  assert.equal(old.data.rewound, undefined);
  assert.throws(() => fromCompact({ v: 1, seed: 1, cursor: 1, nodes: [[0, 0, "r0"]], rewound: 2 }));
});

test("an unfinished game is one with progress and no finished line", () => {
  const fresh = createSession(40);
  assert.equal(isUnfinished(fresh), false, "nothing to lose before the first roll");
  const started = appendAction(fresh, ROLL, "player");
  assert.equal(isUnfinished(started), true);
  const done = playToEnd(createSession(41));
  assert.equal(isUnfinished(done), false);
  assert.equal(isUnfinished(seekSession(done, 5)), false, "a finished game looked at from an earlier step");
  // The same game: same seed and tree, whatever the cursor.
  assert.equal(sameGame(started, seekSession(started, 0)), true);
  assert.equal(sameGame(started, appendAction(started, HOLD3, "player")), false);
  assert.equal(sameGame(started, appendAction(createSession(41), ROLL, "player")), false);
});

test("Best move shown is recorded without changing the game; old games with computer moves count too", async () => {
  let session = appendAction(createSession(50), ROLL, "player");
  assert.equal(usedBestMove(session), false);
  const shown = markBestMoveShown(session);
  assert.equal(usedBestMove(shown), true);
  assert.deepEqual(shown.states, session.states, "no state changes");
  assert.equal(shown.data.cursor, session.data.cursor);
  assert.deepEqual(shown.data.nodes, session.data.nodes);
  assert.equal(markBestMoveShown(shown), shown, "marking twice changes nothing");
  // Kept in saves, shares and the log.
  assert.equal(toCompact(shown).best, 1);
  assert.equal(fromCompact(JSON.parse(JSON.stringify(toCompact(shown)))).data.bestMoveShown, true);
  assert.equal((await decodeShare(await encodeShare(shown))).data.bestMoveShown, true);
  assert.equal(sessionLog(shown).bestMoveShown, true);
  assert.equal("best" in toCompact(session), false);
  assert.throws(() => fromCompact({ v: 1, seed: 1, cursor: 0, nodes: [], best: 0 }));
  // Before Best move only highlighted, it played moves as the computer.
  session = appendAction(session, { type: "score", category: "chance" }, "computer");
  assert.equal(usedBestMove(session), true);
});
