#!/usr/bin/env python3
"""Publish compact, auditable statistics from the per-game records.

Reads the records written by `maxi-stats play` (build/stats/NAME/chunk-*.bin,
see `struct Record` in src/stats.cpp) and writes web/public/stats/:
analysis.json for the Statistics view and CSV exports of the same numbers.

Every conditional number comes from the joint per-game records, never from
marginal histograms. Before anything is published the records are checked:
game by game (every box filled once, running totals, upper totals, the bonus
turn, saved rolls carried between turns, the expected score after the last
turn equal to the final score) and against the native per-chunk summaries
(sums, histograms, bonus and Maxi Yatzy counts). Every published marginal is
recomputed from the cohort tables and must agree. Raw records stay in build/.

    python3 tools/build_statistics.py [--stats build/stats] [--output web/public/stats]
"""
import argparse
import csv
import hashlib
import json
import math
import subprocess
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
BOXES = ["ones", "twos", "threes", "fours", "fives", "sixes", "onePair", "twoPairs", "threePairs",
         "threeOfAKind", "fourOfAKind", "fiveOfAKind", "smallStraight", "largeStraight", "fullStraight",
         "cabin", "house", "tower", "chance", "maxiYatzy"]
RECORD = np.dtype([
    ("seed", "<u4"), ("final", "<u2"), ("bonusTurn", "u1"), ("rollsLeftAtEnd", "u1"), ("regret", "<f4"),
    ("strikeActions", "<u4"), ("box", "u1", 20), ("points", "u1", 20), ("savedBefore", "u1", 20),
    ("rerolls", "u1", 20), ("upperAfter", "u1", 20), ("totalAfter", "<u2", 20), ("expectedAfter", "<f4", 20),
    ("holds", "u1", 40)])
assert RECORD.itemsize == 276

RULES = {
    "standard": {"label": "Alga rules", "threshold": 84, "bonus": 100, "fullStraight": 21, "savedRolls": True},
    "nosave": {"label": "No saved rolls", "threshold": 84, "bonus": 100, "fullStraight": 21, "savedRolls": False},
    "tactic": {"label": "75/50 bonus (+50 at 75)", "threshold": 75, "bonus": 50, "fullStraight": 21, "savedRolls": True},
    "fs30": {"label": "Full straight worth 30", "threshold": 84, "bonus": 100, "fullStraight": 30, "savedRolls": True},
}
EXPERIMENTS = [
    # id, label, kind, description
    ("optimal", "Optimal", "strategy",
     "Maximizes the expected final score exactly (the solved table)."),
    ("myopic", "Never saves on purpose", "strategy",
     "Plays each turn exactly, but values later turns as if saved rolls were worth nothing (the table of the "
     "game without saved rolls). It stops early only when rerolling cannot help, and spends any rolls it has."),
    ("greedy", "Greedy", "strategy",
     "Takes the most expected points this turn, with perfect holds, and ignores later turns."),
    ("heuristic", "Old provisional heuristic", "strategy",
     "The rough value estimate the browser used before the solver table (web/src/provisionalValue.ts), "
     "exact in the last three turns."),
    ("random", "Random", "strategy",
     "A uniformly random legal action: one of the 63 holds while rerolls remain, or scoring or striking an "
     "open box."),
    ("nosave", "Optimal, no saved rolls", "rules",
     "The same game where rerolls left at the end of a turn are lost; played optimally for those rules."),
    ("tactic", "Optimal, 75/50 bonus", "rules",
     "Bonus +50 at 75 instead of +100 at 84, a common variant (Swedish rule guides report it for Tactic's "
     "editions); played optimally for those rules."),
    ("fs30", "Optimal, full straight 30", "rules",
     "Full straight worth 30 instead of 21; played optimally for those rules."),
]
FINAL_BIN = 10
Z = 1.959963984540054


def sha256_files(paths):
    digest = hashlib.sha256()
    for path in paths:
        with path.open("rb") as source:
            for chunk in iter(lambda: source.read(1 << 20), b""):
                digest.update(chunk)
    return digest.hexdigest()


def wilson(successes, trials):
    if not trials:
        return None
    p = successes / trials
    divisor = 1 + Z * Z / trials
    center = (p + Z * Z / (2 * trials)) / divisor
    radius = Z * math.sqrt(p * (1 - p) / trials + Z * Z / (4 * trials * trials)) / divisor
    return [max(0.0, center - radius), min(1.0, center + radius)]


def r(x, digits=4):
    return None if x is None else round(float(x), digits)


def load(directory):
    run = json.loads((directory / "run.json").read_text())
    chunks = sorted(directory.glob("chunk-*.bin"))
    expected = math.ceil(run["games"] / run["chunk"])
    if len(chunks) != expected:
        raise ValueError(f"{directory}: {len(chunks)} of {expected} chunks finished")
    summaries = [json.loads(p.with_suffix(".json").read_text()) for p in chunks]
    records = np.concatenate([np.fromfile(p, dtype=RECORD) for p in chunks])
    if len(records) != run["games"]:
        raise ValueError(f"{directory}: {len(records)} records, expected {run['games']}")
    return run, summaries, records, sha256_files(chunks)


def check_records(name, run, summaries, rec):
    """Game-by-game consistency and agreement with the native summaries."""
    rules = RULES[run["rules"]]
    n = len(rec)
    seeds = (np.uint64(run["seed"]) + np.arange(n, dtype=np.uint64)) % np.uint64(2 ** 32)
    if not np.array_equal(rec["seed"].astype(np.uint64), seeds):
        raise ValueError(f"{name}: seeds are not the consecutive seeds of the run")
    boxes = np.sort(rec["box"], axis=1)
    if not (boxes == np.arange(20)).all():
        raise ValueError(f"{name}: a game does not fill every box exactly once")
    points = rec["points"].astype(np.int64)
    upper_mask = rec["box"] < 6
    upper = np.cumsum(np.where(upper_mask, points, 0), axis=1)
    if not np.array_equal(upper, rec["upperAfter"]):
        raise ValueError(f"{name}: upper totals disagree with the boxes")
    crossed = upper >= rules["threshold"]
    bonus_turn = np.where(crossed.any(axis=1), crossed.argmax(axis=1) + 1, 0)
    if not np.array_equal(bonus_turn, rec["bonusTurn"]):
        raise ValueError(f"{name}: bonus turn disagrees with the upper totals")
    total = np.cumsum(points, axis=1) + np.where(crossed, rules["bonus"], 0)
    if not np.array_equal(total, rec["totalAfter"]) or not np.array_equal(total[:, -1], rec["final"]):
        raise ValueError(f"{name}: running totals disagree with the boxes")
    saved, rerolls = rec["savedBefore"].astype(np.int64), rec["rerolls"].astype(np.int64)
    after = (2 + saved - rerolls) if rules["savedRolls"] else np.zeros_like(saved)
    if (rerolls > 2 + saved).any() or (saved[:, 0] != 0).any() or not np.array_equal(saved[:, 1:], after[:, :-1]):
        raise ValueError(f"{name}: saved rolls are not carried correctly between turns")
    if not np.array_equal(after[:, -1], rec["rollsLeftAtEnd"]):
        raise ValueError(f"{name}: rolls left at the end disagree")
    if np.abs(rec["expectedAfter"][:, -1] - rec["final"]).max() > 1e-3:
        raise ValueError(f"{name}: expected score after the last turn differs from the final score")
    strikes = (rec["strikeActions"][:, None] >> np.arange(20, dtype=np.uint32)) & 1
    if (points[strikes == 1] != 0).any():
        raise ValueError(f"{name}: a struck box has points")
    maxi = ((rec["box"] == 19) & (points == 100)).any(axis=1)
    histogram = np.bincount(rec["final"], minlength=800)
    native = np.zeros(800, dtype=np.int64)
    for s in summaries:
        for k, v in s["histogram"].items():
            native[int(k)] += v
        if s["inconsistencies"]:
            raise ValueError(f"{name}: chunk {s['chunk']} reported internal inconsistencies")
    checks = {
        "games": (sum(s["games"] for s in summaries), n),
        "sum": (sum(s["sum"] for s in summaries), int(rec["final"].astype(np.int64).sum())),
        "bonuses": (sum(s["bonuses"] for s in summaries), int((rec["bonusTurn"] > 0).sum())),
        "maxiYatzy": (sum(s["maxiYatzy"] for s in summaries), int(maxi.sum())),
    }
    for key, (a, b) in checks.items():
        if a != b:
            raise ValueError(f"{name}: native {key} {a} differs from records {b}")
    if not np.array_equal(native[:len(histogram)], histogram[:800]):
        raise ValueError(f"{name}: native histogram differs from records")
    return maxi


def dense(counts):
    """Trim a count array to [offset, offset + len) with no empty ends."""
    nz = np.flatnonzero(counts)
    if not len(nz):
        return {"offset": 0, "counts": []}
    return {"offset": int(nz[0]), "counts": [int(c) for c in counts[nz[0]:nz[-1] + 1]]}


def quantile(hist, q):
    total = hist.sum()
    target = max(1, math.ceil(q * total))
    return int(np.searchsorted(np.cumsum(hist), target))


def summary(rec, maxi):
    final = rec["final"].astype(np.float64)
    n = len(final)
    hist = np.bincount(rec["final"], minlength=1)
    mean, sd = final.mean(), final.std(ddof=1)
    se = sd / math.sqrt(n)
    rerolls = rec["rerolls"].astype(np.int64)
    available = 2 + rec["savedBefore"].astype(np.int64)
    return {
        "games": n, "mean": r(mean), "sd": r(sd), "se": r(se), "ci95": [r(mean - Z * se), r(mean + Z * se)],
        "min": int(final.min()), "max": int(final.max()),
        "percentiles": {str(q): quantile(hist, q / 100) for q in [0.1, 1, 5, 10, 25, 50, 75, 90, 95, 99, 99.9]},
        "bonus": int((rec["bonusTurn"] > 0).sum()), "maxiYatzy": int(maxi.sum()),
        "meanRerolls": r(rerolls.sum(axis=1).mean()),
        "meanRollsLeftAtEnd": r(rec["rollsLeftAtEnd"].mean()),
        "stopsWithRollsLeft": r((rerolls < available).mean()),
        "regret": {"mean": r(rec["regret"].mean(), 5),
                   "ci95": [r(rec["regret"].mean() - Z * rec["regret"].std(ddof=1) / math.sqrt(n), 5),
                            r(rec["regret"].mean() + Z * rec["regret"].std(ddof=1) / math.sqrt(n), 5)]},
        "histogram": dense(hist),
    }


def per_turn_hist(values, width):
    out = np.zeros((20, width), dtype=np.int64)
    for t in range(20):
        out[t] = np.bincount(values[:, t], minlength=width)[:width]
    return out


def cohorts(rec, maxi, start_value):
    """Per turn t (after it) and per value of one variable: count, final
    sums, expected-score sums, bonus and Maxi Yatzy counts, and the final
    scores in bins of FINAL_BIN points. Rows are [value, games, sumFinal,
    sumSqFinal, sumExpected, bonus, maxi, firstBin, bins...]."""
    final = rec["final"].astype(np.int64)
    fbin = final // FINAL_BIN
    bonus = (rec["bonusTurn"] > 0).astype(np.int64)
    variables = {
        "score": rec["totalAfter"].astype(np.int64),
        "upper": rec["upperAfter"].astype(np.int64),
        # saved rolls after turn t = saved before turn t + 1 (after the last turn: rolls left)
        "saved": np.concatenate([rec["savedBefore"][:, 1:], rec["rollsLeftAtEnd"][:, None]], axis=1).astype(np.int64),
    }
    out = {}
    for name, values in variables.items():
        turns = []
        for t in range(20):
            v = values[:, t]
            order = np.argsort(v, kind="stable")
            vs = v[order]
            keys, starts = np.unique(vs, return_index=True)
            ends = np.append(starts[1:], len(vs))
            rows = []
            for key, a, b in zip(keys, starts, ends):
                idx = order[a:b]
                f = final[idx]
                bins = np.bincount(fbin[idx])
                lo = int(np.flatnonzero(bins)[0])
                rows.append([int(key), int(b - a), int(f.sum()), int((f * f).sum()),
                             r(rec["expectedAfter"][idx, t].astype(np.float64).sum(), 2),
                             int(bonus[idx].sum()), int(maxi[idx].sum()), lo] + [int(x) for x in bins[lo:]])
            turns.append(rows)
        out[name] = turns
    return out


def luck(rec, start_value):
    expected = rec["expectedAfter"].astype(np.float64)
    before = np.concatenate([np.full((len(rec), 1), start_value), expected[:, :-1]], axis=1)
    delta = expected - before
    width = 2
    turns = []
    for t in range(20):
        d = delta[:, t]
        b = np.floor(d / width).astype(np.int64)
        lo = int(b.min())
        counts = np.bincount(b - lo)
        turns.append({
            "turn": t + 1, "mean": r(d.mean()), "sd": r(d.std(ddof=1)), "variance": r(d.var(ddof=1), 2),
            "p5": r(np.percentile(d, 5), 2), "p50": r(np.percentile(d, 50), 2), "p95": r(np.percentile(d, 95), 2),
            "min": r(d.min(), 2), "max": r(d.max(), 2),
            "histogram": {"binWidth": width, "firstBin": lo, "counts": [int(c) for c in counts]},
        })
    swing = np.abs(delta).max(axis=1)
    biggest_turn = np.abs(delta).argmax(axis=1)
    total = rec["final"] - start_value
    return {
        "binWidth": width,
        "turns": turns,
        "finalMinusStart": {"mean": r(total.mean()), "sd": r(total.std(ddof=1)),
                            "variance": r(total.var(ddof=1), 2)},
        "sumOfTurnVariances": r(sum(t["variance"] for t in turns), 2),
        "biggestSwing": {"histogram": dense(np.bincount(np.floor(swing / 5).astype(np.int64))), "binWidth": 5,
                         "mean": r(swing.mean()), "turnCounts": [int(c) for c in np.bincount(biggest_turn, minlength=20)]},
    }, delta


def actions(record):
    """Share-format action codes (session.ts encodeAction) of a game."""
    codes, h = [], 0
    for t in range(20):
        codes.append("r0")
        for _ in range(int(record["rerolls"][t])):
            codes.append(f"r{int(record['holds'][h])}")
            h += 1
        strike = (int(record["strikeActions"]) >> t) & 1
        codes.append(f"{'x' if strike else 's'}{int(record['box'][t])}")
    return codes


def example(rec, i, kind, title, note):
    g = rec[i]
    return {"id": kind, "title": title, "note": note, "game": int(i), "seed": int(g["seed"]),
            "final": int(g["final"]), "bonusTurn": int(g["bonusTurn"]),
            "maxiTurn": int(next((t + 1 for t in range(20) if g["box"][t] == 19 and g["points"][t] == 100), 0)),
            "expectedAfter": [r(x, 2) for x in g["expectedAfter"]], "totalAfter": [int(x) for x in g["totalAfter"]],
            "actions": " ".join(actions(g))}


def examples(rec, maxi, delta, start_value):
    final = rec["final"].astype(np.int64)
    expected = rec["expectedAfter"].astype(np.float64)
    out = []
    order = np.lexsort((np.arange(len(final)), -final))
    for k, i in enumerate(order[:3]):
        out.append(example(rec, i, f"best-{k + 1}", f"Best game #{k + 1}", ""))
    order = np.lexsort((np.arange(len(final)), final))
    for k, i in enumerate(order[:3]):
        out.append(example(rec, i, f"worst-{k + 1}", f"Worst game #{k + 1}", ""))
    low = expected[:, :10].min(axis=1)
    i = int(np.argmax(final - low))
    out.append(example(rec, i, "comeback", "Biggest comeback",
                       f"expected {low[i]:.0f} after an early turn, finished with {final[i]}"))
    high = expected[:, :10].max(axis=1)
    i = int(np.argmax(high - final))
    out.append(example(rec, i, "collapse", "Biggest collapse",
                       f"expected {high[i]:.0f} after an early turn, finished with {final[i]}"))
    i = int(np.argmax(rec["savedBefore"].max(axis=1)))
    out.append(example(rec, i, "most-saved", "Most rolls saved",
                       f"{int(rec['savedBefore'][i].max())} saved rolls at the start of a turn"))
    i = int(np.argmax(delta.max(axis=1)))
    out.append(example(rec, i, "luckiest-turn", "Luckiest single turn",
                       f"one turn raised the expected final score by {delta[i].max():.0f} points"))
    nb = np.flatnonzero((rec["bonusTurn"] == 0) & ~maxi)
    if len(nb):
        i = int(nb[np.argmax(final[nb])])
        out.append(example(rec, i, "best-without", "Best game without bonus or Maxi Yatzy", ""))
    return out


def head_to_head(hists, ids, rng):
    """P(A > B), P(tie) for independent games, with a parametric bootstrap
    (multinomial resampling of both histograms, 400 replicates)."""
    def compare(pa, pb):
        cb = np.cumsum(pb) - pb  # P(B < x)
        return float((pa * cb).sum()), float((pa * pb).sum())
    out = []
    size = max(len(h) for h in hists.values())
    padded = {k: np.pad(h, (0, size - len(h))).astype(np.float64) for k, h in hists.items()}
    for a in ids:
        for b in ids:
            na, nb = padded[a].sum(), padded[b].sum()
            win, tie = compare(padded[a] / na, padded[b] / nb)
            reps = []
            for _ in range(400):
                ra = rng.multinomial(int(na), padded[a] / na) / na
                rb = rng.multinomial(int(nb), padded[b] / nb) / nb
                reps.append(compare(ra, rb)[0])
            lo, hi = np.percentile(reps, [2.5, 97.5])
            out.append({"a": a, "b": b, "win": r(win, 6), "tie": r(tie, 6), "loss": r(1 - win - tie, 6),
                        "winCi95": [r(lo, 6), r(hi, 6)]})
    return out


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--stats", type=Path, default=ROOT / "build" / "stats")
    parser.add_argument("--output", type=Path, default=ROOT / "web" / "public" / "stats")
    parser.add_argument("--fixture", type=Path, default=ROOT / "tests" / "fixtures" / "stats-replays.json")
    parser.add_argument("--partial", action="store_true",
                        help="development only: skip experiments that are not finished (never publish this)")
    args = parser.parse_args()
    rng = np.random.default_rng(20261207)
    revision = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=ROOT, text=True).strip()

    experiments, hists, fixture = [], {}, []
    main_data = None
    for eid, label, kind, description in EXPERIMENTS:
        directory = args.stats / eid
        if not (directory / "run.json").exists() or (args.partial and eid != "optimal" and len(
                list(directory.glob("chunk-*.bin"))) < math.ceil(json.loads((directory / "run.json").read_text())["games"] / 50000)):
            if args.partial and eid != "optimal":
                print(f"{eid}: skipped (--partial)")
                continue
            raise ValueError(f"missing experiment {eid} in {args.stats}")
        run, summaries, rec, digest = load(directory)
        maxi = check_records(eid, run, summaries, rec)
        starts = {x["startValue"] for x in summaries}
        if len(starts) != 1:
            raise ValueError(f"{eid}: chunks disagree on the expected score at the start")
        start = starts.pop()  # exact, from the table of the experiment's rules
        s = summary(rec, maxi)
        experiments.append({
            "id": eid, "label": label, "kind": kind, "description": description, "policy": run["policy"],
            "rules": run["rules"], "rulesLabel": RULES[run["rules"]]["label"], "firstSeed": run["seed"],
            "expectedScore": r(start, 4), "recordsSha256": digest, "seconds": r(sum(x["seconds"] for x in summaries), 1), **s,
        })
        hists[eid] = np.bincount(rec["final"])
        # A few games of every experiment for the replay test (standard rules only).
        if run["rules"] == "standard":
            for i in list(range(4)) + [int(np.argmax(rec["final"])), int(np.argmin(rec["final"]))]:
                g = rec[i]
                fixture.append({"experiment": eid, "seed": int(g["seed"]), "actions": " ".join(actions(g)),
                                "points": [int(x) for x in g["points"]], "boxes": [int(x) for x in g["box"]],
                                "savedBefore": [int(x) for x in g["savedBefore"]], "final": int(g["final"])})
        if eid == "optimal":
            main_data = (run, rec, maxi, digest, summaries, start)
        print(f"{eid}: {len(rec)} games, mean {s['mean']}, checked")

    run, rec, maxi, digest, summaries, start_value = main_data
    n = len(rec)
    final = rec["final"].astype(np.int64)
    points = rec["points"].astype(np.int64)
    turn_of_box = np.argsort(rec["box"], axis=1)  # turn index in which box b was filled
    box_points = np.take_along_axis(points, turn_of_box, axis=1)

    boxes = []
    for b, box_id in enumerate(BOXES):
        p = box_points[:, b]
        t = turn_of_box[:, b]
        values = np.bincount(p, minlength=1)
        boxes.append({
            "id": box_id, "mean": r(p.mean()), "sd": r(p.std(ddof=1)), "struck": int((p == 0).sum()),
            "values": [[int(v), int(c)] for v, c in enumerate(values) if c],
            "turnCounts": [int(c) for c in np.bincount(t, minlength=20)],
            "turnPointSums": [int(c) for c in np.bincount(t, weights=p, minlength=20)],
            "turnStruck": [int(c) for c in np.bincount(t[p == 0], minlength=20)],
        })

    upper_final = rec["upperAfter"][:, -1].astype(np.int64)
    bonus_turn = rec["bonusTurn"].astype(np.int64)
    maxi_turn = np.where(maxi, turn_of_box[:, 19] + 1, 0)
    saved_before = rec["savedBefore"].astype(np.int64)
    rerolls = rec["rerolls"].astype(np.int64)
    available = 2 + saved_before
    luck_data, delta = luck(rec, start_value)

    data = {
        "schemaVersion": 1,
        "experiment": {
            "id": "optimal-million", "games": n, "firstSeed": run["seed"], "lastSeed": int(rec["seed"][-1]),
            "policy": run["policy"], "rules": RULES["standard"], "expectedScore": start_value,
            "sourceRevision": revision, "recordsSha256": digest,
            "simulatorSha256": sha256_files([ROOT / "src" / "stats.cpp"]),
            "seconds": r(sum(x["seconds"] for x in summaries), 1), "finalBinWidth": FINAL_BIN,
        },
        "final": summary(rec, maxi),
        "boxes": boxes,
        # The final score by whether the bonus and Maxi Yatzy came: the
        # distribution is a mixture of these four groups.
        "groups": [
            {"bonus": bool(b), "maxiYatzy": bool(m), "games": int(sel.sum()),
             "mean": r(final[sel].mean()) if sel.any() else None, "histogram": dense(np.bincount(final[sel]))}
            for b in (True, False) for m in (True, False)
            for sel in [((bonus_turn > 0) == b) & (maxi == m)]
        ],
        "upper": {
            "after": [dense(np.bincount(rec["upperAfter"][:, t], minlength=1)) for t in range(20)],
            "bonusTurn": [int(c) for c in np.bincount(bonus_turn, minlength=21)],  # index 0 = never
        },
        "maxiYatzy": {
            "scoredTurn": [int(c) for c in np.bincount(maxi_turn, minlength=21)],  # index 0 = not scored
            "struckTurn": [int(c) for c in np.bincount(turn_of_box[~maxi, 19], minlength=20)],
        },
        "rolls": {
            "savedBefore": [dense(np.bincount(saved_before[:, t], minlength=1)) for t in range(20)],
            "rerolls": [dense(np.bincount(rerolls[:, t], minlength=1)) for t in range(20)],
            "stopsWithRollsLeft": [int(c) for c in (rerolls < available).sum(axis=0)],
            "stopsAfterFirstRoll": [int(c) for c in (rerolls == 0).sum(axis=0)],
            "leftAtEnd": dense(np.bincount(rec["rollsLeftAtEnd"])),
            "perGame": dense(np.bincount(rerolls.sum(axis=1))),
        },
        "luck": luck_data,
        "cohorts": cohorts(rec, maxi, start_value),
        "experiments": experiments,
        "headToHead": head_to_head(hists, [e[0] for e in EXPERIMENTS if e[2] == "strategy" and e[0] in hists], rng),
        "examples": examples(rec, maxi, delta, start_value),
    }
    verify(data)
    write(data, args.output)
    args.fixture.write_text(json.dumps({"note": "Games recorded by maxi-stats; web/tests/statsReplay.test.ts "
                                        "replays them with the web engine.", "games": fixture}, indent=1) + "\n")
    size = sum(p.stat().st_size for p in args.output.iterdir())
    print(json.dumps({"games": n, "output": str(args.output), "bytes": size, "reconciled": True}))


def verify(data):
    """Every published marginal must follow from the cohort tables."""
    n = data["experiment"]["games"]
    final = data["final"]["histogram"]
    hist = np.zeros(final["offset"] + len(final["counts"]), dtype=np.int64)
    hist[final["offset"]:] = final["counts"]
    binned = np.bincount(np.arange(len(hist)) // FINAL_BIN, weights=hist).astype(np.int64)
    for name, turns in data["cohorts"].items():
        for t, rows in enumerate(turns):
            games = sum(row[1] for row in rows)
            total = sum(row[2] for row in rows)
            bins = np.zeros(len(binned), dtype=np.int64)
            for row in rows:
                bins[row[7]:row[7] + len(row) - 8] += row[8:]
            if games != n or total != int((np.arange(len(hist)) * hist).sum()) or not np.array_equal(bins, binned):
                raise ValueError(f"cohort {name} after turn {t + 1} does not add up to the final scores")
            if sum(row[5] for row in rows) != data["final"]["bonus"] or sum(row[6] for row in rows) != data["final"]["maxiYatzy"]:
                raise ValueError(f"cohort {name} after turn {t + 1}: bonus or Maxi Yatzy counts differ")
    for t, d in enumerate(data["upper"]["after"]):
        rows = data["cohorts"]["upper"][t]
        if [row[1] for row in rows] != [c for c in d["counts"] if c] or rows[0][0] != d["offset"]:
            raise ValueError(f"upper totals after turn {t + 1} differ from the cohort table")
    for t, d in enumerate(data["rolls"]["savedBefore"][1:]):
        rows = data["cohorts"]["saved"][t]
        if [row[1] for row in rows] != [c for c in d["counts"] if c]:
            raise ValueError(f"saved rolls before turn {t + 2} differ from the cohort table")
    box_sum = sum(b["mean"] for b in data["boxes"]) + 100 * data["final"]["bonus"] / n
    if abs(box_sum - data["final"]["mean"]) > 1e-3:
        raise ValueError(f"box means plus bonus {box_sum} differ from the mean final score")
    for b in data["boxes"]:
        if sum(b["turnCounts"]) != n or sum(c for _, c in b["values"]) != n:
            raise ValueError(f"box {b['id']}: counts do not add up")
    if sum(data["upper"]["bonusTurn"][1:]) != data["final"]["bonus"]:
        raise ValueError("bonus turns do not add up")
    if sum(data["maxiYatzy"]["scoredTurn"][1:]) != data["final"]["maxiYatzy"]:
        raise ValueError("Maxi Yatzy turns do not add up")
    if sum(g["games"] for g in data["groups"]) != n:
        raise ValueError("bonus and Maxi Yatzy groups do not add up")
    lv = data["luck"]
    if abs(lv["sumOfTurnVariances"] - lv["finalMinusStart"]["variance"]) > 0.02 * lv["finalMinusStart"]["variance"]:
        raise ValueError("turn variances do not add up to the variance of the final score")


def write(data, directory):
    directory.mkdir(parents=True, exist_ok=True)
    (directory / "analysis.json").write_text(json.dumps(data, separators=(",", ":")) + "\n")
    with (directory / "final-scores.csv").open("w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["experiment", "final_score", "games"])
        for e in data["experiments"]:
            h = e["histogram"]
            for k, c in enumerate(h["counts"]):
                if c:
                    w.writerow([e["id"], h["offset"] + k, c])
    with (directory / "experiments.csv").open("w", newline="") as f:
        w = csv.writer(f)
        keys = ["id", "label", "rules", "games", "firstSeed", "mean", "sd", "se", "min", "max", "bonus",
                "maxiYatzy", "meanRerolls", "meanRollsLeftAtEnd", "stopsWithRollsLeft"]
        w.writerow(keys + ["ci95_low", "ci95_high", "loss_per_game", "median"])
        for e in data["experiments"]:
            w.writerow([e[k] for k in keys] + e["ci95"] + [e["regret"]["mean"], e["percentiles"]["50"]])
    with (directory / "boxes.csv").open("w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["box", "points", "games"])
        for b in data["boxes"]:
            for v, c in b["values"]:
                w.writerow([b["id"], v, c])
    with (directory / "fill-order.csv").open("w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["box", "turn", "games", "points_sum", "struck"])
        for b in data["boxes"]:
            for t in range(20):
                w.writerow([b["id"], t + 1, b["turnCounts"][t], b["turnPointSums"][t], b["turnStruck"][t]])
    with (directory / "turns.csv").open("w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["turn", "quantity", "value", "games"])
        for t in range(20):
            for q in ["savedBefore", "rerolls"]:
                d = data["rolls"][q][t]
                for k, c in enumerate(d["counts"]):
                    if c:
                        w.writerow([t + 1, q, d["offset"] + k, c])
            d = data["upper"]["after"][t]
            for k, c in enumerate(d["counts"]):
                if c:
                    w.writerow([t + 1, "upperAfter", d["offset"] + k, c])
    with (directory / "cohorts.csv").open("w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["variable", "after_turn", "value", "games", "final_sum", "final_sum_sq", "expected_sum",
                    "bonus", "maxi_yatzy", "final_bins_of_10_from"] + ["final_bin_counts"])
        for name, turns in data["cohorts"].items():
            for t, rows in enumerate(turns):
                for row in rows:
                    w.writerow([name, t + 1] + row[:7] + [row[7] * FINAL_BIN, " ".join(map(str, row[8:]))])


if __name__ == "__main__":
    main()
