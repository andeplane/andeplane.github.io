import { CATEGORIES } from "./engine.ts";
import { HINT_QUALITY } from "./hintQuality.ts";
import { GUIDE_URLS } from "./labels.ts";
import { SiteCredit } from "./SiteCredit.tsx";

const RULES_URL = "https://github.com/andeplane/andeplane.github.io/blob/main/demos/yahtzee/RULES.md";

/** Score rule of each box, as in RULES.md. */
const SCORING: Record<string, string> = {
  ones: "sum of the ones",
  twos: "sum of the twos",
  threes: "sum of the threes",
  fours: "sum of the fours",
  fives: "sum of the fives",
  sixes: "sum of the sixes",
  onePair: "2 × the highest pair",
  twoPairs: "sum of the two highest pairs of different values",
  threePairs: "three pairs of different values: sum of all six",
  threeOfAKind: "3 × value",
  fourOfAKind: "4 × value",
  fiveOfAKind: "5 × value",
  smallStraight: "1-2-3-4-5: 15",
  largeStraight: "2-3-4-5-6: 20",
  fullStraight: "1-2-3-4-5-6: 21",
  cabin: "three of one value and two of another: sum of those five",
  house: "two different triples: sum of all six",
  tower: "four of one value and two of another: sum of all six",
  chance: "sum of all six",
  maxiYatzy: "six equal dice: 100",
};

export default function TheoryPage() {
  return (
    <main className="statistics theory">
      <h1>Maxi Yahtzee: the rules, saved rolls and the size of the game</h1>
      <div className="theory-body">
        <p>
          Maxi Yahtzee is Yahtzee with six dice, twenty boxes and one rule that changes the strategy: rerolls you do not
          use are saved for later turns. <a href="./">Play a game</a> or read the{" "}
          <a href={RULES_URL} rel="noreferrer">
            full rules with worked examples
          </a>
          .
        </p>
        <section className="stats-section">
          <h2>The rules used here</h2>
          <ul>
            <li>
              Six dice and twenty boxes, so twenty turns. Each turn fills exactly one box, with its points or with 0
              (striking it). Any open box may be struck.
            </li>
            <li>
              A turn starts with a roll of all six dice, followed by up to two rerolls of the dice you do not hold.
            </li>
            <li>
              <strong>Saved rolls.</strong> Rerolls not used in a turn are saved, without limit, and can be spent in
              any later turn. Stopping after the first roll saves two. Rolls left when the game ends are lost.
            </li>
            <li>
              Only the dice that form the combination score. Where a box has several groups (two pairs, cabin, house,
              tower) the groups must have different values, so six equal dice are not a house.
            </li>
            <li>
              <strong>Bonus:</strong> +100 when Ones to Sixes together reach 84, an average of four of each face.
            </li>
          </ul>
          <table>
            <caption>The twenty boxes</caption>
            <thead>
              <tr>
                <th>Box</th>
                <th>Score</th>
              </tr>
            </thead>
            <tbody>
              {CATEGORIES.map((c) => (
                <tr key={c.id}>
                  <th scope="row">{c.name}</th>
                  <td>{SCORING[c.id]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        <section className="stats-section">
          <h2>Why saved rolls make the game much larger</h2>
          <p>
            An optimal player maximizes the expected final score. The position at the start of a turn is the set of
            filled boxes, the upper total (it matters only up to 84) and, in Maxi Yahtzee, the number of saved rolls.
            Five-dice Yatzy has 15 boxes and a bonus at 63, so at most 2<sup>15</sup> × 64 ≈ 2.1 million such
            positions. Maxi Yahtzee has 2<sup>20</sup> sets of filled boxes, 85 upper totals, and up to 2<i>t</i> saved
            rolls before turn <i>t</i> + 1: at most 85 × 21 × 2<sup>20</sup> ≈ 1.9 billion positions, about 900
            times as many (many cannot actually occur).
          </p>
          <p>
            Each turn is larger too. Six dice give 462 different rolls instead of 252, and 924 different sets of
            kept dice instead of 462. A turn no longer has a fixed two rerolls: with saved rolls it can have many more,
            and every decision to stop early trades points now against rolls later.
          </p>
          <h3>The turn, exactly</h3>
          <p>
            Given the value <i>V</i> of every position at the start of a turn, one turn is solved exactly. With dice{" "}
            <i>d</i> and <i>j</i> rerolls left, the best expected future score is
          </p>
          <pre>
            W₀(d) = max over open boxes c of [ score + bonus + V(next, 0) ]{"\n"}
            Wⱼ(d) = max( max_c [ score + bonus + V(next, j) ],{"\n"}
            {"        "}max over kept dice K of E[ Wⱼ₋₁(K + new dice) ] )
          </pre>
          <p>
            Stopping with <i>j</i> rerolls left saves <i>j</i> rolls. The expectation over new dice is built one die
            at a time over the 924 multisets of kept dice. The game uses this program in the browser for every hint.
          </p>
          <h3>The solved game</h3>
          <p>
            A native solver computes <i>V</i> for every position: 33 million combinations of filled boxes and upper
            total, each for every number of saved rolls, 712 million values in all (5.7 GB), from the last turn back to
            the first. Optimal play scores <strong>496.63</strong> points on average.
          </p>
          <h3>What the hints use</h3>
          <p>
            The full table is too large for a web page, so the game ships a compressed copy of about 47 MB, fetched a
            few hundred kilobytes at a time for the positions a hint needs. Positions with the same filled boxes and
            the same filled upper boxes share their shape (saved rolls by upper total), and each is stored as a small
            matrix of whole numbers on two shared bases; the values are within 0.05 points of the exact ones on
            average (root mean square). When at most three boxes would remain open, the browser solves the rest of
            the game exactly instead, so those hints are exact.
          </p>
          <p>
            How good are the other hints? The native solver played{" "}
            {HINT_QUALITY.games.toLocaleString("en-US")} games following them, and valued every decision with the
            exact table. They lose on average <strong>{HINT_QUALITY.meanLossPerGame.toFixed(4)}</strong> points per
            game against optimal play (95% interval {HINT_QUALITY.lossCi95[0].toFixed(4)} to{" "}
            {HINT_QUALITY.lossCi95[1].toFixed(4)}), and in {Math.round(HINT_QUALITY.zeroLossGames * 100)}% of
            the games no decision lost anything. The interface calls them “near-optimal”. If the data cannot be
            loaded, the game falls back to a rough estimate and labels those hints “provisional”.
          </p>
        </section>
        <section className="stats-section">
          <h2>One million games, and what saved rolls are worth</h2>
          <p>
            The <a href="?view=stats">statistics</a> come from one million games played with the optimal strategy by the
            native solver, each recorded turn by turn and replayable here. They average 496.67 points (95% interval
            496.54 to 496.80, against the exact 496.63); the median is 511, the middle 80% of games score 390 to 566,
            and the best scored 626. The bonus came in 97.6% of the games and Maxi Yahtzee in 84.1%.
          </p>
          <p>
            The same solver, run for the rules without saved rolls, gives 394.56: being able to save rolls is worth{" "}
            <strong>102.08 points</strong> per game to an optimal player (both numbers exact). A player who plays every
            turn perfectly but never stops early to save a roll scores about 413.3, so most of that value comes from
            choosing to save. The 75/50 bonus variant (+50 at 75, a common variant that Swedish rule guides such as{" "}
            <a href={GUIDE_URLS.reglerIo} rel="noreferrer">
              regler.io
            </a>{" "}
            and{" "}
            <a href={GUIDE_URLS.yatzyregler} rel="noreferrer">
              Yatzyregler.se
            </a>{" "}
            report for Tactic's editions) gives 462.46, and a full straight worth 30 instead of 21 gives 500.24.
          </p>
        </section>
      </div>
      <SiteCredit />
    </main>
  );
}
