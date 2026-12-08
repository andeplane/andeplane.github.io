// The dice generator shared with the web engine (web/src/engine.ts): every
// game's dice come from xoshiro128** 1.1 (Blackman and Vigna), with its
// 128-bit state seeded from the game's 32-bit seed by SplitMix64.
//
// Why: the previous generator, Mulberry32, has one 32-bit state that advances
// by a constant, so every seed lies on the same cycle of 2^32 states, and
// consecutive seeds of an experiment often start a few hundred draws apart on
// it (about 3.5% of the games of a million consecutive seeds replayed a
// stretch of another game's dice). Here the 2^32 seeds map to distinct,
// scattered points of a cycle of length 2^128 - 1, so the first thousand
// draws of any two of all 2^32 seeds overlap only with probability about 2^-54
// (tests/dice_tests.cpp checks every seed used, see ALGORITHM.md).
//
// References (primary): D. Blackman and S. Vigna, "Scrambled Linear
// Pseudorandom Number Generators", ACM Trans. Math. Softw. 47(4), article 36
// (2021), doi:10.1145/3460772, arXiv:1805.01407; reference implementations
// xoshiro128starstar.c (version 1.1) and splitmix64.c at
// https://prng.di.unimi.it/, which recommends SplitMix64 to initialize the
// state of the xoshiro generators from a 64-bit seed. SplitMix64 is
// G. L. Steele, D. Lea and C. H. Flood, "Fast splittable pseudorandom number
// generators", OOPSLA 2014, doi:10.1145/2660193.2660195.
#pragma once

#include <array>
#include <cstdint>

namespace maxi {

// Recorded with every simulation output, so results of another generator are
// never mixed in (maxi-stats refuses to resume a run of another generator).
constexpr const char* kDiceGenerator = "xoshiro128** 1.1, state from SplitMix64(seed)";

// splitmix64.c: next() adds the golden gamma, then mixes.
constexpr uint64_t kSplitMixGamma = 0x9E3779B97F4A7C15ull;

constexpr uint64_t splitMix64Mix(uint64_t z) {
  z = (z ^ (z >> 30)) * 0xBF58476D1CE4E5B9ull;
  z = (z ^ (z >> 27)) * 0x94D049BB133111EBull;
  return z ^ (z >> 31);
}

struct SplitMix64 {
  uint64_t x;
  uint64_t next() { return splitMix64Mix(x += kSplitMixGamma); }
};

constexpr uint32_t rotl32(uint32_t x, int k) { return (x << k) | (x >> (32 - k)); }

// xoshiro128** 1.1, exactly as xoshiro128starstar.c.
struct Xoshiro128ss {
  std::array<uint32_t, 4> s;
  uint32_t next() {
    const uint32_t result = rotl32(s[1] * 5, 7) * 9;
    const uint32_t t = s[1] << 9;
    s[2] ^= s[0];
    s[3] ^= s[1];
    s[1] ^= s[2];
    s[0] ^= s[3];
    s[2] ^= t;
    s[3] = rotl32(s[3], 11);
    return result;
  }
};

// The state of game seed `seed`: two SplitMix64 outputs from the seed, each
// split into its low and high 32 bits (the little-endian order of
// rand_xoshiro's seed_from_u64). The first output is a bijection of the seed,
// so distinct seeds give distinct states, and none is the forbidden all-zero
// state (that would need seed = -gamma mod 2^64, which is not a 32-bit seed).
inline std::array<uint32_t, 4> diceStateOfSeed(uint32_t seed) {
  SplitMix64 sm{seed};
  const uint64_t a = sm.next(), b = sm.next();
  return {uint32_t(a), uint32_t(a >> 32), uint32_t(b), uint32_t(b >> 32)};
}

// Dice of one game: draws of xoshiro128**, rejection-sampled so that every
// face is exactly equally likely (outputs >= 4294967292 = 6 * 715827882 are
// redrawn; then value % 6 + 1).
struct DiceRng {
  Xoshiro128ss g;
  explicit DiceRng(uint32_t seed) : g{diceStateOfSeed(seed)} {}
  uint32_t next() { return g.next(); }
  int die() {
    for (;;) {
      uint32_t x = g.next();
      if (x < 4294967292u) return int(x % 6) + 1;
    }
  }
};

}  // namespace maxi
