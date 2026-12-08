#!/bin/sh
# Every solve and simulation behind the Statistics view, one after another
# (each is heavy; never two at once on a small machine). Every step resumes:
# a solve after its last finished layer, a simulation after its last finished
# chunk of 50,000 games, so the script can simply be started again.
#
#   make
#   nohup sh tools/run_statistics.sh >> build/statistics.log 2>&1 &
#   python3 tools/build_statistics.py
#
# Run from demos/maxi-yatzy. The standard table must exist (build/solve).
set -eu
GAMES=${GAMES:-1000000}
log() { echo "$(date '+%Y-%m-%d %H:%M:%S') $*"; }

solve() {  # rules
  log "solve $1"
  ./build/maxi-yatzy solve --rules "$1" --dir "build/solve-$1" --threads 2
}
play() {  # name policy rules table seed [policy table]
  log "play $1"
  if [ -n "${6:-}" ]; then extra="--policy-dir $6"; else extra=""; fi
  # Read the table once in order: after a restart the page cache is cold and
  # the simulation's random reads are many times slower than this.
  if [ ! -f "build/stats/$1/chunk-0019.json" ]; then cat "$4"/layer-*.bin ${6:+"$6"/layer-*.bin} > /dev/null; fi
  # shellcheck disable=SC2086
  ./build/maxi-stats play --policy "$2" --rules "$3" --dir "$4" --seed "$5" $extra \
    --games "$GAMES" --chunk 50000 --threads 2 --out "build/stats/$1"
}

# The optimal policy: seeds 20261207 + g.
play optimal optimal standard build/solve 20261207
# Rule variants, each with its own exact table.
solve nosave
solve tactic
solve fs30
# Every other experiment uses its own range of seeds, so the games are
# independent of the optimal ones and of each other.
play nosave optimal nosave build/solve-nosave 1000000000
play tactic optimal tactic build/solve-tactic 1010000000
play fs30 optimal fs30 build/solve-fs30 1020000000
play myopic myopic standard build/solve 1030000000 build/solve-nosave
play greedy greedy standard build/solve 1040000000
play heuristic heuristic standard build/solve 1050000000
play random random standard build/solve 1060000000
log "all done"
