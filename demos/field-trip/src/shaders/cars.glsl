// Traffic. Every street carries two lanes of cars in platoons, one platoon per block
// length. A car's position is a pure function of the clock, so nothing is simulated
// and nothing is stored. Platoons on crossing streets are half a block out of phase,
// which is exactly a "green wave": they take turns at every junction and never meet.

uniform float uCarDist; // distance the traffic has moved, metres (wrapped on the CPU)

const float SLOT = 7.5;       // spacing of cars inside a platoon
const float LANE = 2.1;       // lane centre, metres from the street's centre line
const float CAR_TOP = 2.3;

// The nearest car at the last sample, for shading.
vec3 gCarQ;   // point in the car's frame: x forward, y up, z to the side
vec4 gCarR;   // its random numbers
vec2 gCarDir; // the way it drives, along x or z
bool gCarReal;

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

// Does the slot hold a car? Returns its random numbers; r.x < 0 means empty.
vec4 carSlot(float road, bool alongZ, float dir, float n, float k, out vec2 centre) {
  vec4 r = hash42(vec2(road * 0.731 + (alongZ ? 31.7 : 0.0) + dir * 3.3, n * 4.0 + k));
  float along = (n * BLK + (k + 0.5) * SLOT + uCarDist + (alongZ ? 0.5 * BLK : 0.0)) * dir;
  float across = road + dir * LANE * (alongZ ? 1.0 : -1.0);
  centre = alongZ ? vec2(across, along) : vec2(along, across);
  if (r.x > 0.6 || cityField(centre) < 14.0) r.x = -1.0;
  return r;
}

// Cars on the street that runs along x (alongZ false) or z (true) nearest to p.
float laneCars(vec3 p, bool alongZ) {
  vec2 h = alongZ ? p.zx : p.xz;
  float road = (floor(h.y / BLK) + 0.5) * BLK;
  float off = h.y - road;
  float y = p.y - CITY_Y;
  gCarReal = false;
  if (abs(off) > 5.6) return length(vec2(abs(off) - 3.2, max(y - CAR_TOP, 0.0)));
  // Above the roofs: whatever the lanes hold, it is at least this far below. Without
  // this, a ray along a street at eye height crawls past every car in 1 m steps and
  // runs out of steps long before the end of the street.
  float above = y - CAR_TOP;
  float sgn = off > 0.0 ? 1.0 : -1.0;
  // Keep right: the lane on each side of the centre line has its own direction.
  float dir = sgn * (alongZ ? 1.0 : -1.0);
  float f = h.x * dir - uCarDist - (alongZ ? 0.5 * BLK : 0.0);
  float n = floor(f / BLK);
  float mm = f - n * BLK;
  float k = floor(mm / SLOT);
  // The other lane's cars keep to their side.
  float d = abs(off) + 1.1;
  if (k > 3.5) return max(above, min(d, min(mm - 4.0 * SLOT, BLK - mm) + 1.3));
  float xl = mm - (k + 0.5) * SLOT;
  d = max(above, min(d, 5.1 - abs(xl)));
  vec2 centre;
  vec4 r = carSlot(road, alongZ, dir, n, k, centre);
  if (r.x < 0.0) return d;
  vec3 q = vec3(xl, y, (off - sgn * LANE) * dir * (alongZ ? 1.0 : -1.0));
  float dc = carSD(q, step(0.82, r.y));
  if (dc < d) {
    d = dc;
    gCarQ = q;
    gCarR = r;
    gCarDir = alongZ ? vec2(0.0, dir) : vec2(dir, 0.0);
    gCarReal = true;
  }
  return d;
}

float carsSD(vec3 p) {
  vec3 q0 = gCarQ;
  vec4 r0 = gCarR;
  vec2 d0 = gCarDir;
  float dx = laneCars(p, false);
  vec3 qx = gCarQ;
  vec4 rx = gCarR;
  vec2 dirX = gCarDir;
  bool realX = gCarReal;
  gCarQ = q0;
  gCarR = r0;
  gCarDir = d0;
  float dz = laneCars(p, true);
  gReal = gCarReal;
  if (dx < dz) {
    gCarQ = qx;
    gCarR = rx;
    gCarDir = dirX;
    gReal = realX;
  }
  return min(dx, dz);
}

// Headlights on the road surface: light from the car behind this point in its lane.
float headlightPool(vec3 p) {
  float sum = 0.0;
  for (int o = ZERO; o < 2; o++) {
    bool alongZ = o == 1;
    vec2 h = alongZ ? p.zx : p.xz;
    float road = (floor(h.y / BLK) + 0.5) * BLK;
    float off = h.y - road;
    if (abs(off) > 6.5) continue;
    float sgn = off > 0.0 ? 1.0 : -1.0;
    float dir = sgn * (alongZ ? 1.0 : -1.0);
    float f = h.x * dir - uCarDist - (alongZ ? 0.5 * BLK : 0.0);
    float lat = off - sgn * LANE;
    // Look at the slot under the point and the two behind it.
    for (int b = ZERO; b < 3; b++) {
      float fb = f - float(b) * SLOT;
      float n = floor(fb / BLK);
      float mm = fb - n * BLK;
      float k = floor(mm / SLOT);
      if (k > 3.5) continue;
      vec2 centre;
      vec4 r = carSlot(road, alongZ, dir, n, k, centre);
      if (r.x < 0.0) continue;
      float ahead = mm - (k + 0.5) * SLOT + float(b) * SLOT - 2.3;
      if (ahead < 0.0) continue;
      float spread = 0.7 + 0.22 * ahead;
      sum += smoothstep(0.0, 1.2, ahead) * exp(-ahead / 6.5) * exp(-lat * lat / (spread * spread));
    }
  }
  return sum;
}
