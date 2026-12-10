// The city plan, grown on the page when it loads (src/citygen.ts): road segments,
// buildings and lamps, and a grid of 32 m cells that lists what is near each cell.
// Everything else in the city is worked out from these tables in the shaders.

uniform highp sampler2D uCityCells;  // GRID_NX x 2 GRID_NZ: (segStart, segCount, bldStart, bldCount), then (lampStart, lampCount)
uniform highp sampler2D uCityList;   // indices, 1024 wide
uniform highp sampler2D uCitySegs;   // 2 texels a segment: (ax, az, bx, bz), (len, hw, arc, road)
uniform highp sampler2D uCityBlds;   // 2 texels a building: (x, z, cos, sin), (hx, hz, h, kind)
uniform highp sampler2D uCityLamps;  // (x, z, arm dx, arm dz)
uniform sampler2D uCityMask;         // tree density, grass, metres to tree ground
uniform highp usampler2D uCityIds;  // 4 m squares: the road segments near, for cars and people (see citygen roadIds)
uniform sampler2D uCityField;        // 2 m squares: road edge, building, tallest top near, lamp (see citygen nearField)
uniform vec4 uCityGrid;              // x0, z0, cell size, 1 / cell size
uniform ivec2 uCityN;                // cells along x and z
uniform vec2 uMaskScale;             // 1 / (mask texels * texel size), per axis

const float MAIN_HW = 7.0;
const float PAVEMENT = 4.0;
const float KERB = 0.16;
// What a cell's lists are guaranteed to hold: every segment whose pavement comes
// within this of the cell, every building within BLD_REACH, every lamp within 20 m.
const float SEG_REACH = PAVEMENT + 1.5;
const float BLD_REACH = 4.0;
// The near field: a filtered sample is within FIELD_ERR of the true distance; values
// are capped, and the tallest top (B) covers every building within FIELD_NEAR.
const float FIELD_ERR = 1.42;
const float FIELD_NEAR = 32.0;
// A cell's lamp texel also holds the tallest top within CELL_NEAR of the cell.
const float CELL_NEAR = 96.0;

// What is near x, from one filtered texel: (road edge, building, tallest top near, lamp).
vec4 cityNear(vec2 x) {
  return texture(uCityField, (x - uCityGrid.xy) * uMaskScale);
}

int cityIdx(int i) {
  return int(texelFetch(uCityList, ivec2(i & 1023, i >> 10), 0).x);
}

// The cell under x, or (-1, -1) outside the grid.
ivec2 cityCell(vec2 x) {
  ivec2 c = ivec2(floor((x - uCityGrid.xy) * uCityGrid.w));
  if (c.x < 0 || c.y < 0 || c.x >= uCityN.x || c.y >= uCityN.y) return ivec2(-1);
  return c;
}

// Distance from x to the edge of its cell.
float cellEdge(vec2 x, ivec2 c) {
  vec2 lo = uCityGrid.xy + vec2(c) * uCityGrid.z;
  vec2 q = min(x - lo, lo + uCityGrid.z - x);
  return max(min(q.x, q.y), 0.0);
}

// How far a ray through p may go and stay in p's cell, when a ray is being marched.
// Stepping exactly to the cell's edge is safe: everything inside is on its lists.
float cellExit(vec3 p, ivec2 c, vec3 rd) {
  float e = cellEdge(p.xz, c);
  if (dot(rd, rd) < 0.5) return e;
  vec2 lo = uCityGrid.xy + vec2(c) * uCityGrid.z;
  vec2 hi = lo + uCityGrid.z;
  vec2 v = rd.xz;
  vec2 tx = vec2(v.x > 0.0 ? (hi.x - p.x) / v.x : (v.x < 0.0 ? (lo.x - p.x) / v.x : 1.0e5),
                 v.y > 0.0 ? (hi.y - p.z) / v.y : (v.y < 0.0 ? (lo.y - p.z) / v.y : 1.0e5));
  return max(e, min(tx.x, tx.y) + 0.02);
}

struct Seg {
  vec2 a;
  vec2 d;     // unit direction
  float len;
  float hw;   // half-width of the carriageway
  float arc;  // distance along the road at a
  float road; // which road it belongs to
};

Seg citySeg(int i) {
  vec4 t0 = texelFetch(uCitySegs, ivec2((2 * i) & 1023, (2 * i) >> 10), 0);
  vec4 t1 = texelFetch(uCitySegs, ivec2((2 * i + 1) & 1023, (2 * i + 1) >> 10), 0);
  return Seg(t0.xy, (t0.zw - t0.xy) / t1.x, t1.x, t1.y, t1.z, t1.w);
}

// Along (u, unclamped) and lateral (v, + on the left) coordinates of x on s.
vec2 segUV(Seg s, vec2 x) {
  vec2 q = x - s.a;
  return vec2(dot(q, s.d), dot(q, vec2(-s.d.y, s.d.x)));
}

float segDist(Seg s, vec2 uv) {
  return length(vec2(uv.x - clamp(uv.x, 0.0, s.len), uv.y));
}

// A cell's segment entry: the segment's index, and its carriageway's half-width.
int segOf(int code) {
  return code >> 1;
}
float hwOf(int code) {
  return (code & 1) == 1 ? MAIN_HW : 4.6;
}

// The segment's shape from its first texel alone, for questions about distance.
Seg citySegShape(int code) {
  int i = segOf(code);
  vec4 t0 = texelFetch(uCitySegs, ivec2((2 * i) & 1023, (2 * i) >> 10), 0);
  vec2 ab = t0.zw - t0.xy;
  float len = length(ab);
  return Seg(t0.xy, ab / len, len, hwOf(code), 0.0, 0.0);
}

// The roads around a point, from the last call of roadQuery.
float gRoadEdge;   // distance to the nearest carriageway edge, negative on a carriageway
ivec2 gRoadCell;   // the cell, or (-1, -1)
// Segments whose traffic may be near: their carriageway contains the point. Cars on
// any other segment are at least gCarClear away.
int gCarSegs[6];
int gCarSegN;
float gCarClear;
// The same for people on the pavements: segments whose pavement is near the point.
int gWalkSegs[4];
int gWalkSegN;
float gWalkClear;
vec2 gRoadAt = vec2(1.0e9);

void roadQuery(vec2 x) {
  if (x == gRoadAt) return;
  gRoadAt = x;
  gRoadEdge = 1.0e3;
  gCarSegN = 0;
  gCarClear = 1.0e3;
  gWalkSegN = 0;
  gWalkClear = 1.0e3;
  gRoadCell = cityCell(x);
  if (gRoadCell.x < 0) return;
  vec4 cell = texelFetch(uCityCells, gRoadCell, 0);
  int n = int(cell.y);
  int start = int(cell.x);
  for (int k = ZERO; k < 32; k++) {
    if (k >= n) break;
    int code = cityIdx(start + k);
    Seg s = citySegShape(code);
    float e = segDist(s, segUV(s, x)) - s.hw;
    gRoadEdge = min(gRoadEdge, e);
    // A car keeps 1.35 m inside its carriageway's edge (lane 2.1 m out, 0.9 m wide,
    // on a carriageway at least 4.6 m wide; and 2.4 m beyond the ends, inside the
    // rounded end). Segments a little further are listed too, so the bound left for
    // the rest is a useful step, not a crawl past every joint between segments.
    if (e < 1.6 && gCarSegN < 6) {
      gCarSegs[gCarSegN] = segOf(code);
      gCarSegN++;
    } else {
      gCarClear = min(gCarClear, e + 1.35);
    }
    // People walk 1.15 m and 2.85 m out from the kerb, and are 0.4 m wide either side.
    if (e < -0.4) {
      gWalkClear = min(gWalkClear, -e + 0.75);
    } else if (e > 3.65) {
      gWalkClear = min(gWalkClear, e - 3.25);
    } else if (gWalkSegN < 4) {
      gWalkSegs[gWalkSegN] = segOf(code);
      gWalkSegN++;
    } else {
      gWalkClear = 0.0;
    }
  }
  // Roads not on the list are at least this far.
  float beyond = cellEdge(x, gRoadCell) + SEG_REACH;
  gRoadEdge = min(gRoadEdge, beyond);
  gCarClear = min(gCarClear, beyond + 1.35);
  gWalkClear = min(gWalkClear, beyond - 3.25);
}

// Distance to the nearest carriageway edge at the last cityKerb, from the near field.
float gKerbEdge = 1.0e3;

const float IDS_RES = 4.0;

// The segments whose cars may be near x, straight from its 4 m square. Falls back to
// the cell's list where a square has too many (at a few big junctions).
void carQuery(vec2 x) {
  ivec2 i = ivec2(floor((x - uCityGrid.xy) / IDS_RES));
  uvec2 t = texelFetch(uCityIds, i, 0).rg;
  if ((t.y >> 24u) != 0u) {
    roadQuery(x);
    return;
  }
  gCarSegN = 0;
  uint ids[4] = uint[4](t.x & 4095u, (t.x >> 12u) & 4095u, t.y & 4095u, (t.y >> 12u) & 4095u);
  for (int k = 0; k < 4; k++) {
    if (ids[k] == 0u) break;
    gCarSegs[k] = int(ids[k]) - 1;
    gCarSegN = k + 1;
  }
  gCarClear = float(t.x >> 24u) * 0.1;
}

// The same for people on the pavements.
void walkQuery(vec2 x) {
  ivec2 i = ivec2(floor((x - uCityGrid.xy) / IDS_RES));
  uvec2 t = texelFetch(uCityIds, i, 0).ba;
  if ((t.y >> 24u) != 0u) {
    roadQuery(x);
    return;
  }
  gWalkSegN = 0;
  uint ids[4] = uint[4](t.x & 4095u, (t.x >> 12u) & 4095u, t.y & 4095u, (t.y >> 12u) & 4095u);
  for (int k = 0; k < 4; k++) {
    if (ids[k] == 0u) break;
    gWalkSegs[k] = int(ids[k]) - 1;
    gWalkSegN = k + 1;
  }
  gWalkClear = float(t.x >> 24u) * 0.1;
}

// Height of the city's ground above the street: a kerb up from the carriageway.
float cityKerb(vec2 x) {
  gKerbEdge = cityNear(x).r;
  return KERB * smoothstep(-0.06, 0.06, gKerbEdge);
}

vec4 cityMask(vec2 x) {
  return texture(uCityMask, (x - uCityGrid.xy) * uMaskScale);
}
