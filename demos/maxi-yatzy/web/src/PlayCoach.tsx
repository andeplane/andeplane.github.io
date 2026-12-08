/**
 * Play mode's coach: the mistake alert, its setting, the game-over summary
 * and the personal statistics. The numbers come from mistakes.ts and
 * personalStats.ts; main.tsx decides when each is shown.
 */
import { useEffect, useRef } from "react";
import {
  ALERT_LEVELS,
  alertText,
  choiceWords,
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
    >
      <div className="mistake-text">
        <strong>{text.cost}</strong>
        <span className="mistake-best">{text.best}</span>
        <span className="mistake-yours">{text.yours}</span>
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

export function GameSummary({
  score,
  review,
  mistakeThreshold,
  undoneAfterAlert,
  onShowStats,
}: {
  score: number;
  review: GameReview;
  mistakeThreshold: number;
  undoneAfterAlert: boolean;
  onShowStats: () => void;
}) {
  const biggest = review.biggest;
  const evaluating = review.pending > 0;
  return (
    <section className="game-summary" aria-label="Game summary" data-game-summary data-lost={review.lost.toFixed(2)}>
      <h2>Game summary</h2>
      <dl className="summary-grid">
        <div>
          <dt>Final score</dt>
          <dd data-summary-score>{score}</dd>
        </div>
        <div>
          <dt>Points lost to decisions</dt>
          <dd>{evaluating ? "…" : points(review.lost)}</dd>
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
      ) : (
        <p className="summary-biggest">No decision lost anything worth mentioning. Perfect play.</p>
      )}
      <p className="summary-note">
        Perfect play averages {PERFECT_PLAY_AVERAGE} points; luck decides the rest.
        {undoneAfterAlert && " You took back a decision after an alert, so this game is not counted as clean."}
      </p>
      <button type="button" className="summary-stats-button" onClick={onShowStats}>
        My stats
      </button>
    </section>
  );
}

const when = (ms: number) =>
  new Date(ms).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });

export function PersonalStatsPanel({ summary, onClose }: { summary: StatsSummary; onClose: () => void }) {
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
              <dd>{fmt(summary.averageLost)}</dd>
            </div>
          </dl>
          <h3>Last 10 games</h3>
          <ol className="last-games">
            {summary.last10.map((game) => (
              <li key={`${game.seed}:${game.finishedAt}`}>
                <span className="last-when">{when(game.finishedAt)}</span>
                <strong className="last-score">{game.score}</strong>
                <span className="last-lost">{game.lost === null ? "–" : `−${game.lost.toFixed(1)}`}</span>
                <span className="last-tags">
                  {[
                    game.undoneAfterAlert && "undo",
                    game.usedBestMove && "best move",
                    game.usedLearning && "learning",
                  ]
                    .filter(Boolean)
                    .join(", ") || "clean"}
                </span>
              </li>
            ))}
          </ol>
        </>
      )}
      <p className="summary-note">
        Saved only on this device. Perfect play averages {PERFECT_PLAY_AVERAGE} points. A game is clean when it was
        played in Play mode without Best move, Learning, or Undo after a mistake alert.
      </p>
    </section>
  );
}
