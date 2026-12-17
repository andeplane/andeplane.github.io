/**
 * Anonymous usage statistics: everything this series reports about how it is used.
 *
 * The site adds its tracker to every packaged demo and gives the page `window.siteTrack`
 * (see `site-track.d.ts`). This module is the whole vocabulary of the series: every
 * event it can send and the values each may carry. All values are ids from the page's
 * own markup (chapter slugs, experiment ids, option letters), so nothing a reader types
 * can be sent.
 *
 * The tracker adds `demo` and `path` itself and prefixes the event with "Demo.".
 */
export interface UsageEvents {
  /** The reader reached the end of a chapter (its hand-over section came into view). */
  'Chapter Finished': { chapter: string };
  /** The reader committed to a guess before an experiment. */
  'Prediction Made': { chapter: string; prediction: string; choice: string; correct: boolean };
  /** The reader answered a check-yourself question. */
  'Question Answered': { chapter: string; question: string; correct: boolean };
  /** First use of an experiment's controls on this page view. */
  'Experiment Used': { chapter: string; experiment: string };
  /** The optional maths was opened. */
  'Derivation Opened': { chapter: string };
  /** Something specific happened in an experiment, such as reaching orbit. */
  'Experiment Outcome': { chapter: string; experiment: string; outcome: string };
}

export function track<E extends keyof UsageEvents>(event: E, properties: UsageEvents[E]): void {
  window.siteTrack?.(event, properties);
}
