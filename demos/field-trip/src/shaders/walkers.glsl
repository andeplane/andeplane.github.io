// People on the pavements. Like the traffic, nobody is simulated: each pavement has two
// walking lines, one each way, with a slot every 13 m that may hold a person, and the
// whole line moves along at walking pace. A walker's stride comes from the clock.

uniform float uWalkDist; // metres walked since the start (wrapped on the CPU)

const float WALK_TOP = 1.95;   // nobody is taller than this
const float STRIDE = 13.0;     // spacing of the slots along a walking line
const float WALK_IN = 1.15;    // the two walking lines, metres out from the kerb
const float WALK_OUT = 2.85;

// The nearest person at the last sample, for shading.
vec3 gWalkQ;   // in their frame (scaled to a standard height): x forward, y up, z left
vec4 gWalkR;   // their random numbers
vec2 gWalkDir; // which way they walk

float personSD(vec3 q, float phase) {
  float sw = sin(phase);
  // Legs from the hips, swinging; a little knee bend on the way forward.
  vec3 kneeL = vec3(0.16 * sw + 0.03, 0.48, 0.095);
  vec3 kneeR = vec3(-0.16 * sw + 0.03, 0.48, -0.095);
  float legs = min(min(sdCapsule(q, vec3(0.0, 0.9, 0.095), kneeL, 0.085), sdCapsule(q, kneeL, vec3(0.3 * sw, 0.08, 0.095), 0.065)),
                   min(sdCapsule(q, vec3(0.0, 0.9, -0.095), kneeR, 0.085), sdCapsule(q, kneeR, vec3(-0.3 * sw, 0.08, -0.095), 0.065)));
  // Hips, chest and shoulders, narrowing to the waist.
  float body = smin(sdRoundBox(q - vec3(0.0, 0.96, 0.0), vec3(0.06, 0.07, 0.12), 0.06),
                    sdRoundBox(q - vec3(0.0, 1.27, 0.0), vec3(0.06, 0.15, 0.13), 0.07), 0.08);
  float head = sdEllipsoid(q - vec3(0.015, 1.62, 0.0), vec3(0.1, 0.12, 0.09));
  head = min(head, sdCapsule(q, vec3(0.0, 1.42, 0.0), vec3(0.01, 1.52, 0.0), 0.05));
  // Arms swing against the legs.
  float arms = min(sdCapsule(q, vec3(0.0, 1.38, 0.19), vec3(-0.17 * sw, 0.88, 0.21), 0.045),
                   sdCapsule(q, vec3(0.0, 1.38, -0.19), vec3(0.17 * sw, 0.88, -0.21), 0.045));
  return min(min(legs, body), min(head, arms));
}

// How busy the pavements are: most in the middle of town, fewest in the suburbs.
float walkOccupancy(Seg s) {
  return (s.hw > 6.0 ? 0.36 : 0.2) * (0.3 + 0.7 * smoothstep(950.0, 250.0, length(s.a)));
}

// One walking line of one pavement. off: its distance from the centre line (signed,
// + on the segment's left); dir: +1 walking along the segment, -1 against it.
float walkLine(Seg s, vec2 uv, float y, float off, float dir, bool rec, inout float best) {
  float lat = uv.y - off;
  float f = dir * (s.arc + uv.x) - uWalkDist;
  float slot = floor(f / STRIDE);
  float occ = walkOccupancy(s);
  // The nearest person among this slot and its neighbours, each a little off-centre.
  float near = 1.0e3;
  float fc = 0.0;
  vec4 rc = vec4(0.0);
  for (int k = ZERO; k < 3; k++) {
    float sl = slot + float(k - 1);
    vec4 r = hash42(vec2(s.road * 1.913 + off * 0.37 + dir * 0.11, sl * 0.731 + 2.3));
    if (r.x > occ) continue;
    float c = (sl + 0.5) * STRIDE + (r.y - 0.5) * 6.0;
    if (abs(f - c) < near) { near = abs(f - c); fc = c; rc = r; }
  }
  float bound = max(max(abs(lat) - 0.4, near - 0.5), y - WALK_TOP);
  if (bound < 0.3) {
    // Heights from 1.55 m to 1.95 m; the figure is drawn for 1.75 m and scaled.
    float k = 0.89 + 0.22 * rc.z;
    vec3 q = vec3(f - fc, y, lat * dir) / k;
    float phase = (uWalkDist + rc.w * 7.0) * 4.2 / k;
    float dp = personSD(q, phase) * k;
    if (dp < best) {
      best = dp;
      if (rec) {
        gWalkQ = q;
        gWalkR = rc;
        gWalkDir = s.d * dir;
      }
    }
    return 1.0e3;
  }
  if (dot(gMarchDir, gMarchDir) < 0.5) return bound;
  // A ray: on until it reaches the line's band, or past the nearest person along it.
  float rl = dot(gMarchDir.xz, vec2(-s.d.y, s.d.x));
  float ra = abs(dot(gMarchDir.xz, s.d));
  if (abs(lat) > 0.4) return max(bound, rl * lat < 0.0 ? (abs(lat) - 0.4) / max(abs(rl), 1.0e-6) : 1.0e3);
  float leave = abs(rl) < 1.0e-6 ? 1.0e3 : (0.4 * sign(rl) - lat) / rl;
  return max(bound, min((near - 0.5) / max(ra, 1.0e-4), leave));
}

float walkersSD(vec3 p, bool rec) {
  gReal = false;
  float y = p.y - CITY_Y - KERB;
  if (y > WALK_TOP + 0.3) {
    if (dot(gMarchDir, gMarchDir) < 0.5) return y - WALK_TOP;
    return gMarchDir.y < -1.0e-4 ? (y - WALK_TOP) / -gMarchDir.y : 1.0e3;
  }
  if (!rec) {
    // Well inside a carriageway or away from the pavements, by the near field.
    float e = cityNear(p.xz).r;
    float clear = e + FIELD_ERR < -0.4 ? -(e + FIELD_ERR) + 0.75 : (e - FIELD_ERR > 3.65 ? e - FIELD_ERR - 3.25 : -1.0);
    if (clear > 0.0) return length(vec2(clear, max(y - WALK_TOP, 0.0)));
  }
  roadQuery(p.xz);
  float d = length(vec2(max(gWalkClear, 0.0), max(y - WALK_TOP, 0.0)));
  float best = 1.0e9;
  for (int j = ZERO; j < 8; j++) {
    int k = j >> 1;
    if (k >= gWalkSegN) break;
    Seg s = citySeg(gWalkSegs[k]);
    vec2 uv = segUV(s, p.xz);
    if (uv.x < -0.6 || uv.x > s.len + 0.6) continue;
    // The pavement on this side: the inner line walks with the traffic beside it.
    float side = uv.y > 0.0 ? 1.0 : -1.0;
    bool inner = (j & 1) == 0;
    float off = side * (s.hw + (inner ? WALK_IN : WALK_OUT));
    float dir = (inner ? -side : side);
    d = min(d, walkLine(s, uv, y, off, dir, rec, best));
  }
  gReal = best < d;
  return min(d, best);
}
