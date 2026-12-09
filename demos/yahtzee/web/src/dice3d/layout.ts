// Where the dice rest on the tray and how a roll moves them there.
// Die i always rests in column i, so a tap on a column means die i.
import { Quaternion, Vector3 } from "three";
import { faceUpValue, orientationShowing } from "./orientation.ts";
import { tossPath, visualRandom, type Path } from "./motion.ts";

export interface DiePose {
  p: Vector3;
  q: Quaternion;
}

export const DIE_SIZE = 1;
export const DIE_RADIUS = 0.14;
/** Distance between column centres. */
export const SLOT_SPACING = 1.38;
/** Held dice move this far toward the player. */
export const HOLD_OFFSET = 0.46;
/** Duration of a reroll and of a throw from the hand, in seconds. */
export const REROLL_SECONDS = 0.8;
export const THROW_SECONDS = 0.9;

/** Centre of column i of `count` columns (six dice in Maxi, five in Yahtzee). */
export const slotX = (i: number, count = 6) => (i - (count - 1) / 2) * SLOT_SPACING;

/** A resting pose in column `i`, with a little jitter so the row looks thrown, not placed. */
export function restPose(i: number, held: boolean, value: number, seed: number, count = 6): DiePose {
  const random = visualRandom(seed * 7 + i * 131 + 17);
  const jx = (random() - 0.5) * 0.14;
  const jz = (random() - 0.5) * 0.22;
  const yaw = (random() - 0.5) * 0.36;
  return {
    p: new Vector3(slotX(i, count) + jx, DIE_SIZE / 2, jz + (held ? HOLD_OFFSET : 0)),
    q: orientationShowing(value, yaw),
  };
}

/** The pose a die is thrown from at the start of a turn: below the bottom edge of the tray. */
export function handPose(i: number, random: () => number, count = 6): DiePose {
  return {
    p: new Vector3(slotX(i, count) * 0.55 + (random() - 0.5) * 0.4, 1.4, 3.4 + random() * 0.6),
    q: new Quaternion().setFromAxisAngle(
      new Vector3(random() - 0.5, random() - 0.5, random() - 0.5).normalize(),
      random() * Math.PI * 2,
    ),
  };
}

export interface RollPlan {
  /** A path for each rolled die, null for the dice that stay. */
  readonly paths: (Path | null)[];
  /** Where every die rests when the roll is over. */
  readonly rest: DiePose[];
  /** Seconds until the last die rests. */
  readonly end: number;
}

/**
 * Plan a roll. `previous` holds the current poses (null for a die not on the
 * tray), `dice` the engine's values after the roll, `rolled` which dice the
 * engine rerolled. Only how they fly is random; where they land and which
 * face is up comes from `dice`.
 */
export function planRoll(
  previous: readonly (DiePose | null)[],
  dice: readonly number[],
  held: readonly boolean[],
  rolled: readonly boolean[],
  seed: number,
): RollPlan {
  const random = visualRandom(seed);
  const paths: (Path | null)[] = [];
  const rest: DiePose[] = [];
  let order = 0;
  const count = dice.length;
  for (let i = 0; i < count; i++) {
    const before = previous[i];
    if (!rolled[i] && before && faceUpValue(before.q) === dice[i]) {
      paths.push(null);
      rest.push({ p: before.p.clone(), q: before.q.clone() });
      continue;
    }
    const to = restPose(i, held[i] && !rolled[i], dice[i], seed + i, count);
    rest.push(to);
    if (!rolled[i]) {
      paths.push(null); // not rolled, but not on the tray either: it simply appears
      continue;
    }
    const fromHand = before === null;
    const from = before ?? handPose(i, random, count);
    const delay = fromHand ? 0.025 * order + 0.02 * random() : 0.035 * order + 0.03 * random();
    order++;
    paths.push(
      tossPath(from, to, random, {
        fromHand,
        delay,
        duration: (fromHand ? THROW_SECONDS : REROLL_SECONDS) + delay * 0.5,
        size: DIE_SIZE,
        radius: DIE_RADIUS,
      }),
    );
  }
  const end = Math.max(0, ...paths.map((p) => p?.end ?? 0));
  return { paths, rest, end };
}
