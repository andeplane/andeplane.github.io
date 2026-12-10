/**
 * A played game as a tree of actions from one seed: Back moves the cursor to
 * the parent, a new action adds a branch, History can seek to any node. The
 * RNG state is part of the game state, so the same action from the same node
 * always gives the same dice.
 *
 * Saved in the browser (localStorage), shared as a gzip-compressed URL
 * fragment (#game=v1.<base64url>), and downloadable as JSON.
 *
 * Going back is recorded: a branch (a node whose parent is not the node
 * before it) shows that a decision was taken again, and `rewound` that the
 * cursor was moved back before the game was over, even without a new branch.
 * Either keeps the game out of the clean games of the personal statistics,
 * because the stored RNG state lets a player see the next dice and choose
 * again.
 */
import {
  applyAction,
  isGameOver,
  newGame,
  RULES,
  validateSeed,
  type Action,
  type GameState,
  type VariantId,
} from "./engine.ts";
import { boxName } from "./labels.ts";

export interface SessionNode {
  parent: number;
  actor: "player" | "computer";
  action: Action;
  /** The player took this decision back with Undo (or Back) after a mistake alert. */
  undoneAfterAlert?: true;
}
export interface SessionData {
  version: 1;
  /** The game; absent in sessions saved before Yahtzee was added (Maxi). */
  variant?: VariantId;
  seed: number;
  nodes: SessionNode[];
  cursor: number;
  /** Back, History or Undo moved the cursor back before the game was over. */
  rewound?: true;
  /** Best move was shown (it highlights the best decision; the player makes it). */
  bestMoveShown?: true;
}
export interface Session {
  data: SessionData;
  /** states[i] is the state at node i (0 = the new game). */
  states: GameState[];
}

export const STORAGE_KEY = "maxi-yatzy-session-v1";
/** Where each game's current session is saved (one per game, so switching keeps both). */
export const storageKey = (variant: VariantId): string =>
  variant === "maxi" ? STORAGE_KEY : "yahtzee-session-v1";
export const variantOfSession = (session: Session): VariantId => session.data.variant ?? "maxi";
export const HASH_PREFIX = "#game=v1.";
const MAX_NODES = 5000;
const MAX_BYTES = 1_000_000;
const MAX_HASH = 60_000;

export function createSession(seed: number, variant: VariantId = "maxi"): Session {
  validateSeed(seed);
  return {
    data: { version: 1, ...(variant === "maxi" ? {} : { variant }), seed, nodes: [], cursor: 0 },
    states: [newGame(seed, variant)],
  };
}
export const currentState = (session: Session): GameState =>
  session.states[session.data.cursor];
export const parentCursor = (session: Session): number =>
  session.data.cursor ? session.data.nodes[session.data.cursor - 1].parent : 0;
/** The latest branch that continues from the cursor, for "Replay next". */
export function nextCursor(session: Session): number | undefined {
  for (let i = session.data.nodes.length - 1; i >= 0; i--)
    if (session.data.nodes[i].parent === session.data.cursor) return i + 1;
  return undefined;
}
export function seekSession(session: Session, cursor: number): Session {
  if (!Number.isInteger(cursor) || cursor < 0 || cursor > session.data.nodes.length)
    throw new Error("Invalid history position");
  return { ...session, data: { ...session.data, cursor } };
}
/** True if node `ancestor` is on the line from the new game to node `node` (or is that node). */
export function isOnLine(session: Session, ancestor: number, node: number): boolean {
  for (let at = node; ; at = session.data.nodes[at - 1].parent) {
    if (at === ancestor) return true;
    if (at === 0) return false;
  }
}
/** True once any line of the game has reached its end. */
export const isFinished = (session: Session): boolean => session.states.some(isGameOver);
/**
 * Moves the cursor like seekSession; a move that is not forward along the
 * current line (Back, Undo, an earlier or other step in History) marks the
 * game as rewound, unless the game was already finished.
 */
export function rewindSession(session: Session, cursor: number): Session {
  const next = seekSession(session, cursor);
  if (session.data.rewound || isOnLine(session, session.data.cursor, cursor) || isFinished(session)) return next;
  return { ...next, data: { ...next.data, rewound: true } };
}
/** Records that Best move was shown in this game. */
export const markBestMoveShown = (session: Session): Session =>
  session.data.bestMoveShown ? session : { ...session, data: { ...session.data, bestMoveShown: true } };
/**
 * True if Best move was used: shown (now), or played by the computer (games
 * saved before Best move only highlighted, and recorded replays).
 */
export const usedBestMove = (session: Session): boolean =>
  !!session.data.bestMoveShown || session.data.nodes.some((node) => node.actor === "computer");
/** True if any node was added after going back: its parent is not the node before it. */
export const anyBranch = (session: Session): boolean => session.data.nodes.some((node, i) => node.parent !== i);
/**
 * True if the player went back in this game before it was over: Back,
 * History or Undo (recorded by rewindSession), a branch, or an undo after a
 * mistake alert.
 */
export const wentBack = (session: Session): boolean =>
  !!session.data.rewound || anyBranch(session) || anyUndoneAfterAlert(session);

/** A game with at least one action on which no line has reached the end: replacing it loses progress. */
export const isUnfinished = (session: Session): boolean => session.data.nodes.length > 0 && !isFinished(session);
/** The same game: same seed and the same tree of actions (the cursor may differ). */
export const sameGame = (a: Session, b: Session): boolean =>
  variantOfSession(a) === variantOfSession(b) &&
  a.data.seed === b.data.seed &&
  JSON.stringify(toCompact(a).nodes) === JSON.stringify(toCompact(b).nodes);

/** Nodes from the new game to the cursor, oldest first (1-based node indices). */
export function pathToCursor(session: Session): number[] {
  const path: number[] = [];
  for (let at = session.data.cursor; at; at = session.data.nodes[at - 1].parent) path.push(at);
  return path.reverse();
}

export function appendAction(
  session: Session,
  action: Action,
  actor: SessionNode["actor"],
): Session {
  if (session.data.nodes.length >= MAX_NODES)
    throw new Error("This game's history is full. Start a new game.");
  const state = applyAction(currentState(session), action);
  const nodes = [...session.data.nodes, { parent: session.data.cursor, actor, action }];
  return {
    data: { ...session.data, nodes, cursor: nodes.length },
    states: [...session.states, state],
  };
}

/** Marks a node as taken back after a mistake alert (kept in the tree, the log and shares). */
export function markUndoneAfterAlert(session: Session, node: number): Session {
  if (!Number.isInteger(node) || node < 1 || node > session.data.nodes.length) throw new Error("Invalid node");
  if (session.data.nodes[node - 1].undoneAfterAlert) return session;
  const nodes = session.data.nodes.map((n, i) => (i === node - 1 ? { ...n, undoneAfterAlert: true as const } : n));
  return { ...session, data: { ...session.data, nodes } };
}
export const anyUndoneAfterAlert = (session: Session): boolean =>
  session.data.nodes.some((node) => node.undoneAfterAlert);

// ------------------------------------------------------------ describing

export const diceText = (dice: readonly number[]) => dice.join(" ");

/** One line for the history: what the action did, from the state before it. */
export function describeNode(before: GameState, after: GameState, action: Action): string {
  const turn = `Turn ${before.turn + 1}`;
  if (action.type === "roll") {
    if (before.dice === null) return `${turn}: rolled ${diceText(after.dice!)}`;
    const kept = before.dice.filter((_, i) => action.hold[i]);
    return `${turn}: ${kept.length ? `kept ${diceText(kept)}, ` : ""}rerolled ${before.dice.length - kept.length} dice → ${diceText(after.dice!)}`;
  }
  const entry = after.log[after.log.length - 1];
  const points = entry.points ?? 0;
  const saved = entry.savedRolls ?? 0;
  const zero = RULES[after.variant ?? "maxi"].zeroWord === "scratch" ? "scratched" : "struck";
  const what = points === 0 ? `${zero} ${boxName(action.category)}` : `${boxName(action.category)} for ${points}`;
  const bonuses = `${entry.bonus ? ` +${entry.bonus} bonus` : ""}${entry.yahtzeeBonus ? ` +${entry.yahtzeeBonus} Yahtzee bonus` : ""}`;
  return `${turn}: ${what}${bonuses}${saved ? ` · ${saved} saved` : ""}`;
}

// ------------------------------------------------------- serialization

/** Compact action codes: r<hold bits>, s<box index>, x<box index>. */
export function encodeAction(action: Action, variant: VariantId = "maxi"): string {
  if (action.type === "roll")
    return `r${action.hold.reduce((bits, held, i) => (held ? bits | (1 << i) : bits), 0)}`;
  return `${action.type === "score" ? "s" : "x"}${RULES[variant].ids.indexOf(action.category)}`;
}
export function decodeAction(code: unknown, variant: VariantId = "maxi"): Action {
  if (typeof code !== "string" || !/^[rsx]\d{1,2}$/.test(code)) throw new Error("Invalid action");
  const value = Number(code.slice(1));
  const { diceCount, ids } = RULES[variant];
  if (code[0] === "r") {
    if (value >= 1 << diceCount) throw new Error("Invalid hold");
    return { type: "roll", hold: Array.from({ length: diceCount }, (_, i) => Boolean(value & (1 << i))) };
  }
  if (value >= ids.length) throw new Error("Invalid box");
  return { type: code[0] === "s" ? "score" : "strike", category: ids[value] };
}

/**
 * [parent, actor (0 player, 1 computer), action code] per node, with a fourth
 * element 1 when the decision was undone after a mistake alert.
 */
type CompactNode = [number, 0 | 1, string] | [number, 0 | 1, string, 1];
export interface CompactSession {
  v: 1;
  /** "y" for Yahtzee; absent for Maxi (and in older saves). */
  g?: "y";
  seed: number;
  cursor: number;
  nodes: CompactNode[];
  /** 1 when the game was rewound (SessionData.rewound); absent otherwise and in older saves. */
  rewound?: 1;
  /** 1 when Best move was shown (SessionData.bestMoveShown); absent otherwise and in older saves. */
  best?: 1;
}
export const toCompact = (session: Session): CompactSession => ({
  v: 1,
  ...(variantOfSession(session) === "yahtzee" ? { g: "y" as const } : {}),
  seed: session.data.seed,
  cursor: session.data.cursor,
  nodes: session.data.nodes.map((node): CompactNode => {
    const compact: [number, 0 | 1, string] = [node.parent, node.actor === "computer" ? 1 : 0, encodeAction(node.action, variantOfSession(session))];
    return node.undoneAfterAlert ? [...compact, 1] : compact;
  }),
  ...(session.data.rewound ? { rewound: 1 as const } : {}),
  ...(session.data.bestMoveShown ? { best: 1 as const } : {}),
});

const integer = (value: unknown, min: number, max: number): number => {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < min || value > max)
    throw new Error("Invalid number in saved game");
  return value;
};

/** Rebuild a session, replaying and checking every action. */
export function fromCompact(value: unknown): Session {
  if (!value || typeof value !== "object") throw new Error("Invalid saved game");
  const source = value as Record<string, unknown>;
  if (source.v !== 1 || !Array.isArray(source.nodes) || source.nodes.length > MAX_NODES)
    throw new Error("Unsupported or oversized saved game");
  if (source.g !== undefined && source.g !== "y") throw new Error("Unknown game in saved game");
  const variant: VariantId = source.g === "y" ? "yahtzee" : "maxi";
  const session = createSession(integer(source.seed, 0, 0xffffffff), variant);
  source.nodes.forEach((raw, index) => {
    if (!Array.isArray(raw) || (raw.length !== 3 && raw.length !== 4)) throw new Error("Invalid saved node");
    const parent = integer(raw[0], 0, index);
    const actor = integer(raw[1], 0, 1) ? "computer" : "player";
    const action = decodeAction(raw[2], variant);
    if (raw.length === 4 && raw[3] !== 1) throw new Error("Invalid saved node");
    // applyAction throws on an illegal action, so a forged log cannot load.
    session.states.push(applyAction(session.states[parent], action));
    session.data.nodes.push(raw.length === 4 ? { parent, actor, action, undoneAfterAlert: true } : { parent, actor, action });
  });
  session.data.cursor = integer(source.cursor, 0, session.data.nodes.length);
  if (source.rewound !== undefined) {
    if (source.rewound !== 1) throw new Error("Invalid saved game");
    session.data.rewound = true;
  }
  if (source.best !== undefined) {
    if (source.best !== 1) throw new Error("Invalid saved game");
    session.data.bestMoveShown = true;
  }
  return session;
}

function base64url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 16384)
    binary += String.fromCharCode(...bytes.subarray(i, i + 16384));
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function fromBase64url(text: string): Uint8Array {
  if (!text || text.length > MAX_HASH || !/^[A-Za-z0-9_-]+$/.test(text))
    throw new Error("Invalid shared game");
  const binary = atob(text.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(binary, (c) => c.charCodeAt(0));
}
async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream) {
  const reader = new Blob([bytes as BlobPart]).stream().pipeThrough(stream).getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      total += value.length;
      if (total > MAX_BYTES) {
        await reader.cancel();
        throw new Error("Shared game is too large");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }
  return out;
}

export async function encodeShare(session: Session): Promise<string> {
  const json = new TextEncoder().encode(JSON.stringify(toCompact(session)));
  const encoded = base64url(await pipe(json, new CompressionStream("gzip")));
  if (encoded.length > MAX_HASH)
    throw new Error("This game is too long for a link. Download the log instead.");
  return HASH_PREFIX + encoded;
}
export async function decodeShare(hash: string): Promise<Session> {
  if (!hash.startsWith(HASH_PREFIX)) throw new Error("Unsupported shared game");
  const bytes = await pipe(fromBase64url(hash.slice(HASH_PREFIX.length)), new DecompressionStream("gzip"));
  return fromCompact(JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)));
}

/** The downloadable log: the whole tree plus the current line in plain words. */
export function sessionLog(session: Session) {
  const state = currentState(session);
  const rules = RULES[variantOfSession(session)];
  return {
    game: rules.name,
    rules:
      rules.id === "maxi"
        ? "Maxi: six dice, 20 boxes, saved rolls, +100 at 84 in Ones..Sixes"
        : "Yahtzee: five dice, 13 boxes, +35 at 63 in Ones..Sixes, +100 per extra Yahtzee, forced Joker rules",
    seed: session.data.seed,
    rng: "xoshiro128** 1.1 seeded by SplitMix64(seed), rejection-sampled dice (see engine.ts)",
    cursor: session.data.cursor,
    ...(session.data.rewound ? { rewound: true } : {}),
    ...(session.data.bestMoveShown ? { bestMoveShown: true } : {}),
    currentLine: state.log,
    scores: Object.fromEntries(rules.ids.map((id, i) => [id, state.scores[i]])),
    ...(state.yahtzeeBonus ? { yahtzeeBonus: state.yahtzeeBonus } : {}),
    savedRolls: state.savedRolls,
    tree: session.data.nodes.map((node, i) => ({
      node: i + 1,
      parent: node.parent,
      actor: node.actor,
      ...(node.undoneAfterAlert ? { undoneAfterAlert: true } : {}),
      action: node.action,
      dice: session.states[i + 1].dice ?? session.states[i + 1].log.at(-1)?.dice ?? null,
    })),
    compact: toCompact(session),
  };
}
