import assert from "node:assert/strict";
import { test } from "node:test";
import {
  allDiceMultisets,
  applyAction,
  bonus,
  CATEGORIES,
  CATEGORY_COUNT,
  CATEGORY_IDS,
  faceCounts,
  filledMask,
  holdForKeep,
  illegalReason,
  isGameOver,
  keepOfHold,
  legalActions,
  newGame,
  NO_HOLD,
  openCategories,
  replay,
  rerollsLeft,
  rollDie,
  rngOfSeed,
  splitMix64,
  xoshiro128ss,
  type RngState,
  scoreAll,
  scoreCategory,
  totalScore,
  upperTotal,
  withHeld,
  type Action,
  type CategoryId,
  type GameState,
} from "../src/engine.ts";

const d = (text: string): number[] => [...text].map(Number);
const score = (category: CategoryId, text: string) => scoreCategory(category, d(text));
const ROLL: Action = { type: "roll", hold: [...NO_HOLD] };
const hold = (text: string): boolean[] => [...text].map((c) => c === "1");

/** A state with chosen dice, for testing box actions. */
function withDice(state: GameState, dice: number[]): GameState {
  return { ...state, dice };
}

test("20 boxes in a fixed order with English and Norwegian names", () => {
  assert.equal(CATEGORY_COUNT, 20);
  assert.equal(new Set(CATEGORY_IDS).size, 20);
  assert.deepEqual(
    CATEGORIES.filter((c) => c.section === "upper").map((c) => c.id),
    ["ones", "twos", "threes", "fours", "fives", "sixes"],
  );
  assert.equal(CATEGORIES.find((c) => c.id === "cabin")!.name, "Cabin (Hytte)");
  assert.equal(CATEGORIES.find((c) => c.id === "house")!.name, "House (Hus)");
  assert.equal(CATEGORIES.find((c) => c.id === "tower")!.name, "Tower (Tårn)");
  CATEGORIES.forEach((c, i) => assert.equal(c.index, i));
});

test("upper section sums the dice of that face", () => {
  assert.equal(score("ones", "111234"), 3);
  assert.equal(score("twos", "222222"), 12);
  assert.equal(score("threes", "123456"), 3);
  assert.equal(score("fours", "444456"), 16);
  assert.equal(score("fives", "123466"), 0);
  assert.equal(score("sixes", "666666"), 36);
  assert.equal(score("sixes", "616263"), 18, "dice order does not matter");
});

test("one pair takes the highest pair", () => {
  assert.equal(score("onePair", "123456"), 0);
  assert.equal(score("onePair", "112345"), 2);
  assert.equal(score("onePair", "113366"), 12);
  assert.equal(score("onePair", "555512"), 10);
  assert.equal(score("onePair", "666666"), 12, "six of a kind contains a pair");
});

test("two pairs need two different values", () => {
  assert.equal(score("twoPairs", "112345"), 0);
  assert.equal(score("twoPairs", "112234"), 6);
  assert.equal(score("twoPairs", "113366"), 18, "the two highest of three pairs");
  assert.equal(score("twoPairs", "555566"), 22, "four of a kind plus a pair");
  assert.equal(score("twoPairs", "555666"), 22, "two triples");
  assert.equal(score("twoPairs", "555512"), 0, "four equal dice are not two pairs");
  assert.equal(score("twoPairs", "666666"), 0, "six equal dice are not two pairs");
});

test("three pairs need three different values and score all six dice", () => {
  assert.equal(score("threePairs", "112233"), 12);
  assert.equal(score("threePairs", "445566"), 30);
  assert.equal(score("threePairs", "555566"), 0, "four plus two is only two values");
  assert.equal(score("threePairs", "555666"), 0);
  assert.equal(score("threePairs", "666666"), 0);
  assert.equal(score("threePairs", "112234"), 0);
});

test("three, four and five of a kind take the highest qualifying value", () => {
  assert.equal(score("threeOfAKind", "111666"), 18);
  assert.equal(score("threeOfAKind", "222345"), 6);
  assert.equal(score("threeOfAKind", "223345"), 0);
  assert.equal(score("threeOfAKind", "666666"), 18, "six equal dice count");
  assert.equal(score("fourOfAKind", "444412"), 16);
  assert.equal(score("fourOfAKind", "444111"), 0);
  assert.equal(score("fourOfAKind", "333333"), 12);
  assert.equal(score("fiveOfAKind", "555551"), 25);
  assert.equal(score("fiveOfAKind", "555511"), 0);
  assert.equal(score("fiveOfAKind", "222222"), 10);
});

test("straights are fixed scores and allow any sixth die where possible", () => {
  assert.equal(score("smallStraight", "123455"), 15);
  assert.equal(score("smallStraight", "123456"), 15);
  assert.equal(score("smallStraight", "234566"), 0);
  assert.equal(score("largeStraight", "234566"), 20);
  assert.equal(score("largeStraight", "123456"), 20);
  assert.equal(score("largeStraight", "123455"), 0);
  assert.equal(score("fullStraight", "654321"), 21);
  assert.equal(score("fullStraight", "123455"), 0);
});

test("cabin (hytte) is three plus two of different values, scoring those five dice", () => {
  assert.equal(score("cabin", "222551"), 16);
  assert.equal(score("cabin", "555666"), 28, "6,6,6 + 5,5 beats 5,5,5 + 6,6");
  assert.equal(score("cabin", "111666"), 20, "6,6,6 + 1,1 beats 1,1,1 + 6,6");
  assert.equal(score("cabin", "555566"), 27, "5,5,5 + 6,6 from four plus two");
  assert.equal(score("cabin", "666655"), 28, "6,6,6 + 5,5");
  assert.equal(score("cabin", "666661"), 0);
  assert.equal(score("cabin", "666666"), 0, "six equal dice are not a cabin");
  assert.equal(score("cabin", "112233"), 0);
});

test("house (hus) is two different triples; tower (tårn) is four plus two", () => {
  assert.equal(score("house", "111222"), 9);
  assert.equal(score("house", "555666"), 33);
  assert.equal(score("house", "555566"), 0);
  assert.equal(score("house", "666666"), 0);
  assert.equal(score("tower", "555566"), 32);
  assert.equal(score("tower", "111166"), 16);
  assert.equal(score("tower", "555666"), 0);
  assert.equal(score("tower", "555556"), 0);
  assert.equal(score("tower", "666666"), 0);
});

test("chance sums all dice; maxi yatzy is six equal dice for 100", () => {
  assert.equal(score("chance", "123456"), 21);
  assert.equal(score("chance", "666666"), 36);
  assert.equal(score("maxiYatzy", "111111"), 100);
  assert.equal(score("maxiYatzy", "666666"), 100);
  assert.equal(score("maxiYatzy", "666665"), 0);
});

test("scoring rejects invalid dice", () => {
  assert.throws(() => scoreCategory("chance", [1, 2, 3, 4, 5]));
  assert.throws(() => scoreCategory("chance", [0, 2, 3, 4, 5, 6]));
  assert.throws(() => scoreCategory("chance", [1, 2, 3, 4, 5, 7]));
  assert.throws(() => scoreCategory("chance", [1, 2, 3, 4, 5, 2.5]));
});

// A second, deliberately different implementation: enumerate every subset
// of dice positions and accept it when it forms the combination.
function referenceScore(category: CategoryId, dice: number[]): number {
  const index = CATEGORY_IDS.indexOf(category);
  if (index < 6) return dice.filter((x) => x === index + 1).length * (index + 1);
  if (category === "chance") return dice.reduce((a, b) => a + b, 0);
  let best = 0;
  for (let bits = 1; bits < 64; bits++) {
    const chosen = dice.filter((_, i) => bits & (1 << i));
    const groups = new Map<number, number>();
    for (const x of chosen) groups.set(x, (groups.get(x) ?? 0) + 1);
    const sizes = [...groups.values()].sort((a, b) => b - a).join(",");
    const values = [...groups.keys()].sort((a, b) => a - b).join("");
    const total = chosen.reduce((a, b) => a + b, 0);
    const ok: Record<string, boolean> = {
      onePair: sizes === "2",
      twoPairs: sizes === "2,2",
      threePairs: sizes === "2,2,2",
      threeOfAKind: sizes === "3",
      fourOfAKind: sizes === "4",
      fiveOfAKind: sizes === "5",
      smallStraight: values === "12345" && chosen.length === 5,
      largeStraight: values === "23456" && chosen.length === 5,
      fullStraight: values === "123456" && chosen.length === 6,
      cabin: sizes === "3,2",
      house: sizes === "3,3",
      tower: sizes === "4,2",
      maxiYatzy: sizes === "6",
    };
    if (ok[category]) best = Math.max(best, category === "maxiYatzy" ? 100 : total);
  }
  return best;
}

test("every category on all 462 dice multisets matches a subset-enumeration reference", () => {
  const all = allDiceMultisets();
  assert.equal(all.length, 462);
  for (const dice of all) {
    const scores = scoreAll(dice);
    for (const id of CATEGORY_IDS) assert.equal(scores[id], referenceScore(id, dice), `${id} ${dice.join("")}`);
  }
});

test("xoshiro128** and SplitMix64 match the reference sequences and dice are uniform", () => {
  // Values of the reference implementations (xoshiro128starstar.c 1.1 from
  // the state 1, 2, 3, 4; splitmix64.c), as quoted in the tests of the
  // rand_xoshiro crate; tests/dice_tests.cpp checks the native code on them.
  let state: RngState = [1, 2, 3, 4];
  const values: number[] = [];
  for (let i = 0; i < 10; i++) {
    const step = xoshiro128ss(state);
    values.push(step.value);
    state = step.state;
  }
  assert.deepEqual(values, [
    11520, 0, 5927040, 70819200, 2031721883, 1637235492, 1287239034, 3734860849, 3729100597, 4258142804,
  ]);
  let x = 1477776061723855037n;
  const big: bigint[] = [];
  for (let i = 0; i < 3; i++) {
    const step = splitMix64(x);
    big.push(step.value);
    x = step.state;
  }
  assert.deepEqual(big, [1985237415132408290n, 2979275885539914483n, 13511426838097143398n]);
  const counts = [0, 0, 0, 0, 0, 0];
  state = rngOfSeed(12345);
  for (let i = 0; i < 60000; i++) {
    const step = rollDie(state);
    counts[step.die - 1]++;
    state = step.state;
  }
  for (const count of counts) assert.ok(Math.abs(count - 10000) < 400, String(counts));
  assert.throws(() => rngOfSeed(-1));
});

test("a new game waits for the mandatory first roll of all six dice", () => {
  const game = newGame(42);
  assert.equal(game.dice, null);
  assert.equal(rerollsLeft(game), 2);
  assert.deepEqual(legalActions(game), [ROLL]);
  assert.match(illegalReason(game, { type: "score", category: "chance" })!, /Roll/);
  assert.match(illegalReason(game, { type: "roll", hold: hold("100000") })!, /first roll/);
  assert.throws(() => newGame(-1));
  assert.throws(() => newGame(2 ** 32));
  assert.throws(() => newGame(1.5));
});

test("games are reproducible from the seed and the action log", () => {
  const actions: Action[] = [ROLL, { type: "roll", hold: hold("110000") }, { type: "score", category: "chance" }, ROLL];
  const a = replay(7, actions);
  const b = replay(7, actions);
  assert.deepEqual(a, b);
  assert.notDeepEqual(replay(8, actions).log[0].dice, a.log[0].dice);
  assert.equal(a.log.length, 4);
  assert.equal(a.log[2].points, a.log[1].dice.reduce((x, y) => x + y, 0));
});

test("rerolls keep held dice and change only the others", () => {
  let game = applyAction(newGame(3), ROLL);
  const before = [...game.dice!];
  game = applyAction(game, { type: "roll", hold: hold("101010") });
  for (const i of [0, 2, 4]) assert.equal(game.dice![i], before[i]);
  assert.deepEqual(game.held, hold("101010"));
  assert.equal(game.rollsUsed, 2);
  assert.equal(rerollsLeft(game), 1);
  assert.match(illegalReason(game, { type: "roll", hold: hold("111111") })!, /at least one/);
  assert.throws(() => applyAction(game, { type: "roll", hold: [true] }));
});

test("legal actions: 63 holds while rerolls remain, plus score and strike per open box", () => {
  let game = applyAction(newGame(1), ROLL);
  assert.equal(legalActions(game).length, 63 + 2 * 20);
  game = applyAction(game, { type: "roll", hold: hold("000000") });
  game = applyAction(game, { type: "roll", hold: hold("000000") });
  assert.equal(rerollsLeft(game), 0);
  assert.equal(legalActions(game).length, 2 * 20);
  assert.match(illegalReason(game, { type: "roll", hold: hold("000000") })!, /No rerolls/);
});

test("unused rerolls are saved for later turns without a cap", () => {
  let game = newGame(5);
  // Turn 1: stop after the first roll, saving 2.
  game = applyAction(game, ROLL);
  game = applyAction(game, { type: "strike", category: "ones" });
  assert.equal(game.savedRolls, 2);
  assert.equal(game.log.at(-1)!.savedRolls, 2);
  // Turn 2: one reroll used, saving 2 + 2 - 1 = 3.
  game = applyAction(game, ROLL);
  assert.equal(rerollsLeft(game), 4);
  game = applyAction(game, { type: "roll", hold: hold("000000") });
  game = applyAction(game, { type: "strike", category: "twos" });
  assert.equal(game.savedRolls, 3);
  // Turn 3: five rerolls in one turn are allowed; spend them all.
  game = applyAction(game, ROLL);
  for (let i = 0; i < 5; i++) game = applyAction(game, { type: "roll", hold: hold("000000") });
  assert.equal(rerollsLeft(game), 0);
  assert.equal(game.rollsUsed, 6);
  game = applyAction(game, { type: "strike", category: "threes" });
  assert.equal(game.savedRolls, 0);
  // Saving keeps growing by two per stopped-early turn.
  for (const category of ["fours", "fives", "sixes", "onePair"] as const) {
    game = applyAction(game, ROLL);
    game = applyAction(game, { type: "strike", category });
  }
  assert.equal(game.savedRolls, 8);
});

test("filling a box: score writes the dice's value (0 if absent), strike writes 0", () => {
  let game = applyAction(newGame(9), ROLL);
  game = withDice(game, d("555566"));
  const tower = applyAction(game, { type: "score", category: "tower" });
  assert.equal(tower.scores[CATEGORY_IDS.indexOf("tower")], 32);
  assert.equal(tower.struck[CATEGORY_IDS.indexOf("tower")], false);
  const struck = applyAction(game, { type: "strike", category: "tower" });
  assert.equal(struck.scores[CATEGORY_IDS.indexOf("tower")], 0);
  assert.equal(struck.struck[CATEGORY_IDS.indexOf("tower")], true);
  const missing = applyAction(game, { type: "score", category: "house" });
  assert.equal(missing.scores[CATEGORY_IDS.indexOf("house")], 0);
  assert.equal(missing.struck[CATEGORY_IDS.indexOf("house")], true);
  for (const next of [tower, struck, missing]) {
    assert.equal(next.dice, null);
    assert.equal(next.turn, 1);
    assert.equal(next.rollsUsed, 0);
    assert.equal(openCategories(next).length, 19);
  }
  const again = applyAction(tower, ROLL);
  assert.match(illegalReason(again, { type: "strike", category: "tower" })!, /already/);
  assert.equal(filledMask(tower), 1 << CATEGORY_IDS.indexOf("tower"));
});

test("upper bonus: +100 exactly when the upper total reaches 84", () => {
  let game = newGame(11);
  const upper: [CategoryId, string][] = [
    ["sixes", "666666"],
    ["fives", "555551"],
    ["fours", "444123"],
    ["threes", "333123"],
    ["twos", "221345"],
  ];
  for (const [category, dice] of upper) {
    game = withDice(applyAction(game, ROLL), d(dice));
    game = applyAction(game, { type: "score", category });
  }
  // 36 + 25 + 12 + 12 + 4 = 89 before Ones: the bonus came with Threes (85).
  assert.equal(upperTotal(game), 89);
  assert.equal(bonus(game), 100);
  assert.equal(game.log.filter((entry) => entry.bonus === 100).length, 1);
  assert.deepEqual(game.log.filter((e) => e.points !== undefined).map((e) => e.bonus), [0, 0, 0, 100, 0]);
  assert.equal(totalScore(game), 189);

  const below = { scores: [3, 6, 9, 12, 25, 28, ...Array(14).fill(null)] };
  assert.equal(upperTotal(below), 83);
  assert.equal(bonus(below), 0);
  const exactly = { scores: [4, 6, 9, 12, 25, 28, ...Array(14).fill(null)] };
  assert.equal(bonus(exactly), 100);
  assert.equal(totalScore(exactly), 184);
});

test("a full random game ends after 20 turns, and rolls left at the end are lost", () => {
  let game = newGame(2026);
  let turns = 0;
  while (!isGameOver(game)) {
    game = applyAction(game, ROLL);
    const best = openCategories(game)
      .map((category) => ({ category, points: scoreCategory(category, game.dice!) }))
      .sort((a, b) => b.points - a.points)[0];
    game = applyAction(game, { type: "score", category: best.category });
    turns++;
  }
  assert.equal(turns, 20);
  assert.equal(game.turn, 20);
  assert.equal(game.savedRolls, 40);
  assert.deepEqual(legalActions(game), []);
  assert.match(illegalReason(game, ROLL)!, /over/);
  assert.equal(totalScore(game), game.log.reduce((sum, e) => sum + (e.points ?? 0) + (e.bonus ?? 0), 0));
  assert.equal(filledMask(game), (1 << 20) - 1);
  assert.deepEqual(replay(2026, game.log.map((e) => e.action)), game);
});

test("keeps and hold masks convert both ways", () => {
  const dice = d("515256");
  const keep = [1, 0, 0, 0, 2, 0];
  const mask = holdForKeep(dice, keep);
  assert.deepEqual(mask, hold("111000"));
  assert.deepEqual(keepOfHold(dice, mask), keep);
  assert.throws(() => holdForKeep(dice, [0, 0, 0, 0, 0, 2]));
  assert.deepEqual(faceCounts(dice), [1, 1, 0, 0, 3, 1]);
  const game = applyAction(newGame(1), ROLL);
  assert.deepEqual(withHeld(game, mask).held, mask);
  assert.equal(withHeld(game, mask).log.length, game.log.length);
  assert.throws(() => withHeld(newGame(1), mask));
});

test("actions never mutate the state they are applied to", () => {
  const game = applyAction(newGame(77), ROLL);
  const snapshot = JSON.stringify(game);
  applyAction(game, { type: "roll", hold: hold("110011") });
  applyAction(game, { type: "score", category: "chance" });
  assert.equal(JSON.stringify(game), snapshot);
});
