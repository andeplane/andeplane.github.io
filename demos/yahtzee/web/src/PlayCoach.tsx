/**
 * Play mode's coach: the mistake alert, its setting, the game-over summary
 * and the personal statistics, and the question before a link replaces an
 * unfinished game. The numbers come from mistakes.ts and personalStats.ts;
 * main.tsx decides when each is shown.
 */
import { useEffect, useLayoutEffect, useRef } from "react";
import { isGameOver, rulesOf, totalScore, type GameState, type VariantId } from "./engine.ts";
import { currentState, type Session } from "./session.ts";
import { DieFace, GameIcon } from "./GameIcon.tsx";
import {
  ALERT_LEVELS,
  alertText,
  choiceWords,
  isIncomplete,
  optionWords,
  PERFECT_PLAY_AVERAGE,
  type AlertLevel,
  type DecisionReview,
  type GameReview,
} from "./mistakes.ts";
import type { StatsSummary } from "./personalStats.ts";
import "./play.css";

export function AlertSetting({ level, onChange }: { level: AlertLevel; onChange: (level: AlertLevel) => void }) {
  return (
    <label className="alert-setting">
      <span>Mistake alerts</span>
      <select value={level} onChange={(e) => onChange(e.currentTarget.value as AlertLevel)} aria-label="Mistake alerts">
        {ALERT_LEVELS.map((entry) => (
          <option key={entry.id} value={entry.id}>
            {entry.label}
          </option>
        ))}
      </select>
    </label>
  );
}

/**
 * A compact, non-blocking alert after a costly decision. Any tap outside it,
 * or Escape, dismisses it; Undo takes the decision back while it is the
 * latest step.
 */
export function MistakeAlert({
  review,
  canUndo,
  onUndo,
  onDismiss,
}: {
  review: DecisionReview;
  canUndo: boolean;
  onUndo: () => void;
  onDismiss: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const dismiss = useRef(onDismiss);
  dismiss.current = onDismiss;
  useEffect(() => {
    const outside = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) dismiss.current();
    };
    const escape = (event: KeyboardEvent) => event.key === "Escape" && dismiss.current();
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("keydown", escape);
    };
  }, []);
  const text = alertText(review);
  return (
    <div
      className="mistake-alert"
      ref={ref}
      role="status"
      aria-live="polite"
      data-mistake-alert={review.loss.toFixed(2)}
      data-source={review.source}
      data-rough={review.rough ? "1" : undefined}
    >
      <div className="mistake-text">
        <strong>{text.cost}</strong>
        <span className="mistake-best">{text.best}</span>
        <span className="mistake-yours">{text.yours}</span>
        {text.note && <span className="mistake-note">{text.note}</span>}
      </div>
      <div className="mistake-actions">
        {canUndo && (
          <button type="button" className="mistake-undo" onClick={onUndo}>
            Undo
          </button>
        )}
        <button type="button" className="mistake-close" aria-label="Dismiss" onClick={onDismiss}>
          <span aria-hidden="true">×</span>
        </button>
      </div>
    </div>
  );
}

const points = (value: number) => value.toFixed(1);
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** "a", "a and b", "a, b and c". */
export const listWords = (words: readonly string[]): string =>
  words.length < 2 ? (words[0] ?? "") : `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`;

/**
 * Why a game is not clean, as the summary says it: "Back, History or Undo",
 * "Best move", "Learning" (empty for a clean game).
 */
export function uncleanReasons(game: { usedBack: boolean; usedBestMove: boolean; usedLearning: boolean }): string[] {
  return [
    game.usedBack && "Back, History or Undo",
    game.usedBestMove && "Best move",
    game.usedLearning && "Learning",
  ].filter((reason): reason is string => !!reason);
}

export function GameSummary({
  score,
  review,
  mistakeThreshold,
  uncleanBecause,
  fromLink,
  onShowStats,
  perfectAverage = PERFECT_PLAY_AVERAGE,
}: {
  /** Average final score of perfect play in this game. */
  perfectAverage?: number;
  score: number;
  review: GameReview;
  mistakeThreshold: number;
  /** Why the game is not clean (uncleanReasons); empty if it is. */
  uncleanBecause: readonly string[];
  /** Opened from a shared or replay link: not the player's, not in the stats. */
  fromLink: boolean;
  onShowStats: () => void;
}) {
  const biggest = review.biggest;
  const evaluating = review.pending > 0;
  const incomplete = !evaluating && isIncomplete(review);
  const unmeasured = review.rough + review.failed;
  return (
    <section
      className="game-summary"
      aria-label="Game summary"
      data-game-summary
      data-lost={review.lost.toFixed(2)}
      data-lost-incomplete={incomplete ? "1" : undefined}
    >
      <h2>Game summary</h2>
      <dl className="summary-grid">
        <div>
          <dt>Final score</dt>
          <dd data-summary-score>{score}</dd>
        </div>
        <div>
          <dt>Points lost to decisions</dt>
          <dd>
            {evaluating ? "…" : incomplete ? `≥ ${points(review.lost)}` : points(review.lost)}
            {incomplete && <small> incomplete</small>}
          </dd>
        </div>
        <div>
          <dt>Mistakes (≥ {mistakeThreshold < 1 ? mistakeThreshold.toFixed(1) : mistakeThreshold} {mistakeThreshold === 1 ? "point" : "points"})</dt>
          <dd>{evaluating ? "…" : review.mistakes}</dd>
        </div>
      </dl>
      {evaluating ? (
        <p className="summary-note">Reviewing your decisions… ({review.pending} left)</p>
      ) : biggest ? (
        <p className="summary-biggest">
          <strong>Biggest mistake</strong>, turn {biggest.turn}: you {choiceWords(biggest.chosenOption)}. Best was to{" "}
          {biggest.bestOption.kind === "box" ? "write " : ""}
          {optionWords(biggest.bestOption)} (cost {points(biggest.loss)}).
        </p>
      ) : incomplete ? (
        <p className="summary-biggest">No measured decision lost anything worth mentioning.</p>
      ) : (
        <p className="summary-biggest">No decision lost anything worth mentioning. Perfect play.</p>
      )}
      {incomplete && (
        <p className="summary-note summary-incomplete">
          {plural(unmeasured, "decision")} could not be measured
          {review.rough ? " (the hint data was unavailable, so only a rough estimate was possible)" : ""} and{" "}
          {unmeasured === 1 ? "is" : "are"} left out of the points lost and the mistakes. The loss is incomplete and is
          not counted in your stats&rsquo; points lost per game.
        </p>
      )}
      <p className="summary-note">
        Perfect play averages {perfectAverage} points; luck decides the rest.
        {fromLink
          ? " This game was opened from a link, so it is not added to your stats."
          : uncleanBecause.length > 0 &&
            ` This game is not counted as clean: you used ${listWords(uncleanBecause)}.`}
      </p>
      <button type="button" className="summary-stats-button" onClick={onShowStats}>
        My stats
      </button>
    </section>
  );
}

const when = (ms: number) =>
  new Date(ms).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });

export function PersonalStatsPanel({
  summary,
  onClose,
  perfectAverage = PERFECT_PLAY_AVERAGE,
}: {
  summary: StatsSummary;
  onClose: () => void;
  perfectAverage?: number;
}) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    ref.current?.scrollIntoView({ block: "start", behavior: "smooth" });
    ref.current?.focus({ preventScroll: true });
  }, []);
  const fmt = (value: number | null) => (value === null ? "–" : value.toFixed(1));
  return (
    <section className="personal-stats" aria-label="My stats" ref={ref} tabIndex={-1} data-personal-stats>
      <div className="personal-stats-heading">
        <h2>My stats</h2>
        <button type="button" onClick={onClose}>
          Close
        </button>
      </div>
      {summary.played === 0 ? (
        <p>No finished games yet. Finish a game and it appears here.</p>
      ) : (
        <>
          <dl className="summary-grid">
            <div>
              <dt>Games played</dt>
              <dd>
                {summary.played} <small>({summary.clean} clean)</small>
              </dd>
            </div>
            <div>
              <dt>Average score</dt>
              <dd>
                {fmt(summary.cleanAverage ?? summary.average)}{" "}
                <small>{summary.cleanAverage !== null ? `clean · all ${fmt(summary.average)}` : "all games"}</small>
              </dd>
            </div>
            <div>
              <dt>Best score</dt>
              <dd>
                {summary.best ?? "–"} <small>{summary.bestIsClean ? "clean" : "all games"}</small>
              </dd>
            </div>
            <div>
              <dt>Points lost per game</dt>
              <dd>
                {fmt(summary.averageLost)}
                {summary.incompleteLost > 0 && (
                  <small> {summary.incompleteLost} incomplete left out</small>
                )}
              </dd>
            </div>
          </dl>
          <h3>Last 10 games</h3>
          <ol className="last-games">
            {summary.last10.map((game) => (
              <li key={`${game.seed}:${game.finishedAt}`}>
                <span className="last-when">{when(game.finishedAt)}</span>
                <strong className="last-score">{game.score}</strong>
                {game.lost === null ? (
                  <span className="last-lost">–</span>
                ) : game.lostIncomplete ? (
                  <span className="last-lost" title="Incomplete: some decisions could not be measured">
                    −{game.lost.toFixed(1)}+<span className="sr-only"> (incomplete)</span>
                  </span>
                ) : (
                  <span className="last-lost">−{game.lost.toFixed(1)}</span>
                )}
                <span className="last-tags">
                  {[
                    game.undoneAfterAlert ? "undo" : game.usedBack && "back",
                    game.usedBestMove && "best move",
                    game.usedLearning && "learning",
                    game.lostIncomplete && "rough hints",
                  ]
                    .filter(Boolean)
                    .join(", ") || (game.clean ? "clean" : "")}
                </span>
              </li>
            ))}
          </ol>
        </>
      )}
      <p className="summary-note">
        Saved only on this device. Perfect play averages {perfectAverage} points. A game is clean when it was
        played in Play mode without Best move, Learning, Back, History or Undo (going back shows the next dice, so you
        could choose again).
        {summary.last10.some((game) => game.lostIncomplete) &&
          " A loss marked + is incomplete: some decisions had only rough hints because the hint data was unavailable."}
      </p>
    </section>
  );
}

/** A game the address asks to open: a seed (?seed=, "Play these dice") or a shared or replayed game. */
export type IncomingGame = { kind: "seed"; seed: number } | { kind: "shared"; session: Session };

/**
 * Asked before a link replaces an unfinished game. Escape, a tap outside and
 * "Keep my game" keep it; only "Open link" / "Start new game" replaces it.
 */
export function ReplaceGameDialog({
  incoming,
  current,
  onKeep,
  onOpen,
}: {
  incoming: IncomingGame;
  current: GameState;
  onKeep: () => void;
  onOpen: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const keepRef = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    if (!dialog.open) dialog.showModal();
    keepRef.current?.focus();
    // Closed before it leaves the page, so the browser returns focus.
    return () => dialog.close();
  }, []);
  const boxes = rulesOf(current).ids.length;
  const turn = Math.min(current.turn + 1, boxes);
  const score = totalScore(current);
  const linked = incoming.kind === "shared" ? currentState(incoming.session) : null;
  const what =
    incoming.kind === "seed"
      ? `The link starts game ${incoming.seed} from the first roll.`
      : `The link opens game ${incoming.session.data.seed}${isGameOver(linked!) ? ", finished," : ""} at step ${incoming.session.data.cursor}.`;
  return (
    <dialog
      ref={ref}
      className="replace-dialog"
      aria-labelledby="replace-title"
      aria-describedby="replace-text"
      data-replace-dialog={incoming.kind}
      onCancel={(event) => {
        event.preventDefault();
        onKeep();
      }}
      onClick={(event) => event.target === event.currentTarget && onKeep()}
    >
      <div className="replace-body">
        <h2 id="replace-title">{incoming.kind === "seed" ? "Start a new game?" : "Open the game from the link?"}</h2>
        <p id="replace-text">
          You have an unfinished game here: turn {turn} of {boxes}, {score} {score === 1 ? "point" : "points"}.{" "}
          {what} Opening the link replaces your game, and it cannot be brought back.
        </p>
        <div className="replace-actions">
          <button type="button" ref={keepRef} onClick={onKeep} data-keep-game>
            Keep my game
          </button>
          <button type="button" className="primary" onClick={onOpen} data-open-link>
            {incoming.kind === "seed" ? "Start new game" : "Open link"}
          </button>
        </div>
      </div>
    </dialog>
  );
}

const GAME_CHOICES: readonly {
  id: VariantId;
  name: string;
  dice: string;
  text: string;
  perfect: string;
}[] = [
  {
    id: "yahtzee",
    name: "Yahtzee",
    dice: "5 dice · 13 boxes",
    text: "The classic. +35 at 63, +100 for every extra Yahtzee. Every hint is exact.",
    perfect: "Perfect play averages 254.6",
  },
  {
    id: "maxi",
    name: "Maxi Yahtzee",
    dice: "6 dice · 20 boxes",
    text: "Pairs, Cabin, House and Tower, +100 at 84, and rerolls you do not use are saved for later turns.",
    perfect: "Perfect play averages 496.6",
  },
];

/**
 * Game selection: Yahtzee or Maxi Yahtzee. Each game keeps its own saved
 * game and statistics, so switching loses nothing. Escape, a tap outside and
 * the close button keep the current game.
 */
export function GameChooser({
  current,
  onChoose,
  onClose,
}: {
  current: VariantId;
  onChoose: (variant: VariantId) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const currentRef = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    if (!dialog.open) dialog.showModal();
    currentRef.current?.focus();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className="replace-dialog game-chooser"
      aria-labelledby="chooser-title"
      data-game-chooser
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => event.target === event.currentTarget && onClose()}
    >
      <div className="replace-body">
        <div className="chooser-heading">
          <h2 id="chooser-title">Choose game</h2>
          <button type="button" className="chooser-close" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>
        <div className="chooser-options">
          {GAME_CHOICES.map((game) => {
            const selected = game.id === current;
            return (
              <button
                key={game.id}
                type="button"
                ref={selected ? currentRef : undefined}
                className={`chooser-option ${selected ? "selected" : ""}`}
                aria-pressed={selected}
                data-choose={game.id}
                onClick={() => onChoose(game.id)}
              >
                <span className="chooser-dice" aria-hidden="true">
                  {Array.from({ length: game.id === "maxi" ? 6 : 5 }, (_, i) => (
                    <i key={i} />
                  ))}
                </span>
                <span className="chooser-name">
                  {game.name}
                  {selected && <small>Playing</small>}
                </span>
                <span className="chooser-meta">{game.dice}</span>
                <span className="chooser-text">{game.text}</span>
                <span className="chooser-perfect">{game.perfect}</span>
              </button>
            );
          })}
        </div>
        <p className="chooser-note">Each game keeps its own saved game and stats, so switching loses nothing.</p>
      </div>
    </dialog>
  );
}

export const INTRO_KEY = "yahtzee-intro-seen";

/**
 * What this is, for a first-time visitor (and "How it works" later): a
 * trainer for perfect play. Leads with the idea, then the three things the
 * player will see (alerts, the streak, Best move and Learning), then how to
 * pick the other game.
 */
export function IntroDialog({ variant, onClose }: { variant: VariantId; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const startRef = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    if (!dialog.open) dialog.showModal();
    // Focus on Start, but show the dialog from its headline on short screens.
    startRef.current?.focus({ preventScroll: true });
    dialog.scrollTop = 0;
    return () => dialog.close();
  }, []);
  const yahtzee = variant === "yahtzee";
  return (
    <dialog
      ref={ref}
      className="replace-dialog intro-dialog"
      aria-labelledby="intro-title"
      data-intro
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => event.target === event.currentTarget && onClose()}
    >
      <div className="replace-body">
        <div className="intro-hero" aria-hidden="true">
          {[6, 6, 6, 6, 6].map((value, i) => (
            <span key={i} className="intro-die" style={{ animationDelay: `${i * 70}ms` }}>
              <DieFace value={value} />
            </span>
          ))}
          <span className="intro-checks">
            {[0, 1, 2, 3, 4].map((i) => (
              <GameIcon key={i} name="check" />
            ))}
          </span>
        </div>
        <h2 id="intro-title">Learn to play {yahtzee ? "Yahtzee" : "Maxi Yahtzee"} perfectly</h2>
        <p className="intro-lead">
          A solver has worked out the best decision in every position of the game. You play; it checks every choice
          you make, so you learn which dice to keep and which box to fill.
        </p>
        <ul className="intro-points">
          <li>
            <span className="intro-icon">
              <GameIcon name="roll" />
            </span>
            <span>
              <strong>Play as usual.</strong> Roll, tap dice to hold them, roll again (twice per turn), then tap a box
              on the score card. The card shows what each box would score now.
            </span>
          </li>
          <li>
            <span className="intro-icon intro-icon-alert">!</span>
            <span>
              <strong>Mistakes are flagged.</strong> If a choice costs you expected points, a short alert says how
              many, what was better, and lets you <em>Undo</em>.
            </span>
          </li>
          <li>
            <span className="intro-icon">
              <GameIcon name="check" />
            </span>
            <span>
              <strong>Build a perfect streak.</strong> The table counts your decisions in a row that matched perfect
              play.
            </span>
          </li>
          <li>
            <span className="intro-icon">
              <GameIcon name="best" />
            </span>
            <span>
              <strong>Stuck?</strong> <em>Best move</em> marks the best decision, and <em>Learning</em> ranks every
              option with its expected final score.
            </span>
          </li>
        </ul>
        <p className="intro-note">
          {yahtzee
            ? "Perfect play averages 254.6 points; luck decides the rest. "
            : "Perfect play averages 496.6 points; luck decides the rest. "}
          Tap the game's name at the top to switch between Yahtzee (5 dice) and Maxi Yahtzee (6 dice, saved rolls).
        </p>
        <div className="replace-actions">
          <button type="button" className="primary" ref={startRef} onClick={onClose} data-intro-start>
            Start playing
          </button>
        </div>
      </div>
    </dialog>
  );
}
