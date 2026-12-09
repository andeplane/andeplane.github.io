#!/usr/bin/env python3
"""Collect the hint-quality measurements into results/hint-quality.json.

Inputs (all produced by the commands in README "Hint quality"):
  build/hq/<name>.json        hint-quality regret --output, 20,000 games each
  <values dir>/summary.json   tools/hint_tables.py (value RMS error, sizes)
  build/hq/full-table.json    tools/full_table_size.py --output
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
HQ = ROOT / "build/hq"

# (id, regret file stem, values dir or None, description)
OPTIONS = [
    ("provisional-heuristic", "heuristic", None,
     "Previous browser source: hand-set box prices + 3 points per saved roll + normal approximation "
     "of the bonus; exact (browser solve) with <= 3 open boxes"),
    ("full-table-uint16", "quant_0.01", None,
     "(a) The whole exact table rounded to 0.01 points (uint16), delta-coded along saved rolls, gzip"),
    ("tucker-rmse0.4", "build_values-r0.4-q1.6", "build/values-r0.4-q1.6",
     "Tucker-2 shards, target RMS error 0.4 points, coefficient step 1.6"),
    ("tucker-rmse0.2", "build_values-r0.2-q0.8", "build/values-r0.2-q0.8",
     "Tucker-2 shards, target RMS error 0.2 points, coefficient step 0.8"),
    ("tucker-rmse0.1", "build_values-r0.1-q0.4", "build/values-r0.1-q0.4",
     "Tucker-2 shards, target RMS error 0.1 points, coefficient step 0.4"),
    ("tucker-rmse0.05", "web_public_values", "web/public/values",
     "Tucker-2 shards, target RMS error 0.05 points, coefficient step 0.2 (shipped)"),
    ("tucker-rmse0.03", "build_values-r0.03-q0.1", "build/values-r0.03-q0.1",
     "Tucker-2 shards, target RMS error 0.03 points, coefficient step 0.1 (over the size budget)"),
]
SHIPPED = "tucker-rmse0.05"


def shard_stats(directory):
    files = sorted((ROOT / directory).glob("*.bin.gz"))
    sizes = [f.stat().st_size for f in files]
    return len(files), sum(sizes), max(sizes)


def main():
    full = json.loads((HQ / "full-table.json").read_text())
    options = []
    for oid, stem, directory, description in OPTIONS:
        r = json.loads((HQ / f"{stem}.json").read_text())
        entry = {
            "id": oid,
            "description": description,
            "source": r["source"],
            "games": r["games"],
            "firstSeed": r["firstSeed"],
            "meanLossPerGame": round(r["meanLossPerGame"], 4),
            "lossCi95": [round(r["lossCi95"][0], 4), round(r["lossCi95"][1], 4)],
            "lossSd": round(r["lossSd"], 4),
            "zeroLossGames": round(r["zeroLossGames"], 4),
            "decisionsPerGame": round(r["decisionsPerGame"], 2),
            "decisionsWithLoss": round(r["decisionsWithLoss"], 5),
            "meanScore": round(r["meanScore"], 2),
            "lossByTurn": [round(x, 5) for x in r["lossByTurn"]],
        }
        if directory:
            files, total, largest = shard_stats(directory)
            summary_path = ROOT / directory / "summary.json"
            if not summary_path.exists():
                summary_path = ROOT / "build/values-r0.05-q0.2/summary.json"
            summary = json.loads(summary_path.read_text())
            values = sum(l["values"] for l in summary["layers"].values())
            err2 = sum(l["rmse"] ** 2 * l["values"] for l in summary["layers"].values())
            entry.update({
                "shippedBytesGzip": total,
                "files": files,
                "largestFileBytes": largest,
                "valueRmse": round((err2 / values) ** 0.5, 4),
                "valueMaxError": round(max(l["maxError"] for l in summary["layers"].values()), 3),
            })
        elif oid == "full-table-uint16":
            entry.update({"shippedBytesGzip": full["gzipBytes"], "rawBytes": full["rawBytes"],
                          "valueRmse": round(0.01 / 12 ** 0.5, 4)})
        else:
            entry.update({"shippedBytesGzip": None})
        options.append(entry)
    report = {
        "description": "How far hints are from the exact optimum. Every option plays the same games "
                       "(seeds firstSeed..firstSeed+games-1, the web engine's dice) with the exact in-turn "
                       "dynamic program and that option's values for later turns; each decision is charged "
                       "the exact value of the best option minus the exact value of the chosen one, from "
                       "the solved table. The sum per game is the expected points lost by following the hints.",
        "command": "build/hint-quality regret --source SOURCE --games 20000 --seed 1",
        "optimalExpectedScore": 496.633,
        "exactWhen": "at most 3 boxes open after the move (solved in the browser)",
        "shipped": SHIPPED,
        "options": options,
    }
    (ROOT / "results/hint-quality.json").write_text(json.dumps(report, indent=2) + "\n")
    for o in options:
        size = o["shippedBytesGzip"]
        print(f"{o['id']:24s} {('%.1f MB' % (size / 1e6)) if size else '-':>10s} "
              f"loss {o['meanLossPerGame']:.4f} [{o['lossCi95'][0]:.4f}, {o['lossCi95'][1]:.4f}] "
              f"zero {o['zeroLossGames'] * 100:.1f}%")


if __name__ == "__main__":
    main()
