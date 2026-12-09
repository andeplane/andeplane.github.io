// The whole world as one function: map(p) returns the distance from p to the nearest
// surface and what that surface is. Everything on screen comes from asking it.

const float M_GROUND = 1.0;
const float M_BUILDING = 2.0;
const float M_CAR = 3.0;
const float M_TREE = 4.0;
const float M_LAMP = 5.0;

// True while a shadow ray is being marched: thin and tiny things are left out.
bool gShadowPass = false;

// Everything that stands on the ground. The second component is the material, or 0
// when the distance is only a safe step and not a surface.
vec2 objectsMap(vec3 p, float ground, float city) {
  float d = 1.0e5;
  float m = 0.0;
  float clearance = p.y - ground;
#ifdef FEATURE_CITY
  if (city > -90.0) {
    if (p.y < CITY_TOP) {
      float b = buildingsSD(p);
      if (b < d) { d = b; m = gReal ? M_BUILDING : 0.0; }
      if (city > 0.0 && p.y < CITY_Y + 9.5) {
        float cam = distance(p, uCamPos);
        // Beyond this a car is a few pixels, and every one a ray passes costs steps.
        if (cam < (uQuality > 1 ? 1200.0 : (uQuality > 0 ? 800.0 : 500.0))) {
          float c = carsSD(p);
          if (c < d) { d = c; m = gReal ? M_CAR : 0.0; }
        }
        if (cam < 260.0 && !gShadowPass) {
          float l = lampsSD(p);
          if (l < d) { d = l; m = gReal ? M_LAMP : 0.0; }
        }
      } else if (city > 0.0) {
        d = min(d, p.y - (CITY_Y + 8.0));
      }
    } else {
      d = min(d, p.y - CITY_TOP + 2.0);
    }
  } else {
    d = min(d, (-city - 60.0) * 0.5);
  }
#endif
#ifdef FEATURE_TREES
  // Trees are only shapes near the eye; further away they are painted on the ground.
  float camDist = distance(p, uCamPos);
  if (camDist > 445.0) {
    d = min(d, camDist - 415.0);
  } else if (clearance < TREE_LAYER) {
    float t = treesSD(p, ground, city);
    if (t < d) { d = t; m = gReal ? M_TREE : 0.0; }
  } else {
    d = min(d, (clearance - TREE_TOP) * gSlopeK);
  }
#endif
  return vec2(d, m);
}

vec2 map(vec3 p) {
  float d = terrainSD(p);
  vec2 o = objectsMap(p, gGround, gCity);
  return o.x < d ? o : vec2(d, M_GROUND);
}

float gSteps = 0.0;

// Sphere tracing: step along the ray by the distance the world says is free.
// Returns the hit distance, or -1.
float marchRay(vec3 ro, vec3 rd, float tmin, float tmax, int maxSteps, out float mat) {
  float t = tmin;
  float lastD = 1.0e9;
  float lastM = 0.0;
  mat = 0.0;
  for (int i = ZERO; i < maxSteps; i++) {
    vec3 p = ro + rd * t;
    gOct = octMarch(t);
    gAmpCut = 0.3 * uMarchPixel * t;
    vec2 h = map(p);
    gSteps += 1.0;
    if (h.y > 0.5) {
      if (h.x < 0.5 * uMarchPixel * t + 0.0015) {
        mat = h.y;
        return t;
      }
      lastD = h.x / t;
      lastM = h.y;
    } else {
      lastD = 1.0e9;
    }
    t += h.x;
    if (t > tmax || (p.y > WORLD_TOP && rd.y > 0.0)) return -1.0;
  }
  // Out of steps while skimming a surface: call it a hit rather than punch a hole.
  if (lastD < 0.006) {
    mat = lastM;
    return t;
  }
  // Out of steps somewhere in the middle (along a busy street, through a forest):
  // finish with steps of at least a pixel and a half, and a hit test as coarse. It may
  // clip a far lamp post, but the mountain at the end of the street keeps its base.
  for (int i = ZERO; i < 64; i++) {
    vec3 p = ro + rd * t;
    gOct = octMarch(t);
    gAmpCut = 0.3 * uMarchPixel * t;
    vec2 h = map(p);
    gSteps += 1.0;
    // Steps of at least 2.5 % of the distance: thin things may be stepped over, but a
    // step that lands inside something big (a hill, a building) counts as a hit.
    float least = 0.025 * t + 1.5 * uMarchPixel * t;
    if (h.y > 0.5 && h.x < 1.5 * uMarchPixel * t) {
      mat = h.y;
      return t;
    }
    t += max(h.x, least);
    if (t > tmax || (p.y > WORLD_TOP && rd.y > 0.0)) return -1.0;
  }
  return -1.0;
}

float march(vec3 ro, vec3 rd, float tmin, float tmax, int maxSteps, out float mat) {
  gMarchDir = rd;
  float t = marchRay(ro, rd, tmin, tmax, maxSteps, mat);
  gMarchDir = vec3(0.0);
  return t;
}

// Soft shadow: how much of the light a point sees, from how closely the ray to the
// light grazes the world on its way.
float softShadow(vec3 ro, vec3 rd, float tmin, int maxSteps) {
  float res = 1.0;
  float t = tmin;
  gShadowPass = true;
  gAmpCut = 0.0;
  for (int i = ZERO; i < maxSteps; i++) {
    vec3 p = ro + rd * t;
    gOct = min(octFor(t * 4.0 + 60.0), 7);
    vec2 m = map(p);
    float h = m.x;
    if (m.y > 0.5) res = min(res, 14.0 * h / t);
    if (res < 0.004) break;
    t += clamp(h, 0.3 + 0.035 * t, 400.0);
    if (p.y > WORLD_TOP || t > 9000.0) break;
  }
  gShadowPass = false;
  res = saturate(res);
  return res * res * (3.0 - 2.0 * res);
}

vec3 objectNormal(vec3 p, float ground, float city, float t) {
  float e = max(0.004, 0.45 * uPixel * t);
  vec3 n = vec3(0.0);
  for (int i = ZERO; i < 4; i++) {
    vec3 k = 2.0 * vec3(float(((i + 3) >> 1) & 1), float((i >> 1) & 1), float(i & 1)) - 1.0;
    n += k * objectsMap(p + k * e, ground, city).x;
  }
  return normalize(n);
}

float objectsAO(vec3 p, vec3 n, float ground, float city) {
  float occ = 0.0;
  float sca = 1.0;
  for (int i = ZERO; i < 4; i++) {
    float h = 0.12 + 0.28 * float(i) + 0.22 * float(i * i);
    vec3 q = p + n * h;
    vec2 o = objectsMap(q, ground, city);
    float d = min(o.y > 0.5 ? o.x : 1.0e3, q.y - ground + 0.05);
    occ += (h - d) * sca;
    sca *= 0.72;
  }
  return saturate(1.0 - 0.5 * occ);
}
