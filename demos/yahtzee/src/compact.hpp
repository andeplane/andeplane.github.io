// Reader for the compact hint shards written by tools/hint_tables.py (format
// in web/public/values/FORMAT.md). Must decode exactly like
// web/src/valueTable.ts: same arithmetic in the same order, in double, with
// floating-point contraction off.
#pragma once

#include <array>
#include <cstdint>
#include <cstring>
#include <filesystem>
#include <stdexcept>
#include <string>
#include <vector>
#include <zlib.h>

#include "solver.hpp"

namespace maxi {

struct CompactGroup {
  int t = 0, F = 0, N = 0, R = 0, n = 0, ks = 0, kc = 0;
  double q = 0;
  std::vector<float> Bs, Bc;    // R x ks, n x kc (row-major)
  std::vector<int32_t> coef;    // [i][j][mask]
};

inline std::vector<uint8_t> gunzipFile(const std::string& path) {
  gzFile f = gzopen(path.c_str(), "rb");
  if (!f) throw std::runtime_error("cannot open " + path);
  std::vector<uint8_t> out;
  uint8_t buf[1 << 16];
  int got;
  while ((got = gzread(f, buf, sizeof buf)) > 0) out.insert(out.end(), buf, buf + got);
  gzclose(f);
  if (got < 0) throw std::runtime_error("gzip error in " + path);
  return out;
}

inline CompactGroup parseShard(const std::vector<uint8_t>& raw) {
  CompactGroup g;
  size_t p = 0;
  auto need = [&](size_t k) {
    if (p + k > raw.size()) throw std::runtime_error("truncated shard");
  };
  need(24);
  if (std::memcmp(raw.data(), "MXYV", 4) != 0 || raw[4] != 1) throw std::runtime_error("bad shard header");
  g.t = raw[5], g.F = raw[6];
  uint32_t N;
  std::memcpy(&N, raw.data() + 8, 4);
  g.N = int(N);
  g.R = raw[12], g.n = raw[13], g.ks = raw[14], g.kc = raw[15];
  std::memcpy(&g.q, raw.data() + 16, 8);
  p = 24;
  g.Bs.resize(size_t(g.R) * g.ks);
  g.Bc.resize(size_t(g.n) * g.kc);
  need(4 * (g.Bs.size() + g.Bc.size()));
  std::memcpy(g.Bs.data(), raw.data() + p, 4 * g.Bs.size());
  p += 4 * g.Bs.size();
  std::memcpy(g.Bc.data(), raw.data() + p, 4 * g.Bc.size());
  p += 4 * g.Bc.size();
  g.coef.resize(size_t(g.ks) * g.kc * g.N);
  for (auto& c : g.coef) {
    uint64_t z = 0;
    int shift = 0;
    for (;;) {
      need(1);
      uint8_t b = raw[p++];
      z |= uint64_t(b & 0x7F) << shift;
      if (!(b & 0x80)) break;
      shift += 7;
    }
    c = int32_t((z >> 1) ^ (~(z & 1) + 1));
  }
  if (p != raw.size()) throw std::runtime_error("trailing bytes in shard");
  return g;
}

// Decodes the block of one mask (rows x classes in [saved][class] order).
inline void decodeBlock(const CompactGroup& g, int index, double* out) {
  std::array<double, 64 * 44> inner{};  // ks x n
  for (int i = 0; i < g.ks; ++i)
    for (int a = 0; a < g.n; ++a) {
      double acc = 0;
      for (int j = 0; j < g.kc; ++j) {
        double cq = double(g.coef[(size_t(i) * g.kc + j) * g.N + index]) * g.q;
        acc += cq * double(g.Bc[size_t(a) * g.kc + j]);
      }
      inner[size_t(i) * g.n + a] = acc;
    }
  for (int s = 0; s < g.R; ++s)
    for (int a = 0; a < g.n; ++a) {
      double acc = 0;
      for (int i = 0; i < g.ks; ++i) acc += double(g.Bs[size_t(s) * g.ks + i]) * inner[size_t(i) * g.n + a];
      out[size_t(s) * g.n + a] = acc;
    }
}

// All shards of a directory, with the index of every mask within its group.
struct CompactTable {
  const Layout& L;
  std::vector<CompactGroup> groups;
  std::array<std::array<int, 64>, 21> groupOf{};  // [t][F] -> index in groups, or -1
  std::vector<int32_t> indexInGroup;               // per mask
  std::array<bool, 21> hasLayer{};

  CompactTable(const Layout& layout, const std::string& dir) : L(layout), indexInGroup(size_t(1) << 20, -1) {
    for (auto& row : groupOf) row.fill(-1);
    std::array<std::array<int, 64>, 21> counter{};
    for (uint32_t mask = 0; mask < (1u << 20); ++mask) {
      int t = std::popcount(mask), F = int(mask & 63);
      indexInGroup[mask] = counter[t][F]++;
    }
    for (int t = 0; t <= 20; ++t)
      for (int F = 0; F < 64; ++F) {
        char name[32];
        std::snprintf(name, sizeof name, "t%02d-f%02d.bin.gz", t, F);
        std::filesystem::path p = std::filesystem::path(dir) / name;
        if (!std::filesystem::exists(p)) continue;
        CompactGroup g = parseShard(gunzipFile(p.string()));
        if (g.t != t || g.F != F || g.N != counter[t][F] || g.R != L.rows(t) || g.n != L.upper[F].n)
          throw std::runtime_error("shard does not match the layout: " + p.string());
        groupOf[t][F] = int(groups.size());
        groups.push_back(std::move(g));
        hasLayer[t] = true;
      }
  }
  bool covers(uint32_t mask) const { return groupOf[std::popcount(mask)][mask & 63] >= 0; }
  void block(uint32_t mask, double* out) const {
    int g = groupOf[std::popcount(mask)][mask & 63];
    if (g < 0) throw std::runtime_error("mask not in the compact table");
    decodeBlock(groups[g], indexInGroup[mask], out);
  }
};

}  // namespace maxi
