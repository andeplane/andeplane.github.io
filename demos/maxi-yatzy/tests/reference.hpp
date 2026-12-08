// An independent, deliberately direct reference solver for reduced games.
//
// It shares nothing with src/solver.hpp or the scoring in src/rules.hpp:
//  - dice are ordered six-tuples; holds are subsets of dice positions;
//  - rerolls enumerate every ordered outcome of the rerolled dice (6^k);
//  - the bank of saved rolls is an explicit state variable;
//  - the upper total is the exact, uncapped total, and the bonus is added
//    only when the game is over;
//  - scores come from enumerating every subset of dice positions.
// It is exponential and only meant for games with a few boxes.
#pragma once

#include <algorithm>
#include <array>
#include <cstdint>
#include <map>
#include <vector>

namespace reference {

using Dice = std::array<int, 6>;  // values 1..6, kept sorted when stored

// Category ids follow web/src/engine.ts CATEGORY_IDS.
inline int score(int category, const Dice& dice, int fullStraight = 21) {
  if (category < 6) {
    int s = 0;
    for (int x : dice)
      if (x == category + 1) s += x;
    return s;
  }
  if (category == 18) {
    int s = 0;
    for (int x : dice) s += x;
    return s;
  }
  int best = 0;
  for (int bits = 1; bits < 64; ++bits) {
    std::map<int, int> groups;
    int total = 0, chosen = 0;
    for (int i = 0; i < 6; ++i)
      if (bits >> i & 1) {
        ++groups[dice[i]];
        total += dice[i];
        ++chosen;
      }
    std::vector<int> sizes;
    std::vector<int> values;
    for (auto [v, c] : groups) {
      sizes.push_back(c);
      values.push_back(v);
    }
    std::sort(sizes.rbegin(), sizes.rend());
    auto is = [&](std::vector<int> want) { return sizes == want; };
    auto run = [&](int lo, int hi) {
      if (chosen != hi - lo + 1 || static_cast<int>(values.size()) != chosen) return false;
      for (int k = 0; k < chosen; ++k)
        if (values[k] != lo + k) return false;
      return true;
    };
    bool ok = false;
    switch (category) {
      case 6: ok = is({2}); break;
      case 7: ok = is({2, 2}); break;
      case 8: ok = is({2, 2, 2}); break;
      case 9: ok = is({3}); break;
      case 10: ok = is({4}); break;
      case 11: ok = is({5}); break;
      case 12: ok = run(1, 5); break;
      case 13: ok = run(2, 6); break;
      case 14: ok = run(1, 6); break;
      case 15: ok = is({3, 2}); break;
      case 16: ok = is({3, 3}); break;
      case 17: ok = is({4, 2}); break;
      case 19: ok = is({6}); break;
    }
    if (ok) best = std::max(best, category == 19 ? 100 : category == 14 ? fullStraight : total);
  }
  return best;
}

struct Game {
  std::vector<int> categories;
  int threshold, bonus, rerolls;
  bool saveRolls = true;  // false: rerolls left when a box is filled are lost
  int fullStraight = 21;
};

class Solver {
 public:
  explicit Solver(Game g) : game(std::move(g)) {}

  // Expected points from here to the end of the game, including the bonus
  // at the end if the final upper total reaches the threshold, before the
  // first roll of a turn with `saved` banked rerolls.
  double value(uint32_t mask, int upper, int saved) {
    const uint32_t full = (1u << game.categories.size()) - 1;
    if (mask == full) return upper >= game.threshold ? game.bonus : 0;
    auto key = std::make_tuple(mask, upper, saved);
    if (auto it = values.find(key); it != values.end()) return it->second;
    const std::map<Dice, double>& turn = turnValues(mask, upper, game.rerolls + saved);
    double sum = 0;
    Dice d;
    for (int i = 0; i < 46656; ++i) {
      int x = i;
      for (int k = 0; k < 6; ++k) {
        d[k] = x % 6 + 1;
        x /= 6;
      }
      std::sort(d.begin(), d.end());
      sum += turn.at(d);
    }
    return values[key] = sum / 46656.0;
  }

  const std::map<std::tuple<uint32_t, int, int>, double>& visited() const { return values; }

 private:
  Game game;
  std::map<std::tuple<uint32_t, int, int>, double> values;
  // (mask, upper, rerolls left) -> value of each sorted roll.
  std::map<std::tuple<uint32_t, int, int>, std::map<Dice, double>> turns;

  static std::vector<Dice> allSorted() {
    std::vector<Dice> out;
    Dice d;
    for (d[0] = 1; d[0] <= 6; ++d[0])
      for (d[1] = d[0]; d[1] <= 6; ++d[1])
        for (d[2] = d[1]; d[2] <= 6; ++d[2])
          for (d[3] = d[2]; d[3] <= 6; ++d[3])
            for (d[4] = d[3]; d[4] <= 6; ++d[4])
              for (d[5] = d[4]; d[5] <= 6; ++d[5]) out.push_back(d);
    return out;
  }

  const std::map<Dice, double>& turnValues(uint32_t mask, int upper, int left) {
    auto key = std::make_tuple(mask, upper, left);
    if (auto it = turns.find(key); it != turns.end()) return it->second;
    std::map<Dice, double> result;
    const std::map<Dice, double>* after = nullptr;
    if (left > 0) after = &turnValues(mask, upper, left - 1);
    std::map<std::vector<int>, double> keepValues;  // sorted kept dice -> expectation
    for (const Dice& d : allSorted()) {
      double best = -1e300;
      for (size_t i = 0; i < game.categories.size(); ++i) {
        if (mask >> i & 1) continue;
        int c = game.categories[i];
        int s = score(c, d, game.fullStraight);
        best = std::max(best, s + value(mask | (1u << i), upper + (c < 6 ? s : 0), game.saveRolls ? left : 0));
      }
      if (after) {
        for (int hold = 0; hold < 63; ++hold) {  // never hold all six
          std::vector<int> kept;
          for (int k = 0; k < 6; ++k)
            if (hold >> k & 1) kept.push_back(d[k]);
          auto it = keepValues.find(kept);
          if (it == keepValues.end()) {
            int r = 6 - static_cast<int>(kept.size());
            int outcomes = 1;
            for (int k = 0; k < r; ++k) outcomes *= 6;
            double sum = 0;
            for (int o = 0; o < outcomes; ++o) {
              Dice n{};
              int x = o;
              for (size_t k = 0; k < kept.size(); ++k) n[k] = kept[k];
              for (int k = 0; k < r; ++k) {
                n[kept.size() + k] = x % 6 + 1;
                x /= 6;
              }
              std::sort(n.begin(), n.end());
              sum += after->at(n);
            }
            it = keepValues.emplace(kept, sum / outcomes).first;
          }
          best = std::max(best, it->second);
        }
      }
      result[d] = best;
    }
    return turns[key] = std::move(result);
  }
};

}  // namespace reference
