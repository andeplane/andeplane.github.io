# Rules

## Yahtzee (the default game)

Hasbro's rules. Five dice, 13 boxes, 13 turns; each turn rolls all five, then
up to two rerolls of any unheld dice (unused rerolls are lost). Each turn fills
one open box with what the dice score there, 0 if they do not fit (a scratch;
a box cannot be zeroed when the dice score in it).

| Box | Score |
| --- | --- |
| Ones … Sixes | sum of the dice showing that face |
| Three of a kind | at least three equal dice: sum of all five |
| Four of a kind | at least four equal dice: sum of all five |
| Full house | three of one face and two of another: 25 |
| Small straight | four in a row (1-2-3-4, 2-3-4-5 or 3-4-5-6): 30 |
| Large straight | five in a row: 40 |
| Yahtzee | five equal dice: 50 |
| Chance | sum of all five |

- Upper bonus: +35 when Ones..Sixes total 63 or more.
- Yahtzee bonus: +100 for each Yahtzee rolled after the Yahtzee box holds 50
  (none if it holds 0).
- Joker rules (forced), for a Yahtzee rolled after the Yahtzee box is filled
  (with 50 or 0): it must go in the upper box of its face if that is open;
  otherwise in any open lower box, where Full house, Small and Large straight
  score 25, 30 and 40; otherwise in any open upper box, for 0.
- Five equal dice are not a Full house unless played as a Joker.

# Maxi Yatzy rules (the Maxi game)

These are the rules the engine (`web/src/engine.ts`) and the solver
(`src/`) implement. They are Alga's Maxi Yatzy rules as confirmed by the user;
where the printed rules leave a detail open, the decision taken here is
stated explicitly.

## Equipment and turns

- Six dice and a score card with 20 boxes. A game has 20 turns; each turn
  fills exactly one box, either with a score or by striking it with 0.
  Striking any open box is always allowed.
- Each turn gives three rolls: the first roll of all six dice is mandatory,
  then up to two rerolls of any subset of the dice (the rest are held).
- **Saved rolls.** Rerolls not used in a turn are saved and can be used in any
  later turn, so a turn may have 1 + 2 + (saved) rolls. There is no cap on
  saved rolls. Rolls left when the game ends are lost.
  The number saved after a turn is the number of rerolls still available when
  the player stops: `saved_next = 2 + saved_now - rerolls_used_this_turn`.
- A reroll must reroll at least one die (rerolling nothing changes nothing,
  so the engine does not allow it).

## Scoring

Scores use only the dice that form the combination. Where a combination has
more than one group, the groups must have **different values**. Where several
choices qualify, the highest-scoring legal one counts.

| Box | Requirement | Score |
| --- | --- | --- |
| Ones … Sixes | — | sum of the dice showing that face |
| One pair | two equal dice | 2 × the highest such value |
| Two pairs | two pairs of different values | sum of those four dice (the two highest pairs) |
| Three pairs | three pairs of different values | sum of all six dice |
| Three of a kind | three equal dice | 3 × value |
| Four of a kind | four equal dice | 4 × value |
| Five of a kind | five equal dice | 5 × value |
| Small straight | 1-2-3-4-5 | 15 |
| Large straight | 2-3-4-5-6 | 20 |
| Full straight | 1-2-3-4-5-6 | 21 |
| Cabin (Hytte) | three of one value and two of another | sum of those five dice |
| House (Hus) | three of one value and three of another | sum of all six dice |
| Tower (Tårn) | four of one value and two of another | sum of all six dice |
| Chance | — | sum of all six dice |
| Maxi Yatzy | all six dice equal | 100 |

**Upper bonus:** +100 when the total of Ones … Sixes is at least 84 (an average
of four of each face). The bonus is credited at the moment the upper total
reaches 84.

### Worked examples

| Dice | Box | Score | Why |
| --- | --- | --- | --- |
| 1 1 3 3 6 6 | One pair | 12 | highest pair 6-6 |
| 1 1 3 3 6 6 | Two pairs | 18 | 3-3 + 6-6, the two highest pairs |
| 1 1 3 3 6 6 | Three pairs | 20 | all six dice |
| 5 5 5 5 6 6 | Two pairs | 22 | 5-5 + 6-6 (two of the four fives) |
| 5 5 5 5 1 2 | Two pairs | 0 | four fives are only one value |
| 5 5 5 5 6 6 | Three pairs | 0 | only two different values |
| 5 5 5 6 6 6 | Cabin | 28 | 6-6-6 + 5-5 beats 5-5-5 + 6-6 (27) |
| 5 5 5 6 6 6 | House | 33 | all six dice |
| 5 5 5 5 6 6 | Tower | 32 | all six dice |
| 5 5 5 5 6 6 | Cabin | 27 | 5-5-5 + 6-6 |
| 1 2 3 4 5 6 | Small / Large / Full straight | 15 / 20 / 21 | each straight is present |
| 1 2 3 4 5 5 | Small straight | 15 | the extra five is ignored |
| 6 6 6 6 6 6 | One pair / Three / Four / Five of a kind | 12 / 18 / 24 / 30 | six of a kind contains them |
| 6 6 6 6 6 6 | Two pairs, Three pairs, Cabin, House, Tower | 0 | groups need different values |
| 6 6 6 6 6 6 | Maxi Yatzy | 100 | |
| 2 2 2 5 5 1 | Cabin | 16 | 2-2-2 + 5-5; the 1 is not counted |

Saved rolls, worked example: turn 1 stops after the first roll (saves 2);
turn 2 then has 2 + 2 = 4 rerolls, uses one and stops (saves 3); turn 3 may
reroll five times.

## Decisions on edge cases

- **Six equal dice** count for One pair and Three/Four/Five of a kind but not
  for Two pairs, Three pairs, Cabin, House or Tower (distinct values are
  required). Confirmed by the user.
- **Four of a kind plus a pair** counts as Two pairs (the pair and two of the
  four), as Cabin (three of the four plus the pair) and as Tower. Two triples
  count as Two pairs, Cabin and House. This follows from "groups use
  different values; take the best legal choice".
- **Scoring a box whose combination is absent** writes 0, which is the same as
  striking it.
- **Rerolling zero dice** is not an action (it would only waste a roll).
- **Unlimited saving:** the bank is uncapped; the most a player can have at the
  start of turn `t + 1` is `2t` (every earlier turn stopped after its first
  roll).

## Sources

- The rules were confirmed by the user (the owner) for this project:
  Alga Maxi Yatzy, six dice, 20 boxes, saved rolls, 100-point bonus at 84.
- Upper bonus: the Alga rules give 100 points at 84 or more (as confirmed by
  the user), which is the rule used here.
- The **75/50 bonus variant** (+50 when Ones … Sixes reach 75) is not used
  here; the Statistics view solves it as a rule variant. Swedish rule guides
  describe it as common and associate it with Tactic's editions, without
  saying that every Tactic edition uses it:
  - regler.io, "Maxi Yatzy – regler och så spelar du" (Christopher Hammer,
    10 September 2026, <https://regler.io/maxi-yatzy-regler/>): exact limits
    vary between manufacturers; Alga's rules use 84 points for a 100-point
    bonus, "medan Tactics utgåvor ofta använder 75 poäng för 50 i bonus"
    (while Tactic's editions often use 75 points for a 50-point bonus).
  - Yatzyregler.se, "Maxi Yatzy – regler, poängtabell, bonus & maxpoäng"
    (7 September 2026, <https://yatzyregler.se/maxi-yatzy/>): scoresheets
    differ; some games, often older ones from Tactic, give 50 points at 75 or
    more, others (often Alga's) 100 at 84, and neither is more "correct".

  We have not checked a Tactic rule sheet ourselves, so this project calls it
  a variant, not Tactic's official rule.
- Box names: English first, with the Norwegian names Hytte, Hus and Tårn kept
  in parentheses for Cabin, House and Tower.
