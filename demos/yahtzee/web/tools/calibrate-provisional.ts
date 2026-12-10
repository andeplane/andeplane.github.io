/**
 * Self-play of the provisional hint policy, used to set BOX_VALUE in
 * src/provisionalValue.ts and to see how far its predictions are off.
 *
 *     npx tsx tools/calibrate-provisional.ts [games=300] [firstSeed=1000]
 *
 * Prints the mean final score, the bonus rate, the average score of each box
 * (the source of BOX_VALUE) and the mean predicted final score at the start of
 * each turn. Predictions from turns with at most four open boxes are exact
 * (the provisional source solves those positions exactly).
 */
import {
  applyAction,
  CATEGORY_IDS,
  newGame,
  NO_HOLD,
  totalScore,
  upperTotal,
  type GameState,
} from "../src/engine.ts";
import { computeHint } from "../src/hints.ts";

const games = Number(process.argv[2] ?? 300);
const firstSeed = Number(process.argv[3] ?? 1000);
let sum = 0;
let sumSquares = 0;
let bonuses = 0;
const boxes = Array<number>(20).fill(0);
const predicted = Array<number>(20).fill(0);
const started = performance.now();
for (let game = 0; game < games; game++) {
  let state: GameState = newGame(firstSeed + game);
  for (let turn = 0; turn < 20; turn++) {
    predicted[turn] += computeHint(state).hint.expectedFinalScore / games;
    state = applyAction(state, { type: "roll", hold: [...NO_HOLD] });
    for (;;) {
      const best = computeHint(state).hint.options[0];
      if (best.kind === "box") {
        state = applyAction(state, { type: "score", category: best.category });
        break;
      }
      state = applyAction(state, { type: "roll", hold: [...best.hold] });
    }
  }
  const final = totalScore(state);
  sum += final;
  sumSquares += final * final;
  if (upperTotal(state) >= 84) bonuses++;
  state.scores.forEach((points, c) => (boxes[c] += (points ?? 0) / games));
}
const mean = sum / games;
console.log(
  `games ${games}  mean ${mean.toFixed(1)}  sd ${Math.sqrt(sumSquares / games - mean * mean).toFixed(1)}  bonus ${(bonuses / games).toFixed(3)}  ${((performance.now() - started) / games).toFixed(0)} ms/game`,
);
CATEGORY_IDS.forEach((id, c) => console.log(`${id.padEnd(14)} ${boxes[c].toFixed(2)}`));
console.log(`predicted at turn start: ${predicted.map((p) => p.toFixed(0)).join(" ")}`);
