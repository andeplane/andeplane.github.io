import { lazy, StrictMode, Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import {
  bonusEarned,
  boxPoints,
  isGameOver,
  isVariant,
  keepOfHold,
  noHold,
  RULES,
  rerollsLeft,
  totalScore,
  type Action,
  type CategoryId,
  type GameState,
  type VariantId,
} from "./engine.ts";
import type { Evaluation, HintResult } from "./hints.ts";
import { DieFace, GameIcon } from "./GameIcon.tsx";
import {
  boxName,
  formatLoss,
  formatScore,
  isLoss,
  optionLabel,
  rollsLeft,
} from "./labels.ts";
import { Scorecard } from "./Scorecard.tsx";
import {
  anyUndoneAfterAlert,
  appendAction,
  createSession,
  currentState,
  decodeShare,
  describeNode,
  encodeShare,
  fromCompact,
  HASH_PREFIX,
  isFinished,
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
  storageKey,
  toCompact,
  variantOfSession,
  usedBestMove,
  wentBack,
  type Session,
  type SessionNode,
} from "./session.ts";
import { formatQualityLoss, HINT_QUALITY, qualitySentence } from "./hintQuality.ts";
import { SiteCredit } from "./SiteCredit.tsx";
import { WorkerSolver } from "./solverClient.ts";
import type { HintOption } from "./solverTypes.ts";
import { track } from "./usage.ts";
import { IN_APP, SHARE_BASE, setupApp } from "./app.ts";
import {
  ALERT_LEVEL_KEY,
  bestMoveHighlight,
  isDecision,
  mistakeThreshold,
  PERFECT_PLAY_AVERAGE,
  parseAlertLevel,
  reviewDecision,
  shouldAlert,
  summarize,
  type AlertLevel,
  type BestMoveHighlight,
  type DecisionReview,
} from "./mistakes.ts";
import {
  addGame,
  hasGame,
  isClean,
  learningUsed,
  loadStats,
  markLearning,
  markNotMine,
  saveStats,
  summarizeStats,
  type PersonalStats,
} from "./personalStats.ts";
import {
  AlertSetting,
  GameSummary,
  MistakeAlert,
  PersonalStatsPanel,
  GameChooser,
  INTRO_KEY,
  IntroDialog,
  ReplaceGameDialog,
  uncleanReasons,
  type IncomingGame,
} from "./PlayCoach.tsx";
import "./styles.css";
import "./theme.css";
import { DiceTray } from "./dice3d/DiceTray.tsx";
import { waitForRoll } from "./dice3d/rollSync.ts";
import { Celebrations } from "./effects/Celebrations.tsx";
import { isLoss as isRealLoss } from "./labels.ts";

const LEARNING_KEY = "maxi-yatzy-learning";
const ROLL_MS = 420;

const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const randomSeed = () => crypto.getRandomValues(new Uint32Array(1))[0];

function seedFromUrl(): number | null {
  const text = new URLSearchParams(location.search).get("seed");
  if (text === null || !/^\d{1,10}$/.test(text)) return null;
  const seed = Number(text);
  return seed <= 0xffffffff ? seed : null;
}

/** Average final score of perfect play: Maxi from 8M simulated games, Yahtzee exact. */
const PERFECT_AVERAGE: Record<VariantId, number> = { maxi: PERFECT_PLAY_AVERAGE, yahtzee: 254.6 };
const VARIANT_KEY = "yahtzee-game-variant";

/**
 * The game to show: ?game= in the address; links from before Yahtzee was
 * added (a seed or a shared game without ?game=) are Maxi; otherwise the
 * player's last choice, and Yahtzee the first time.
 */
function initialVariant(): VariantId {
  const params = new URLSearchParams(location.search);
  const named = params.get("game");
  if (isVariant(named)) return named;
  if (params.has("seed") || location.hash.startsWith(HASH_PREFIX)) return "maxi";
  try {
    const stored = localStorage.getItem(VARIANT_KEY);
    if (isVariant(stored)) return stored;
  } catch {
    /* No storage: the default. */
  }
  return "yahtzee";
}

function savedSession(variant: VariantId): Session | null {
  try {
    const text = localStorage.getItem(storageKey(variant));
    const session = text ? fromCompact(JSON.parse(text)) : null;
    return session && variantOfSession(session) === variant ? session : null;
  } catch {
    return null; // A damaged save must not prevent playing.
  }
}

/**
 * The game to show when the page opens. A different ?seed= in the address
 * starts that game, unless an unfinished game is saved: then the player is
 * asked first (`incoming`). A shared game in the fragment is handled by the
 * loading effect in Game, which asks in the same way.
 */
function initialSession(variant: VariantId): {
  session: Session;
  how: "new" | "seed_link" | null;
  incoming: IncomingGame | null;
} {
  const saved = savedSession(variant);
  const seed = seedFromUrl();
  if (location.hash.startsWith(HASH_PREFIX))
    return { session: saved ?? createSession(seed ?? randomSeed(), variant), how: null, incoming: null };
  if (seed !== null && saved?.data.seed !== seed) {
    if (saved && isUnfinished(saved)) return { session: saved, how: null, incoming: { kind: "seed", seed } };
    return { session: createSession(seed, variant), how: "seed_link", incoming: null };
  }
  if (saved) return { session: saved, how: null, incoming: null };
  return { session: createSession(randomSeed(), variant), how: "new", incoming: null };
}

/** Puts the current game's seed (and which game) in the address and drops a shared game's fragment. */
function showSeedInAddress(seed: number, variant: VariantId) {
  const url = new URL(location.href);
  url.searchParams.set("game", variant);
  url.searchParams.set("seed", String(seed));
  url.hash = "";
  window.history.replaceState(window.history.state, "", url);
}

const keepKey = (keep: readonly number[]) => keep.join("");
const storage = () => {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
};

/**
 * The game. `nav` is the site navigation, shown at the top of the game's
 * header while the Play view is shown (null while another view is), so on
 * phones it shares the compact top area with the game's controls.
 */
function Game({
  nav,
  variant,
  onChooseGame,
}: {
  nav: ReactNode;
  variant: VariantId;
  onChooseGame: (variant: VariantId) => void;
}) {
  const rules = RULES[variant];
  const [start] = useState(() => initialSession(variant));
  const [session, setSession] = useState(start.session);
  const sessionRef = useRef(session);
  const state = currentState(session);
  const [gameKey, setGameKey] = useState(0);
  const [hold, setHold] = useState<boolean[]>(() => [...state.held]);
  const [learning, setLearning] = useState(() => {
    try {
      return localStorage.getItem(LEARNING_KEY) === "1";
    } catch {
      return false;
    }
  });
  const [hint, setHint] = useState<{ key: string; result: HintResult } | null>(null);
  const [evaluations, setEvaluations] = useState<Record<string, Evaluation | null>>({});
  const [busy, setBusy] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [rolling, setRolling] = useState<{ id: number; dice: boolean[] } | null>(null);
  /** Best move's highlight for the position it was asked at (hintKey); the player makes the move. */
  const [best, setBest] = useState<{ key: string; highlight: BestMoveHighlight } | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loadingShared, setLoadingShared] = useState(() => location.hash.startsWith(HASH_PREFIX));
  const [sharing, setSharing] = useState(false);
  const [shareMessage, setShareMessage] = useState("");
  const [shareFallback, setShareFallback] = useState("");
  const [historyOpen, setHistoryOpen] = useState(false);
  /** The game options (New game, Share, mistake alerts) on phones, behind the ⋯ button. */
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const [rulesOpen, setRulesOpen] = useState(false);
  /** The game selection dialog (Yahtzee or Maxi Yahtzee). */
  const [chooserOpen, setChooserOpen] = useState(false);
  /** What this is: shown on the first visit, and again from "How it works". */
  const [introOpen, setIntroOpen] = useState(() => {
    try {
      return localStorage.getItem(INTRO_KEY) !== "1";
    } catch {
      return false;
    }
  });
  const closeIntro = () => {
    setIntroOpen(false);
    try {
      localStorage.setItem(INTRO_KEY, "1");
    } catch {
      /* Shown again next visit; harmless. */
    }
  };
  const solver = useRef<WorkerSolver | null>(null);
  const locked = useRef(false);
  const generation = useRef(0);
  /** True once a hint of this game fell back to the provisional source. */
  const usedProvisional = useRef(false);
  const finished = useRef(new Set<string>());
  // Play mode's coach: every decision is reviewed with the hint of its position.
  const [alertLevel, setAlertLevel] = useState<AlertLevel>(() => parseAlertLevel(storage()?.getItem(ALERT_LEVEL_KEY)));
  const [reviews, setReviews] = useState<Record<string, DecisionReview | null>>({});
  const [mistake, setMistake] = useState<{ key: string; node: number; review: DecisionReview } | null>(null);
  const [stats, setStats] = useState<PersonalStats>(() => loadStats(storage(), variant));
  const statsRef = useRef(stats);
  statsRef.current = stats;
  const [statsOpen, setStatsOpen] = useState(false);
  /** A game from the address waiting for the player's answer (an unfinished game would be replaced). */
  const [incoming, setIncoming] = useState<IncomingGame | null>(start.incoming);
  const hintCache = useRef(new Map<string, Promise<HintResult>>());
  /** Decisions whose mistake alert was shown (game key:node). */
  const alerted = useRef(new Set<string>());
  const gameKeyRef = useRef(gameKey);
  gameKeyRef.current = gameKey;
  const learningRef = useRef(learning);
  learningRef.current = learning;
  const alertLevelRef = useRef(alertLevel);
  alertLevelRef.current = alertLevel;

  const hintKey = `${gameKey}:${session.data.cursor}`;
  const currentHint = hint?.key === hintKey ? hint.result : null;
  /** Best move's highlight, while the position it was asked at is shown. */
  const shownBest = best?.key === hintKey && !rolling ? best.highlight : null;

  useEffect(() => {
    const instance = new WorkerSolver();
    solver.current = instance;
    hintCache.current.clear();
    return () => instance.terminate();
  }, []);

  useEffect(() => {
    if (start.how) track("Game Started", { how: start.how, game: variant });
  }, [start]);

  // The seed in the address, so a reload or a copied address names this game.
  useEffect(() => {
    const url = new URL(location.href);
    url.searchParams.set("game", variant);
    url.searchParams.set("seed", String(session.data.seed));
    window.history.replaceState(window.history.state, "", url);
  }, [session.data.seed, variant]);

  useEffect(() => {
    if (loadingShared) return;
    try {
      localStorage.setItem(storageKey(variant), JSON.stringify(toCompact(session)));
    } catch {
      setError("Could not save the game in this browser. Use Share or Download log to keep a copy.");
    }
  }, [session, loadingShared]);

  const updateSession = useCallback((next: Session, newGame = false) => {
    sessionRef.current = next;
    setSession(next);
    setHold([...currentState(next).held]);
    setBest(null);
    setShareMessage("");
    setShareFallback("");
    if (newGame) {
      setGameKey((k) => k + 1);
      setEvaluations({});
      setReviews({});
      setMistake(null);
      hintCache.current.clear();
      alerted.current.clear();
      usedProvisional.current = false;
    }
  }, []);

  /** Replaces the game with one from a shared or replay link. */
  const openShared = useCallback(
    (shared: Session) => {
      generation.current++;
      locked.current = false;
      setBusy(false);
      setRolling(null);
      updateSession(shared, true);
      setStats((current) => {
        const next = markNotMine(current, shared.data.seed);
        saveStats(storage(), next, variant);
        return next;
      });
      setMessage("Shared game loaded. Back and History show how it was played.");
      setError("");
      track("Game Started", { how: "shared_link", game: variant });
      showSeedInAddress(shared.data.seed, variant);
    },
    [updateSession],
  );

  // A shared game in the address replaces the saved one; an unfinished game
  // is replaced only if the player says so (see `incoming`).
  useEffect(() => {
    let canceled = false;
    const load = () => {
      if (!location.hash.startsWith(HASH_PREFIX)) return;
      setLoadingShared(true);
      decodeShare(location.hash)
        .then((shared) => {
          if (canceled) return;
          if (variantOfSession(shared) !== variant) {
            setError(`This link is a game of ${RULES[variantOfSession(shared)].name}. Switch to it at the top, then open the link again.`);
            return;
          }
          const current = sessionRef.current;
          if (sameGame(current, shared)) {
            // The player's own game (a link they shared): it is already here.
            showSeedInAddress(current.data.seed, variant);
            setMessage("This link is your own game, already open here.");
            return;
          }
          if (isUnfinished(current)) {
            setIncoming({ kind: "shared", session: shared });
            return;
          }
          openShared(shared);
        })
        .catch(() => {
          if (!canceled)
            setError("This shared game is invalid or could not be loaded. Your saved game is still here.");
        })
        .finally(() => !canceled && setLoadingShared(false));
    };
    load();
    window.addEventListener("hashchange", load);
    return () => {
      canceled = true;
      window.removeEventListener("hashchange", load);
    };
  }, [updateSession, openShared]);

  /** The player's answer about a game from the address: open it, or keep the current game. */
  function answerIncoming(open: boolean) {
    const request = incoming;
    setIncoming(null);
    if (!request) return;
    if (!open) {
      showSeedInAddress(sessionRef.current.data.seed, variant);
      setMessage("Your game is kept; the link was not opened.");
      return;
    }
    if (request.kind === "shared") {
      openShared(request.session);
      return;
    }
    generation.current++;
    locked.current = false;
    setBusy(false);
    setRolling(null);
    updateSession(createSession(request.seed, variant), true);
    setMessage(`Game ${request.seed}. Roll to start turn 1.`);
    setError("");
    track("Game Started", { how: "seed_link", game: variant });
  }

  /** Closes the options menu after a choice in it; focus goes back to ⋯ rather than to the hidden button. */
  function closeMenu() {
    if (!menuOpen) return;
    setMenuOpen(false);
    menuButtonRef.current?.focus();
  }

  // The options menu closes on a tap outside it and on Escape (focus back on its button).
  useEffect(() => {
    if (!menuOpen) return;
    const outside = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!menuRef.current?.contains(target) && !menuButtonRef.current?.contains(target)) setMenuOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setMenuOpen(false);
      menuButtonRef.current?.focus();
    };
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("keydown", escape);
    };
  }, [menuOpen]);

  /** The hint of the position at a node, requested once per game and node. */
  function hintFor(node: number, at: GameState): Promise<HintResult> {
    const key = `${gameKeyRef.current}:${node}`;
    let promise = hintCache.current.get(key);
    if (!promise) {
      promise = solver.current!.hintResult(at);
      hintCache.current.set(key, promise);
      promise.catch(() => hintCache.current.delete(key));
    }
    return promise;
  }

  // The hint for the current decision: shown in Learning; in Play it is ready
  // before the player acts, for the mistake alert.
  useEffect(() => {
    if (!solver.current) return;
    let canceled = false;
    hintFor(session.data.cursor, state)
      .then((result) => {
        if (result.source === "provisional") usedProvisional.current = true;
        if (!canceled) setHint({ key: hintKey, result });
      })
      .catch((e: Error) => !canceled && setError(`Hint failed: ${e.message}`));
    return () => {
      canceled = true;
    };
    // state is determined by hintKey
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hintKey]);

  // Learning: evaluate every decision on the current line that has not been evaluated.
  const path = pathToCursor(session);
  const decisionNodes = path.filter((node) => session.states[session.data.nodes[node - 1].parent].dice !== null);
  const missing = decisionNodes.filter((node) => !(`${gameKey}:${node}` in evaluations));
  const missingKey = missing.join(",");
  useEffect(() => {
    if (!learning || !missing.length || !solver.current) return;
    let canceled = false;
    (async () => {
      for (const node of missing) {
        const { parent, action } = sessionRef.current.data.nodes[node - 1];
        const before = sessionRef.current.states[parent];
        const evaluation = await solver.current!.evaluate(before, action).catch(() => null);
        if (canceled) return;
        setEvaluations((all) => ({ ...all, [`${gameKey}:${node}`]: evaluation }));
      }
    })();
    return () => {
      canceled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [learning, missingKey, gameKey]);

  const lineEvaluations = decisionNodes
    .map((node) => evaluations[`${gameKey}:${node}`])
    .filter((e): e is Evaluation => !!e);
  const totalLoss = lineEvaluations.reduce((sum, e) => sum + e.loss, 0);
  const lastNode = session.data.cursor;
  const lastEvaluation = lastNode ? evaluations[`${gameKey}:${lastNode}`] : undefined;
  const provisionalLine = lineEvaluations.some((e) => e.source === "provisional");
  const approximateLine = lineEvaluations.some((e) => !e.exact);
  // Every decision on the current line is reviewed (for the summary and the
  // statistics), also those made before this page was opened.
  const unreviewed = decisionNodes.filter((node) => !(`${gameKey}:${node}` in reviews));
  const unreviewedKey = unreviewed.join(",");
  useEffect(() => {
    if (!unreviewed.length || !solver.current) return;
    let canceled = false;
    (async () => {
      for (const node of unreviewed) {
        const { parent, action } = sessionRef.current.data.nodes[node - 1];
        const before = sessionRef.current.states[parent];
        const review = await hintFor(parent, before).then(
          (result) => reviewDecision(result.hint, before, action, result),
          () => null,
        );
        if (canceled) return;
        setReviews((all) => ({ ...all, [`${gameKey}:${node}`]: review }));
      }
    })();
    return () => {
      canceled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unreviewedKey, gameKey]);
  const gameReview = summarize(
    decisionNodes.map((node) => reviews[`${gameKey}:${node}`]),
    mistakeThreshold(alertLevel),
  );
  const gameOver = isGameOver(state);
  /**
   * Perfect streak: decisions in a row, up to now on this line, that lost
   * nothing against perfect play (the hint's best option). Decisions still
   * being reviewed neither count nor break it.
   */
  const streak = (() => {
    let count = 0;
    for (let i = decisionNodes.length - 1; i >= 0; i--) {
      const review = reviews[`${gameKey}:${decisionNodes[i]}`];
      if (review === undefined) continue;
      if (review === null || isRealLoss(review.loss)) break;
      count++;
    }
    return { count };
  })();

  // A finished game of the player's is added to the personal statistics once.
  useEffect(() => {
    const seed = session.data.seed;
    if (!gameOver || gameReview.pending > 0 || loadingShared) return;
    if (hasGame(stats, seed) || stats.notMine.includes(seed)) return;
    const undoneAfterAlert = anyUndoneAfterAlert(session);
    const usedBack = wentBack(session);
    const bestMoveUsed = usedBestMove(session);
    const usedLearning = learning || learningUsed(stats, seed);
    const next = addGame(stats, {
      seed,
      score: totalScore(state),
      // Rough (fallback) and failed reviews are left out: then the sum is incomplete.
      lost: gameReview.reviewed > 0 ? gameReview.lost : null,
      lostIncomplete: gameReview.reviewed < decisionNodes.length,
      mistakes: gameReview.mistakes,
      bonus: bonusEarned(state),
      clean: isClean({ usedBack, usedBestMove: bestMoveUsed, usedLearning }),
      usedBack,
      undoneAfterAlert,
      usedBestMove: bestMoveUsed,
      usedLearning,
      finishedAt: Date.now(),
    });
    setStats(next);
    saveStats(storage(), next, variant);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameOver, gameReview.pending, session, loadingShared, stats]);

  // Learning used during a game keeps it out of the clean games.
  useEffect(() => {
    if (!learning || gameOver || stats.learningSeeds.includes(session.data.seed)) return;
    const next = markLearning(stats, session.data.seed);
    setStats(next);
    saveStats(storage(), next, variant);
  }, [learning, gameOver, session.data.seed, stats]);

  /** Reviews a decision the player just made and shows the alert if it cost enough. */
  function reviewLive(node: number, parent: number, before: GameState, action: Action) {
    const game = gameKeyRef.current;
    const key = `${game}:${node}`;
    hintFor(parent, before).then(
      (result) => {
        if (game !== gameKeyRef.current) return;
        const review = reviewDecision(result.hint, before, action, result);
        setReviews((all) => ({ ...all, [key]: review }));
        if (review && !learningRef.current && shouldAlert(review.loss, alertLevelRef.current)) {
          alerted.current.add(key);
          setMistake({ key, node, review });
        }
      },
      () => {},
    );
  }

  function changeAlertLevel(level: AlertLevel) {
    setAlertLevel(level);
    setMistake(null);
    try {
      localStorage.setItem(ALERT_LEVEL_KEY, level);
    } catch {
      /* Not remembered; still works for this visit. */
    }
    track("Alert Level Changed", { level });
  }

  const hintKind = !currentHint
    ? ""
    : currentHint.source === "provisional"
      ? "provisional"
      : currentHint.exact
        ? "exact"
        : "near-optimal";

  function commit(action: Action, actor: SessionNode["actor"]) {
    const parent = sessionRef.current.data.cursor;
    const before = currentState(sessionRef.current);
    const next = appendAction(sessionRef.current, action, actor);
    updateSession(next);
    if (actor === "player" && isDecision(before, action)) reviewLive(next.data.cursor, parent, before, action);
    const after = currentState(next);
    const key = `${next.data.seed}:${next.data.cursor}`;
    if (isGameOver(after) && !finished.current.has(key)) {
      finished.current.add(key);
      track("Game Finished", {
        game: variant,
        score: totalScore(after),
        bonus: bonusEarned(after),
        // Learning used at any time during the game, not only the toggle now.
        learning: learningRef.current || learningUsed(statsRef.current, next.data.seed),
        used_best_move: usedBestMove(next),
        hints: usedProvisional.current ? "provisional" : "solver",
        alerts: alertLevelRef.current,
        undone_after_alert: anyUndoneAfterAlert(next),
      });
    }
  }

  async function performRoll(holdMask: readonly boolean[], actor: SessionNode["actor"]) {
    const before = currentState(sessionRef.current);
    const first = before.dice === null;
    const action: Action = { type: "roll", hold: first ? noHold(variant) : [...holdMask] };
    const mine = generation.current;
    commit(action, actor);
    if (reducedMotion()) return;
    const id = Date.now();
    setRolling({ id, dice: action.hold.map((h) => !h) });
    await waitForRoll(ROLL_MS);
    if (mine === generation.current) setRolling((r) => (r?.id === id ? null : r));
  }

  async function run(task: () => Promise<void>) {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setError("");
    try {
      await task();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }

  const roll = () =>
    run(async () => {
      setMistake(null);
      setMessage("");
      await performRoll(hold, "player");
    });

  const pick = (category: CategoryId) =>
    run(async () => {
      const current = currentState(sessionRef.current);
      if (current.dice === null) return;
      const points = boxPoints(current, category);
      const saved = rules.savesRolls ? rerollsLeft(current) : 0;
      setMistake(null);
      commit({ type: points || !rules.canStrike ? "score" : "strike", category }, "player");
      const zero = rules.zeroWord === "scratch" ? "scratched" : "struck";
      setMessage(
        `${points ? `${boxName(category)}: ${points} points` : `${boxName(category)} ${zero} (0)`}${saved ? `, ${saved} roll${saved === 1 ? "" : "s"} saved` : ""}.`,
      );
    });

  /**
   * Best move shows the best decision and leaves it to the player: the dice to
   * hold and to reroll, the box to fill, or the first roll. It never acts and
   * never changes the holds. Pressed again, it hides. It marks the game as
   * not clean.
   */
  const bestMove = () => {
    if (shownBest) {
      setBest(null);
      return;
    }
    void run(async () => {
      setMistake(null);
      const mine = generation.current;
      const snapshot = sessionRef.current;
      const current = currentState(snapshot);
      if (isGameOver(current)) return;
      setThinking(true);
      let result: HintResult;
      try {
        result = await hintFor(snapshot.data.cursor, current);
      } finally {
        setThinking(false);
      }
      if (mine !== generation.current || sessionRef.current.data.cursor !== snapshot.data.cursor) return;
      if (result.source === "provisional") usedProvisional.current = true;
      const highlight = bestMoveHighlight(result);
      if (!highlight) return;
      if (!sessionRef.current.data.bestMoveShown)
        track("Best Move Used", {
          decision: highlight.kind === "firstRoll" ? "first_roll" : highlight.kind,
          turn: current.turn + 1,
        });
      // Recorded in the game (not clean), without touching the player's holds.
      const marked = markBestMoveShown(sessionRef.current);
      sessionRef.current = marked;
      setSession(marked);
      setBest({ key: `${gameKeyRef.current}:${marked.data.cursor}`, highlight });
    });
  };

  // A box Best move points to is scrolled into view if the table or the bar hides it.
  const bestCategory = shownBest?.kind === "box" ? shownBest.box!.category : null;
  useEffect(() => {
    if (!bestCategory) return;
    const row = document.querySelector<HTMLElement>(`.play-page [data-box="${bestCategory}"]`);
    if (!row) return;
    const r = row.getBoundingClientRect();
    const bar = document.querySelector(".play-actions");
    const bottom = bar && getComputedStyle(bar).position === "fixed" ? bar.getBoundingClientRect().top : innerHeight;
    let top = 0;
    const table = document.querySelector(".play-page .game");
    if (table && getComputedStyle(table).position === "sticky") {
      const t = table.getBoundingClientRect();
      if (t.right > r.left && t.left < r.right) top = Math.max(0, t.bottom);
    }
    if (r.top < top + 4 || r.bottom > bottom - 4)
      row.scrollIntoView({ block: "center", behavior: reducedMotion() ? "auto" : "smooth" });
  }, [bestCategory, hintKey]);

  /** Back one step. After a mistake alert (or with Undo on it) the step is marked "undone after alert". */
  function undo(fromAlert = false) {
    if (locked.current || !sessionRef.current.data.cursor) return;
    const node = sessionRef.current.data.cursor;
    const undone = sessionRef.current.data.nodes[node - 1].action;
    let current = sessionRef.current;
    const wasClean = !wentBack(current);
    const afterAlert = fromAlert || alerted.current.has(`${gameKey}:${node}`);
    if (afterAlert) current = markUndoneAfterAlert(current, node);
    const next = rewindSession(current, parentCursor(current));
    updateSession(next);
    // Keep the hold of an undone reroll, so the player can choose again from it.
    if (undone.type === "roll" && currentState(sessionRef.current).dice !== null) setHold([...undone.hold]);
    setMistake(null);
    const nowUnclean = wasClean && wentBack(next) && !isFinished(next);
    setMessage(
      afterAlert
        ? "Decision taken back: choose again. (This game no longer counts as clean.)"
        : nowUnclean
          ? "Back one step. Going back means this game no longer counts as clean."
          : "Back one step. The same choice gives the same dice again.",
    );
    setError("");
    if (fromAlert) track("Mistake Undone", { turn: currentState(sessionRef.current).turn + 1 });
  }

  function seek(cursor: number) {
    if (locked.current) return;
    setMistake(null);
    const wasClean = !wentBack(sessionRef.current);
    const next = rewindSession(sessionRef.current, cursor);
    updateSession(next);
    setMessage(wasClean && wentBack(next) ? "Going back in History means this game no longer counts as clean." : "");
  }

  const replayNext = () =>
    run(async () => {
      const cursor = nextCursor(sessionRef.current);
      if (cursor === undefined) return;
      const node = sessionRef.current.data.nodes[cursor - 1];
      if (node.action.type === "roll" && !reducedMotion()) {
        const id = Date.now();
        updateSession(seekSession(sessionRef.current, cursor));
        setRolling({ id, dice: node.action.hold.map((h) => !h) });
        await waitForRoll(ROLL_MS);
        setRolling(null);
      } else updateSession(seekSession(sessionRef.current, cursor));
    });

  function newGame() {
    if (locked.current) return;
    generation.current++;
    updateSession(createSession(randomSeed(), variant), true);
    const url = new URL(location.href);
    url.hash = "";
    window.history.replaceState(window.history.state, "", url);
    setMessage("New game. Roll to start turn 1.");
    setError("");
    track("Game Started", { how: "new", game: variant });
  }

  function toggleLearning() {
    const next = !learning;
    setLearning(next);
    try {
      localStorage.setItem(LEARNING_KEY, next ? "1" : "0");
    } catch {
      /* Not remembered; still works for this visit. */
    }
    track("Learning Toggled", { on: next });
  }

  async function share() {
    if (sharing || loadingShared) return;
    const snapshot = sessionRef.current;
    setSharing(true);
    setShareMessage("");
    setShareFallback("");
    try {
      // The app shares a link to the web version of the game.
      const url = new URL(SHARE_BASE ?? location.href);
      url.searchParams.delete("view");
      url.searchParams.set("game", variant);
      url.searchParams.set("seed", String(snapshot.data.seed));
      url.hash = await encodeShare(snapshot);
      track("Game Shared", { finished: isGameOver(currentState(snapshot)) });
      try {
        await navigator.clipboard.writeText(url.toString());
        setShareMessage(`Link copied: game ${snapshot.data.seed} at step ${snapshot.data.cursor}.`);
      } catch {
        setShareMessage("Copy this link to share the game:");
        setShareFallback(url.toString());
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not create the link.");
    } finally {
      setSharing(false);
    }
  }

  function downloadLog() {
    const snapshot = sessionRef.current;
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(sessionLog(snapshot), null, 2)], { type: "application/json" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = `${variant === "maxi" ? "maxi-yahtzee" : "yahtzee"}-${snapshot.data.seed}-step-${snapshot.data.cursor}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    track("Log Downloaded", { finished: isGameOver(currentState(snapshot)) });
  }

  const over = isGameOver(state);
  const rolled = state.dice !== null;
  const left = rollsLeft(state);
  const canReroll = rolled && rerollsLeft(state) > 0;
  const allHeld = hold.every(Boolean);
  const disabled = busy || loadingShared;
  const canRoll = !over && (!rolled || (canReroll && !allHeld));
  const options = currentHint?.hint.options ?? [];
  const bestOption = options[0];
  const holdOption =
    rolled && canReroll && !allHeld
      ? options.find(
          (o): o is HintOption & { kind: "reroll" } =>
            o.kind === "reroll" && keepKey(o.keep) === keepKey(keepOfHold(state.dice!, hold)),
        )
      : undefined;

  function toggleDie(i: number) {
    if (disabled || !canReroll || over) return;
    const next = !hold[i];
    // Following Best move's advice keeps it on the table; anything else clears it.
    if (shownBest && (shownBest.kind !== "reroll" || shownBest.hold![i] !== next)) setBest(null);
    setHold((h) => h.map((v, j) => (j === i ? !v : v)));
  }

  let rollLabel: string;
  let rollDetail: string;
  if (over) [rollLabel, rollDetail] = ["Game over", ""];
  else if (!rolled)
    [rollLabel, rollDetail] = [
      "Roll",
      rules.savesRolls ? `then ${left.turn} + ${state.savedRolls} saved` : `then ${left.turn} rerolls`,
    ];
  else if (!canReroll) [rollLabel, rollDetail] = ["No rolls left", "pick a box"];
  else if (allHeld) [rollLabel, rollDetail] = ["Roll", "release a die first"];
  else
    [rollLabel, rollDetail] = [
      "Roll",
      rules.savesRolls ? `${left.turn} left + ${left.saved} saved` : `${left.turn} left`,
    ];

  const status = over
    ? `Final score ${totalScore(state)}.`
    : !rolled
      ? `Roll to start turn ${state.turn + 1}.`
      : canReroll
        ? "Tap dice to hold them, then roll again, or pick a box."
        : "No rolls left: pick a box.";

  return (
    <main className="play-page">
      <div className="top-bar">
        {nav}
        {/* Wide screens: title and New game/Share, then mode and alerts (two rows).
            Phones and short screens: one row of title, mode and ⋯, which opens
            New game, Share and the alert setting (.game-menu). */}
        <header className="header">
          <div className="game-title">
            <GameIcon name="dice" />
            <h1>
              <button
                type="button"
                className="game-choice"
                onClick={() => setChooserOpen(true)}
                aria-haspopup="dialog"
                title="Choose game"
                data-choose-game
              >
                <span className="game-choice-name">{rules.name}</span>
                <svg className="game-choice-caret" viewBox="0 0 12 12" aria-hidden="true">
                  <path d="M3 4.5 6 7.5 9 4.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            </h1>
          </div>
          <div className="header-tools">
            <div className="mode-switch" role="group" aria-label="Play mode">
              <button aria-pressed={!learning} onClick={() => learning && toggleLearning()}>
                Play
              </button>
              <button aria-pressed={learning} onClick={() => !learning && toggleLearning()}>
                Learning
              </button>
            </div>
            <button
              type="button"
              className="menu-button"
              ref={menuButtonRef}
              aria-expanded={menuOpen}
              aria-controls="game-menu"
              aria-label="Game options"
              title="Game options"
              onClick={() => setMenuOpen((open) => !open)}
            >
              <GameIcon name="more" />
            </button>
            <div
              className="game-menu"
              id="game-menu"
              ref={menuRef}
              role="group"
              aria-label="Game options"
              data-open={menuOpen ? "" : undefined}
            >
              <div className="new-games">
                <button
                  onClick={() => {
                    closeMenu();
                    newGame();
                  }}
                  disabled={disabled}
                >
                  <GameIcon name="new" />
                  <span>New game</span>
                </button>
                <button
                  className="share-button"
                  onClick={() => {
                    closeMenu();
                    void share();
                  }}
                  disabled={sharing || loadingShared}
                >
                  <GameIcon name="share" />
                  <span>{sharing ? "Preparing link…" : "Share"}</span>
                </button>
                <button
                  className="choose-game-button"
                  onClick={() => {
                    closeMenu();
                    setChooserOpen(true);
                  }}
                  aria-haspopup="dialog"
                  data-choose-game-menu
                >
                  <GameIcon name="dice" />
                  <span>Choose game</span>
                </button>
              </div>
              {!learning && <AlertSetting level={alertLevel} onChange={changeAlertLevel} />}
            </div>
          </div>
        </header>
        {(shareMessage || shareFallback) && (
          <div className="share-result" role="status">
            <span>{shareMessage}</span>
            {shareFallback && (
              <input aria-label="Game link" readOnly value={shareFallback} onFocus={(e) => e.currentTarget.select()} />
            )}
          </div>
        )}
      </div>
      <div className="play-layout">
        <div className="play-left">
          <section className={`game ${over ? "game-over" : ""}`} aria-label="Dice table">
            <div className="table-status">
              <span>
                Turn <strong>{Math.min(state.turn + 1, rules.ids.length)} of {rules.ids.length}</strong>
              </span>
              <span>
                Score <strong data-score>{totalScore(state)}</strong>
              </span>
              {rules.savesRolls ? (
                <span>
                  Saved rolls <strong data-saved>{rolled ? left.saved : state.savedRolls}</strong>
                </span>
              ) : (
                <span
                  className={`streak ${streak.count >= 5 ? "streak-hot" : ""}`}
                  data-streak={streak.count}
                  title="Decisions in a row that matched perfect play"
                >
                  <GameIcon name="check" /> Perfect streak <strong>{streak.count}</strong>
                </span>
              )}
            </div>
            {over ? (
              <div className="final">
                <GameIcon name="check" />
                <div>
                  <strong>Final score {totalScore(state)}</strong>
                  <span>
                    {bonusEarned(state) ? "Upper bonus earned" : "No upper bonus"}
                    {state.yahtzeeBonus ? ` · Yahtzee bonus +${state.yahtzeeBonus}` : ""}
                  </span>
                </div>
              </div>
            ) : (
              <DiceTray
                dice={state.dice}
                held={hold.map((h) => rolled && h)}
                rolling={rolling}
                canToggle={!disabled && canReroll}
                onToggle={toggleDie}
                suggest={shownBest?.kind === "reroll" ? shownBest.hold : null}
                count={rules.diceCount}
              />
            )}
            {shownBest ? (
              // Best move's advice in words; the dice or the box are marked too.
              <p
                className="table-message best-line"
                aria-live="polite"
                data-best-move={shownBest.kind}
                data-best-hold={shownBest.hold?.map(Number).join("") ?? undefined}
                data-best-box={shownBest.box?.category ?? undefined}
              >
                <GameIcon name="best" />
                <span>{shownBest.text}</span>
              </p>
            ) : (
              <p className="table-message" aria-live="polite">
                {message || status}
              </p>
            )}
          </section>
          <div className="play-actions">
            <button className="back-button" onClick={() => undo()} disabled={disabled || !session.data.cursor}>
              <GameIcon name="back" />
              <span>Back</span>
            </button>
            {over ? (
              <button className="primary" onClick={newGame} disabled={disabled}>
                <GameIcon name="new" />
                <span>New game</span>
              </button>
            ) : (
              <>
                <button
                  className="best-button"
                  onClick={bestMove}
                  disabled={disabled}
                  aria-pressed={!!shownBest}
                  aria-label="Show best move"
                  title="Shows the best move; you make it"
                >
                  <GameIcon name="best" />
                  <span>{thinking ? "Thinking…" : "Best move"}</span>
                </button>
                <button
                  className={`primary roll-button ${shownBest?.kind === "firstRoll" ? "suggested" : ""}`}
                  onClick={() => void roll()}
                  disabled={disabled || !canRoll}
                  data-roll
                >
                  <GameIcon name="roll" />
                  <span className="roll-text">
                    <span>{rollLabel}</span>
                    {rollDetail && <small>({rollDetail})</small>}
                  </span>
                </button>
              </>
            )}
          </div>
          {learning && (
            <section
              className="learning-analysis"
              aria-label="Learning"
              aria-live="polite"
              data-best={currentHint?.hint.expectedFinalScore ?? ""}
              data-loss={totalLoss}
            >
              <div className="learning-head">
                <div className="round-target">
                  <span>{over ? "Final score" : "Best expected final score"}</span>
                  <strong>
                    {over ? totalScore(state) : currentHint ? formatScore(currentHint.hint.expectedFinalScore) : "…"}
                  </strong>
                </div>
                <span
                  className={`hint-source ${hintKind === "provisional" ? "provisional" : ""}`}
                  data-hint-source={hintKind}
                  title={hintKind === "near-optimal" ? qualitySentence() : undefined}
                >
                  {!currentHint
                    ? "Calculating…"
                    : hintKind === "exact"
                      ? variant === "yahtzee"
                        ? "Exact"
                        : "Exact (endgame)"
                      : hintKind === "near-optimal"
                        ? "Near-optimal"
                        : "Provisional hints"}
                </span>
              </div>
              <div className="evaluation-detail">
                <span>
                  Lost so far{" "}
                  {isLoss(totalLoss) ? (
                    <strong className="evaluation-loss" data-total-loss>
                      {formatLoss(totalLoss)}
                    </strong>
                  ) : (
                    <strong data-total-loss>0</strong>
                  )}
                  {missing.length > 0 && <small> (evaluating…)</small>}
                  {provisionalLine ? (
                    <small> (provisional)</small>
                  ) : (
                    approximateLine && <small> (near-optimal)</small>
                  )}
                </span>
                {lastEvaluation && (
                  <span className={isLoss(lastEvaluation.loss) ? "move-mistake" : "move-preserved"}>
                    {isLoss(lastEvaluation.loss)
                      ? `Last choice ${formatLoss(lastEvaluation.loss)}`
                      : "Last choice: best kept"}
                  </span>
                )}
              </div>
              {!over && rolled && currentHint && (
                <>
                  <p className="your-choice">
                    {holdOption ? (
                      <>
                        Rolling with these dice held: <strong>{formatScore(holdOption.expectedFinalScore)}</strong>
                        {isLoss(currentHint.hint.expectedFinalScore - holdOption.expectedFinalScore) && (
                          <strong className="evaluation-loss">
                            {" "}
                            {formatLoss(currentHint.hint.expectedFinalScore - holdOption.expectedFinalScore)}
                          </strong>
                        )}
                      </>
                    ) : canReroll ? (
                      "Hold fewer dice to compare a reroll, or compare the boxes below."
                    ) : (
                      "No rolls left: compare the boxes below."
                    )}
                  </p>
                  <ol className="options" aria-label="Top options">
                    {options.slice(0, 6).map((option, index) => {
                      const loss = currentHint.hint.expectedFinalScore - option.expectedFinalScore;
                      const mine = option === holdOption;
                      return (
                        <li key={index} className={`${index === 0 ? "top" : ""} ${mine ? "mine" : ""}`}>
                          <span className="option-label">
                            {optionLabel(option)}
                            {mine && <small> · your hold</small>}
                          </span>
                          <span className="option-value">{formatScore(option.expectedFinalScore)}</span>
                          <span className={`option-loss ${isLoss(loss) ? "evaluation-loss" : ""}`}>
                            {isLoss(loss) ? formatLoss(loss) : "best"}
                          </span>
                        </li>
                      );
                    })}
                  </ol>
                </>
              )}
              {hintKind === "near-optimal" && <p className="provisional-note">{qualitySentence()}</p>}
              {hintKind === "provisional" && (
                <p className="provisional-note">
                  Provisional hints: the hint data could not be loaded, so later turns are valued by a rough estimate
                  (exact only when four or fewer boxes are open), not the optimal strategy.
                </p>
              )}
            </section>
          )}
          {over && (
            <GameSummary
              perfectAverage={PERFECT_AVERAGE[variant]}
              score={totalScore(state)}
              review={gameReview}
              mistakeThreshold={mistakeThreshold(alertLevel)}
              uncleanBecause={uncleanReasons({
                usedBack: wentBack(session),
                usedBestMove: usedBestMove(session),
                // Once the game is recorded, Learning turned on to look back at it
                // does not change it: the record says whether Learning was used.
                usedLearning:
                  (learning && !hasGame(stats, session.data.seed)) || learningUsed(stats, session.data.seed),
              })}
              fromLink={stats.notMine.includes(session.data.seed)}
              onShowStats={() => setStatsOpen(true)}
            />
          )}
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
        </div>
        <Scorecard
          state={state}
          disabled={disabled}
          suggested={
            shownBest?.kind === "box"
              ? { category: shownBest.box!.category, savedRolls: shownBest.box!.savedRolls }
              : null
          }
          bestBox={learning && bestOption?.kind === "box" && rolled && !over ? bestOption.category : null}
          onPick={(category) => void pick(category)}
        />
      </div>
      <footer className="play-footer">
        <span>
          Game <strong data-seed>{session.data.seed}</strong> · Step {session.data.cursor}
        </span>
        <div className="footer-actions">
          <button className="text-button" onClick={() => setIntroOpen(true)} aria-haspopup="dialog" data-how-it-works>
            How it works
          </button>
          <button className="text-button" onClick={() => setHistoryOpen(!historyOpen)} aria-expanded={historyOpen}>
            History
          </button>
          <button className="text-button" onClick={() => setRulesOpen(!rulesOpen)} aria-expanded={rulesOpen}>
            Rules
          </button>
          <button className="text-button" onClick={() => setStatsOpen(!statsOpen)} aria-expanded={statsOpen}>
            My stats
          </button>
        </div>
      </footer>
      {historyOpen && (
        <section className="history-panel" aria-label="Game history">
          <div className="history-heading">
            <h2>Game history</h2>
            <div>
              <button disabled={disabled || !session.data.cursor} onClick={() => undo()}>
                Previous step
              </button>
              <button disabled={disabled || nextCursor(session) === undefined} onClick={() => void replayNext()}>
                Replay next
              </button>
              {!IN_APP && <button onClick={downloadLog}>Download log</button>}
            </div>
          </div>
          <ol>
            <li>
              <button aria-current={session.data.cursor === 0 ? "step" : undefined} onClick={() => seek(0)} disabled={disabled}>
                New game · seed {session.data.seed}
              </button>
            </li>
            {session.data.nodes.map((node, index) => (
              <li key={index + 1}>
                <button
                  aria-current={session.data.cursor === index + 1 ? "step" : undefined}
                  onClick={() => seek(index + 1)}
                  disabled={disabled}
                >
                  <span className="history-number">#{index + 1}</span>{" "}
                  {describeNode(session.states[node.parent], session.states[index + 1], node.action)}
                  <span className="history-meta">
                    {node.actor === "computer" ? "Best move" : "You"}
                    {node.parent !== index ? ` · from #${node.parent}` : ""}
                    {node.undoneAfterAlert ? " · undone after alert" : ""}
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </section>
      )}
      {rulesOpen && (variant === "maxi" ? <RulesPanel /> : <YahtzeeRulesPanel />)}
      {statsOpen && (
        <PersonalStatsPanel
          summary={summarizeStats(stats)}
          perfectAverage={PERFECT_AVERAGE[variant]}
          onClose={() => setStatsOpen(false)}
        />
      )}
      {/* Shown once the dice are at rest, when Undo can act. */}
      {mistake && !learning && !busy && (
        <MistakeAlert
          key={mistake.key}
          review={mistake.review}
          canUndo={session.data.cursor === mistake.node && !loadingShared}
          onUndo={() => undo(true)}
          onDismiss={() => setMistake(null)}
        />
      )}
      {introOpen && !incoming && <IntroDialog variant={variant} onClose={closeIntro} />}
      {chooserOpen && (
        <GameChooser
          current={variant}
          onChoose={(next) => {
            setChooserOpen(false);
            if (next !== variant) onChooseGame(next);
          }}
          onClose={() => setChooserOpen(false)}
        />
      )}
      {incoming && (
        <ReplaceGameDialog
          incoming={incoming}
          current={state}
          onKeep={() => answerIncoming(false)}
          onOpen={() => answerIncoming(true)}
        />
      )}
      <Celebrations state={state} seed={session.data.seed} />
      <SiteCredit />
    </main>
  );
}

function YahtzeeRulesPanel() {
  return (
    <section className="rules">
      <h2>Rules</h2>
      <ul>
        <li>Five dice, thirteen boxes, thirteen turns. Each turn fills one box, with what the dice score there (0 if they do not fit: a scratch).</li>
        <li>Each turn: roll all five, then up to two rerolls of any dice you do not hold.</li>
        <li>Three and Four of a kind and Chance score the sum of all five dice. Full house 25, Small straight (four in a row) 30, Large straight (five in a row) 40, Yahtzee 50.</li>
        <li>+35 bonus when Ones to Sixes reach 63 together (three of each face is “par”).</li>
        <li>
          Each further Yahtzee, once the Yahtzee box holds 50, is worth +100. Joker rules: a Yahtzee rolled after the
          Yahtzee box is filled must go in its own upper box if that is open; otherwise in any lower box, where Full
          house and the straights score in full; otherwise in an upper box for 0.
        </li>
        <li>
          The point is to learn perfect play. Every hint is exact: the solver knows the best decision in every
          position, and perfect play averages 254.6 points. The Perfect streak counts your decisions in a row that
          matched it.
        </li>
        <li>
          Best move marks the best decision and leaves the move to you. A game where you used it, Learning, Back or
          History is not counted as clean in My stats.
        </li>
      </ul>
    </section>
  );
}

function RulesPanel() {
  return (
    <section className="rules">
      <h2>Rules</h2>
      <ul>
        <li>Six dice, twenty boxes, twenty turns. Each turn fills one box, with points or with 0 (a strike).</li>
        <li>
          Each turn: roll all six, then up to two rerolls of any dice you do not hold. Rerolls you do not use are
          saved for later turns, with no limit. Rolls left at the end are lost.
        </li>
        <li>Only the dice that form a combination count. Groups in one box need different values.</li>
        <li>+100 bonus when Ones to Sixes reach 84 together (four of each face is “par”).</li>
        <li>
          Best move marks the best decision (the dice to hold, or the box to fill) and leaves the move to you. A game
          where you used it, Learning, Back or History is not counted as clean in My stats.
        </li>
        <li>
          Learning compares each choice with the best one found by the hint solver. Hints are exact when four or
          fewer boxes are open and near-optimal before that: following them loses on average{" "}
          {formatQualityLoss(HINT_QUALITY.meanLossPerGame)} points per game against the exact optimum.
        </li>
      </ul>
      <p>
        <a href="?view=theory">Scoring of every box and why saved rolls matter</a> ·{" "}
        <a href="https://github.com/andeplane/andeplane.github.io/blob/main/demos/yahtzee/RULES.md" rel="noreferrer">
          Full rules with worked examples
        </a>
      </p>
    </section>
  );
}

const StatisticsPage = lazy(() => import("./StatisticsPage.tsx"));
const TheoryPage = lazy(() => import("./TheoryPage.tsx"));
type Page = "game" | "stats" | "theory";
const requestedPage = (): Page => {
  const view = new URLSearchParams(location.search).get("view");
  return view === "stats" || view === "theory" ? view : "game";
};
const viewName = (page: Page) => (page === "game" ? "play" : page);

function App() {
  const [variant, setVariant] = useState(initialVariant);
  const [page, setPage] = useState(() => (initialVariant() === "maxi" ? requestedPage() : "game"));
  const [visitedGame, setVisitedGame] = useState(page === "game");
  useEffect(() => {
    const update = () => {
      const game = new URLSearchParams(location.search).get("game");
      if (isVariant(game)) setVariant(game);
      const next = isVariant(game) && game !== "maxi" ? "game" : requestedPage();
      setPage(next);
      if (next === "game") setVisitedGame(true);
    };
    window.addEventListener("popstate", update);
    return () => window.removeEventListener("popstate", update);
  }, []);
  const href = (next: Page, game: VariantId = variant) => {
    const url = new URL(location.href);
    if (next === "game") url.searchParams.delete("view");
    else url.searchParams.set("view", next);
    if (game !== variant) url.searchParams.delete("seed");
    url.searchParams.set("game", game);
    url.hash = "";
    return url.toString();
  };
  /** Switches between Yahtzee and Maxi; each keeps its own saved game. */
  const chooseVariant = (next: VariantId) => {
    if (next !== variant) {
      window.history.pushState(null, "", href("game", next));
      try {
        localStorage.setItem(VARIANT_KEY, next);
      } catch {
        /* Not remembered; still works for this visit. */
      }
      setVariant(next);
      track("Game Chosen", { game: next });
    }
    if (page !== "game") {
      if (next === variant) window.history.pushState(null, "", href("game", next));
      setPage("game");
      setVisitedGame(true);
      window.scrollTo({ top: 0 });
    }
  };
  const navigate = (next: Page) => {
    window.history.pushState(null, "", href(next));
    setPage(next);
    if (next === "game") setVisitedGame(true);
    window.scrollTo({ top: 0 });
    track("View Opened", { view: viewName(next) });
  };
  const home = (
    <a className="home-link" href="/">
      ← Anders Hafreager
    </a>
  );
  const tabs = (
    <nav className="site-navigation" aria-label="Main navigation">
      {/* Maxi has its statistics and theory pages; Yahtzee is one page. */}
      {variant === "maxi" &&
      (
        [
          ["game", "Play"],
          ["stats", "Statistics", "Stats"],
          ["theory", "Theory"],
        ] as const
      ).map(([value, label, short]) => (
        <a
          key={value}
          href={href(value)}
          aria-current={page === value ? "page" : undefined}
          onClick={(event) => {
            if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
            event.preventDefault();
            navigate(value);
          }}
        >
          {short ? (
            // The narrowest phones show the short label (styles.css).
            <>
              <span className="nav-long">{label}</span>
              <span className="nav-short">{short}</span>
            </>
          ) : (
            label
          )}
        </a>
      ))}
      {page !== "game" && home}
    </nav>
  );
  // The Play view lays out the views and the home link in its own top area
  // (one row with its header in short landscape); the other views show them above.
  return (
    <>
      {page !== "game" && tabs}
      <div hidden={page !== "game"}>
        {visitedGame && (
          <Game
            key={variant}
            variant={variant}
            onChooseGame={chooseVariant}
            nav={
              page === "game" ? (
                <>
                  {tabs}
                  {home}
                </>
              ) : null
            }
          />
        )}
      </div>
      <Suspense
        fallback={
          <main aria-busy="true">
            <p role="status">Loading page…</p>
          </main>
        }
      >
        {page === "stats" && <StatisticsPage />}
        {page === "theory" && <TheoryPage />}
      </Suspense>
    </>
  );
}

setupApp();
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
