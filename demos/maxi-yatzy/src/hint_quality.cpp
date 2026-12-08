// Measures how far hints from an approximate value function are from exact.
//
//   hint-quality regret --source NAME [--dir D] [--games N] [--seed S]
//                       [--threads T] [--output F]
//                       [--fixture F --fixture-every K]  (sampled decisions, 1 thread)
//   hint-quality export-values --source file:DIR [--samples N] [--seed S] --output F
//   hint-quality layout --output F        mask/class layout for tools/
//
// A hint plays every turn with the exact in-turn dynamic program, but with an
// approximate V for the positions where later turns start (as the browser
// does). `regret` plays games with that policy and, at every decision, takes
// the exact value of the chosen option and of the best option from the solved
// table. Their difference is the expected points lost by that decision, so
// the sum over a game is an unbiased, low-variance estimate of the points the
// approximation costs per game. Game g rolls with seed S + g for every source
// (paired), the same dice stream as `maxi-yatzy simulate` and the web engine.
//
// Sources: exact (the table itself, must lose 0), heuristic (the provisional
// browser heuristic of web/src/provisionalValue.ts, exact with <= 3 open
// boxes), and file:PATH (a compact table written by tools/hint_tables.py; see
// web/public/values/FORMAT.md).
#include <chrono>
#include <cmath>
#include <cstdio>
#include <fstream>
#include <map>
#include <memory>
#include <mutex>
#include <random>
#include <string>

#include "compact.hpp"
#include "solver.hpp"
#include "table.hpp"

using namespace maxi;
using Clock = std::chrono::steady_clock;

namespace {

struct Options {
  std::string dir = "build/solve";
  std::string source = "exact";
  std::string output, visits, fixture;
  int fixtureEvery = 50, samples = 2000;
  int threads = 2;
  long games = 20000;
  uint32_t seed = 1;
};

Options parse(int argc, char** argv) {
  Options o;
  for (int i = 2; i < argc; ++i) {
    std::string a = argv[i];
    auto need = [&]() -> std::string {
      if (i + 1 >= argc) throw std::runtime_error("missing value for " + a);
      return argv[++i];
    };
    if (a == "--dir") o.dir = need();
    else if (a == "--source") o.source = need();
    else if (a == "--output") o.output = need();
    else if (a == "--visits") o.visits = need();
    else if (a == "--fixture") o.fixture = need();
    else if (a == "--fixture-every") o.fixtureEvery = std::stoi(need());
    else if (a == "--samples") o.samples = std::stoi(need());
    else if (a == "--threads") o.threads = std::stoi(need());
    else if (a == "--games") o.games = std::stol(need());
    else if (a == "--seed") o.seed = static_cast<uint32_t>(std::stoul(need()));
    else throw std::runtime_error("unknown option " + a);
  }
  return o;
}

double since(Clock::time_point t) { return std::chrono::duration<double>(Clock::now() - t).count(); }

// An approximate V: fills the block of a mask, rows(t) x classes values in
// [saved][class] order (the layout of the solved table). Must be thread safe.
struct Source {
  virtual ~Source() = default;
  virtual void block(uint32_t mask, double* out) const = 0;
};

struct ExactSource : Source {
  const Layout& L;
  const MappedLayers<double>& T;
  ExactSource(const Layout& l, const MappedLayers<double>& t) : L(l), T(t) {}
  void block(uint32_t mask, double* out) const override {
    int t = std::popcount(mask);
    size_t count = size_t(L.rows(t)) * L.classesOf(mask);
    std::copy(T.data[t] + L.offset[mask], T.data[t] + L.offset[mask] + count, out);
  }
};

// Port of heuristicValue() in web/src/provisionalValue.ts (and exact, from
// the table, where the provisional source solves exactly: <= 3 open boxes).
struct HeuristicSource : Source {
  const Layout& L;
  ExactSource exact;
  static constexpr double kBoxValue[20] = {2.5, 7.5, 11.5, 16.5, 21.5, 28, 11, 20, 18, 15.5,
                                           18.5, 11, 11, 17, 6, 24.5, 12.5, 13, 27.5, 55.5};
  HeuristicSource(const Layout& l, const MappedLayers<double>& t) : L(l), exact(l, t) {}
  static double normalCdf(double x) {
    double t = 1 / (1 + 0.2316419 * std::abs(x));
    double density = std::exp(-x * x / 2) / std::sqrt(2 * M_PI);
    double tail = density * t *
                  (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
    return x >= 0 ? 1 - tail : tail;
  }
  static double value(uint32_t mask, int upperTotal, bool live, int saved) {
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
  void block(uint32_t mask, double* out) const override {
    int t = std::popcount(mask);
    if (20 - t <= 3) return exact.block(mask, out);
    const UpperClasses& u = L.upper[L.facesOf(mask)];
    for (int s = 0; s < L.rows(t); ++s)
      for (int a = 0; a < u.n; ++a) out[s * u.n + a] = value(mask, a ? u.total[a] : 0, a != 0, s);
  }
};

// The compact shards where they exist; layers without shards are solved
// exactly in the browser, so they come from the table here.
struct CompactSource : Source {
  CompactTable table;
  ExactSource exact;
  CompactSource(const Layout& l, const MappedLayers<double>& t, const std::string& path)
      : table(l, path), exact(l, t) {}
  void block(uint32_t mask, double* out) const override {
    if (table.covers(mask)) table.block(mask, out);
    else exact.block(mask, out);
  }
};

// Sensitivity probes: the exact table rounded to multiples of q points, or
// with deterministic noise of standard deviation sigma per value.
struct PerturbedSource : Source {
  const Layout& L;
  ExactSource exact;
  double q = 0, sigma = 0;
  PerturbedSource(const Layout& l, const MappedLayers<double>& t, double q_, double sigma_)
      : L(l), exact(l, t), q(q_), sigma(sigma_) {}
  void block(uint32_t mask, double* out) const override {
    exact.block(mask, out);
    int t = std::popcount(mask);
    size_t count = size_t(L.rows(t)) * L.classesOf(mask);
    for (size_t k = 0; k < count; ++k) {
      if (q > 0) out[k] = std::round(out[k] / q) * q;
      if (sigma > 0) {
        uint64_t h = (uint64_t(mask) << 20 | k) * 0x9E3779B97F4A7C15ull;
        h ^= h >> 29, h *= 0xBF58476D1CE4E5B9ull, h ^= h >> 32;
        double u1 = ((h >> 11) + 0.5) / 9007199254740992.0;
        h *= 0x94D049BB133111EBull, h ^= h >> 31;
        double u2 = ((h >> 11) + 0.5) / 9007199254740992.0;
        out[k] += sigma * std::sqrt(-2 * std::log(u1)) * std::cos(2 * M_PI * u2);
      }
    }
  }
};

std::unique_ptr<Source> makeSource(const std::string& name, const Layout& L, const MappedLayers<double>& T) {
  if (name == "exact") return std::make_unique<ExactSource>(L, T);
  if (name == "heuristic") return std::make_unique<HeuristicSource>(L, T);
  if (name.rfind("quant:", 0) == 0)
    return std::make_unique<PerturbedSource>(L, T, std::stod(name.substr(6)), 0);
  if (name.rfind("noise:", 0) == 0)
    return std::make_unique<PerturbedSource>(L, T, 0, std::stod(name.substr(6)));
  if (name.rfind("file:", 0) == 0) return std::make_unique<CompactSource>(L, T, name.substr(5));
  throw std::runtime_error("unknown source " + name);
}

// The expectation lattice E_{j}(K) for all 924 keeps of one class, from the
// W_j values of the 462 rolls stored in `levels`.
void lattice(const Multisets& sets, const double* w, int np, int a, std::vector<double>& E) {
  const int six = sets.firstOfSize[6];
  for (int q = 0; q < sets.rolls(); ++q) E[six + q] = w[size_t(q) * np + a];
  for (int K = six - 1; K >= 0; --K) {
    double acc = 0;
    for (int f = 0; f < kFaces; ++f) acc += E[sets.plus[K][f]];
    E[K] = acc / 6;
  }
}

struct Option {
  double value;
  int box;     // box filled, or -1 for a reroll
  Counts keep; // kept dice of a reroll
  int kept;
};

struct FixtureCase {
  long game;
  std::array<int, 20> scores;  // -1 = open
  int saved, rerollsLeft;
  Counts dice;
  Option best;
  double value, gap;
};

struct GameResult {
  double regret = 0;
  int score = 0;
  int decisions = 0, mistakes = 0;
  std::array<double, 20> regretByTurn{};
  std::array<std::array<uint32_t, 3>, 20> visits{};  // (mask, class, saved) at each turn start
};

int commandRegret(const Options& o) {
  Multisets sets;
  Layout L(Config::full());
  Solver<double> solver(L, sets);
  MappedLayers<double> layers(L, o.dir);
  auto source = makeSource(o.source, L, layers);
  const int six = sets.firstOfSize[6];
  std::atomic<long> cursor{0};
  std::vector<GameResult> results(o.games);
  auto start = Clock::now();
  const bool fixture = !o.fixture.empty();
  if (fixture && o.threads != 1) throw std::runtime_error("--fixture needs --threads 1");
  std::vector<FixtureCase> fixtureCases;
  long decisionCounter = 0;
  auto worker = [&]() {
    Solver<double>::Scratch sc;
    std::vector<Option> options;
    std::vector<double> exactLevels, approxLevels, out, Ex(924), Ea(924);
    std::vector<std::vector<double>> blocks(20);
    for (auto& b : blocks) b.resize(41 * 44);
    for (;;) {
      long g = cursor.fetch_add(1);
      if (g >= o.games) break;
      GameResult& res = results[g];
      DiceRng rng(uint32_t(o.seed + uint32_t(g)));
      uint32_t mask = 0;
      int upper = 0, saved = 0, points = 0;
      std::array<int, 20> scores;
      scores.fill(-1);
      for (int t = 0; t < L.m; ++t) {
        const int F = L.facesOf(mask), n = L.classesOf(mask), np = padded(n);
        const int a = L.classOf(mask, upper), J = 2 * (t + 1);
        res.visits[t] = {mask, uint32_t(a), uint32_t(saved)};
        const size_t levelSize = size_t(sets.rolls()) * np;
        exactLevels.assign(size_t(J + 1) * levelSize, 0);
        approxLevels.assign(size_t(J + 1) * levelSize, 0);
        out.assign(size_t(L.rows(t)) * n, 0);
        solver.solveMask(mask, layers.data[t + 1], out.data(), sc, exactLevels.data());
        if (t + 1 < L.m) {
          for (int i = 0; i < L.m; ++i)
            if (!(mask >> i & 1)) source->block(mask | (1u << i), blocks[i].data());
        } else {
          for (auto& b : blocks) std::fill(b.begin(), b.end(), 0.0);
        }
        auto row = [&](uint32_t nm, int j) {
          int i = std::countr_zero(nm ^ mask);
          return blocks[i].data() + size_t(j) * L.classesOf(nm);
        };
        solver.solveMaskRows(mask, row, out.data(), sc, approxLevels.data());
        Counts dice{};
        for (int k = 0; k < kDice; ++k) ++dice[rng.die() - 1];
        int j = 2 + saved;
        for (;;) {
          const int r = sets.rollIndex(sets.indexOf(dice));
          // Every option valued by the approximation, ranked as hints.ts
          // ranks them: best first; within 1e-9, boxes before rerolls, then
          // category order, then fewer kept dice (then keeps in the order of
          // properKeepsOf, lexicographic counts).
          options.clear();
          for (int i = 0; i < L.m; ++i) {
            if (mask >> i & 1) continue;
            uint32_t nm = mask | (1u << i);
            int pts = score(i, dice), bonus = 0, a2 = a;
            if (isUpper(i)) {
              const UpperMove& mv = L.moves[F][i];
              a2 = mv.next[dice[i] * n + a];
              bonus = mv.bonus[dice[i] * n + a];
            }
            options.push_back({pts + bonus + (t + 1 < L.m ? row(nm, j)[a2] : 0.0), i, {}, 0});
          }
          if (j > 0) {
            lattice(sets, approxLevels.data() + size_t(j - 1) * levelSize, np, a, Ea);
            for (int K = 0; K < six; ++K) {
              bool sub = true;
              int kept = 0;
              for (int f = 0; f < kFaces; ++f) sub &= sets.counts[K][f] <= dice[f], kept += sets.counts[K][f];
              if (sub && sets.counts[K] != dice) options.push_back({Ea[K], -1, sets.counts[K], kept});
            }
          }
          std::stable_sort(options.begin(), options.end(), [](const Option& x, const Option& y) {
            if (std::abs(x.value - y.value) > 1e-9) return x.value > y.value;
            if ((x.box >= 0) != (y.box >= 0)) return x.box >= 0;
            if (x.box >= 0) return x.box < y.box;
            if (x.kept != y.kept) return x.kept < y.kept;
            return x.keep < y.keep;
          });
          const int bestBox = options[0].box;
          const Counts bestKeep = options[0].keep;
          const int bestKept = options[0].kept;
          if (fixture && decisionCounter++ % o.fixtureEvery == 0) {
            FixtureCase fc;
            fc.game = g, fc.scores = scores, fc.saved = saved, fc.rerollsLeft = j, fc.dice = dice;
            fc.best = options[0];
            fc.value = options[0].value;
            fc.gap = options.size() > 1 ? options[0].value - options[1].value : 1e9;
            fixtureCases.push_back(fc);
          }
          // Exact value of the chosen option and of the best one.
          double exactBest = exactLevels[size_t(j) * levelSize + size_t(r) * np + a];
          double chosen;
          if (bestBox >= 0) {
            int i = bestBox;
            uint32_t nm = mask | (1u << i);
            int pts = score(i, dice), bonus = 0, a2 = a;
            if (isUpper(i)) {
              const UpperMove& mv = L.moves[F][i];
              a2 = mv.next[dice[i] * n + a];
              bonus = mv.bonus[dice[i] * n + a];
            }
            chosen = pts + bonus + double(layers.data[t + 1][L.offset[nm] + size_t(j) * L.classesOf(nm) + a2]);
          } else {
            lattice(sets, exactLevels.data() + size_t(j - 1) * levelSize, np, a, Ex);
            chosen = Ex[sets.indexOf(bestKeep)];
          }
          double loss = exactBest - chosen;
          if (loss < -1e-6) throw std::runtime_error("negative regret: exact table inconsistent");
          loss = std::max(0.0, loss);
          res.regret += loss;
          res.regretByTurn[t] += loss;
          ++res.decisions;
          if (loss > 1e-9) ++res.mistakes;
          if (bestBox < 0) {
            dice = bestKeep;
            for (int k = bestKept; k < kDice; ++k) ++dice[rng.die() - 1];
            --j;
            continue;
          }
          int pts = score(bestBox, dice);
          scores[bestBox] = pts;
          mask |= 1u << bestBox;
          points += pts;
          if (isUpper(bestBox)) upper += pts;
          saved = j;
          break;
        }
      }
      res.score = points + (upper >= kBonusThreshold ? kBonusValue : 0);
    }
  };
  std::vector<std::thread> pool;
  for (int k = 1; k < o.threads; ++k) pool.emplace_back(worker);
  worker();
  for (auto& th : pool) th.join();

  const double n = double(o.games);
  double sum = 0, sumSq = 0, scoreSum = 0, scoreSq = 0, decisions = 0, mistakes = 0;
  long zero = 0;
  std::array<double, 20> byTurn{};
  for (const auto& r : results) {
    sum += r.regret, sumSq += r.regret * r.regret;
    scoreSum += r.score, scoreSq += double(r.score) * r.score;
    decisions += r.decisions, mistakes += r.mistakes;
    if (r.regret <= 1e-9) ++zero;
    for (int t = 0; t < 20; ++t) byTurn[t] += r.regret / n * 0 + r.regretByTurn[t] / n;
  }
  double mean = sum / n, sd = std::sqrt(std::max(0.0, sumSq / n - mean * mean)), se = sd / std::sqrt(n);
  double smean = scoreSum / n, ssd = std::sqrt(std::max(0.0, scoreSq / n - smean * smean));
  const double optimal = double(layers.data[0][L.offset[0] + L.classOf(0, 0)]);
  std::printf("source %s: %ld games (seeds %u..), %.1f s\n", o.source.c_str(), o.games, o.seed, since(start));
  std::printf("mean loss per game %.4f (95%% CI %.4f..%.4f, sd %.3f); zero-loss games %.2f%%\n", mean,
              mean - 1.96 * se, mean + 1.96 * se, sd, 100.0 * zero / n);
  std::printf("decisions per game %.2f, with loss %.3f%%; mean score %.2f +- %.2f (optimal %.3f)\n",
              decisions / n, 100.0 * mistakes / decisions, smean, 1.96 * ssd / std::sqrt(n), optimal);
  if (fixture) {
    std::FILE* f = std::fopen(o.fixture.c_str(), "w");
    std::fprintf(f, "{\n  \"source\": \"%s\",\n  \"firstSeed\": %u,\n  \"dice\": \"%s\",\n  \"cases\": [\n",
                 o.source.c_str(), o.seed, kDiceGenerator);
    for (size_t k = 0; k < fixtureCases.size(); ++k) {
      const FixtureCase& c = fixtureCases[k];
      std::fprintf(f, "    {\"game\": %ld, \"scores\": [", c.game);
      for (int i = 0; i < 20; ++i) {
        if (c.scores[i] < 0) std::fprintf(f, "%snull", i ? ", " : "");
        else std::fprintf(f, "%s%d", i ? ", " : "", c.scores[i]);
      }
      std::fprintf(f, "], \"saved\": %d, \"rerollsLeft\": %d, \"dice\": \"%s\", ", c.saved, c.rerollsLeft,
                   diceString(c.dice).c_str());
      if (c.best.box >= 0) std::fprintf(f, "\"best\": {\"box\": \"%s\"}", kCategoryIds[c.best.box]);
      else std::fprintf(f, "\"best\": {\"keep\": \"%s\"}", diceString(c.best.keep).c_str());
      std::fprintf(f, ", \"future\": %.17g, \"gap\": %.17g}%s\n", c.value, c.gap,
                   k + 1 < fixtureCases.size() ? "," : "");
    }
    std::fprintf(f, "  ]\n}\n");
    std::fclose(f);
  }
  if (!o.visits.empty()) {
    std::ofstream v(o.visits, std::ios::binary);
    for (const auto& r : results) v.write(reinterpret_cast<const char*>(r.visits.data()), sizeof r.visits);
  }
  if (!o.output.empty()) {
    std::ofstream f(o.output);
    f.precision(8);
    f << "{\n  \"source\": \"" << o.source << "\",\n  \"games\": " << o.games << ",\n  \"firstSeed\": " << o.seed
      << ",\n  \"dice\": \"" << kDiceGenerator << "\",\n  \"meanLossPerGame\": " << mean << ",\n  \"lossCi95\": [" << mean - 1.96 * se << ", "
      << mean + 1.96 * se << "],\n  \"lossSd\": " << sd << ",\n  \"zeroLossGames\": " << double(zero) / n
      << ",\n  \"decisionsPerGame\": " << decisions / n << ",\n  \"decisionsWithLoss\": " << mistakes / decisions
      << ",\n  \"meanScore\": " << smean << ",\n  \"scoreSd\": " << ssd << ",\n  \"optimalExpectedScore\": "
      << optimal << ",\n  \"lossByTurn\": [";
    for (int t = 0; t < 20; ++t) f << (t ? ", " : "") << byTurn[t];
    f << "]\n}\n";
  }
  return 0;
}

// Random values decoded from a compact table, for the TypeScript decoder test.
int commandExportValues(const Options& o) {
  Layout L(Config::full());
  if (o.source.rfind("file:", 0) != 0) throw std::runtime_error("export-values needs --source file:DIR");
  CompactTable table(L, o.source.substr(5));
  std::mt19937_64 rng(o.seed);
  std::FILE* f = std::fopen(o.output.c_str(), "w");
  std::fprintf(f, "{\n  \"samples\": [\n");
  std::vector<double> block(41 * 44);
  int written = 0;
  while (written < o.samples) {
    uint32_t mask = uint32_t(rng() & ((1u << 20) - 1));
    if (!table.covers(mask)) continue;
    int t = std::popcount(mask), F = int(mask & 63);
    const UpperClasses& u = L.upper[F];
    int a = int(rng() % u.n), s = int(rng() % L.rows(t));
    table.block(mask, block.data());
    int total = a ? u.total[a] : 84;
    std::fprintf(f, "    {\"mask\": %u, \"upperClass\": %d, \"upperTotal\": %d, \"saved\": %d, \"value\": %.17g}%s\n",
                 mask, a, total, s, block[size_t(s) * u.n + a], ++written < o.samples ? "," : "");
  }
  std::fprintf(f, "  ]\n}\n");
  std::fclose(f);
  return 0;
}

// Small binary description of the layout for the Python tools: for each of
// the 64 sets of filled upper faces, the class totals; the masks follow from
// that (classes of a mask = classes of its upper faces).
int commandLayout(const Options& o) {
  Layout L(Config::full());
  std::ofstream f(o.output, std::ios::binary);
  for (int F = 0; F < 64; ++F) {
    int32_t n = L.upper[F].n;
    f.write(reinterpret_cast<const char*>(&n), 4);
    for (int a = 0; a < n; ++a) {
      int32_t total = L.upper[F].total[a];
      f.write(reinterpret_cast<const char*>(&total), 4);
    }
  }
  return 0;
}

}  // namespace

int main(int argc, char** argv) {
  try {
    if (argc < 2) throw std::runtime_error("usage: hint-quality regret|layout [options]");
    std::string cmd = argv[1];
    Options o = parse(argc, argv);
    if (cmd == "regret") return commandRegret(o);
    if (cmd == "layout") return commandLayout(o);
    if (cmd == "export-values") return commandExportValues(o);
    throw std::runtime_error("unknown command " + cmd);
  } catch (const std::exception& e) {
    std::fprintf(stderr, "error: %s\n", e.what());
    return 2;
  }
}
