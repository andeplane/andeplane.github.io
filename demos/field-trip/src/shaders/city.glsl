// The city: a street grid on the flat shelf, each block split into lots, each lot
// holding one building described entirely by a few hashed numbers. Nothing is
// stored; the same hashes give the same city every time.

const float LOT_HALF = 35.0;             // half-width of the buildable square in a block
const float CITY_TOP = CITY_Y + 275.0;   // nothing in the city is taller than this
const float LAMP_OFF = 37.8;             // lamp posts stand this far from a block's centre line
const float LAMP_H = 7.4;

// Set by every object distance function: true when the distance it returned is to a
// real surface, false when it is only a safe step towards something further away.
bool gReal;

// The nearest building at the last city sample, for shading.
vec2 gBc;      // centre
vec2 gBhalf;   // half footprint
float gBh;     // height
float gBkind;  // 0 block, 1 stepped tower, 2 round tower, 3 slab on a podium, 4 house
vec4 gBr;      // its random numbers

bool blockInCity(vec2 cell) {
  return cityField(cell * BLK) > 66.0;
}

// x: lots per side (1..3). y: 0 buildings, 1 park.
vec2 blockInfo(vec2 cell) {
  if (cell == vec2(0.0)) return vec2(1.0, 0.0);
  if (cell.x == 2.0 && (cell.y == 0.0 || cell.y == 1.0)) return vec2(1.0, 1.0);
  float h = hash12(cell + 0.37);
  float n = h < 0.2 ? 1.0 : (h < 0.62 ? 2.0 : 3.0);
  float park = hash12(cell * 1.7 + 4.1) < 0.09 ? 1.0 : 0.0;
  return vec2(n, park);
}

void bldgAt(vec2 cell, vec2 idx, float n, out vec2 c, out vec2 ext, out float h, out float kind, out vec4 r) {
  float lot = 2.0 * LOT_HALF / n;
  c = cell * BLK + (idx + 0.5) * lot - LOT_HALF;
  r = hash42(cell * 7.0 + idx + 0.5);
  float dist = length(c);
  float down = exp(-dist * dist / (2.0 * 270.0 * 270.0));
  float floors = floor(2.0 + 5.0 * r.x + down * (7.0 + 52.0 * r.y * r.y));
  if (r.z > 0.9) floors += 4.0 + 14.0 * down;
  if (cell == vec2(0.0)) floors = 74.0;
  h = floors * 3.3 + 1.2;
  float inset = (n < 1.5 ? 5.0 : 1.2) + 3.0 * r.w;
  ext = vec2(lot * 0.5 - inset);
  if (r.z < 0.5) ext.x -= 0.2 * ext.x * r.w; else ext.y -= 0.2 * ext.y * r.w;
  float pick = fract(r.x * 7.31 + r.y * 3.17);
  if (h > 44.0) {
    kind = pick < 0.4 ? 1.0 : (pick < 0.62 ? 2.0 : 3.0);
  } else if (dist > 520.0 && h < 17.0) {
    kind = 4.0;
    ext = min(ext, vec2(5.5 + 4.0 * r.y, 4.5 + 2.5 * r.w));
    h = 5.6 + 2.6 * floor(r.x * 2.0);
  } else {
    kind = 0.0;
  }
}

float bldgSD(vec3 p, vec2 c, vec2 ext, float h, float kind, vec4 r) {
  vec3 q = vec3(p.x - c.x, p.y - CITY_Y, p.z - c.y);
  if (kind < 0.5) {
    // A plain block with a parapet and a plant room on the roof.
    float d = sdBox(q - vec3(0.0, h * 0.5, 0.0), vec3(ext.x, h * 0.5, ext.y));
    d = max(d, -sdBox(q - vec3(0.0, h, 0.0), vec3(ext.x - 0.45, 0.9, ext.y - 0.45)));
    vec3 u = q - vec3((r.x - 0.5) * ext.x, h + 0.4, (r.y - 0.5) * ext.y);
    return min(d, sdBox(u, vec3(0.2 * ext.x + 1.0, 1.3, 0.16 * ext.y + 1.0)));
  }
  if (kind < 1.5) {
    // A tower that steps back twice, with a mast.
    float d = sdBox(q - vec3(0.0, h * 0.26, 0.0), vec3(ext.x, h * 0.26, ext.y));
    d = min(d, sdBox(q - vec3(0.0, h * 0.41, 0.0), vec3(ext.x * 0.8, h * 0.41, ext.y * 0.8)));
    d = min(d, sdBox(q - vec3(0.0, h * 0.5, 0.0), vec3(ext.x * 0.58, h * 0.5, ext.y * 0.58)));
    return min(d, sdCapsule(q, vec3(0.0, h, 0.0), vec3(0.0, h * 1.13, 0.0), 0.3));
  }
  if (kind < 2.5) {
    // A round tower with a recessed crown.
    float rad = min(ext.x, ext.y);
    float d = sdCappedCylinder(q - vec3(0.0, h * 0.5, 0.0), rad, h * 0.5);
    return min(d, sdCappedCylinder(q - vec3(0.0, h + 2.0, 0.0), rad * 0.72, 2.0));
  }
  if (kind < 3.5) {
    // A slab tower on a two-storey podium.
    vec2 s = r.z < 0.5 ? vec2(ext.x * 0.5, ext.y * 0.92) : vec2(ext.x * 0.92, ext.y * 0.5);
    float d = sdBox(q - vec3(0.0, 3.9, 0.0), vec3(ext.x, 3.9, ext.y));
    d = min(d, sdBox(q - vec3(0.0, h * 0.5, 0.0), vec3(s.x, h * 0.5, s.y)));
    return min(d, sdBox(q - vec3(0.0, h + 1.5, 0.0), vec3(s.x * 0.6, 1.5, s.y * 0.6)));
  }
  // A house with a pitched roof, ridge along x.
  float d = sdBox(q - vec3(0.0, h * 0.5, 0.0), vec3(ext.x, h * 0.5, ext.y));
  vec3 u = q - vec3(0.0, h, 0.0);
  float roof = max(max(abs(u.z) * 0.6 + u.y * 0.8 - (ext.y + 0.5) * 0.6, abs(u.x) - ext.x - 0.4), -u.y - 0.1);
  return min(d, roof);
}

// Distance to the buildings near p.
float buildingsSD(vec3 p) {
  vec2 cell = floor(p.xz / BLK + 0.5);
  vec2 q = p.xz - cell * BLK;
  float edge = min(46.0 - abs(q.x), 46.0 - abs(q.y));
  // Whatever stands in the next block is at least a street away.
  float d = edge + 10.5;
  gReal = false;
  if (!blockInCity(cell)) return d;
  vec2 info = blockInfo(cell);
  if (info.y > 0.5) return d;
  float n = info.x;
  float lot = 2.0 * LOT_HALF / n;
  vec2 u = (q + LOT_HALF) / lot;
  vec2 i0 = clamp(floor(u - 0.5), 0.0, max(n - 2.0, 0.0));
  int cnt = n > 1.5 ? 2 : 1;
  // Lots outside the 2x2 group that is examined: stay clear of their side of the block.
  vec2 gmin = i0 * lot - LOT_HALF;
  vec2 gmax = (i0 + float(cnt)) * lot - LOT_HALF;
  if (gmin.x > -LOT_HALF + 0.1) d = min(d, q.x - gmin.x + 1.0);
  if (gmin.y > -LOT_HALF + 0.1) d = min(d, q.y - gmin.y + 1.0);
  if (gmax.x < LOT_HALF - 0.1) d = min(d, gmax.x - q.x + 1.0);
  if (gmax.y < LOT_HALF - 0.1) d = min(d, gmax.y - q.y + 1.0);
  float best = 1.0e9;
  for (int j = ZERO; j < cnt; j++)
    for (int i = ZERO; i < cnt; i++) {
      vec2 c, ext;
      float h, kind;
      vec4 r;
      bldgAt(cell, i0 + vec2(float(i), float(j)), n, c, ext, h, kind, r);
      float db = bldgSD(p, c, ext, h, kind, r);
      if (db < best) {
        best = db;
        gBc = c;
        gBhalf = ext;
        gBh = h;
        gBkind = kind;
        gBr = r;
      }
    }
  gReal = best < d;
  return min(d, best);
}

// Street lamps: four to a block side, on the pavement, arm reaching over the road.
// The layout is mirror symmetric in a block, so one folded quadrant covers it.
vec3 gLampQ;
// How much a lamp head is fattened at the last sample, metres. A head a long way off
// is thinner than a pixel, and a ray would hit or miss it from frame to frame, which
// makes the light blink. Grown to a pixel and a half and dimmed to match, it holds.
float gLampGrow = 0.0;

float lampOne(vec3 q, float grow) {
  float d = sdCapsule(q, vec3(0.0), vec3(0.0, LAMP_H - 0.3, 0.0), 0.085 + 0.3 * grow);
  d = min(d, sdCapsule(q, vec3(0.0, LAMP_H - 0.3, 0.0), vec3(1.5, LAMP_H, 0.0), 0.06 + 0.3 * grow));
  return min(d, sdRoundBox(q - vec3(1.75, LAMP_H, 0.0), vec3(0.38, 0.07, 0.17) + grow, 0.05 + grow));
}
float lampsSD(vec3 p) {
  vec2 cell = floor(p.xz / BLK + 0.5);
  vec2 q = p.xz - cell * BLK;
  vec2 a = abs(q);
  float edge = min(46.0 - a.x, 46.0 - a.y);
  float d = edge + 5.5;
  gReal = false;
  if (cityField(cell * BLK) < 20.0) return d;
  float y = p.y - CITY_Y;
  vec2 l = vec2(a.x < 23.0 ? 11.5 : 34.5, a.y < 23.0 ? 11.5 : 34.5);
  // One on the side facing the z-running street (arm along +x), one facing the x-running street.
  vec3 qa = vec3(a.x - LAMP_OFF, y, a.y - l.y);
  vec3 qb = vec3(a.y - LAMP_OFF, y, a.x - l.x);
  // The head is 0.24 m thick; keep it at least a pixel and a half on screen.
  float grow = max(0.0, 0.75 * uMarchPixel * distance(p, uCamPos) - 0.12);
  gLampGrow = grow;
  float da = lampOne(qa, grow);
  float db = lampOne(qb, grow);
  gLampQ = da < db ? qa : qb;
  gReal = min(da, db) < d;
  return min(d, min(da, db));
}

// Light from the street lamps on a surface point (white light, unit strength).
float lampLight(vec3 p, vec3 n) {
  vec2 cell = floor(p.xz / BLK + 0.5);
  if (cityField(cell * BLK) < 20.0) return 0.0;
  vec2 q = p.xz - cell * BLK;
  vec2 s = vec2(q.x < 0.0 ? -1.0 : 1.0, q.y < 0.0 ? -1.0 : 1.0);
  vec2 a = abs(q);
  vec3 nf = vec3(n.x * s.x, n.y, n.z * s.y);
  vec3 pf = vec3(a.x, p.y - CITY_Y, a.y);
  vec2 l = vec2(a.x < 23.0 ? 11.5 : 34.5, a.y < 23.0 ? 11.5 : 34.5);
  float sum = 0.0;
  // This block's two nearest lamps and their twins across the street.
  for (int k = ZERO; k < 4; k++) {
    float off = k < 2 ? LAMP_OFF + 1.75 : 92.0 - LAMP_OFF - 1.75;
    vec3 b = (k == 0 || k == 2) ? vec3(off, LAMP_H - 0.1, l.y) : vec3(l.x, LAMP_H - 0.1, off);
    vec3 v = b - pf;
    float d2 = dot(v, v);
    v *= inversesqrt(d2);
    // The lamp head throws its light downwards.
    float cone = smoothstep(-0.1, 0.5, v.y);
    sum += saturate(dot(nf, v) * 0.85 + 0.15) * cone / (1.0 + d2 * 0.04);
  }
  return sum;
}
