// Maxi Yatzy exact solver command line tool.
//
//   maxi-yatzy scores                       JSON table of all 462 rolls x 20 boxes
//   maxi-yatzy bench [--samples N] [--threads T] [--real float|double]
//   maxi-yatzy solve [--dir D] [--threads T] [--real float|double]
//   maxi-yatzy value [--dir D] MASK UPPER SAVED
//   maxi-yatzy check [--dir D]
//   maxi-yatzy simulate [--dir D] [--games N] [--seed S] [--threads T] [--output F]
//
// `solve` writes one file per layer (t = boxes filled) to D, newest last, and
// resumes from the finished layers it finds there.
#include <chrono>
#include <cstdio>
#include <cstdlib>
#include <filesystem>
#include <fstream>
#include <iostream>
#include <mutex>
#include <random>
#include <string>
#include <fcntl.h>
#include <sys/mman.h>
#include <sys/stat.h>
#include <unistd.h>

#include "solver.hpp"

using namespace maxi;
namespace fs = std::filesystem;
using Clock = std::chrono::steady_clock;

namespace {

struct Options {
  std::string dir = "build/solve";
  int threads = static_cast<int>(std::max(1u, std::thread::hardware_concurrency()));
  int samples = 200;
  std::string real = "double";
  long games = 10000;
  uint32_t seed = 20261207;
  std::string output;
  std::vector<std::string> positional;
};

Options parse(int argc, char** argv, int first) {
  Options o;
  for (int i = first; i < argc; ++i) {
    std::string a = argv[i];
    auto need = [&]() -> std::string {
      if (i + 1 >= argc) throw std::runtime_error("missing value for " + a);
      return argv[++i];
    };
    if (a == "--dir") o.dir = need();
    else if (a == "--threads") o.threads = std::stoi(need());
    else if (a == "--samples") o.samples = std::stoi(need());
    else if (a == "--real") o.real = need();
    else if (a == "--games") o.games = std::stol(need());
    else if (a == "--seed") o.seed = static_cast<uint32_t>(std::stoul(need()));
    else if (a == "--output") o.output = need();
    else o.positional.push_back(a);
  }
  if (o.threads < 1 || o.threads > 64) throw std::runtime_error("--threads 1..64");
  if (o.real != "float" && o.real != "double") throw std::runtime_error("--real float|double");
  return o;
}

double since(Clock::time_point t) { return std::chrono::duration<double>(Clock::now() - t).count(); }

std::string timestamp() {
  std::time_t now = std::time(nullptr);
  char buf[32];
  std::strftime(buf, sizeof buf, "%Y-%m-%d %H:%M:%S", std::localtime(&now));
  return buf;
}

std::string duration(double s) {
  char buf[64];
  if (s < 120) std::snprintf(buf, sizeof buf, "%.1f s", s);
  else if (s < 7200) std::snprintf(buf, sizeof buf, "%.1f min", s / 60);
  else std::snprintf(buf, sizeof buf, "%.2f h", s / 3600);
  return buf;
}

int commandScores() {
  Multisets sets;
  std::printf("{\n  \"categories\": [");
  for (int c = 0; c < kCategories; ++c) std::printf("%s\"%s\"", c ? ", " : "", kCategoryIds[c]);
  std::printf("],\n  \"rolls\": [\n");
  for (int r = 0; r < sets.rolls(); ++r) {
    const Counts& c = sets.counts[sets.multisetOfRoll(r)];
    std::printf("    {\"dice\": \"%s\", \"scores\": [", diceString(c).c_str());
    for (int k = 0; k < kCategories; ++k) std::printf("%s%d", k ? ", " : "", score(k, c));
    std::printf("]}%s\n", r + 1 < sets.rolls() ? "," : "");
  }
  std::printf("  ]\n}\n");
  return 0;
}

// ------------------------------------------------------------- layer files

struct Header {
  char magic[8] = {'M', 'A', 'X', 'I', 'Y', 'T', 'Z', '1'};
  uint32_t version = 1;
  uint32_t layer = 0;
  uint32_t boxes = 0;
  uint32_t realBytes = 0;
  uint64_t count = 0;
  uint64_t configHash = 0;
  uint64_t reserved[3] = {0, 0, 0};
};
static_assert(sizeof(Header) == 64);

fs::path layerPath(const std::string& dir, int t) {
  char name[32];
  std::snprintf(name, sizeof name, "layer-%02d.bin", t);
  return fs::path(dir) / name;
}

template <class Real>
bool layerValid(const Layout& L, const std::string& dir, int t) {
  fs::path p = layerPath(dir, t);
  std::ifstream in(p, std::ios::binary);
  if (!in) return false;
  Header h, want;
  in.read(reinterpret_cast<char*>(&h), sizeof h);
  if (!in || std::memcmp(h.magic, want.magic, 8) != 0 || h.version != 1) return false;
  if (h.layer != uint32_t(t) || h.boxes != uint32_t(L.m) || h.realBytes != sizeof(Real) ||
      h.count != L.layerSize[t] || h.configHash != L.config.hash())
    return false;
  return fs::file_size(p) == sizeof(Header) + L.layerSize[t] * sizeof(Real);
}

template <class Real>
void writeLayer(const Layout& L, const std::string& dir, int t, const std::vector<Real>& data) {
  Header h;
  h.layer = t;
  h.boxes = L.m;
  h.realBytes = sizeof(Real);
  h.count = data.size();
  h.configHash = L.config.hash();
  fs::path p = layerPath(dir, t), tmp = p;
  tmp += ".tmp";
  {
    std::ofstream out(tmp, std::ios::binary | std::ios::trunc);
    out.write(reinterpret_cast<const char*>(&h), sizeof h);
    out.write(reinterpret_cast<const char*>(data.data()), std::streamsize(data.size() * sizeof(Real)));
    out.flush();
    if (!out) throw std::runtime_error("write failed: " + tmp.string());
  }
  fs::rename(tmp, p);
}

template <class Real>
std::vector<Real> readLayer(const Layout& L, const std::string& dir, int t) {
  if (!layerValid<Real>(L, dir, t)) throw std::runtime_error("missing or invalid " + layerPath(dir, t).string());
  std::vector<Real> data(L.layerSize[t]);
  std::ifstream in(layerPath(dir, t), std::ios::binary);
  in.seekg(sizeof(Header));
  in.read(reinterpret_cast<char*>(data.data()), std::streamsize(data.size() * sizeof(Real)));
  if (!in) throw std::runtime_error("read failed");
  return data;
}

// ------------------------------------------------------------- commands

template <class Real>
int commandBench(const Options& o) {
  Multisets sets;
  Layout L(Config::full());
  Solver<Real> solver(L, sets);
  std::mt19937_64 rng(20261207);
  double total = 0, totalValues = 0;
  std::printf("benchmark: real=%s (%zu bytes), %d sampled masks per layer, single thread\n",
              o.real.c_str(), sizeof(Real), o.samples);
  std::printf("%5s %8s %12s %12s %12s %12s\n", "layer", "masks", "values", "us/mask", "layer est", "MB");
  for (int t = L.m - 1; t >= 0; --t) {
    std::vector<Real> next(L.layerSize[t + 1], Real(0));
    std::vector<Real> out(L.layerSize[t], Real(0));
    const auto& masks = L.masksOfLayer[t];
    typename Solver<Real>::Scratch sc;
    size_t n = std::min<size_t>(o.samples, masks.size());
    std::vector<uint32_t> sample = masks;
    std::shuffle(sample.begin(), sample.end(), rng);
    sample.resize(n);
    auto start = Clock::now();
    for (uint32_t mask : sample) solver.solveMask(mask, next.data(), out.data() + L.offset[mask], sc);
    double per = since(start) / n;
    double layer = per * masks.size();
    total += layer;
    totalValues += L.layerSize[t];
    std::printf("%5d %8zu %12llu %12.1f %12s %12.0f\n", t, masks.size(),
                (unsigned long long)L.layerSize[t], per * 1e6, duration(layer).c_str(),
                L.layerSize[t] * sizeof(Real) / 1e6);
  }
  std::printf("total values %.0f (%.2f GB as %s)\n", totalValues, totalValues * sizeof(Real) / 1e9, o.real.c_str());
  std::printf("estimated single-thread time %s; with %d threads about %s\n", duration(total).c_str(),
              o.threads, duration(total / o.threads).c_str());
  return 0;
}

template <class Real>
int commandSolve(const Options& o) {
  Multisets sets;
  Layout L(Config::full());
  Solver<Real> solver(L, sets);
  fs::create_directories(o.dir);
  std::printf("%s solve start: pid %d, real=%s, threads %d, dir %s\n", timestamp().c_str(), getpid(),
              o.real.c_str(), o.threads, o.dir.c_str());
  int resume = L.m + 1;
  while (resume - 1 >= 0 && layerValid<Real>(L, o.dir, resume - 1)) --resume;
  std::vector<Real> next;
  if (resume <= L.m) {
    std::printf("%s resuming: layers %d..%d already finished\n", timestamp().c_str(), resume, L.m);
    next = readLayer<Real>(L, o.dir, resume);
  }
  std::fflush(stdout);
  auto all = Clock::now();
  for (int t = resume - 1; t >= 0; --t) {
    auto start = Clock::now();
    std::vector<Real> out(L.layerSize[t]);
    std::mutex logMutex;
    auto lastLog = Clock::now();
    auto progress = [&](size_t done, size_t total) {
      std::lock_guard<std::mutex> lock(logMutex);
      if (since(lastLog) < 60) return;
      lastLog = Clock::now();
      double elapsed = since(start);
      std::printf("%s   layer %d: %zu/%zu masks (%.1f%%), %s elapsed, about %s left in layer\n",
                  timestamp().c_str(), t, done, total, 100.0 * done / total, duration(elapsed).c_str(),
                  duration(elapsed * (total - done) / std::max<size_t>(done, 1)).c_str());
      std::fflush(stdout);
    };
    solver.solveLayer(t, next.empty() ? nullptr : next.data(), out.data(), o.threads, progress);
    double compute = since(start);
    writeLayer(L, o.dir, t, out);
    std::printf("%s layer %d done: %zu masks, %llu values, %s compute, %s total\n", timestamp().c_str(), t,
                L.masksOfLayer[t].size(), (unsigned long long)L.layerSize[t], duration(compute).c_str(),
                duration(since(all)).c_str());
    if (t == 0)
      std::printf("%s expected score of optimal play from the start: %.6f\n", timestamp().c_str(),
                  double(out[L.offset[0] + L.classOf(0, 0)]));
    std::fflush(stdout);
    next.swap(out);
  }
  std::printf("%s solve finished in %s\n", timestamp().c_str(), duration(since(all)).c_str());
  return 0;
}

template <class Real>
int commandValue(const Options& o) {
  if (o.positional.size() != 3) throw std::runtime_error("value MASK UPPER SAVED");
  Layout L(Config::full());
  uint32_t mask = std::stoul(o.positional[0], nullptr, 0);
  int upper = std::stoi(o.positional[1]), saved = std::stoi(o.positional[2]);
  int t = std::popcount(mask);
  if (saved < 0 || saved >= L.rows(t)) throw std::runtime_error("saved out of range");
  auto layer = readLayer<Real>(L, o.dir, t);
  int n = L.classesOf(mask);
  double v = layer[L.offset[mask] + size_t(saved) * n + L.classOf(mask, upper)];
  std::printf("%.6f\n", v);
  return 0;
}

template <class Real>
int commandCheck(const Options& o) {
  Layout L(Config::full());
  size_t violations = 0, pairs = 0;
  double worst = 0;
  for (int t = 0; t <= L.m; ++t) {
    auto layer = readLayer<Real>(L, o.dir, t);
    for (uint32_t mask : L.masksOfLayer[t]) {
      int n = L.classesOf(mask);
      const Real* b = layer.data() + L.offset[mask];
      for (int a = 0; a < n; ++a)
        for (int s = 1; s < L.rows(t); ++s) {
          ++pairs;
          double d = double(b[(s - 1) * n + a]) - double(b[s * n + a]);
          if (d > 0) {
            ++violations;
            worst = std::max(worst, d);
          }
        }
      if (t == L.m)
        for (int k = 0; k < L.rows(t) * n; ++k)
          if (b[k] != 0) ++violations;
    }
  }
  std::printf("checked %zu (state, saved) pairs: %zu violations of monotonicity (worst %.3g)\n", pairs, violations, worst);
  return violations ? 1 : 0;
}


// Every layer file mapped read-only; the page cache holds what is used.
template <class Real>
struct MappedLayers {
  std::vector<const Real*> data;
  std::vector<std::pair<void*, size_t>> maps;
  MappedLayers(const Layout& L, const std::string& dir) : data(L.m + 1, nullptr) {
    for (int t = 0; t <= L.m; ++t) {
      if (!layerValid<Real>(L, dir, t)) throw std::runtime_error("missing or invalid " + layerPath(dir, t).string());
      int fd = ::open(layerPath(dir, t).c_str(), O_RDONLY);
      size_t size = sizeof(Header) + L.layerSize[t] * sizeof(Real);
      void* p = ::mmap(nullptr, size, PROT_READ, MAP_SHARED, fd, 0);
      ::close(fd);
      if (p == MAP_FAILED) throw std::runtime_error("mmap failed");
      maps.push_back({p, size});
      data[t] = reinterpret_cast<const Real*>(static_cast<const char*>(p) + sizeof(Header));
    }
  }
  ~MappedLayers() {
    for (auto [p, size] : maps) ::munmap(p, size);
  }
};

// Mulberry32 and rejection-sampled dice, exactly as web/src/engine.ts.
struct Dice32 {
  uint32_t state;
  uint32_t next() {
    uint32_t z = (state += 0x6D2B79F5u);
    z = (z ^ (z >> 15)) * (z | 1u);
    z ^= z + (z ^ (z >> 7)) * (z | 61u);
    return z ^ (z >> 14);
  }
  int die() {
    for (;;) {
      uint32_t x = next();
      if (x < 4294967292u) return int(x % 6) + 1;
    }
  }
};

// Plays games with the optimal policy read from the table and an
// independent score keeper (exact upper total, bonus at the end). The mean
// must agree with V(start) within sampling error.
template <class Real>
int commandSimulate(const Options& o) {
  Multisets sets;
  Layout L(Config::full());
  Solver<Real> solver(L, sets);
  MappedLayers<Real> layers(L, o.dir);
  const double predicted = double(layers.data[0][L.offset[0] + L.classOf(0, 0)]);
  const int six = sets.firstOfSize[6];
  std::atomic<long> cursor{0};
  std::atomic<long> inconsistencies{0};
  std::mutex merge;
  double sum = 0, sumSq = 0;
  long bonuses = 0, maxis = 0, played = 0;
  std::vector<long> histogram(800, 0);
  std::vector<double> boxMean(kCategories, 0);
  auto start = Clock::now();
  auto worker = [&]() {
    typename Solver<Real>::Scratch sc;
    std::vector<Real> levels, out, E(924);
    double s1 = 0, s2 = 0;
    long b = 0, mx = 0, count = 0, bad = 0;
    std::vector<long> hist(800, 0);
    std::vector<double> boxes(kCategories, 0);
    for (;;) {
      long g = cursor.fetch_add(1);
      if (g >= o.games) break;
      Dice32 rng{uint32_t(o.seed + uint32_t(g))};
      uint32_t mask = 0;
      int upper = 0, saved = 0, points = 0;
      for (int turn = 0; turn < L.m; ++turn) {
        const int t = turn, F = L.facesOf(mask), n = L.classesOf(mask), np = padded(n);
        const int a = L.classOf(mask, upper), J = 2 * (t + 1);
        levels.assign(size_t(J + 1) * sets.rolls() * np, Real(0));
        out.assign(size_t(L.rows(t)) * n, Real(0));
        solver.solveMask(mask, layers.data[t + 1], out.data(), sc, levels.data());
        const Real* stored = layers.data[t] + L.offset[mask];
        for (size_t k = 0; k < out.size(); ++k)
          if (std::abs(double(out[k]) - double(stored[k])) > 1e-9) ++bad;
        Counts dice{};
        for (int k = 0; k < kDice; ++k) ++dice[rng.die() - 1];
        int j = 2 + saved;
        for (;;) {
          const int r = sets.rollIndex(sets.indexOf(dice));
          // Best box.
          double stopBest = -1e300;
          int stopBox = -1, stopPoints = 0;
          for (int i = 0; i < L.m; ++i) {
            if (mask >> i & 1) continue;
            uint32_t nm = mask | (1u << i);
            const Real* nb = layers.data[t + 1] + L.offset[nm];
            double v;
            int pts = score(i, dice);
            if (isUpper(i)) {
              int k = dice[i];
              const UpperMove& mv = L.moves[F][i];
              int a2 = mv.next[k * n + a];
              int t2 = upper + pts;
              if (L.classOf(nm, t2) != a2 || (mv.bonus[k * n + a] != 0) != (upper < 84 && t2 >= 84)) ++bad;
              v = pts + mv.bonus[k * n + a] + double(nb[size_t(j) * L.classesOf(nm) + a2]);
            } else {
              v = pts + double(nb[size_t(j) * n + a]);
            }
            if (v > stopBest) stopBest = v, stopBox = i, stopPoints = pts;
          }
          // Best reroll.
          double keepBest = -1e300;
          Counts keep{};
          if (j > 0) {
            const Real* w = levels.data() + size_t(j - 1) * sets.rolls() * np;
            for (int q = 0; q < sets.rolls(); ++q) E[six + q] = w[size_t(q) * np + a];
            for (int K = six - 1; K >= 0; --K) {
              double acc = 0;
              for (int f = 0; f < kFaces; ++f) acc += E[sets.plus[K][f]];
              E[K] = Real(acc / 6);
            }
            for (int K = 0; K < six; ++K) {
              bool sub = true;
              for (int f = 0; f < kFaces; ++f) sub &= sets.counts[K][f] <= dice[f];
              if (sub && double(E[K]) > keepBest) keepBest = E[K], keep = sets.counts[K];
            }
          }
          double expected = double(levels[size_t(j) * sets.rolls() * np + size_t(r) * np + a]);
          if (std::abs(std::max(stopBest, keepBest) - expected) > 1e-6) ++bad;
          if (keepBest > stopBest + 1e-9) {
            int kept = 0;
            for (int x : keep) kept += x;
            dice = keep;
            for (int k = kept; k < kDice; ++k) ++dice[rng.die() - 1];
            --j;
            continue;
          }
          mask |= 1u << stopBox;
          points += stopPoints;
          boxes[stopBox] += stopPoints;
          if (isUpper(stopBox)) upper += stopPoints;
          if (stopBox == MaxiYatzy && stopPoints) ++mx;
          saved = j;
          break;
        }
      }
      int final = points + (upper >= kBonusThreshold ? kBonusValue : 0);
      if (upper >= kBonusThreshold) ++b;
      s1 += final;
      s2 += double(final) * final;
      ++hist[std::min(final, 799)];
      ++count;
    }
    std::lock_guard<std::mutex> lock(merge);
    sum += s1, sumSq += s2, bonuses += b, maxis += mx, played += count;
    inconsistencies += bad;
    for (int k = 0; k < 800; ++k) histogram[k] += hist[k];
    for (int k = 0; k < kCategories; ++k) boxMean[k] += boxes[k];
  };
  std::vector<std::thread> pool;
  for (int k = 1; k < o.threads; ++k) pool.emplace_back(worker);
  worker();
  for (auto& th : pool) th.join();
  double mean = sum / played, var = sumSq / played - mean * mean;
  double se = std::sqrt(var / played);
  std::printf("games %ld (seed %u), %s\n", played, o.seed, duration(since(start)).c_str());
  std::printf("table value V(start) %.6f\n", predicted);
  std::printf("simulated mean %.4f, sd %.3f, standard error %.4f, z = %.2f\n", mean, std::sqrt(var), se,
              (mean - predicted) / se);
  std::printf("bonus rate %.4f, maxi yatzy rate %.4f, internal inconsistencies %ld\n",
              double(bonuses) / played, double(maxis) / played, long(inconsistencies));
  if (!o.output.empty()) {
    std::ofstream f(o.output);
    f << "{\n  \"games\": " << played << ",\n  \"seed\": " << o.seed << ",\n";
    f.precision(10);
    f << "  \"expectedScore\": " << predicted << ",\n  \"mean\": " << mean << ",\n  \"sd\": " << std::sqrt(var)
      << ",\n  \"standardError\": " << se << ",\n  \"bonusRate\": " << double(bonuses) / played
      << ",\n  \"maxiYatzyRate\": " << double(maxis) / played << ",\n  \"meanPerBox\": {";
    for (int k = 0; k < kCategories; ++k)
      f << (k ? ", " : "") << "\"" << kCategoryIds[k] << "\": " << boxMean[k] / played;
    f << "},\n  \"histogram\": {";
    bool first = true;
    for (int k = 0; k < 800; ++k)
      if (histogram[k]) f << (first ? "" : ", ") << "\"" << k << "\": " << histogram[k], first = false;
    f << "}\n}\n";
  }
  return inconsistencies ? 1 : 0;
}

template <class Real>
int dispatch(const std::string& cmd, const Options& o) {
  if (cmd == "bench") return commandBench<Real>(o);
  if (cmd == "solve") return commandSolve<Real>(o);
  if (cmd == "value") return commandValue<Real>(o);
  if (cmd == "check") return commandCheck<Real>(o);
  if (cmd == "simulate") return commandSimulate<Real>(o);
  throw std::runtime_error("unknown command " + cmd);
}

}  // namespace

int main(int argc, char** argv) {
  try {
    if (argc < 2) throw std::runtime_error("usage: maxi-yatzy scores|bench|solve|value|check [options]");
    std::string cmd = argv[1];
    if (cmd == "scores") return commandScores();
    Options o = parse(argc, argv, 2);
    return o.real == "float" ? dispatch<float>(cmd, o) : dispatch<double>(cmd, o);
  } catch (const std::exception& e) {
    std::fprintf(stderr, "error: %s\n", e.what());
    return 2;
  }
}
