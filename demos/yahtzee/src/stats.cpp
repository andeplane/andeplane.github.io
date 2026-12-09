// Simulated games with per-game records for the Statistics view.
//
//   maxi-stats play --policy P --rules R --dir D --out OUT [--policy-dir D2]
//                   [--games N] [--seed S] [--threads T] [--chunk C]
//
// Game g (0-based) rolls with the web engine's generator from seed S + g:
// newGame(S + g) in web/src/engine.ts gives the same dice for the same
// actions. Dice keep their positions as in the web game (a reroll redraws the
// dice that are not held, left to right; a keep is held on the leftmost
// matching dice, like holdForKeep), so the recorded actions replay exactly in
// the browser.
//
// Policies (the table D is always the exact table of the rules R, and gives
// the expected final score after every turn and the exact loss of every
// decision):
//   optimal    exact expected-score optimum of the rules R (table D);
//   myopic     standard rules, but every position is valued with the table of
//              the rules without saved rolls (--policy-dir): it never stops
//              early to save a roll, yet spends any it happens to have;
//   greedy     standard rules, most expected points this turn (future = 0);
//   heuristic  standard rules, the provisional browser heuristic of
//              web/src/provisionalValue.ts (exact with <= 3 open boxes);
//   random     standard rules, a uniformly random legal action of
//              legalActions() in engine.ts (63 holds and score/strike per box).
// Every policy plays each turn with the exact in-turn program for its own
// value of the next turn; ties: boxes before rerolls, lower box index, fewer
// kept dice, then smaller counts (as web/src/hints.ts ranks options).
//
// Records go to OUT/chunk-NNNN.bin, C games each (struct Record below), and a
// summary per chunk to OUT/chunk-NNNN.json. Each chunk is written to a
// temporary file and renamed, so an interrupted run resumes after the last
// finished chunk. OUT/run.json holds the parameters and must match on resume.
#include <atomic>
#include <chrono>
#include <cmath>
#include <cstdio>
#include <ctime>
#include <filesystem>
#include <fstream>
#include <memory>
#include <mutex>
#include <string>
#include <thread>
#include <vector>
#include <fcntl.h>
#include <unistd.h>

#include "solver.hpp"
#include "table.hpp"

using namespace maxi;
using Clock = std::chrono::steady_clock;

namespace {

#pragma pack(push, 1)
struct Record {
  uint32_t seed;
  uint16_t final;           // final score, bonus included
  uint8_t bonusTurn;        // 1..20: turn whose box credited the bonus; 0 = never
  uint8_t rollsLeftAtEnd;   // rerolls saved after the last turn (lost)
  float regret;             // exact expected points lost by the decisions (0 when optimal)
  uint32_t strikeActions;   // bit t: turn t ended with "strike" (x) rather than "score" (s)
  uint8_t box[20];          // box filled in turn t (CATEGORY_IDS index)
  uint8_t points[20];       // points written in turn t
  uint8_t savedBefore[20];  // saved rerolls at the start of turn t
  uint8_t rerolls[20];      // rerolls made in turn t
  uint8_t upperAfter[20];   // Ones..Sixes total after turn t
  uint16_t totalAfter[20];  // score after turn t, bonus included once credited
  float expectedAfter[20];  // exact expected final score after turn t (table D)
  uint8_t holds[40];        // hold mask (bit i = die i held) of every reroll, in order
};
#pragma pack(pop)
static_assert(sizeof(Record) == 276);

struct Options {
  std::string policy = "optimal", rules = "standard", dir = "build/solve", policyDir, out;
  long games = 1000;
  long chunk = 50000;
  uint32_t seed = 20261207;
  int threads = 2;
};

Options parse(int argc, char** argv) {
  Options o;
  for (int i = 2; i < argc; ++i) {
    std::string a = argv[i];
    auto need = [&]() -> std::string {
      if (i + 1 >= argc) throw std::runtime_error("missing value for " + a);
      return argv[++i];
    };
    if (a == "--policy") o.policy = need();
    else if (a == "--rules") o.rules = need();
    else if (a == "--dir") o.dir = need();
    else if (a == "--policy-dir") o.policyDir = need();
    else if (a == "--out") o.out = need();
    else if (a == "--games") o.games = std::stol(need());
    else if (a == "--chunk") o.chunk = std::stol(need());
    else if (a == "--seed") o.seed = static_cast<uint32_t>(std::stoul(need()));
    else if (a == "--threads") o.threads = std::stoi(need());
    else throw std::runtime_error("unknown option " + a);
  }
  if (o.out.empty()) throw std::runtime_error("--out is required");
  if (o.threads < 1 || o.threads > 64) throw std::runtime_error("--threads 1..64");
  if (o.chunk < 1 || o.games < 1) throw std::runtime_error("--games and --chunk must be positive");
  const bool standardOnly = o.policy != "optimal";
  if (o.policy != "optimal" && o.policy != "myopic" && o.policy != "greedy" && o.policy != "heuristic" &&
      o.policy != "random")
    throw std::runtime_error("unknown policy " + o.policy);
  if (standardOnly && o.rules != "standard") throw std::runtime_error(o.policy + " plays the standard rules only");
  if (o.policy == "myopic" && o.policyDir.empty()) throw std::runtime_error("myopic needs --policy-dir (nosave table)");
  return o;
}

double since(Clock::time_point t) { return std::chrono::duration<double>(Clock::now() - t).count(); }

std::string timestamp() {
  std::time_t now = std::time(nullptr);
  char buf[32];
  std::strftime(buf, sizeof buf, "%Y-%m-%d %H:%M:%S", std::localtime(&now));
  return buf;
}

// A solved table: V(mask, saved, class), expected points still to come.
struct Table {
  Layout L;
  MappedLayers<double> T;
  Table(const Config& c, const std::string& dir) : L(c), T(L, dir) {}
  double V(uint32_t mask, int saved, int cls) const {
    int t = std::popcount(mask);
    return T.data[t][L.offset[mask] + size_t(saved) * L.classesOf(mask) + cls];
  }
};

// Port of heuristicValue() in web/src/provisionalValue.ts (same as
// HeuristicSource in hint_quality.cpp).
double heuristicValue(uint32_t mask, int upperTotal, bool live, int saved) {
  static constexpr double kBoxValue[20] = {2.5, 7.5, 11.5, 16.5, 21.5, 28, 11, 20, 18, 15.5,
                                           18.5, 11, 11, 17, 6, 24.5, 12.5, 13, 27.5, 55.5};
  auto normalCdf = [](double x) {
    double t = 1 / (1 + 0.2316419 * std::abs(x));
    double density = std::exp(-x * x / 2) / std::sqrt(2 * M_PI);
    double tail = density * t *
                  (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
    return x >= 0 ? 1 - tail : tail;
  };
  double total = 3.0 * saved, mean = 0, variance = 0;
  const double p = 1 - std::pow(5.0 / 6, 3);
  for (int c = 0; c < 20; ++c) {
    if (mask >> c & 1) continue;
    total += kBoxValue[c];
    if (c < 6) {
      int face = c + 1;
      mean += kBoxValue[c];
      variance += double(face) * face * 6 * p * (1 - p);
    }
  }
  if (live && variance > 0) total += 100 * normalCdf((mean - (84 - upperTotal)) / std::sqrt(variance));
  return total;
}

// One turn for a single upper class: W_j(roll) for j = 0..jmax rerolls left.
// The same recursion as Solver::solveMaskRows (ALGORITHM.md), scalar.
class TurnSolver {
 public:
  const Layout& L;
  const Multisets& S;
  const int six;

  TurnSolver(const Layout& l, const Multisets& s) : L(l), S(s), six(s.firstOfSize[6]) {
    const Config& cfg = L.config;
    nonzero.resize(cfg.boxes());
    for (int i = 0; i < cfg.boxes(); ++i)
      for (int r = 0; r < S.rolls(); ++r) {
        const Counts& c = S.counts[S.multisetOfRoll(r)];
        int value = isUpper(i) ? c[i] : cfg.score(i, c);
        if (value > 0) nonzero[i].push_back({r, value});
      }
    for (int r = 0; r < S.rolls(); ++r) {
      int K = S.multisetOfRoll(r);
      std::vector<int> subs;
      for (int f = 0; f < kFaces; ++f)
        if (S.minus[K][f] >= 0) subs.push_back(S.minus[K][f]);
      rollSubs.push_back(subs);
    }
    for (int K = S.firstOfSize[1]; K < six; ++K)
      for (int f = 0; f < kFaces; ++f)
        if (S.minus[K][f] >= 0) closure.push_back({K, S.minus[K][f]});
  }

  int savedAfter(int j) const { return L.config.saveRolls ? j : 0; }

  // next(nm, s, cls): V of the position after filling a box (0 after the last).
  template <class Next>
  void solve(uint32_t mask, int a, int jmax, const Next& next, std::vector<double>& W) const {
    const Config& cfg = L.config;
    const int F = L.facesOf(mask), n = L.classesOf(mask);
    const int R = S.rolls();
    W.assign(size_t(jmax + 1) * R, 0);
    std::vector<double> lat(924), v(20), g(6 * 7);
    std::vector<int> lower, upper;
    for (int i = 0; i < cfg.boxes(); ++i)
      if (!(mask >> i & 1)) (isUpper(i) ? upper : lower).push_back(i);
    for (int j = 0; j <= jmax; ++j) {
      if (j > 0) {
        const double* prev = W.data() + size_t(j - 1) * R;
        for (int r = 0; r < R; ++r) lat[six + r] = prev[r];
        for (int K = six - 1; K >= 0; --K) {
          double acc = 0;
          for (int f = 0; f < kFaces; ++f) acc += lat[S.plus[K][f]];
          lat[K] = acc / 6;
        }
        for (const auto& [K, sub] : closure) lat[K] = std::max(lat[K], lat[sub]);
      }
      const int s = savedAfter(j);
      double best = -1e300;
      for (int i : lower) {
        v[i] = next(mask | (1u << i), s, a);
        best = std::max(best, v[i]);
      }
      for (size_t u = 0; u < upper.size(); ++u) {
        int i = upper[u], f = i + 1;
        const UpperMove& mv = L.moves[F][i];
        for (int k = 0; k <= kDice; ++k)
          g[u * 7 + k] = f * k + mv.bonus[k * n + a] + next(mask | (1u << i), s, mv.next[k * n + a]);
        best = std::max(best, g[u * 7]);
      }
      double* w = W.data() + size_t(j) * R;
      for (int r = 0; r < R; ++r) w[r] = best;
      for (int i : lower)
        for (const auto& [r, value] : nonzero[i]) w[r] = std::max(w[r], value + v[i]);
      for (size_t u = 0; u < upper.size(); ++u)
        for (const auto& [r, k] : nonzero[upper[u]]) w[r] = std::max(w[r], g[u * 7 + k]);
      if (j > 0)
        for (int r = 0; r < R; ++r)
          for (int sub : rollSubs[r]) w[r] = std::max(w[r], lat[sub]);
    }
  }

  // E_{j}(K) for every keep K: the expectation of W_j after rerolling the rest.
  void expectations(const std::vector<double>& W, int j, std::vector<double>& E) const {
    const int R = S.rolls();
    E.resize(924);
    for (int r = 0; r < R; ++r) E[six + r] = W[size_t(j) * R + r];
    for (int K = six - 1; K >= 0; --K) {
      double acc = 0;
      for (int f = 0; f < kFaces; ++f) acc += E[S.plus[K][f]];
      E[K] = acc / 6;
    }
  }

 private:
  std::vector<std::vector<std::pair<int, int>>> nonzero;
  std::vector<std::vector<int>> rollSubs;
  std::vector<std::pair<int, int>> closure;
};

Counts countsOf(const std::array<int, 6>& pos) {
  Counts c{};
  for (int d : pos) ++c[d - 1];
  return c;
}

// Hold the leftmost dice matching `keep` (engine.ts holdForKeep).
int holdForKeep(const std::array<int, 6>& pos, Counts keep) {
  int bits = 0;
  for (int i = 0; i < 6; ++i)
    if (keep[pos[i] - 1] > 0) --keep[pos[i] - 1], bits |= 1 << i;
  return bits;
}

uint64_t splitmix(uint64_t& x) {
  uint64_t z = (x += 0x9E3779B97F4A7C15ull);
  z = (z ^ (z >> 30)) * 0xBF58476D1CE4E5B9ull;
  z = (z ^ (z >> 27)) * 0x94D049BB133111EBull;
  return z ^ (z >> 31);
}

struct ChunkSummary {
  long games = 0, bonuses = 0, maxis = 0, inconsistencies = 0;
  double sum = 0, sumSq = 0, regret = 0, regretSq = 0;
  std::vector<long> histogram = std::vector<long>(800, 0);
};

class Runner {
 public:
  const Options& o;
  const Multisets& S;
  Config cfg;
  Table exact;
  std::unique_ptr<Table> policyTable;
  TurnSolver solver;
  double startValue;

  Runner(const Options& opt, const Multisets& sets)
      : o(opt), S(sets), cfg(Config::named(opt.rules)), exact(cfg, opt.dir), solver(exact.L, sets) {
    if (o.policy == "myopic") policyTable = std::make_unique<Table>(Config::named("nosave"), o.policyDir);
    startValue = exact.V(0, 0, exact.L.classOf(0, 0));
  }

  // Plays game g; returns false on an internal inconsistency.
  long play(long g, Record& rec) const {
    const Layout& L = exact.L;
    const int R = S.rolls();
    long bad = 0;
    rec = Record{};
    rec.seed = uint32_t(o.seed + uint32_t(g));
    DiceRng rng(rec.seed);
    uint64_t choice = 0x5EEDull * 1000003ull + rec.seed;  // decisions of the random policy only
    std::vector<double> We, Wp, Ee, Ep;
    uint32_t mask = 0;
    int upper = 0, saved = 0, points = 0, holds = 0;
    double regret = 0;
    auto exactNext = [&](uint32_t nm, int s, int cls) { return exact.V(nm, s, cls); };
    for (int t = 0; t < L.m; ++t) {
      const int F = L.facesOf(mask), n = L.classesOf(mask), a = L.classOf(mask, upper);
      const int jmax = cfg.rerolls + saved;
      solver.solve(mask, a, jmax, exactNext, We);
      // The turn program must reproduce the stored value of this position.
      double check = 0;
      for (int r = 0; r < R; ++r) check += S.rollProbability[r] * We[size_t(jmax) * R + r];
      if (std::abs(check - exact.V(mask, saved, a)) > 1e-7) ++bad;
      const std::vector<double>* Wpol = &We;
      if (o.policy == "myopic") {
        solver.solve(mask, a, jmax, [&](uint32_t nm, int, int cls) { return policyTable->V(nm, 0, cls); }, Wp);
        Wpol = &Wp;
      } else if (o.policy == "greedy") {
        solver.solve(mask, a, jmax, [](uint32_t, int, int) { return 0.0; }, Wp);
        Wpol = &Wp;
      } else if (o.policy == "heuristic") {
        solver.solve(
            mask, a, jmax,
            [&](uint32_t nm, int s, int cls) {
              if (L.m - std::popcount(nm) <= 3) return exact.V(nm, s, cls);
              const UpperClasses& u = L.upper[L.facesOf(nm)];
              return heuristicValue(nm, cls ? u.total[cls] : 0, cls != 0, s);
            },
            Wp);
        Wpol = &Wp;
      }
      auto policyNext = [&](uint32_t nm, int s, int cls) {
        if (o.policy == "myopic") return policyTable->V(nm, 0, cls);
        if (o.policy == "greedy") return 0.0;
        if (o.policy == "heuristic") {
          if (L.m - std::popcount(nm) <= 3) return exact.V(nm, s, cls);
          const UpperClasses& u = L.upper[L.facesOf(nm)];
          return heuristicValue(nm, cls ? u.total[cls] : 0, cls != 0, s);
        }
        return exact.V(nm, s, cls);
      };
      rec.savedBefore[t] = uint8_t(saved);
      std::array<int, 6> pos;
      for (int i = 0; i < 6; ++i) pos[i] = rng.die();
      int j = jmax;
      for (;;) {
        const Counts dice = countsOf(pos);
        const int r = S.rollIndex(S.indexOf(dice));
        // Value of a box under a value function.
        auto boxValue = [&](int i, const auto& next) {
          int pts = cfg.score(i, dice), bonus = 0, a2 = a;
          if (isUpper(i)) {
            bonus = L.moves[F][i].bonus[dice[i] * n + a];
            a2 = L.moves[F][i].next[dice[i] * n + a];
          }
          return pts + bonus + next(mask | (1u << i), solver.savedAfter(j), a2);
        };
        if (j > 0) solver.expectations(We, j - 1, Ee);
        int chosenBox = -1, holdBits = 0;
        bool strike = false;
        Counts keep{};
        if (o.policy == "random") {
          int open = L.m - std::popcount(mask);
          int count = (j > 0 ? 63 : 0) + 2 * open;
          int pick = int(splitmix(choice) % uint64_t(count));
          if (pick < (j > 0 ? 63 : 0)) {
            holdBits = pick;
            for (int i = 0; i < 6; ++i)
              if (holdBits >> i & 1) ++keep[pos[i] - 1];
          } else {
            pick -= j > 0 ? 63 : 0;
            int k = pick / 2;
            for (int i = 0; i < L.m; ++i)
              if (!(mask >> i & 1) && k-- == 0) chosenBox = i;
            strike = pick % 2 == 1;
          }
        } else {
          const std::vector<double>& Wq = *Wpol;
          if (j > 0 && Wpol != &We) solver.expectations(Wq, j - 1, Ep);
          const std::vector<double>& Eq = Wpol == &We ? Ee : Ep;
          double best = -1e300;
          std::vector<double> boxes(20, -1e300);
          for (int i = 0; i < L.m; ++i)
            if (!(mask >> i & 1)) {
              boxes[i] = boxValue(i, policyNext);
              best = std::max(best, boxes[i]);
            }
          // Proper sub-multisets of the dice.
          double keepBest = -1e300;
          int keepSize = 99;
          if (j > 0) {
            Counts k{};
            for (;;) {
              int size = 0;
              for (int x : k) size += x;
              if (k != dice) {
                double e = Eq[S.indexOf(k)];
                bool better = e > keepBest + 1e-9 ||
                              (e >= keepBest - 1e-9 && (size < keepSize || (size == keepSize && k < keep)));
                if (better) keepBest = std::max(keepBest, e), keepSize = size, keep = k;
              }
              int f = 0;
              while (f < 6 && k[f] == dice[f]) k[f++] = 0;
              if (f == 6) break;
              ++k[f];
            }
          }
          if (keepBest > best + 1e-9) {
            holdBits = holdForKeep(pos, keep);
          } else {
            for (int i = 0; i < L.m; ++i)
              if (boxes[i] >= best - 1e-9) {
                chosenBox = i;
                break;
              }
          }
          // The exact recursion must agree with the options it is made of.
          if (Wpol == &We) {
            double top = std::max(best, keepBest);
            if (std::abs(top - We[size_t(j) * R + r]) > 1e-7) ++bad;
          }
        }
        // Exact loss of the chosen option.
        double exactBest = We[size_t(j) * R + r];
        double chosen = chosenBox >= 0 ? boxValue(chosenBox, exactNext) - (strike ? cfg.score(chosenBox, dice) : 0)
                                       : Ee[S.indexOf(keep)];
        if (strike && isUpper(chosenBox)) {
          // A strike of an upper box writes 0: no dice count, no bonus.
          const UpperMove& mv = L.moves[F][chosenBox];
          chosen = mv.bonus[a] + exact.V(mask | (1u << chosenBox), solver.savedAfter(j), mv.next[a]);
        }
        double loss = exactBest - chosen;
        if (loss < -1e-7) ++bad;
        regret += std::max(0.0, loss);
        if (chosenBox < 0) {
          if (holds >= 40) throw std::runtime_error("more than 40 rerolls in a game");
          rec.holds[holds++] = uint8_t(holdBits);
          for (int i = 0; i < 6; ++i)
            if (!(holdBits >> i & 1)) pos[i] = rng.die();
          ++rec.rerolls[t];
          --j;
          continue;
        }
        const int pts = strike ? 0 : cfg.score(chosenBox, dice);
        rec.box[t] = uint8_t(chosenBox);
        rec.points[t] = uint8_t(pts);
        if (strike) rec.strikeActions |= 1u << t;
        mask |= 1u << chosenBox;
        points += pts;
        if (isUpper(chosenBox)) {
          if (upper < cfg.threshold && upper + pts >= cfg.threshold) {
            points += cfg.bonus;
            rec.bonusTurn = uint8_t(t + 1);
          }
          upper += pts;
        }
        saved = solver.savedAfter(j);
        break;
      }
      rec.upperAfter[t] = uint8_t(upper);
      rec.totalAfter[t] = uint16_t(points);
      rec.expectedAfter[t] = float(points + exact.V(mask, saved, L.classOf(mask, upper)));
    }
    rec.final = uint16_t(points);
    rec.rollsLeftAtEnd = uint8_t(saved);
    rec.regret = float(regret);
    // Independent score keeping: the sum of the boxes and the bonus at the end.
    int sum = 0, up = 0;
    for (int t = 0; t < L.m; ++t) {
      sum += rec.points[t];
      if (rec.box[t] < 6) up += rec.points[t];
    }
    if (sum + (up >= cfg.threshold ? cfg.bonus : 0) != points) ++bad;
    if (o.policy == "optimal" && regret > 1e-6) ++bad;
    return bad;
  }
};

std::string chunkPath(const std::string& out, long k, const char* ext) {
  char name[64];
  std::snprintf(name, sizeof name, "chunk-%04ld.%s", k, ext);
  return (std::filesystem::path(out) / name).string();
}

int commandPlay(const Options& o) {
  namespace fs = std::filesystem;
  Multisets sets;
  fs::create_directories(o.out);
  char runJson[512];
  std::snprintf(runJson, sizeof runJson,
                "{\"policy\": \"%s\", \"rules\": \"%s\", \"games\": %ld, \"chunk\": %ld, \"seed\": %u, "
                "\"recordBytes\": %zu, \"dice\": \"%s\"}\n",
                o.policy.c_str(), o.rules.c_str(), o.games, o.chunk, o.seed, sizeof(Record), kDiceGenerator);
  fs::path runPath = fs::path(o.out) / "run.json";
  if (fs::exists(runPath)) {
    std::ifstream in(runPath);
    std::string existing((std::istreambuf_iterator<char>(in)), {});
    if (existing != runJson) throw std::runtime_error("run.json differs from these options: " + existing);
  } else {
    std::ofstream(runPath) << runJson;
  }
  Runner runner(o, sets);
  std::printf("%s start: pid %d, %s, threads %d, table V(start) %.6f\n", timestamp().c_str(), getpid(), runJson,
              o.threads, runner.startValue);
  std::fflush(stdout);
  const long chunks = (o.games + o.chunk - 1) / o.chunk;
  auto all = Clock::now();
  long played = 0;
  for (long k = 0; k < chunks; ++k) {
    const long first = k * o.chunk, count = std::min(o.chunk, o.games - first);
    if (fs::exists(chunkPath(o.out, k, "bin")) && fs::exists(chunkPath(o.out, k, "json")) &&
        fs::file_size(chunkPath(o.out, k, "bin")) == size_t(count) * sizeof(Record))
      continue;
    auto start = Clock::now();
    std::vector<Record> records(count);
    std::atomic<long> cursor{0}, bad{0};
    auto worker = [&]() {
      for (;;) {
        long i = cursor.fetch_add(1);
        if (i >= count) break;
        bad += runner.play(first + i, records[i]);
      }
    };
    std::vector<std::thread> pool;
    for (int th = 1; th < o.threads; ++th) pool.emplace_back(worker);
    worker();
    for (auto& th : pool) th.join();
    ChunkSummary s;
    for (const Record& r : records) {
      ++s.games;
      s.sum += r.final, s.sumSq += double(r.final) * r.final;
      s.regret += r.regret, s.regretSq += double(r.regret) * r.regret;
      ++s.histogram[std::min<int>(r.final, 799)];
      if (r.bonusTurn) ++s.bonuses;
      for (int t = 0; t < 20; ++t)
        if (r.box[t] == MaxiYatzy && r.points[t]) ++s.maxis;
    }
    s.inconsistencies = bad;
    std::string bin = chunkPath(o.out, k, "bin"), json = chunkPath(o.out, k, "json");
    {
      std::ofstream f(bin + ".tmp", std::ios::binary | std::ios::trunc);
      f.write(reinterpret_cast<const char*>(records.data()), std::streamsize(records.size() * sizeof(Record)));
      if (!f) throw std::runtime_error("write failed: " + bin);
    }
    {
      std::ofstream f(json + ".tmp");
      f.precision(17);
      f << "{\"chunk\": " << k << ", \"firstGame\": " << first << ", \"games\": " << s.games
        << ", \"startValue\": " << runner.startValue
        << ", \"sum\": " << s.sum << ", \"sumSq\": " << s.sumSq << ", \"regret\": " << s.regret
        << ", \"regretSq\": " << s.regretSq << ", \"bonuses\": " << s.bonuses << ", \"maxiYatzy\": " << s.maxis
        << ", \"inconsistencies\": " << s.inconsistencies << ", \"seconds\": " << since(start)
        << ", \"histogram\": {";
      bool firstBin = true;
      for (int b = 0; b < 800; ++b)
        if (s.histogram[b]) f << (firstBin ? "" : ", ") << "\"" << b << "\": " << s.histogram[b], firstBin = false;
      f << "}}\n";
    }
    // The machine may restart at any time: data on disk before the rename.
    for (const std::string& path : {bin + ".tmp", json + ".tmp"}) {
      int fd = ::open(path.c_str(), O_RDONLY);
      if (fd < 0 || ::fsync(fd) != 0) throw std::runtime_error("fsync failed: " + path);
      ::close(fd);
    }
    fs::rename(bin + ".tmp", bin);
    fs::rename(json + ".tmp", json);
    played += count;
    double secs = since(start);
    std::printf("%s chunk %ld/%ld: %ld games in %.1f s (%.0f games/s), mean %.3f, inconsistencies %ld; "
                "about %.1f min left\n",
                timestamp().c_str(), k + 1, chunks, count, secs, count / secs, s.sum / count, long(bad),
                secs * (chunks - k - 1) / 60);
    std::fflush(stdout);
    if (bad) {
      std::printf("internal inconsistencies: stopping\n");
      return 1;
    }
  }
  std::printf("%s done: %ld games played now, %.1f min\n", timestamp().c_str(), played, since(all) / 60);
  return 0;
}

}  // namespace

int main(int argc, char** argv) {
  try {
    if (argc < 2) throw std::runtime_error("usage: maxi-stats play [options]");
    std::string cmd = argv[1];
    Options o = parse(argc, argv);
    if (cmd == "play") return commandPlay(o);
    throw std::runtime_error("unknown command " + cmd);
  } catch (const std::exception& e) {
    std::fprintf(stderr, "error: %s\n", e.what());
    return 2;
  }
}
