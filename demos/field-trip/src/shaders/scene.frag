// The picture: one ray per pixel, marched through the world.
layout(location = 0) out vec4 outColor;
// Second output: which way the surface in this pixel is moving (r: x, g: z; 0.5 is still).
layout(location = 1) out vec4 outAux;

// Distance to what the pixel shows, for the pass that builds the picture over several
// frames. Anything past 60 km counts as sky.
float gDepth = 1.0e5;

vec3 render(vec3 ro, vec3 rd) {
  const float FAR = 34000.0;
  // The sea and the lake are one plane at height 0; find it exactly.
  float tW = rd.y < -1.0e-5 && ro.y > 0.0 ? ro.y / -rd.y : -1.0;
  float tmax = FAR;
  if (tW > 0.0) tmax = min(FAR, tW + 30.0 + 0.01 * tW);
  float tmin = 0.05;
  if (ro.y > WORLD_TOP) {
    if (rd.y >= 0.0) return skyFull(ro, rd);
    tmin = (ro.y - WORLD_TOP) / -rd.y;
  }
  float mat;
  int steps = uQuality > 1 ? 220 : (uQuality > 0 ? 160 : 110);
  float t = march(ro, rd, tmin, tmax, steps, true, mat);
  gDepth = t > 0.0 ? t : (tW > 0.0 && tW < FAR ? tW : 1.0e5);
  if (uDebug == 1) {
    float s = gSteps / float(steps);
    return mix(mix(vec3(0.02, 0.03, 0.12), vec3(0.1, 0.7, 0.9), saturate(s * 3.0)), vec3(1.0, 0.85, 0.3), saturate(s * 1.5 - 0.5)) + vec3(1.0, 0.0, 0.0) * step(0.98, s);
  }
  if (uDebug == 4) return 4.0 * vec3(step(40.0, gSteps), step(90.0, gSteps), step(150.0, gSteps));
  if (uDebug == 3) {
    float dd = t > 0.0 ? t : (tW > 0.0 ? tW : FAR);
    return vec3(1.0 - exp(-dd / 600.0)) * vec3(0.9, 0.95, 1.0);
  }
  bool hit = t > 0.0;
  bool water = tW > 0.0 && tW < FAR && (!hit || t > tW);
  vec3 col = vec3(0.0);
  if (hit && (!water || t - tW < 26.0)) col = shade(ro, rd, t, mat, false);
  else if (hit) col = vec3(-1.0);
  if (uDebug == 2) return hit ? col : vec3(0.0);
  if (water) {
    col = shadeWater(ro, rd, tW, hit ? col : vec3(-1.0), hit ? t - tW : 1.0e3);
    t = tW;
    gDepth = tW;
    gMotion = vec2(0.0);
    hit = true;
  }
  if (!hit) return skyFull(ro, rd);
  return applyFog(col, ro, rd, t);
}

void main() {
  // The ray goes through a point shifted by a fraction of a pixel, different every frame.
  vec2 uv = (2.0 * (gl_FragCoord.xy + uJitter) - uRes) / uRes.y;
  vec3 rd = normalize(uCam * vec3(uv * uTanFov, 1.0));
  vec3 col = render(uCamPos, rd);
#ifdef LDR
  col = col * uExposure;
  col = (col * (2.51 * col + 0.03)) / (col * (2.43 * col + 0.59) + 0.14);
  col = pow(clamp(col, 0.0, 1.0), vec3(1.0 / 2.2));
#endif
  outColor = vec4(max(col, 0.0), gDepth);
  outAux = vec4(gMotion * 0.5 + 0.5, dot(gMotion, gMotion) > 0.25 ? 1.0 : 0.0, 1.0);
}
