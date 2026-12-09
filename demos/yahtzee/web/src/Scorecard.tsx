import { useEffect, useRef } from "react";
import {
  boxPoints,
  canFill,
  isGameOver,
  rulesOf,
  totalScore,
  upperTotal,
  type CategoryId,
  type GameState,
} from "./engine.ts";

interface Props {
  state: GameState;
  disabled: boolean;
  /** The box Best move points to, and the rerolls filling it now saves. */
  suggested: { category: CategoryId; savedRolls: number } | null;
  /** The best box in Learning mode, when the best option is a box. */
  bestBox: CategoryId | null;
  onPick: (category: CategoryId) => void;
}

function BoxRow({ index, state, disabled, suggested, bestBox, onPick, justFilled }: Props & { index: number; justFilled: number }) {
  const rules = rulesOf(state);
  const category = rules.categories[index];
  const zero = rules.zeroWord;
  const zeroDone = zero === "scratch" ? "scratched" : "struck";
  const isSuggested = suggested?.category === category.id;
  const written = state.scores[index];
  const open = written === null;
  const rolled = open && state.dice !== null && !isGameOver(state);
  // Yahtzee's Joker rules can close a box for this roll.
  const canPick = rolled && canFill(state, category.id);
  const blocked = rolled && !canPick;
  const potential = canPick ? boxPoints(state, category.id) : null;
  const struck = !open && state.struck[index];
  const label = open
    ? blocked
      ? `${category.name}: not allowed for this Yahtzee (Joker rules)`
      : potential === null
        ? `${category.name}, open`
        : potential
          ? `${category.name}: score ${potential} now`
          : `${category.name}: ${zero}, writes 0`
    : `${category.name}: ${struck ? `${zeroDone}, 0` : written}`;
  const saves = isSuggested && suggested!.savedRolls ? `saves ${suggested!.savedRolls} roll${suggested!.savedRolls === 1 ? "" : "s"}` : "";
  return (
    <li>
      <button
        type="button"
        className={`box-row ${open ? "open" : "filled"} ${blocked ? "blocked" : ""} ${struck ? "struck" : ""} ${isSuggested ? "suggested" : ""} ${bestBox === category.id ? "best" : ""} ${justFilled === index ? "just-filled" : ""}`}
        data-box={category.id}
        data-suggested={isSuggested ? "" : undefined}
        disabled={!canPick || disabled}
        aria-label={isSuggested ? `${label}. Best move${saves ? `, ${saves}` : ""}` : label}
        onClick={() => onPick(category.id)}
      >
        <span className="box-name">
          {category.name}
          {(isSuggested || bestBox === category.id) && (
            <span className="best-tag" aria-hidden="true">
              Best{saves && ` · ${saves}`}
            </span>
          )}
        </span>
        <span className="box-points">
          {!open ? (
            struck ? (
              <span className="struck-mark">
                0 <small>{zeroDone}</small>
              </span>
            ) : (
              <strong>{written}</strong>
            )
          ) : blocked ? (
            <span className="box-empty joker-blocked" aria-hidden="true" title="Joker rules">
              ×
            </span>
          ) : potential === null ? (
            <span className="box-empty" aria-hidden="true">
              –
            </span>
          ) : potential ? (
            <span className="potential">+{potential}</span>
          ) : (
            <span className="potential zero">
              0 <small>{zero}</small>
            </span>
          )}
        </span>
      </button>
    </li>
  );
}

/** The box filled by the last step, if the last change was exactly one box being filled. */
function useJustFilled(scores: GameState["scores"]): number {
  const previous = useRef(scores);
  const before = previous.current;
  let filled = -1;
  let changes = 0;
  for (let i = 0; i < scores.length; i++)
    if (before[i] !== scores[i]) {
      changes++;
      if (before[i] === null) filled = i;
    }
  useEffect(() => {
    previous.current = scores;
  }, [scores]);
  const shown = useRef(-1);
  if (changes === 1 && filled >= 0) shown.current = filled;
  else if (changes > 0) shown.current = -1;
  return shown.current;
}

export function Scorecard(props: Props) {
  const { state } = props;
  const rules = rulesOf(state);
  const { bonusThreshold: BONUS_THRESHOLD, bonusValue: BONUS_VALUE, categories } = rules;
  const justFilled = useJustFilled(state.scores);
  const upper = upperTotal(state);
  const bonusEarned = upper >= BONUS_THRESHOLD;
  let par = 0;
  let reachable = upper;
  for (let i = 0; i < 6; i++) {
    if (state.scores[i] !== null) par += rules.parPerFace * (i + 1);
    else reachable += rules.diceCount * (i + 1);
  }
  const vsPar = upper - par;
  const upperDone = state.scores.slice(0, 6).every((s) => s !== null);
  const bonusText = bonusEarned
    ? `+${BONUS_VALUE}`
    : reachable < BONUS_THRESHOLD || upperDone
      ? "0"
      : `${BONUS_THRESHOLD - upper} to go`;
  return (
    <section className="scorecard" aria-label="Score card">
      <h2 className="sr-only">Score card</h2>
      <ol className="box-list">
        {categories.slice(0, 6).map((c) => (
          <BoxRow key={c.id} index={c.index} {...props} justFilled={justFilled} />
        ))}
      </ol>
      <div className="upper-summary">
        <div className="summary-line">
          <span>Upper total</span>
          <span>
            <strong>{upper}</strong> / {BONUS_THRESHOLD}
            {par > 0 && (
              <small className="par">
                {" "}
                ({vsPar >= 0 ? "+" : "−"}
                {Math.abs(vsPar)} vs par)
              </small>
            )}
          </span>
        </div>
        <div
          className={`bonus-track ${bonusEarned ? "bonus-earned-track" : ""}`}
          role="progressbar"
          aria-label={`Upper total toward the ${BONUS_THRESHOLD}-point bonus`}
          aria-valuemin={0}
          aria-valuemax={BONUS_THRESHOLD}
          aria-valuenow={Math.min(upper, BONUS_THRESHOLD)}
        >
          <span style={{ width: `${Math.min(100, (100 * upper) / BONUS_THRESHOLD)}%` }}>
            {upper > 0 && <i key={upper} className="bonus-shine" />}
          </span>
        </div>
        <div className={`summary-line ${bonusEarned ? "bonus-earned" : ""}`}>
          <span>Bonus at {BONUS_THRESHOLD}</span>
          <strong>{bonusText}</strong>
        </div>
      </div>
      <ol className="box-list">
        {categories.slice(6).map((c) => (
          <BoxRow key={c.id} index={c.index} {...props} justFilled={justFilled} />
        ))}
      </ol>
      {rules.id === "yahtzee" && (
        <div className={`summary-line yahtzee-bonus-line ${state.yahtzeeBonus ? "bonus-earned" : ""}`}>
          <span>Yahtzee bonus</span>
          <strong data-yahtzee-bonus>{state.yahtzeeBonus ? `+${state.yahtzeeBonus}` : "–"}</strong>
        </div>
      )}
      <div className="summary-line total-line">
        <span>Total</span>
        <strong data-total>{totalScore(state)}</strong>
      </div>
    </section>
  );
}
