// Verification of the lattice solver (src/solver.hpp):
//  1. multiset tables and roll probabilities;
//  2. scoring in src/rules.hpp equals the subset-enumeration reference on all
//     462 rolls x 20 boxes (the TypeScript engine is compared with the same
//     table in web/tests/native-scores.test.ts);
//  3. on reduced games, every state value the independent reference solver
//     visits equals the production value (double: 1e-9; float: 2e-3);
//  4. properties: values are nondecreasing in the saved rolls, the last layer
//     is zero, and small closed-form games.
#include <chrono>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <string>

#include "../src/solver.hpp"
#include "reference.hpp"

using namespace maxi;

static int failures = 0;
#define CHECK(cond, ...)                         \
  do {                                           \
    if (!(cond)) {                               \
      ++failures;                                \
      std::printf("FAIL %s:%d: ", __FILE__, __LINE__); \
      std::printf(__VA_ARGS__);                  \
      std::printf("\n");                         \
    }                                            \
  } while (0)

static double seconds(std::chrono::steady_clock::time_point since) {
  return std::chrono::duration<double>(std::chrono::steady_clock::now() - since).count();
}

static void testMultisets(const Multisets& sets) {
  CHECK(sets.counts.size() == 924, "924 multisets");
  CHECK(sets.rolls() == 462, "462 rolls");
  double total = 0;
  for (double p : sets.rollProbability) total += p;
  CHECK(std::abs(total - 1) < 1e-12, "probabilities sum to %.15f", total);
  for (size_t k = 0; k < sets.counts.size(); ++k)
    for (int f = 0; f < kFaces; ++f) {
      if (sets.plus[k][f] >= 0) CHECK(sets.minus[sets.plus[k][f]][f] == int(k), "plus/minus inverse");
    }
}

static void testScores(const Multisets& sets) {
  int checked = 0;
  for (int r = 0; r < sets.rolls(); ++r) {
    const Counts& c = sets.counts[sets.multisetOfRoll(r)];
    reference::Dice d{};
    int k = 0;
    for (int f = 0; f < kFaces; ++f)
      for (int x = 0; x < c[f]; ++x) d[k++] = f + 1;
    for (int cat = 0; cat < kCategories; ++cat) {
      int a = score(cat, c), b = reference::score(cat, d);
      CHECK(a == b, "%s %s: %d vs reference %d", kCategoryIds[cat], diceString(c).c_str(), a, b);
      ++checked;
    }
  }
  std::printf("scores: %d (roll, box) pairs match the reference\n", checked);
}

template <class Real>
static double compareReduced(const Multisets& sets, const Config& cfg,
                             reference::Solver& ref, double tolerance, const char* label) {
  InMemorySolution<Real> prod(cfg, sets);
  double worst = 0;
  size_t compared = 0;
  for (const auto& [key, expected] : ref.visited()) {
    auto [mask, upper, saved] = key;
    double got = prod.value(mask, upper, saved) + (upper >= cfg.threshold ? cfg.bonus : 0);
    double err = std::abs(got - expected);
    worst = std::max(worst, err);
    CHECK(err <= tolerance, "%s mask %u upper %d saved %d: %.12f vs reference %.12f", label,
          mask, upper, saved, got, expected);
    ++compared;
  }
  CHECK(compared > 0, "nothing compared");
  std::printf("  %-7s %zu states, max |diff| %.3g\n", label, compared, worst);
  return worst;
}

static void testReduced(const Multisets& sets) {
  struct Case {
    const char* name;
    std::vector<int> cats;
    int threshold, bonus, rerolls;
    bool saveRolls = true;
    int fullStraight = 21;
  };
  const std::vector<Case> cases = {
      {"fives, sixes, chance; bonus 50 at 30", {4, 5, 18}, 30, 50, 2},
      {"ones, twos, threes, cabin; bonus 100 at 12", {0, 1, 2, 15}, 12, 100, 2},
      {"one pair, two pairs, large straight, maxi yatzy", {6, 7, 13, 19}, 84, 100, 2},
      {"fours, fives, sixes, four of a kind; bonus 100 at 50", {3, 4, 5, 10}, 50, 100, 2},
      {"three pairs, small/full straight, 3/5 of a kind", {8, 12, 14, 9, 11}, 84, 100, 2},
      {"house, tower, sixes; one reroll per turn; bonus 10 at 18", {16, 17, 5}, 18, 10, 1},
      {"twos, chance, maxi yatzy; three rerolls per turn; bonus 25 at 6", {1, 18, 19}, 6, 25, 3},
      {"no saved rolls: fives, sixes, chance, maxi yatzy; bonus 50 at 30", {4, 5, 18, 19}, 30, 50, 2, false},
      {"no saved rolls: small/full straight, house; one reroll", {12, 14, 16}, 84, 100, 1, false},
      {"full straight 30: full straight, large straight, fours", {14, 13, 3}, 12, 50, 2, true, 30},
  };
  for (const Case& c : cases) {
    auto start = std::chrono::steady_clock::now();
    Config cfg;
    cfg.categories = c.cats;
    cfg.threshold = c.threshold;
    cfg.bonus = c.bonus;
    cfg.rerolls = c.rerolls;
    cfg.saveRolls = c.saveRolls;
    cfg.fullStraight = c.fullStraight;
    reference::Solver ref({c.cats, c.threshold, c.bonus, c.rerolls, c.saveRolls, c.fullStraight});
    double start_value = ref.value(0, 0, 0);
    std::printf("reduced game: %s (reference %.6f, %.1f s)\n", c.name, start_value, seconds(start));
    compareReduced<double>(sets, cfg, ref, 1e-9, "double");
    compareReduced<float>(sets, cfg, ref, 2e-3, "float");
  }
}

template <class Real>
static void checkMonotone(const InMemorySolution<Real>& sol, const char* label) {
  const Layout& L = sol.layout;
  size_t checked = 0;
  for (int t = 0; t <= L.m; ++t)
    for (uint32_t mask : L.masksOfLayer[t]) {
      int n = L.classesOf(mask);
      const Real* block = sol.layers[t].data() + L.offset[mask];
      for (int a = 0; a < n; ++a)
        for (int s = 1; s < L.rows(t); ++s) {
          ++checked;
          CHECK(block[s * n + a] >= block[(s - 1) * n + a], "%s: V decreases in saved rolls at mask %u class %d s %d", label, mask, a, s);
        }
      if (t == L.m)
        for (int k = 0; k < L.rows(t) * n; ++k) CHECK(block[k] == 0, "%s: final layer must be 0", label);
    }
  std::printf("monotone in saved rolls (%s): %zu pairs\n", label, checked);
}

static void testProperties(const Multisets& sets) {
  // Chance alone, no rerolls: 6 * 3.5.
  {
    Config c;
    c.categories = {18};
    c.rerolls = 0;
    InMemorySolution<double> s(c, sets);
    CHECK(std::abs(s.value(0, 0, 0) - 21) < 1e-12, "chance without rerolls = 21, got %f", s.value(0, 0, 0));
  }
  // Sixes alone with threshold 1: bonus whenever at least one six shows.
  {
    Config c;
    c.categories = {5};
    c.rerolls = 0;
    c.threshold = 1;
    c.bonus = 7;
    InMemorySolution<double> s(c, sets);
    double expected = 6 + 7 * (1 - std::pow(5.0 / 6, 6));
    CHECK(std::abs(s.value(0, 0, 0) - expected) < 1e-12, "sixes bonus %f vs %f", s.value(0, 0, 0), expected);
  }
  // Maxi Yatzy alone with no rerolls: 100 * 6 / 6^6.
  {
    Config c;
    c.categories = {19};
    c.rerolls = 0;
    InMemorySolution<double> s(c, sets);
    CHECK(std::abs(s.value(0, 0, 0) - 600.0 / 46656) < 1e-12, "maxi yatzy single roll");
  }
  // A medium game with all upper boxes, in both precisions.
  {
    auto start = std::chrono::steady_clock::now();
    Config c;
    c.categories = {0, 1, 2, 3, 4, 5, 15, 18, 19};
    InMemorySolution<double> d(c, sets);
    InMemorySolution<float> f(c, sets);
    checkMonotone(d, "9-box double");
    checkMonotone(f, "9-box float");
    double worst = 0;
    for (int t = 0; t <= d.layout.m; ++t)
      for (size_t k = 0; k < d.layers[t].size(); ++k)
        worst = std::max(worst, std::abs(d.layers[t][k] - double(f.layers[t][k])));
    CHECK(worst < 2e-3, "float vs double %g", worst);
    std::printf("9-box game: V0 = %.6f; float vs double max |diff| %.3g (%.1f s)\n", d.value(0, 0, 0), worst, seconds(start));
  }
}

// Tables on disk carry this hash; the rule options must not change it.
static void testHash() {
  CHECK(Config::full().hash() == Config::named("standard").hash(), "standard hash");
  CHECK(Config::named("nosave").hash() != Config::full().hash(), "nosave hash differs");
  CHECK(Config::named("fs30").hash() != Config::full().hash(), "fs30 hash differs");
  CHECK(Config::named("tactic").hash() != Config::full().hash(), "tactic hash differs");
  CHECK(Config::named("nosave").score(FullStraight, Counts{1, 1, 1, 1, 1, 1}) == 21, "fs 21");
  CHECK(Config::named("fs30").score(FullStraight, Counts{1, 1, 1, 1, 1, 1}) == 30, "fs 30");
  Layout L(Config::named("nosave"));
  CHECK(L.rows(7) == 1, "no saved rows");
}

int main() {
  Multisets sets;
  testHash();
  testMultisets(sets);
  testScores(sets);
  testProperties(sets);
  testReduced(sets);
  if (failures) {
    std::printf("%d FAILURES\n", failures);
    return 1;
  }
  std::printf("all solver tests passed\n");
  return 0;
}
