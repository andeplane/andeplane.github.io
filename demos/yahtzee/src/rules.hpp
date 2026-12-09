// Maxi Yatzy rules shared by the solver and the command line tool.
// Must agree with web/src/engine.ts; `maxi-yatzy scores` exports the full
// table so the TypeScript tests can compare all 462 x 20 scores.
#pragma once

#include <algorithm>
#include <array>
#include <cstdint>
#include <string>
#include <vector>

namespace maxi {

constexpr int kDice = 6;
constexpr int kFaces = 6;
constexpr int kCategories = 20;
constexpr int kRerollsPerTurn = 2;
constexpr int kBonusThreshold = 84;
constexpr int kBonusValue = 100;

enum Category : int {
  Ones, Twos, Threes, Fours, Fives, Sixes,
  OnePair, TwoPairs, ThreePairs, ThreeOfAKind, FourOfAKind, FiveOfAKind,
  SmallStraight, LargeStraight, FullStraight, Cabin, House, Tower, Chance,
  MaxiYatzy
};

// Same identifiers and order as CATEGORY_IDS in web/src/engine.ts.
inline const std::array<const char*, kCategories> kCategoryIds = {
    "ones", "twos", "threes", "fours", "fives", "sixes",
    "onePair", "twoPairs", "threePairs", "threeOfAKind", "fourOfAKind",
    "fiveOfAKind", "smallStraight", "largeStraight", "fullStraight", "cabin",
    "house", "tower", "chance", "maxiYatzy"};

using Counts = std::array<int, kFaces>;  // counts[f - 1] = dice showing f

inline bool isUpper(int category) { return category < 6; }

// Best a*first + b*second over distinct faces a != b.
inline int bestGroups(const Counts& c, int first, int second) {
  int best = 0;
  for (int a = 1; a <= kFaces; ++a)
    for (int b = 1; b <= kFaces; ++b)
      if (a != b && c[a - 1] >= first && c[b - 1] >= second)
        best = std::max(best, first * a + second * b);
  return best;
}

// Highest face with at least `min` dice, skipping the first `skip` such faces.
inline int highestWith(const Counts& c, int min, int skip = 0) {
  for (int f = kFaces; f >= 1; --f)
    if (c[f - 1] >= min && skip-- == 0) return f;
  return 0;
}

// Score of a box for six dice given as face counts (sum must be 6), with the
// value of the full straight as a parameter (21 in the Alga rules; rule
// variants in the statistics use 30).
inline int scoreWith(int category, const Counts& c, int fullStraight) {
  if (isUpper(category)) return (category + 1) * c[category];
  int sum = 0;
  for (int f = 1; f <= kFaces; ++f) sum += f * c[f - 1];
  switch (category) {
    case OnePair: return 2 * highestWith(c, 2);
    case TwoPairs: {
      int a = highestWith(c, 2), b = highestWith(c, 2, 1);
      return b ? 2 * (a + b) : 0;
    }
    case ThreePairs: {
      int a = highestWith(c, 2), b = highestWith(c, 2, 1), d = highestWith(c, 2, 2);
      return d ? 2 * (a + b + d) : 0;
    }
    case ThreeOfAKind: return 3 * highestWith(c, 3);
    case FourOfAKind: return 4 * highestWith(c, 4);
    case FiveOfAKind: return 5 * highestWith(c, 5);
    case SmallStraight:
      return (c[0] && c[1] && c[2] && c[3] && c[4]) ? 15 : 0;
    case LargeStraight:
      return (c[1] && c[2] && c[3] && c[4] && c[5]) ? 20 : 0;
    case FullStraight:
      return (c[0] == 1 && c[1] == 1 && c[2] == 1 && c[3] == 1 && c[4] == 1 && c[5] == 1) ? fullStraight : 0;
    case Cabin: return bestGroups(c, 3, 2);
    case House: return bestGroups(c, 3, 3);
    case Tower: return bestGroups(c, 4, 2);
    case Chance: return sum;
    case MaxiYatzy:
      for (int f = 0; f < kFaces; ++f)
        if (c[f] == kDice) return 100;
      return 0;
  }
  return 0;
}

inline int score(int category, const Counts& c) { return scoreWith(category, c, 21); }

// The 924 multisets of 0..6 dice, ordered by size and then lexicographically
// by counts (descending counts of face 1 first). Size-6 multisets are the
// 462 possible rolls; `rollIndex` numbers them 0..461.
struct Multisets {
  std::vector<Counts> counts;          // all 924
  std::vector<int> size;               // dice in each
  std::vector<int> firstOfSize;        // index of the first multiset of each size, plus end
  std::vector<std::array<int, kFaces>> plus;   // index of K + f, or -1 when |K| = 6
  std::vector<std::array<int, kFaces>> minus;  // index of K - f, or -1 when f absent
  std::vector<double> rollProbability; // for size-6 multisets (indexed by roll index)

  int rolls() const { return firstOfSize[7] - firstOfSize[6]; }
  int rollIndex(int multiset) const { return multiset - firstOfSize[6]; }
  int multisetOfRoll(int roll) const { return firstOfSize[6] + roll; }

  int indexOf(const Counts& c) const {
    int n = 0;
    for (int x : c) n += x;
    for (int i = firstOfSize[n]; i < firstOfSize[n + 1]; ++i)
      if (counts[i] == c) return i;
    return -1;
  }

  Multisets() {
    for (int n = 0; n <= kDice; ++n) {
      firstOfSize.push_back(static_cast<int>(counts.size()));
      Counts c{};
      enumerate(c, 0, n);
    }
    firstOfSize.push_back(static_cast<int>(counts.size()));
    plus.resize(counts.size());
    minus.resize(counts.size());
    for (size_t i = 0; i < counts.size(); ++i)
      for (int f = 0; f < kFaces; ++f) {
        Counts up = counts[i], down = counts[i];
        ++up[f];
        --down[f];
        plus[i][f] = size[i] < kDice ? indexOf(up) : -1;
        minus[i][f] = counts[i][f] > 0 ? indexOf(down) : -1;
      }
    const double total = 46656.0;  // 6^6
    for (int r = 0; r < rolls(); ++r) {
      const Counts& c = counts[multisetOfRoll(r)];
      double ways = 720.0;  // 6!
      for (int x : c)
        for (int k = 2; k <= x; ++k) ways /= k;
      rollProbability.push_back(ways / total);
    }
  }

 private:
  void enumerate(Counts& c, int face, int left) {
    if (face == kFaces - 1) {
      c[face] = left;
      counts.push_back(c);
      size.push_back(sumOf(c));
      return;
    }
    for (int x = left; x >= 0; --x) {
      c[face] = x;
      enumerate(c, face + 1, left - x);
    }
    c[face] = 0;
  }
  static int sumOf(const Counts& c) {
    int s = 0;
    for (int x : c) s += x;
    return s;
  }
};

inline std::string diceString(const Counts& c) {
  std::string s;
  for (int f = 0; f < kFaces; ++f)
    for (int k = 0; k < c[f]; ++k) s += static_cast<char>('1' + f);
  return s;
}

}  // namespace maxi
