// The solved table on disk: layer files and read-only mappings; includes the
// dice generator shared with the web engine (dice.hpp). Used by maxi-yatzy,
// hint-quality and maxi-stats.
#pragma once

#include <cstdio>
#include <cstring>
#include <filesystem>
#include <fstream>
#include <stdexcept>
#include <string>
#include <vector>
#include <fcntl.h>
#include <sys/mman.h>
#include <unistd.h>

#include "dice.hpp"
#include "solver.hpp"

namespace maxi {
namespace fs = std::filesystem;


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

inline fs::path layerPath(const std::string& dir, int t) {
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
  // On disk before the rename, so a restart cannot leave a valid-looking empty layer.
  int fd = ::open(tmp.c_str(), O_RDONLY);
  if (fd < 0 || ::fsync(fd) != 0) throw std::runtime_error("fsync failed: " + tmp.string());
  ::close(fd);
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

}  // namespace maxi
