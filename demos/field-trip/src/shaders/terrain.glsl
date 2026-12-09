// The land. One height function for the whole world: a mainland with a south-facing
// coast, a flat shelf for the city, rolling country behind it, a lake, and a mountain
// range further inland. Heights in metres, sea level at 0.

const float CITY_Y = 5.0;     // street level in the city
const float BLK = 92.0;       // city block period (street centre to street centre)
const float TSCALE = 1700.0;  // wavelength of the largest terrain octave
const float TOFF = 0.6;
const float WORLD_TOP = 1500.0;
const vec2 LAKE = vec2(1750.0, 1650.0);
const vec2 ISLE_A = vec2(-2300.0, -1750.0);
const vec2 ISLE_B = vec2(1500.0, -1250.0);

// State left behind by the last terrain sample, for the things that stand on it.
float gCity;    // > 0 inside the flat city shelf
float gGround;  // ground height under the sample
float gClear;   // sample height above the ground
float gSlopeK;  // how far a ray may safely step, as a fraction of gClear
bool gExact;    // false when the sample stopped early with only an upper bound
int gOct = 9;   // octaves the next terrain sample should use

// x: the city's rough disc, y: the waterfront line. Both > 0 inside the city.
vec2 cityFields(vec2 p) {
  float wob = 120.0 * wave(p / 210.0 + vec2(1.7, 0.3)) + 50.0 * wave(p.yx / 95.0);
  return vec2(860.0 + wob - length(p * vec2(0.74, 1.0)), p.y + 402.0);
}
float cityField(vec2 p) {
  vec2 f = cityFields(p);
  return min(f.x, f.y);
}

// Roughly "metres inland": positive on land, negative at sea. The coast is pinned
// near the city and wanders freely further away. Two small islands sit offshore.
float coastField(vec2 p) {
  float pin = smoothstep(500.0, 2800.0, length(p));
  float n = 1000.0 * wave(p / 1500.0 + vec2(3.1, 8.2)) + 300.0 * wave(M2 * p / 430.0 + vec2(-5.7, 1.3));
  float cd = p.y + 330.0 + n * pin;
  float wob = 110.0 * wave(p / 150.0 + 2.0);
  float a = 560.0 - length((p - ISLE_A) * vec2(0.8, 1.0)) + wob;
  float b = 260.0 - length(p - ISLE_B) + wob * 0.5;
  return max(cd, max(a, b));
}

// The large shapes: a base height and how tall the noise on top of it may grow.
void macroAt(vec2 p, out float base, out float amp) {
  float cd = coastField(p);
  if (cd > 0.0) {
    float mnt = smoothstep(1500.0, 4300.0, cd);
    base = 4.0 * saturate(cd / 200.0) + 22.0 * smoothstep(200.0, 2200.0, cd) + 320.0 * pow(mnt, 1.3);
    amp = 18.0 + 40.0 * smoothstep(300.0, 1700.0, cd) + 780.0 * mnt;
    // The lake: a bowl at the foot of the mountains.
    float lk = length(p - LAKE) + 110.0 * wave(p / 170.0 + 4.0);
    float lake = smoothstep(560.0, 250.0, lk);
    base = mix(base, -11.0, lake);
    amp = mix(amp, 5.0, lake);
    // The larger island gets a hill of its own.
    float isle = smoothstep(150.0, 520.0, 560.0 - length((p - ISLE_A) * vec2(0.8, 1.0)));
    base += 70.0 * isle;
    amp += 60.0 * isle;
  } else {
    base = -70.0 * (1.0 - exp(cd / 350.0));
    amp = 18.0 * exp(cd / 500.0);
  }
}

// Pavements stand a kerb above the roadway.
float kerbAt(vec2 p, float cf) {
  vec2 q = abs(p - BLK * floor(p / BLK + 0.5));
  float m = max(q.x, q.y);
  return 0.16 * (1.0 - smoothstep(38.88, 39.0, m)) * smoothstep(0.0, 6.0, cf);
}

// Ground height at p. Octaves are added from large to small; every one can only
// raise the ground, so a sample far above it (y) can stop early and return an upper
// bound. This is the "Elevated" recipe: each octave is damped where the slopes
// gathered so far are steep, which carves ridges and valleys that look eroded.
// While a ray is marched: the height below which further octaves cannot be seen.
float gAmpCut = 0.0;

float terrainCore(vec2 p, float y, int oct) {
  vec2 cf = cityFields(p);
  float city = min(cf.x, cf.y);
  gCity = city;
  gExact = true;
  if (city > 0.0) {
    gSlopeK = 0.6;
    return CITY_Y + kerbAt(p, city);
  }
  float base, amp;
  macroAt(p, base, amp);
  gSlopeK = mix(0.72, 0.42, smoothstep(40.0, 300.0, amp));
  float a = 0.0;
  float b = 1.0;
  vec2 d = vec2(0.0);
  vec2 q = p / TSCALE;
  float h = base - amp * TOFF;
  for (int i = ZERO; i < oct; i++) {
    vec3 n = noised(q);
    d += n.yz;
    a += b * n.x / (1.0 + dot(d, d));
    b *= 0.5;
    q = M2 * q * 2.0;
    h = base + amp * (a - TOFF);
    float rem = amp * b * 2.0;
    // What is left to add is smaller than a pixel at this distance: stop here.
    if (rem < gAmpCut) {
      h += rem;
      break;
    }
    if (y - h > 3.0 * rem + 18.0 && i < oct - 1) {
      h += rem;
      gExact = false;
      break;
    }
  }
  float blend = min(smoothstep(-170.0, 0.0, cf.x), smoothstep(-12.0, 0.0, cf.y));
  return mix(h, CITY_Y, blend);
}

float terrainH(vec2 p, int oct) {
  return terrainCore(p, -1.0e5, oct);
}

// The direction of the ray being marched, or zero when map() is asked about a point
// for any other reason (normals, shadows, collisions).
vec3 gMarchDir = vec3(0.0);

// Conservative distance from p to the ground.
float terrainSD(vec3 p) {
  float h = terrainCore(p.xz, p.y, gOct);
  gGround = h;
  gClear = p.y - h;
  if (gCity > 0.0) {
    float flatD = p.y - (CITY_Y + 0.16);
    float dFlat = max(flatD, gClear * 0.6);
    // Town is flat: nothing of the ground stands above the kerbs. A ray being marched
    // can go straight to that height, instead of creeping along a street at eye height
    // in steps no longer than its height above the road.
    if (dot(gMarchDir, gMarchDir) > 0.5) {
      float down = max(-gMarchDir.y, 1.0e-5);
      if (flatD > 0.05) {
        dFlat = max(dFlat, gMarchDir.y < -1.0e-4 ? flatD / down : 1.0e5);
      } else {
        // Below kerb height, over the roadway: straight on to the road, or to the
        // nearest kerb line, whichever comes first.
        vec2 q = abs(p.xz - BLK * floor(p.xz / BLK + 0.5));
        float kerbLine = abs(max(q.x, q.y) - 38.94) - 0.08;
        float road = p.y - CITY_Y;
        if (road > 0.02 && kerbLine > 0.0) dFlat = max(dFlat, min(road / down, kerbLine));
      }
    }
    return min(dFlat, max(gCity * 0.5, gClear * 0.45));
  }
  return gClear * gSlopeK;
}

// How many octaves are worth computing at distance t: stop when an octave's
// wavelength shrinks to a couple of pixels.
int octFor(float t) {
  return int(clamp(log2(TSCALE / (2.5 * uPixel * t + 1.0e-4)), 4.0, 11.0));
}

// The same for a ray being marched, which only needs the shape, not the fine relief.
int octMarch(float t) {
  return int(clamp(log2(TSCALE / (2.5 * uMarchPixel * t + 1.0e-4)), 4.0, 11.0));
}

vec3 terrainNormal(vec2 p, float t) {
  float e = max(0.03, 0.7 * uPixel * t);
  int oct = min(octFor(t) + 2, 12);
  float hx = terrainH(p + vec2(e, 0.0), oct) - terrainH(p - vec2(e, 0.0), oct);
  float hz = terrainH(p + vec2(0.0, e), oct) - terrainH(p - vec2(0.0, e), oct);
  return normalize(vec3(-hx, 2.0 * e, -hz));
}
