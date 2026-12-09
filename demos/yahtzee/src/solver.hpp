// Exact expected-score solver for Maxi Yatzy with saved rolls.
// See ALGORITHM.md for the recursion and the state space.
#pragma once

#include <atomic>
#include <bit>
#include <cmath>
#include <cstdint>
#include <cstring>
#include <functional>
#include <memory>
#include <stdexcept>
#include <string>
#include <thread>
#include <vector>

#include "rules.hpp"

namespace maxi {

// A game: which boxes exist (bit i of a mask = categories[i]), the upper
// bonus rule and the rerolls granted per turn. The full game is the default;
// reduced games are used to verify the solver against a reference.
struct Config {
  std::vector<int> categories;
  int threshold = kBonusThreshold;
  int bonus = kBonusValue;
  int rerolls = kRerollsPerTurn;
  int fullStraight = 21;   // points for 1-2-3-4-5-6
  bool saveRolls = true;   // false: rerolls not used in a turn are lost

  static Config full() {
    Config c;
    for (int i = 0; i < kCategories; ++i) c.categories.push_back(i);
    return c;
  }
  // The full game under a named rule set: "standard" (Alga: saved rolls,
  // +100 at 84, full straight 21), "nosave" (unused rerolls are lost),
  // "tactic" (+50 at 75), "fs30" (full straight worth 30).
  static Config named(const std::string& name) {
    Config c = full();
    if (name == "standard") return c;
    if (name == "nosave") c.saveRolls = false;
    else if (name == "tactic") c.threshold = 75, c.bonus = 50;
    else if (name == "fs30") c.fullStraight = 30;
    else throw std::runtime_error("unknown rules " + name + " (standard|nosave|tactic|fs30)");
    return c;
  }
  int score(int category, const Counts& counts) const { return scoreWith(category, counts, fullStraight); }
  int boxes() const { return static_cast<int>(categories.size()); }
  uint64_t hash() const {
    uint64_t h = 1469598103934665603ull;
    auto mix = [&](uint64_t x) { h = (h ^ x) * 1099511628211ull; };
    for (int c : categories) mix(c + 1);
    mix(1000 + threshold);
    mix(2000 + bonus);
    mix(3000 + rerolls);
    // Mixed in only when not the default, so tables solved before these
    // options existed keep their hash.
    if (fullStraight != 21) mix(4000 + fullStraight);
    if (!saveRolls) mix(5000);
    return h;
  }
};

// Equivalence classes of the upper-section total, per set of filled upper
// faces F (bit f-1 = face f filled). Class 0 means "the bonus is no longer at
// stake": it was already credited, or the threshold can no longer be reached.
// The other classes are the reachable totals below the threshold from which
// the threshold is still reachable, in increasing order.
struct UpperClasses {
  int n = 1;
  std::vector<int> total;          // total of each class (-1 for class 0)
  std::vector<int> classOfTotal;   // by total 0..threshold-1; 0 = done/unreachable
};

// Where a class of F moves when face f is filled with k dice of that face.
struct UpperMove {
  std::vector<int> next;   // [k * n + class] -> class in F | f
  std::vector<int> bonus;  // [k * n + class] -> bonus credited now
};

class Layout {
 public:
  Config config;
  int m = 0;                       // number of boxes
  int gameFaces = 0;               // upper faces present in the game
  std::array<UpperClasses, 64> upper;
  std::array<std::array<UpperMove, 6>, 64> moves;  // [F][face-1]
  std::vector<uint64_t> offset;    // per mask, within its layer
  std::vector<uint64_t> layerSize; // values per layer t = 0..m
  std::vector<std::vector<uint32_t>> masksOfLayer;

  explicit Layout(Config c) : config(std::move(c)) {
    m = config.boxes();
    if (m < 1 || m > kCategories) throw std::runtime_error("1..20 boxes");
    for (int c2 : config.categories) {
      if (c2 < 0 || c2 >= kCategories) throw std::runtime_error("bad category");
      if (isUpper(c2)) {
        if (gameFaces & (1 << c2)) throw std::runtime_error("duplicate category");
        gameFaces |= 1 << c2;
      }
    }
    for (int F = 0; F < 64; ++F)
      if ((F & gameFaces) == F) upper[F] = buildClasses(F);
    for (int F = 0; F < 64; ++F) {
      if ((F & gameFaces) != F) continue;
      for (int f = 1; f <= kFaces; ++f) {
        int bit = 1 << (f - 1);
        if (!(gameFaces & bit) || (F & bit)) continue;
        const UpperClasses& from = upper[F];
        const UpperClasses& to = upper[F | bit];
        UpperMove& mv = moves[F][f - 1];
        mv.next.assign(7 * from.n, 0);
        mv.bonus.assign(7 * from.n, 0);
        for (int k = 0; k <= kDice; ++k)
          for (int a = 0; a < from.n; ++a) {
            int idx = k * from.n + a;
            if (a == 0) continue;  // done stays done, no bonus
            int t2 = from.total[a] + f * k;
            if (t2 >= config.threshold) {
              mv.bonus[idx] = config.bonus;
            } else {
              mv.next[idx] = to.classOfTotal[t2];
            }
          }
      }
    }
    offset.assign(size_t(1) << m, 0);
    layerSize.assign(m + 1, 0);
    masksOfLayer.assign(m + 1, {});
    for (uint32_t mask = 0; mask < (1u << m); ++mask) {
      int t = std::popcount(mask);
      masksOfLayer[t].push_back(mask);
      offset[mask] = layerSize[t];
      layerSize[t] += uint64_t(rows(t)) * classesOf(mask);
    }
  }

  int facesOf(uint32_t mask) const {
    int F = 0;
    for (int i = 0; i < m; ++i)
      if ((mask >> i & 1) && isUpper(config.categories[i]))
        F |= 1 << config.categories[i];
    return F;
  }
  int classesOf(uint32_t mask) const { return upper[facesOf(mask)].n; }
  // Saved rolls at the start of a turn with t boxes filled: 0..rerolls*t
  // (always 0 without saved rolls).
  int rows(int t) const { return config.saveRolls ? config.rerolls * t + 1 : 1; }
  // Class of an upper total for a mask (totals >= threshold or hopeless: 0).
  int classOf(uint32_t mask, int total) const {
    const UpperClasses& u = upper[facesOf(mask)];
    if (total >= config.threshold) return 0;
    return u.classOfTotal[total];
  }
  bool bonusCredited(int total) const { return total >= config.threshold; }

 private:
  UpperClasses buildClasses(int F) const {
    std::vector<char> reachable(1, 1);
    for (int f = 1; f <= kFaces; ++f) {
      if (!(F >> (f - 1) & 1)) continue;
      std::vector<char> next(reachable.size() + 6 * f, 0);
      for (size_t s = 0; s < reachable.size(); ++s)
        if (reachable[s])
          for (int k = 0; k <= kDice; ++k) next[s + f * k] = 1;
      reachable = next;
    }
    int remaining = 0;
    for (int f = 1; f <= kFaces; ++f)
      if ((gameFaces >> (f - 1) & 1) && !(F >> (f - 1) & 1)) remaining += 6 * f;
    UpperClasses u;
    u.total.push_back(-1);
    u.classOfTotal.assign(std::max(config.threshold, 0), 0);
    for (int s = 0; s < static_cast<int>(reachable.size()) && s < config.threshold; ++s)
      if (reachable[s] && s + remaining >= config.threshold) {
        u.classOfTotal[s] = static_cast<int>(u.total.size());
        u.total.push_back(s);
      }
    u.n = static_cast<int>(u.total.size());
    return u;
  }
};

constexpr int kLanes = 16;  // rows are padded to a multiple of this
inline int padded(int n) { return (n + kLanes - 1) / kLanes * kLanes; }

template <class Real>
class Solver {
 public:
  const Layout& layout;
  const Multisets& sets;

  Solver(const Layout& l, const Multisets& s) : layout(l), sets(s) {
    const Config& cfg = layout.config;
    nonzero.resize(cfg.boxes());
    for (int i = 0; i < cfg.boxes(); ++i) {
      int cat = cfg.categories[i];
      for (int r = 0; r < sets.rolls(); ++r) {
        const Counts& c = sets.counts[sets.multisetOfRoll(r)];
        int value = isUpper(cat) ? c[cat] : cfg.score(cat, c);  // upper: dice count
        if (value > 0) nonzero[i].push_back({r, value});
      }
    }
    for (int r = 0; r < sets.rolls(); ++r) {
      int K = sets.multisetOfRoll(r);
      std::array<int, kFaces> sub{};
      int k = 0;
      for (int f = 0; f < kFaces; ++f)
        if (sets.minus[K][f] >= 0) sub[k++] = sets.minus[K][f];
      rollSubs.push_back({sub, k});
    }
    for (int K = sets.firstOfSize[1]; K < sets.firstOfSize[6]; ++K)
      for (int f = 0; f < kFaces; ++f)
        if (sets.minus[K][f] >= 0) closure.push_back({K, sets.minus[K][f]});
  }

  struct Scratch {
    std::vector<Real> lattice, rows, upperG, best, acc;
    Scratch()
        : lattice(size_t(924) * 96),
          rows(size_t(kCategories) * 96),
          upperG(size_t(6 * 7) * 96),
          best(96),
          acc(96) {}
  };

  // Values of all (class, saved) for one mask with t boxes filled.
  // `next` is layer t+1 and `out` receives rows(t) x classes values.
  // If `levels` is given it receives W_j for j = 0..2(t+1): for each j the
  // 462 rolls x padded(classes) values (used to play or explain a turn).
  void solveMask(uint32_t mask, const Real* next, Real* out, Scratch& sc,
                 Real* levels = nullptr) const {
    solveMaskRows(
        mask,
        [&](uint32_t nm, int j) {
          return next + layout.offset[nm] + size_t(j) * layout.classesOf(nm);
        },
        out, sc, levels);
  }

  // Same, with the next layer given as a function: row(nextMask, j) points to
  // the values of all classes of nextMask with j saved rolls. Used to play a
  // turn exactly against an approximate value function for later turns.
  template <class RowFn>
  void solveMaskRows(uint32_t mask, const RowFn& row, Real* out, Scratch& sc,
                     Real* levels = nullptr) const {
    const Config& cfg = layout.config;
    const int m = cfg.boxes();
    const int t = std::popcount(mask);
    const int F = layout.facesOf(mask);
    const int n = layout.upper[F].n;
    const int np = padded(n);
    if (np > 96) throw std::runtime_error("too many upper classes");
    const int R = cfg.rerolls;
    // Rerolls available at most in this turn; stopping with j left saves j
    // (or nothing without saved rolls).
    const int J = cfg.saveRolls ? R * (t + 1) : R;
    auto saved = [&](int j) { return cfg.saveRolls ? j : 0; };
    Real* L = sc.lattice.data();
    Real* best = sc.best.data();
    Real* acc = sc.acc.data();
    Real* upperG = sc.upperG.data();
    const int six = sets.firstOfSize[6];
    const Real sixth = Real(1) / Real(6);

    std::vector<int> openLower, openUpper;
    for (int i = 0; i < m; ++i)
      if (!(mask >> i & 1)) (isUpper(cfg.categories[i]) ? openUpper : openLower).push_back(i);

    std::fill(sc.rows.begin(), sc.rows.end(), Real(0));
    for (int j = 0; j <= J; ++j) {
      if (j > 0) {
        // Expectations over the reroll from each kept multiset, top down.
        for (int K = six - 1; K >= 0; --K) {
          Real* dst = L + size_t(K) * np;
          const auto& p = sets.plus[K];
          const Real* a0 = L + size_t(p[0]) * np;
          const Real* a1 = L + size_t(p[1]) * np;
          const Real* a2 = L + size_t(p[2]) * np;
          const Real* a3 = L + size_t(p[3]) * np;
          const Real* a4 = L + size_t(p[4]) * np;
          const Real* a5 = L + size_t(p[5]) * np;
          for (int a = 0; a < np; ++a)
            dst[a] = (a0[a] + a1[a] + a2[a] + a3[a] + a4[a] + a5[a]) * sixth;
        }
        // Best keep within each multiset (any sub-multiset), bottom up.
        for (const auto& [K, sub] : closure) {
          Real* dst = L + size_t(K) * np;
          const Real* src = L + size_t(sub) * np;
          for (int a = 0; a < np; ++a) dst[a] = std::max(dst[a], src[a]);
        }
      }
      // Stop now: fill a box, saving j rerolls. Start from the best strike.
      for (int a = 0; a < np; ++a) best[a] = Real(-1e30);
      for (int i : openLower) {
        uint32_t nm = mask | (1u << i);
        const Real* v = row(nm, saved(j));
        Real* r = sc.rows.data() + size_t(i) * 96;
        for (int a = 0; a < n; ++a) r[a] = v[a];
        for (int a = 0; a < np; ++a) best[a] = std::max(best[a], r[a]);
      }
      // Upper boxes: per dice count k of the face, the value of writing it.
      for (size_t u = 0; u < openUpper.size(); ++u) {
        int i = openUpper[u];
        int f = cfg.categories[i] + 1;
        uint32_t nm = mask | (1u << i);
        const Real* v = row(nm, saved(j));
        const UpperMove& mv = layout.moves[F][f - 1];
        for (int k = 0; k <= kDice; ++k) {
          Real* g = upperG + (u * 7 + k) * np;
          for (int a = 0; a < n; ++a)
            g[a] = Real(f * k + mv.bonus[k * n + a]) + v[mv.next[k * n + a]];
          for (int a = n; a < np; ++a) g[a] = 0;
        }
        for (int a = 0; a < np; ++a) best[a] = std::max(best[a], upperG[(u * 7) * np + a]);
      }
      for (int r = 0; r < sets.rolls(); ++r) {
        Real* w = L + size_t(six + r) * np;
        for (int a = 0; a < np; ++a) w[a] = best[a];
      }
      for (int i : openLower) {
        const Real* rw = sc.rows.data() + size_t(i) * 96;
        for (const auto& [r, value] : nonzero[i]) {
          Real* w = L + size_t(six + r) * np;
          const Real s = Real(value);
          for (int a = 0; a < np; ++a) w[a] = std::max(w[a], s + rw[a]);
        }
      }
      for (size_t u = 0; u < openUpper.size(); ++u) {
        int i = openUpper[u];
        for (const auto& [r, k] : nonzero[i]) {
          Real* w = L + size_t(six + r) * np;
          const Real* g = upperG + (u * 7 + k) * np;
          for (int a = 0; a < np; ++a) w[a] = std::max(w[a], g[a]);
        }
      }
      // Or reroll: the best proper sub-multiset to keep.
      if (j > 0) {
        for (int r = 0; r < sets.rolls(); ++r) {
          Real* w = L + size_t(six + r) * np;
          const auto& [subs, count] = rollSubs[r];
          for (int q = 0; q < count; ++q) {
            const Real* src = L + size_t(subs[q]) * np;
            for (int a = 0; a < np; ++a) w[a] = std::max(w[a], src[a]);
          }
        }
      }
      if (levels)
        std::copy(L + size_t(six) * np, L + size_t(six + sets.rolls()) * np,
                  levels + size_t(j) * sets.rolls() * np);
      // Before the first roll with s saved rolls, the turn has R + s rerolls.
      if (j >= R) {
        Real* dst = out + size_t(j - R) * n;
        for (int a = 0; a < np; ++a) acc[a] = Real(0);
        for (int r = 0; r < sets.rolls(); ++r) {
          const Real p = Real(sets.rollProbability[r]);
          const Real* w = L + size_t(six + r) * np;
          for (int a = 0; a < np; ++a) acc[a] += p * w[a];
        }
        for (int a = 0; a < n; ++a) dst[a] = acc[a];
      }
    }
  }

  // Solve every mask of layer t using layer t+1, with `threads` workers.
  void solveLayer(int t, const Real* next, Real* out, int threads,
                  const std::function<void(size_t, size_t)>& progress = {}) const {
    const auto& masks = layout.masksOfLayer[t];
    if (t == layout.m) {
      std::fill(out, out + layout.layerSize[t], Real(0));
      return;
    }
    std::atomic<size_t> cursor{0}, done{0};
    auto work = [&]() {
      Scratch sc;
      for (;;) {
        size_t start = cursor.fetch_add(16);
        if (start >= masks.size()) break;
        size_t end = std::min(masks.size(), start + 16);
        for (size_t i = start; i < end; ++i)
          solveMask(masks[i], next, out + layout.offset[masks[i]], sc);
        size_t d = done.fetch_add(end - start) + (end - start);
        if (progress) progress(d, masks.size());
      }
    };
    std::vector<std::thread> pool;
    for (int k = 1; k < threads; ++k) pool.emplace_back(work);
    work();
    for (auto& th : pool) th.join();
  }

 private:
  std::vector<std::vector<std::pair<int, int>>> nonzero;  // per box: (roll, score or count)
  std::vector<std::pair<std::array<int, kFaces>, int>> rollSubs;
  std::vector<std::pair<int, int>> closure;
};

// All layers in memory: for reduced games and tests.
template <class Real>
struct InMemorySolution {
  Layout layout;
  std::vector<std::vector<Real>> layers;

  InMemorySolution(const Config& c, const Multisets& sets, int threads = 1) : layout(c) {
    Solver<Real> solver(layout, sets);
    layers.resize(layout.m + 1);
    for (int t = layout.m; t >= 0; --t) {
      layers[t].assign(layout.layerSize[t], Real(0));
      solver.solveLayer(t, t < layout.m ? layers[t + 1].data() : nullptr, layers[t].data(), threads);
    }
  }
  // Expected points still to come, excluding a bonus already credited.
  Real value(uint32_t mask, int total, int saved) const {
    int t = std::popcount(mask);
    int n = layout.classesOf(mask);
    return layers[t][layout.offset[mask] + size_t(saved) * n + layout.classOf(mask, total)];
  }
};

}  // namespace maxi
