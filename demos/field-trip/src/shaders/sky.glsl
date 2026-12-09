// What is above: stars, moon, sun disc and a cloud deck, on top of the scattered
// skylight from the sky texture.

uniform float uSkyTurn;   // slow rotation of the star field, radians
uniform float uCloudCover; // 0 clear .. 1 overcast

const float CLOUD_Y = 2700.0;
const float MOON_R = 0.024;
const float SUN_R = 0.0075;

vec3 stars(vec3 rd) {
  // Turn the sky around a tilted polar axis.
  float c = cos(uSkyTurn);
  float s = sin(uSkyTurn);
  vec3 ax = normalize(vec3(0.0, 0.78, 0.62));
  vec3 d = rd * c + cross(ax, rd) * s + ax * dot(ax, rd) * (1.0 - c);
  vec3 col = vec3(0.0);
  float scale = 110.0;
  for (int k = 0; k < 2; k++) {
    vec3 g = d * scale;
    vec3 id = floor(g);
    vec3 f = fract(g);
    float h = hash13(id + float(k) * 17.0);
    if (h > 0.93) {
      vec3 pos = 0.2 + 0.6 * vec3(hash13(id + 1.3), hash13(id + 7.1), hash13(id + 13.7));
      float r = max(0.045 + 0.06 * hash13(id + 5.5), uPixel * scale * 0.62);
      float b = smoothstep(r, 0.0, length(f - pos));
      float mag = pow(hash13(id + 3.3), 4.0) * 1.6 + 0.12;
      float twinkle = 0.75 + 0.25 * sin(uTime * (2.0 + 5.0 * h) + h * 90.0);
      vec3 tint = mix(vec3(1.0, 0.82, 0.62), vec3(0.7, 0.82, 1.0), hash13(id + 9.9));
      col += tint * (b * mag * twinkle) * sq(min(0.05 / r, 1.0)) * 2.6;
    }
    scale *= 1.9;
  }
  // A faint band of unresolved stars.
  float band = exp(-sq(dot(d, normalize(vec3(0.35, 0.2, -0.9))) * 3.5));
  col += vec3(0.5, 0.56, 0.75) * band * (0.012 + 0.03 * fbm(d.xz * 6.0 + d.y * 3.0, 4));
  return col;
}

// rgb: light from the moon's disc, a: how much of the sky behind it is covered.
vec4 moonDisc(vec3 rd) {
  float c = dot(rd, uMoonDir);
  if (c < cos(MOON_R * 1.1)) return vec4(0.0);
  vec3 ax = normalize(cross(uMoonDir, vec3(0.0, 1.0, 0.0)));
  vec3 ay = cross(ax, uMoonDir);
  vec2 q = vec2(dot(rd, ax), dot(rd, ay)) / sin(MOON_R);
  float r2 = dot(q, q);
  float edge = 1.0 - smoothstep(1.0 - 3.0 * uPixel / MOON_R, 1.0, sqrt(r2));
  if (edge <= 0.0) return vec4(0.0);
  vec3 n = q.x * ax + q.y * ay - sqrt(max(1.0 - r2, 0.0)) * uMoonDir;
  float lit = smoothstep(-0.05, 0.25, dot(n, uSunDir));
  // Seas and craters.
  float seas = smoothstep(0.42, 0.62, fbm(q * 1.7 + 4.2, 4));
  float craters = 0.0;
  vec2 g = q * 4.0;
  vec2 id = floor(g);
  for (int j = -1; j <= 1; j++)
    for (int i = -1; i <= 1; i++) {
      vec2 cell = id + vec2(float(i), float(j));
      vec2 cp = cell + hash22(cell);
      float cr = 0.12 + 0.3 * hash12(cell + 3.7);
      float dd = length(g - cp) / cr;
      craters += smoothstep(1.0, 0.8, dd) * (smoothstep(0.5, 0.95, dd) - 0.45) * 0.35;
    }
  float albedo = mix(0.95, 0.5, seas) + craters;
  float limb = 0.75 + 0.25 * sqrt(max(1.0 - r2, 0.0));
  vec3 col = vec3(1.0, 0.97, 0.9) * albedo * limb * (lit + 0.012);
  return vec4(col, edge);
}

// A flat cloud deck. rgb is premultiplied, a is coverage.
vec4 clouds(vec3 ro, vec3 rd) {
  if (rd.y < 0.012 || uCloudCover <= 0.0) return vec4(0.0);
  float t = (CLOUD_Y - ro.y) / rd.y;
  vec2 pos = ro.xz + rd.xz * t;
  vec2 uv = pos / 4200.0 + vec2(0.006, 0.0025) * uTime;
  float base = fbm(uv, 5);
  float lo = 0.62 - 0.32 * uCloudCover;
  float dens = smoothstep(lo, lo + 0.26, base + 0.12 * vnoise(uv * 0.35));
  if (dens <= 0.001) return vec4(0.0);
  // Thickness seen from the light: sample the deck a little way towards it.
  vec3 l = uKeyDir;
  vec2 toward = l.xz / max(l.y, 0.15) * 0.035;
  float d2 = smoothstep(lo, lo + 0.26, fbm(uv + toward, 4));
  float shade = exp(-2.2 * d2);
  float mu = dot(rd, uSunDir);
  float forward = 0.35 + 1.6 * pow(saturate(mu * 0.5 + 0.5), 12.0);
  vec3 sunLit = uSunCol * (0.25 + 0.75 * shade) * forward * 0.55;
  vec3 moonLit = uMoonCol * (0.3 + 0.7 * shade) * 0.6;
  vec3 ambient = skyLookup(vec3(0.0, 1.0, 0.0)) * 1.3 + skyLookup(normalize(vec3(rd.x, 0.15, rd.z))) * 0.5;
  vec3 col = sunLit + moonLit + ambient * (0.55 + 0.45 * (1.0 - dens));
  // Far clouds sink into the haze at the horizon.
  float farK = exp(-t / 38000.0);
  col = mix(skyLookup(rd), col, farK);
  float alpha = dens * smoothstep(0.012, 0.07, rd.y);
  return vec4(col * alpha, alpha);
}

// How much the cloud deck dims the key light at a point on the ground.
float cloudShadow(vec3 p) {
  if (uCloudCover <= 0.0 || uKeyDir.y < 0.02) return 1.0;
  float t = (CLOUD_Y - p.y) / uKeyDir.y;
  vec2 pos = p.xz + uKeyDir.xz * t;
  vec2 uv = pos / 4200.0 + vec2(0.006, 0.0025) * uTime;
  float lo = 0.62 - 0.32 * uCloudCover;
  float dens = smoothstep(lo, lo + 0.26, fbm(uv, 3) + 0.03);
  return 1.0 - 0.6 * dens;
}

// Sky without the discs: what a puddle, a window or the sea reflects.
vec3 skyDome(vec3 ro, vec3 rd) {
  vec3 d = rd;
  float below = saturate(-rd.y * 4.0);
  d.y = max(d.y, 0.0);
  d = normalize(d);
  vec3 col = skyLookup(d);
  vec4 cl = clouds(ro, d);
  col = col * (1.0 - cl.a) + cl.rgb;
  // Below the horizon a mirror sees ground, not sky.
  return mix(col, col * vec3(0.32, 0.34, 0.36), below);
}

// The full sky as the eye sees it.
vec3 skyFull(vec3 ro, vec3 rd) {
  vec3 col = skyLookup(rd);
  float clear = smoothstep(0.0, 0.2, rd.y);
  if (uNight > 0.02) col += stars(rd) * uNight * clear * 0.35;
  vec4 m = moonDisc(rd);
  col = mix(col, uMoonCol * 14.0 * m.rgb + col, m.a * smoothstep(-0.02, 0.03, uMoonDir.y));
  float sun = smoothstep(cos(SUN_R) - SUN_R * uPixel, cos(SUN_R) + SUN_R * uPixel, dot(rd, uSunDir));
  col += uSunCol * 90.0 * sun;
  vec4 cl = clouds(ro, rd);
  col = col * (1.0 - cl.a) + cl.rgb;
  return col;
}
