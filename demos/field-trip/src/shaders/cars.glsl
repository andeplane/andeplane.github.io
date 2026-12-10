// Traffic. Every road carries a lane of cars each way, in platoons, one platoon per
// 92 m of road. A car's place is a pure function of the clock and its distance along
// the road, so nothing is simulated and nothing is stored. Cars follow the road's
// bends segment by segment.

uniform float uCarDist; // distance the traffic has moved, metres (wrapped on the CPU)

const float SLOT = 7.5;       // spacing of cars inside a platoon
const float PLAT = 92.0;      // platoon period along a road
const float LANE = 2.1;       // lane centre, metres from the road's centre line
const float CAR_TOP = 2.3;

// The nearest car at the last sample, for shading.
vec3 gCarQ;   // point in the car's frame: x forward, y up, z to the side
vec4 gCarR;   // its random numbers
vec2 gCarDir; // the way it drives on the ground

float carSD(vec3 q, float van) {
  float d;
  if (van > 0.5) {
    d = sdRoundBox(q - vec3(0.0, 1.2, 0.0), vec3(2.25, 0.82, 0.9), 0.16);
  } else {
    float body = sdRoundBox(q - vec3(0.0, 0.66, 0.0), vec3(2.18, 0.34, 0.87), 0.17);
    float cabin = sdRoundBox(q - vec3(-0.22, 1.16, 0.0), vec3(1.08, 0.3, 0.76), 0.2);
    d = smin(body, cabin, 0.2);
  }
  vec3 w = vec3(abs(q.x) - 1.34, q.y - 0.34, abs(q.z) - 0.8);
  float wheel = max(length(w.xy) - 0.34, abs(w.z) - 0.13);
  return min(d, wheel);
}

// Which of a platoon's four slots hold a car: slot k does when component k is below
// the road's occupancy. One hash per platoon keeps the searches below cheap.
vec4 platoonOcc(Seg s, float dir, float np) {
  return hash42(vec2(s.road * 0.731 + dir * 3.3, np * 1.37 + 0.5));
}
// A car's own random numbers: paint, van or car.
vec4 carRand(Seg s, float dir, float np, float k) {
  return hash42(vec2(s.road * 0.731 + dir * 3.3, np * 4.0 + k));
}
float carOccupancy(Seg s) {
  return s.hw > 6.0 ? 0.6 : 0.32;
}

// How far along a lane (in its own direction of travel f) from mm, in platoon np,
// to the near end of the next car in direction sgn (+1 or -1). Slots are visited in
// order of distance, this platoon's and then the next one's.
float nextCarGap(Seg s, float dir, float np, float mm, float sgn, float occ) {
  vec4 here = platoonOcc(s, dir, np);
  vec4 next = platoonOcc(s, dir, np + sgn);
  for (int j = ZERO; j < 8; j++) {
    float pp = j < 4 ? 0.0 : sgn;
    int k = sgn > 0.0 ? (j & 3) : 3 - (j & 3);
    float o = j < 4 ? here[k] : next[k];
    if (o > occ) continue;
    float at = pp * PLAT + (float(k) + 0.5) * SLOT;
    float gap = sgn > 0.0 ? at - 2.45 - mm : mm - at - 2.45;
    if (gap < -4.9) continue;
    return max(gap, 0.0);
  }
  return sgn > 0.0 ? 2.0 * PLAT - mm : mm + PLAT;
}

// One lane of a segment (dir +1: cars drive along it, -1: against it). Returns the
// distance to its nearest car, or a safe step when no car is close. While a ray is
// being marched, the step is how far the ray itself can go before it could meet one
// of this lane's cars: a ray skimming a street would otherwise edge past every car
// in steps no longer than its sideways gap.
float laneCars(Seg s, vec2 uv, float y, float dir, bool rec, inout float best) {
  float lat = uv.y + dir * LANE;
  float f = dir * (s.arc + uv.x) - uCarDist;
  float np = floor(f / PLAT);
  float mm = f - np * PLAT;
  float occ = carOccupancy(s);
  vec4 o = platoonOcc(s, dir, np);
  // The nearest car of this platoon: the slot under the point, else the nearest held.
  float near = 1.0e3;
  float kc = 0.0;
  for (int k = ZERO; k < 4; k++) {
    float at = (float(k) + 0.5) * SLOT;
    if (o[k] <= occ && abs(mm - at) < near) { near = abs(mm - at); kc = float(k); }
  }
  float fc = np * PLAT + (kc + 0.5) * SLOT;
  float bound = max(max(abs(lat) - 0.95, near - 2.45), y - CAR_TOP);
  // A car near a joint between two segments is drawn by the one its centre is on, or
  // where the road bends both would draw it, each turned its own way: a car split in two.
  float uc = dir * (fc + uCarDist) - s.arc;
  if (bound < 0.4 && (uc < 0.0 || uc >= s.len)) {
    // The neighbour draws it. This lane's next car is at least a slot further on.
    float other = min(SLOT - near, min(mm + PLAT - 4.0 * SLOT, PLAT - mm));
    return max(max(abs(lat) - 0.95, other - 2.45), y - CAR_TOP);
  }
  if (bound < 0.4) {
    vec4 rc = carRand(s, dir, np, kc);
    float xl = f - fc;
    vec3 q = vec3(xl, y, lat * dir);
    float dc = carSD(q, step(0.82, rc.y));
    if (dc < best) {
      best = dc;
      if (rec) {
        gCarQ = q;
        gCarR = rc;
        gCarDir = s.d * dir;
      }
    }
    return 1.0e3;
  }
  // The other platoons' cars: at least half a platoon gap away, or as near as found.
  bound = max(bound, min(near, min(mm + PLAT - 4.0 * SLOT, PLAT - mm)) - 2.45);
  bound = max(bound, max(abs(lat) - 0.95, y - CAR_TOP));
  if (dot(gMarchDir, gMarchDir) < 0.5) return bound;
  // The ray in the lane's terms: rates of f, of the sideways offset, and of height.
  vec3 r = vec3(dir * dot(gMarchDir.xz, s.d), dot(gMarchDir.xz, vec2(-s.d.y, s.d.x)), gMarchDir.y);
  // When it is inside the band where the lane's cars are (beside them in |lat| < 0.95
  // and below their roofs), from tIn to tOut.
  float latIn = abs(lat) < 0.95 ? 0.0 : (r.y * lat < 0.0 ? (abs(lat) - 0.95) / max(abs(r.y), 1.0e-6) : 1.0e5);
  float latOut = abs(r.y) < 1.0e-6 ? 1.0e5 : (0.95 * sign(r.y) - lat) / r.y;
  float yIn = y < CAR_TOP ? 0.0 : (r.z < 0.0 ? (y - CAR_TOP) / -r.z : 1.0e5);
  float yOut = r.z > 0.0 ? (CAR_TOP - y) / r.z : 1.0e5;
  float tIn = max(latIn, yIn);
  float tOut = min(latOut, yOut);
  if (tIn >= tOut) return max(bound, 1.0e3);
  if (tIn > 0.0) return max(bound, tIn);
  // In the band now: on to the next car the ray is heading for, or out of the band.
  if (abs(r.x) < 1.0e-4) return max(bound, tOut);
  float gap = nextCarGap(s, dir, np, mm, sign(r.x), occ);
  return max(bound, min(gap / abs(r.x), tOut));
}

// rec: leave the nearest car's details in the globals, for shading. A constant
// wherever it is called: writing globals inside the march loop is expensive.
float carsSD(vec3 p, bool rec) {
  gReal = false;
  float y = p.y - CITY_Y;
  // Above the roofs of the traffic: nothing to look up, only how far down it is.
  if (y > CAR_TOP + 0.3) {
    if (dot(gMarchDir, gMarchDir) < 0.5) return y - CAR_TOP;
    return gMarchDir.y < -1.0e-4 ? (y - CAR_TOP) / -gMarchDir.y : 1.0e3;
  }
  // Off the carriageways, by the near field: no car is nearer than this.
  float e = cityNear(p.xz).r - FIELD_ERR;
  if (!rec && e > 1.6) return length(vec2(e + 1.35, max(y - CAR_TOP, 0.0)));
  // Only the roads whose carriageway this point is on can have a car near it.
  carQuery(p.xz);
  // Above the roofs: whatever the lanes hold, it is at least this far below.
  float d = length(vec2(max(gCarClear, 0.0), max(y - CAR_TOP, 0.0)));
  float best = 1.0e9;
  bool ray = dot(gMarchDir, gMarchDir) > 0.5;
  for (int k = ZERO; k < 6; k++) {
    if (k >= gCarSegN) break;
    Seg s = citySeg(gCarSegs[k]);
    vec2 uv = segUV(s, p.xz);
    // Cars belong to the road, placed by distance along it; each segment draws them
    // in its own frame along its length and a car's length beyond. Past that the
    // next segment of the road, which this point is beside, takes over.
    if (uv.x < -2.6 || uv.x > s.len + 2.6) continue;
    // The lane on this side of the centre line in full; the far lane only as a band
    // the cars stay in, unless the point is close to it.
    float side = uv.y < 0.0 ? 1.0 : -1.0;
    d = min(d, laneCars(s, uv, y, side, rec, best));
    float far = uv.y - side * LANE;
    if (abs(far) < 1.6) {
      d = min(d, laneCars(s, uv, y, -side, rec, best));
    } else {
      float b = max(abs(far) - 0.95, y - CAR_TOP);
      if (ray) {
        float rl = dot(gMarchDir.xz, vec2(-s.d.y, s.d.x));
        b = max(b, rl * far < 0.0 ? (abs(far) - 0.95) / max(abs(rl), 1.0e-6) : 1.0e3);
      }
      d = min(d, b);
    }
  }
  gReal = best < d;
  return min(d, best);
}

// Headlights on the road surface: light from the cars behind this point in its lane.
float headlightPool(vec3 p) {
  if (cityCell(p.xz).x < 0) return 0.0;
  // Only roads whose cars may be near (their carriageway within 1.6 m).
  carQuery(p.xz);
  float sum = 0.0;
  for (int k = ZERO; k < 6; k++) {
    if (k >= gCarSegN) break;
    Seg s = citySeg(gCarSegs[k]);
    vec2 uv = segUV(s, p.xz);
    // Each point belongs to the one segment it lies beside.
    if (abs(uv.y) > 6.5 || uv.x < 0.0 || uv.x >= s.len) continue;
    float dir = uv.y < 0.0 ? 1.0 : -1.0;
    float lat = uv.y + dir * LANE;
    float f = dir * (s.arc + uv.x) - uCarDist;
    // Look at the slot under the point and the two behind it.
    for (int b = ZERO; b < 3; b++) {
      float fb = f - float(b) * SLOT;
      float np = floor(fb / PLAT);
      float mm = fb - np * PLAT;
      float slot = floor(mm / SLOT);
      if (slot > 3.5) continue;
      if (platoonOcc(s, dir, np)[int(slot)] > carOccupancy(s)) continue;
      float ahead = mm - (slot + 0.5) * SLOT + float(b) * SLOT - 2.3;
      if (ahead < 0.0) continue;
      float spread = 0.7 + 0.22 * ahead;
      sum += smoothstep(0.0, 1.2, ahead) * exp(-ahead / 6.5) * exp(-lat * lat / (spread * spread));
    }
  }
  return sum;
}
