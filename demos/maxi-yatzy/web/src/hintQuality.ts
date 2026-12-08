/**
 * How far the shipped hints are from the exact optimum, as measured natively
 * (`hint-quality regret`, see README "Hint quality"). Must equal the shipped
 * entry of results/hint-quality.json; web/tests/hintQuality.test.ts checks it.
 */
export const HINT_QUALITY = {
  /** Mean points lost per game against optimal play, following every hint. */
  meanLossPerGame: 0.0076,
  /** 95% confidence interval of that mean. */
  lossCi95: [0.0073, 0.0078] as const,
  /** Games played with the hints (paired seeds, every decision checked against the exact table). */
  games: 20000,
  /** Share of those games in which no decision lost anything. */
  zeroLossGames: 0.7506,
  /** Hints are exact when at most this many boxes would be open after the move (solved in the browser). */
  exactOpenLimit: 3,
} as const;

/** The loss per game, rounded for display ("0.008"). */
export const formatQualityLoss = (loss: number): string =>
  loss < 0.01 ? loss.toFixed(3) : loss.toFixed(2);

/** One sentence for the interface. */
export const qualitySentence = (): string =>
  `Near-optimal: loses on average ${formatQualityLoss(HINT_QUALITY.meanLossPerGame)} points per game vs the exact optimum (measured over ${HINT_QUALITY.games.toLocaleString("en-US")} games).`;
