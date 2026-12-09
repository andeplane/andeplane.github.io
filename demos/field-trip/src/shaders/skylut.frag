// The sky, computed once per frame into a small texture: sunlight (and moonlight)
// scattered once by air molecules (Rayleigh), haze (Mie) and absorbed by ozone, on a
// round planet. Distances in kilometres.
precision highp float;

uniform vec3 uSunDir;
uniform vec3 uMoonDir;
uniform float uSunE;   // sunlight strength above the air
uniform float uMoonE;
uniform float uTurbidity;
out vec4 outColor;

const float PI = 3.14159265359;
float sq(float x) { return x * x; }
const float RG = 6360.0;
const float RT = 6460.0;
const vec3 BR = vec3(5.802e-3, 13.558e-3, 33.1e-3);
const float BMS = 3.996e-3;
const float BME = 4.44e-3;
const vec3 BO = vec3(0.650e-3, 1.881e-3, 0.085e-3);

vec3 density(float h) {
  return vec3(exp(-h / 8.0), exp(-h / 1.2), max(0.0, 1.0 - abs(h - 25.0) / 15.0));
}

// Far intersection of a ray with a sphere around the origin, or -1.
float sphereFar(vec3 ro, vec3 rd, float r) {
  float b = dot(ro, rd);
  float c = dot(ro, ro) - r * r;
  float h = b * b - c;
  if (h < 0.0) return -1.0;
  return -b + sqrt(h);
}
float sphereNear(vec3 ro, vec3 rd, float r) {
  float b = dot(ro, rd);
  float c = dot(ro, ro) - r * r;
  float h = b * b - c;
  if (h < 0.0) return -1.0;
  return -b - sqrt(h);
}

vec3 extinction(vec3 od, float turb) {
  return exp(-(BR * od.x + BME * turb * od.y + BO * od.z));
}

// How much of the light from direction l reaches point p.
vec3 lightAt(vec3 p, vec3 l, float turb) {
  // The planet's shadow, softened so twilight fades instead of snapping.
  float b = dot(p, l);
  float closest = sqrt(max(dot(p, p) - b * b, 0.0));
  float shadow = b > 0.0 ? 1.0 : smoothstep(RG - 3.0, RG + 6.0, closest);
  if (shadow <= 0.0) return vec3(0.0);
  float tmax = sphereFar(p, l, RT);
  vec3 od = vec3(0.0);
  float dt = tmax / 8.0;
  for (int i = 0; i < 8; i++) {
    vec3 q = p + l * (float(i) + 0.5) * dt;
    od += density(max(length(q) - RG, 0.0)) * dt;
  }
  return extinction(od, turb) * shadow;
}

vec3 scatter(vec3 rd, vec3 l, float turb) {
  vec3 ro = vec3(0.0, RG + 0.25, 0.0);
  float tmax = sphereFar(ro, rd, RT);
  float mu = dot(rd, l);
  float phaseR = 3.0 / (16.0 * PI) * (1.0 + mu * mu);
  float g = 0.78;
  float phaseM = 3.0 / (8.0 * PI) * ((1.0 - g * g) * (1.0 + mu * mu)) /
                 ((2.0 + g * g) * pow(1.0 + g * g - 2.0 * g * mu, 1.5));
  vec3 od = vec3(0.0);
  vec3 sum = vec3(0.0);
  const int N = 32;
  float prev = 0.0;
  for (int i = 0; i < N; i++) {
    // Samples bunch up near the eye, where the air is thick.
    float f = (float(i) + 0.5) / float(N);
    float t = tmax * f * f;
    float next = tmax * sq((float(i) + 1.0) / float(N));
    float dt = next - prev;
    prev = next;
    vec3 p = ro + rd * t;
    vec3 d = density(max(length(p) - RG, 0.0));
    od += d * dt * 0.5;
    vec3 tView = extinction(od, turb);
    od += d * dt * 0.5;
    vec3 sun = lightAt(p, l, turb);
    // Light that has already bounced around the sky once: a soft, even fill that
    // keeps the shaded side of the sky and the twilight from going black.
    vec3 lifted = normalize(l + normalize(p) * 0.35);
    vec3 fill = lightAt(p, lifted, turb) * 0.12;
    vec3 sr = BR * d.x;
    float sm = BMS * turb * d.y;
    sum += tView * (sr * (phaseR * sun + fill / (4.0 * PI) * 3.0) + sm * (phaseM * sun + fill / (4.0 * PI) * 3.0)) * dt;
  }
  return sum;
}

void main() {
  vec2 uv = gl_FragCoord.xy / vec2(256.0, 128.0);
  float az = (uv.x - 0.5) * 2.0 * PI;
  float v = clamp((uv.y - 0.5 / 128.0) / (1.0 - 1.0 / 128.0), 0.0, 1.0);
  float el = v * v * 0.5 * PI;
  vec3 rd = vec3(cos(el) * cos(az), sin(el), cos(el) * sin(az));
  vec3 col = scatter(rd, uSunDir, uTurbidity) * uSunE;
  if (uMoonE > 0.0) col += scatter(rd, uMoonDir, uTurbidity) * uMoonE;
  outColor = vec4(col, 1.0);
}
