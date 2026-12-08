// Tests of the dice generator (src/dice.hpp).
//
//   dice-tests            known answers, distinct start states, window check
//                         on a sample of every experiment's seeds (seconds)
//   dice-tests --full     the window check on every seed used (minutes)
//   dice-tests fixture    print tests/fixtures/dice-streams.json, which
//                         web/tests/dice.test.ts compares with the web engine
//
// Window check. Two games share dice only if, within the draws they use, one
// game's state equals the other's start state: xoshiro128** is a bijection
// of its state, so states that meet later have met at the earlier game's
// start. A game uses at most 6 * 20 + 6 * 40 = 360 draws (plus rejections,
// each with probability 4 / 2^32). For every seed checked, each of the states
// after 1..kWindow draws is inverted through SplitMix64: if it is the start
// state of any 32-bit seed at all (not only of the seeds used), that is a
// collision. Run from demos/maxi-yatzy (the seeds are read from
// tools/run_statistics.sh).
#include <algorithm>
#include <atomic>
#include <cstdio>
#include <fstream>
#include <sstream>
#include <stdexcept>
#include <string>
#include <thread>
#include <vector>

#include "../src/dice.hpp"

using namespace maxi;

namespace {

int failures = 0;
#define CHECK(cond, what)                                   \
  do {                                                      \
    if (!(cond)) {                                          \
      std::printf("FAIL %s (%s:%d)\n", what, __FILE__, __LINE__); \
      ++failures;                                           \
    }                                                       \
  } while (0)

constexpr int kWindow = 1000;
constexpr long kGames = 1000000;  // GAMES in tools/run_statistics.sh

struct Range {
  std::string name;
  uint32_t first;
  long count;
};

// Seeds of every simulation: the eight experiments of tools/run_statistics.sh
// (seed S: games S .. S + 999,999), and the hint-quality games (seeds 1 ..
// 20,000; the fixture games 5,000 .. 5,299 are among them). `maxi-yatzy
// simulate` uses 20261207 + g, inside the optimal range.
std::vector<Range> usedRanges() {
  std::ifstream in("tools/run_statistics.sh");
  if (!in) throw std::runtime_error("run from demos/maxi-yatzy: tools/run_statistics.sh not found");
  std::vector<Range> ranges;
  std::string line;
  while (std::getline(in, line)) {
    if (line.rfind("play ", 0) != 0) continue;
    std::istringstream words(line);
    std::string w[6];
    for (auto& x : w) words >> x;
    ranges.push_back({w[1], uint32_t(std::stoul(w[5])), kGames});
  }
  CHECK(ranges.size() == 8, "eight experiments in tools/run_statistics.sh");
  ranges.push_back({"hint-quality", 1, 20000});
  return ranges;
}

// Inverses of the SplitMix64 mixing steps.
uint64_t unxorshift(uint64_t y, int k) {
  uint64_t x = y;
  for (int i = 0; i < 64 / k + 1; ++i) x = y ^ (x >> k);
  return x;
}
constexpr uint64_t inverseOdd(uint64_t c) {
  uint64_t x = c;  // Newton: correct to 3, 6, 12, 24, 48, 96 bits
  for (int i = 0; i < 5; ++i) x *= 2 - c * x;
  return x;
}
uint64_t splitMix64Unmix(uint64_t z) {
  z = unxorshift(z, 31);
  z *= inverseOdd(0x94D049BB133111EBull);
  z = unxorshift(z, 27);
  z *= inverseOdd(0xBF58476D1CE4E5B9ull);
  return unxorshift(z, 30);
}

// The 32-bit seed whose game starts in this state, or -1.
long seedStartingAt(const std::array<uint32_t, 4>& s) {
  const uint64_t a = uint64_t(s[0]) | uint64_t(s[1]) << 32;
  const uint64_t seed = splitMix64Unmix(a) - kSplitMixGamma;
  if (seed >> 32) return -1;
  return diceStateOfSeed(uint32_t(seed)) == s ? long(seed) : -1;
}

void knownAnswers() {
  // Values of the reference implementations, as quoted in the tests of the
  // rand_xoshiro crate (0.6.0), "produced with the reference implementation
  // (v1.1)" of xoshiro128starstar.c, and of splitmix64.c.
  Xoshiro128ss x{{1, 2, 3, 4}};
  const uint32_t want[] = {11520,      0,          5927040,    70819200,   2031721883,
                           1637235492, 1287239034, 3734860849, 3729100597, 4258142804};
  for (uint32_t w : want) CHECK(x.next() == w, "xoshiro128** 1.1 reference sequence");
  SplitMix64 sm{1477776061723855037ull};
  const uint64_t want64[] = {1985237415132408290ull, 2979275885539914483ull, 13511426838097143398ull,
                             8488337342461049707ull, 15141737807933549159ull};
  for (uint64_t w : want64) CHECK(sm.next() == w, "splitmix64 reference sequence");
  // The inverse used by the window check.
  for (uint64_t z : {0ull, 1ull, 0x0123456789ABCDEFull, ~0ull, 0x9E3779B97F4A7C15ull})
    CHECK(splitMix64Unmix(splitMix64Mix(z)) == z, "splitmix64 mix is inverted");
  for (uint32_t seed : {0u, 1u, 20261207u, 4294967295u}) CHECK(seedStartingAt(diceStateOfSeed(seed)) == long(seed), "start state found");
  // Dice: uniform faces.
  long counts[6] = {};
  DiceRng d(12345);
  for (int i = 0; i < 600000; ++i) ++counts[d.die() - 1];
  for (long c : counts) CHECK(c > 99000 && c < 101000, "faces are uniform");
  std::printf("known answers: xoshiro128** 1.1 and splitmix64 match the reference values\n");
}

// Distinct seeds give distinct start states (the first SplitMix64 output is a
// bijection of the seed; checked here on every seed used, and none is zero).
void distinctStarts(const std::vector<Range>& ranges) {
  std::vector<uint64_t> firstWords;
  for (const Range& r : ranges)
    for (long g = 0; g < r.count; ++g) {
      auto s = diceStateOfSeed(uint32_t(r.first + uint32_t(g)));
      firstWords.push_back(uint64_t(s[0]) | uint64_t(s[1]) << 32);
      CHECK((s[0] | s[1] | s[2] | s[3]) != 0, "state is not zero");
    }
  std::sort(firstWords.begin(), firstWords.end());
  const bool unique = std::adjacent_find(firstWords.begin(), firstWords.end()) == firstWords.end();
  CHECK(unique, "distinct start states");
  std::printf("start states: %zu seeds of %zu ranges, all distinct (and the ranges are disjoint)\n",
              firstWords.size(), ranges.size());
}

// States after 1..kWindow draws of each seed that are the start of a game.
long windowCollisions(const std::vector<uint32_t>& seeds, int threads) {
  std::atomic<long> next{0}, found{0};
  auto work = [&]() {
    for (;;) {
      long i = next.fetch_add(4096);
      if (i >= long(seeds.size())) break;
      for (long k = i; k < std::min<long>(i + 4096, seeds.size()); ++k) {
        Xoshiro128ss x{diceStateOfSeed(seeds[k])};
        for (int draw = 1; draw <= kWindow; ++draw) {
          x.next();
          long other = seedStartingAt(x.s);
          if (other >= 0) {
            std::printf("collision: seed %u after %d draws is the start of seed %ld\n", seeds[k], draw, other);
            ++found;
          }
        }
      }
    }
  };
  std::vector<std::thread> pool;
  for (int t = 1; t < threads; ++t) pool.emplace_back(work);
  work();
  for (auto& t : pool) t.join();
  return found;
}

// The same check for the previous generator, Mulberry32, whose state after k
// draws is seed + k * 0x6D2B79F5 (mod 2^32) and whose start state is the seed:
// the games of range `b` that start within the first `window` draws of a game
// of any range used. (Within one range of a million consecutive seeds there
// are none: k * 0x6D2B79F5 mod 2^32 stays at least 914,706 away from 0 for
// k < 1142. Between ranges there are many.)
long mulberryOverlaps(const std::vector<Range>& ranges, const Range& b, int window) {
  std::vector<char> hit(b.count, 0);
  for (int k = 1; k <= window; ++k)
    for (const Range& a : ranges) {
      // Game i of a reaches a.first + i + k * C = b.first + j.
      const uint32_t off = a.first + uint32_t(k) * 0x6D2B79F5u - b.first;  // j - i (mod 2^32)
      // j runs over the interval [off, off + a.count) mod 2^32.
      const uint64_t lo = off, hi = lo + uint64_t(a.count);
      for (uint64_t j = lo; j < std::min<uint64_t>(hi, b.count); ++j) hit[j] = 1;
      if (hi > (1ull << 32))
        for (uint64_t j = 0; j < std::min<uint64_t>(hi - (1ull << 32), b.count); ++j) hit[j] = 1;
    }
  long n = 0;
  for (char h : hit) n += h;
  return n;
}

int fixture() {
  // Seeds: small ones, the bounds of every range used, and the extremes.
  std::vector<uint32_t> seeds = {0, 1, 2, 3, 42, 12345, 5000, 20000, 2147483647u, 2147483648u, 4294967295u};
  for (const Range& r : usedRanges()) {
    seeds.push_back(r.first);
    seeds.push_back(uint32_t(r.first + uint32_t(r.count - 1)));
  }
  std::printf("{\n  \"note\": \"Written by build/dice-tests fixture (tests/dice_tests.cpp); web/tests/dice.test.ts "
              "checks that the web engine draws the same.\",\n  \"generator\": \"%s\",\n  \"draws\": %d,\n"
              "  \"seeds\": [\n", kDiceGenerator, kWindow);
  for (size_t i = 0; i < seeds.size(); ++i) {
    const uint32_t seed = seeds[i];
    auto s = diceStateOfSeed(seed);
    std::printf("    {\"seed\": %u, \"state\": [%u, %u, %u, %u]", seed, s[0], s[1], s[2], s[3]);
    // Raw outputs of the first kWindow draws for the first six seeds (hex).
    if (i < 6) {
      Xoshiro128ss x{s};
      std::printf(", \"raw\": \"");
      for (int k = 0; k < kWindow; ++k) std::printf("%08x", x.next());
      std::printf("\"");
    }
    DiceRng d(seed);
    std::printf(", \"dice\": \"");
    for (int k = 0; k < kWindow; ++k) std::printf("%d", d.die());
    std::printf("\", \"stateAfterDice\": [%u, %u, %u, %u]}%s\n", d.g.s[0], d.g.s[1], d.g.s[2], d.g.s[3],
                i + 1 < seeds.size() ? "," : "");
  }
  std::printf("  ]\n}\n");
  return 0;
}

}  // namespace

int main(int argc, char** argv) {
  try {
    std::string mode = argc > 1 ? argv[1] : "";
    if (mode == "fixture") return fixture();
    const bool full = mode == "--full";
    knownAnswers();
    auto ranges = usedRanges();
    distinctStarts(ranges);
    std::vector<uint32_t> seeds;
    for (const Range& r : ranges) {
      const long n = full ? r.count : std::min<long>(r.count, 2000);
      for (long g = 0; g < n; ++g) seeds.push_back(uint32_t(r.first + uint32_t(g)));
    }
    long collisions = windowCollisions(seeds, full ? 2 : 1);
    CHECK(collisions == 0, "no game's first draws reach the start state of any 32-bit seed");
    std::printf("window check%s: %zu seeds x %d draws, %ld states that start a game (any 32-bit seed)\n",
                full ? " (every seed used)" : " (2,000 seeds of each range)", seeds.size(), kWindow, collisions);
    // The check catches the problem of the previous generator: games that
    // replayed a stretch of another game's dice (a game draws at most 360).
    long flagged = 0;
    for (const Range& r : ranges) {
      if (r.count != kGames) continue;
      const long n = mulberryOverlaps(ranges, r, 360);
      flagged += n;
      std::printf("previous generator (Mulberry32): %-9s %7ld games (%5.2f%%) start within the first 360 draws "
                  "of another game\n", r.name.c_str(), n, 100.0 * n / r.count);
    }
    CHECK(flagged > 0, "the window check would have caught Mulberry32");
  } catch (const std::exception& e) {
    std::fprintf(stderr, "error: %s\n", e.what());
    return 2;
  }
  if (failures) {
    std::printf("%d failures\n", failures);
    return 1;
  }
  std::printf("dice tests passed\n");
  return 0;
}
