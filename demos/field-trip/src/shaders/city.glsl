// The city: streets, buildings and lamps from the plan in citydata.glsl. Each
// building is a rectangle on the ground with a height, a style and a few hashed
// numbers that pick its details.

const float CITY_TOP = CITY_Y + 275.0;   // nothing in the city is taller than this
const float LAMP_H = 7.4;

// Set by every object distance function: true when the distance it returned is to a
// real surface, false when it is only a safe step towards something further away.
bool gReal;

// The nearest building at the last city sample, for shading.
vec2 gBc;      // centre
vec2 gBrot;    // its x axis on the ground (cos, sin)
vec2 gBhalf;   // half footprint
float gBh;     // height
float gBkind;  // 0 block, 1 stepped tower, 2 round tower, 3 slab on a podium, 4 house
vec4 gBr;      // its random numbers

vec4 bldTexel(int i, int k) {
  int t = 2 * i + k;
  return texelFetch(uCityBlds, ivec2(t & 1023, t >> 10), 0);
}

// A point in a building's own frame: x along its front, z away from the street.
vec2 bldLocal(vec2 x, vec2 c, vec2 rot) {
  vec2 w = x - c;
  return vec2(dot(w, rot), dot(w, vec2(-rot.y, rot.x)));
}

// q: the sample in the building's frame, y up from the street.
float bldgSD(vec3 q, vec2 ext, float h, float kind, vec4 r) {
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
float buildingsSD(vec3 p, bool rec) {
  gReal = false;
  ivec2 c = cityCell(p.xz);
  if (c.x < 0) return 1.0e3;
  // From the near field: no building closer than this on the ground, none near taller
  // than its top. Only walk the list when one is actually close.
  if (!rec) {
    vec4 nf = cityNear(p.xz);
    float g = nf.g - 0.6 - FIELD_ERR;
    float above = p.y - CITY_Y - nf.b;
    float bound = min(max(g, above), max(FIELD_NEAR, g));
    vec2 tall = texelFetch(uCityCells, c + ivec2(0, uCityN.y), 0).zw;
    float y = p.y - CITY_Y;
    // High over town: the tallest top near this whole cell allows longer steps.
    bound = max(bound, min(max(g, y - tall.x), max(CELL_NEAR, g)));
    // A ray above everything on this cell's list goes on to the cell's edge, unless
    // it comes down to their tops first.
    if (y > tall.y && dot(gMarchDir, gMarchDir) > 0.5) {
      float down = -gMarchDir.y;
      float allow = down > 1.0e-4 ? (y - tall.y) / down : 1.0e5;
      bound = max(bound, min(cellExit(p, c, gMarchDir) + BLD_REACH - 0.7, allow));
    }
    if (bound > 0.4) return bound;
  }
  vec4 cell = texelFetch(uCityCells, c, 0);
  // Buildings not on this cell's list are further than this.
  float d = cellExit(p, c, gMarchDir) + BLD_REACH;
  int n = int(cell.w);
  int start = int(cell.z);
  float y = p.y - CITY_Y;
  float best = 1.0e9;
  for (int k = ZERO; k < 16; k++) {
    if (k >= n) break;
    int i = cityIdx(start + k);
    vec4 t0 = bldTexel(i, 0);
    vec4 t1 = bldTexel(i, 1);
    vec2 l = bldLocal(p.xz, t0.xy, t0.zw);
    // Nothing of it reaches out of its footprint by more than a roof's overhang.
    float foot = max(sdBox2(l, t1.xy) - 0.6, y - t1.z * 1.14 - 4.0);
    if (foot > best) continue;
    vec4 r = hash42(t0.xy * 0.0173 + 0.5);
    float db = bldgSD(vec3(l.x, y, l.y), t1.xy, t1.z, t1.w, r);
    if (db < best) {
      best = db;
      if (!rec) continue;
      gBc = t0.xy;
      gBrot = t0.zw;
      gBhalf = t1.xy;
      gBh = t1.z;
      gBkind = t1.w;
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
vec4 lampTexel(int i) {
  return texelFetch(uCityLamps, ivec2(i & 1023, i >> 10), 0);
}

float lampsSD(vec3 p, bool rec) {
  gReal = false;
  ivec2 c = cityCell(p.xz);
  if (c.x < 0) return 1.0e3;
  float y = p.y - CITY_Y;
  // The head is 0.24 m thick; keep it at least a pixel and a half on screen.
  float grow = max(0.0, 0.75 * uMarchPixel * distance(p, uCamPos) - 0.12);
  if (rec) gLampGrow = grow;
  if (!rec) {
    // No post near: the near field says how far the nearest one is.
    float lb = max(cityNear(p.xz).a - FIELD_ERR - 2.3 - grow, y - LAMP_H - 0.5 - grow);
    if (lb > 0.4) return lb;
  }
  vec4 cell = texelFetch(uCityCells, c + ivec2(0, uCityN.y), 0);
  // Lamps not on this cell's list stand more than 20 m away.
  float d = cellExit(p, c, gMarchDir) + 17.5;
  int n = int(cell.y);
  int start = int(cell.x);
  float best = 1.0e9;
  for (int k = ZERO; k < 16; k++) {
    if (k >= n) break;
    vec4 L = lampTexel(cityIdx(start + k));
    vec2 w = p.xz - L.xy;
    if (length(w) - 2.3 - grow > best) continue;
    vec3 q = vec3(dot(w, L.zw), y, dot(w, vec2(-L.w, L.z)));
    float dl = lampOne(q, grow);
    if (dl < best) {
      best = dl;
      if (rec) gLampQ = q;
    }
  }
  gReal = best < d;
  return min(d, best);
}

// Light from the street lamps on a surface point (white light, unit strength).
float lampLight(vec3 p, vec3 n) {
  ivec2 c = cityCell(p.xz);
  if (c.x < 0) return 0.0;
  vec4 cell = texelFetch(uCityCells, c + ivec2(0, uCityN.y), 0);
  int cnt = int(cell.y);
  int start = int(cell.x);
  float sum = 0.0;
  for (int k = ZERO; k < 16; k++) {
    if (k >= cnt) break;
    vec4 L = lampTexel(cityIdx(start + k));
    vec3 b = vec3(L.x + L.z * 1.75, CITY_Y + LAMP_H - 0.1, L.y + L.w * 1.75);
    vec3 v = b - p;
    float d2 = dot(v, v);
    // Every lamp within 20 m is on the list; fade out before that, or cell edges show.
    float reach = smoothstep(400.0, 190.0, d2);
    v *= inversesqrt(d2);
    // The lamp head throws its light downwards.
    float cone = smoothstep(-0.1, 0.5, v.y);
    sum += saturate(dot(n, v) * 0.85 + 0.15) * cone * reach / (1.0 + d2 * 0.04);
  }
  return sum;
}
