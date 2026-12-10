/**
 * Anonymous usage statistics: every event this page can send, in one place.
 *
 * The site adds its tracker to every packaged demo and gives the page
 * `window.siteTrack` (see `site-track.d.ts`). Values are coarse on purpose:
 * fixed words, counts and scores, never anything a visitor typed.
 */
export interface UsageEvents {
  /** A game began: a new random game, a seed from the address, or a shared link. */
  "Game Started": { how: "new" | "seed_link" | "shared_link"; game?: "yahtzee" | "maxi" };
  /** Best move was pressed (it highlights the best decision), sent once per game (the first time). */
  "Best Move Used": { decision: "first_roll" | "reroll" | "box"; turn: number };
  "Learning Toggled": { on: boolean };
  /** The last box of a game was filled. */
  "Game Finished": {
    game?: "yahtzee" | "maxi";
    score: number;
    bonus: boolean;
    /** Learning was on at some time during the game (not only when it finished). */
    learning: boolean;
    used_best_move: boolean;
    hints: "provisional" | "solver";
    /** The mistake alert setting when the game finished. */
    alerts: "off" | "big" | "mistakes" | "everything";
    /** A decision was taken back after a mistake alert. */
    undone_after_alert: boolean;
  };
  /** The mistake alert setting was changed. */
  "Alert Level Changed": { level: "off" | "big" | "mistakes" | "everything" };
  /** Undo on a mistake alert was used (turn of the decision, 1-based). */
  "Mistake Undone": { turn: number };
  "Game Shared": { finished: boolean };
  "Log Downloaded": { finished: boolean };
  "View Opened": { view: "play" | "stats" | "theory" };
  /** The player switched between Yahtzee and Maxi. */
  "Game Chosen": { game: "yahtzee" | "maxi" };
  /** A "Replay this game" link of the Statistics view was followed (example id, a fixed word). */
  "Stats Replay Opened": { example: string };
}

export function track<E extends keyof UsageEvents>(event: E, properties: UsageEvents[E]): void {
  window.siteTrack?.(event, properties as unknown as Record<string, string | number | boolean | null>);
}
