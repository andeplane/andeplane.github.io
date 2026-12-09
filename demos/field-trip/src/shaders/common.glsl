// Shared by every pass that looks at the world: uniforms, constants, hashes and noise.
precision highp float;
precision highp int;
precision highp sampler2D;

uniform vec2 uRes;
uniform vec3 uCamPos;
uniform mat3 uCam;      // columns: right, up, forward
uniform float uTanFov;  // tan(vertical field of view / 2)
uniform float uPixel;   // angle covered by one pixel of the finished picture, radians (for patterns and normals)
uniform float uMarchPixel; // angle covered by one pixel as raymarched this frame, which may be coarser
uniform vec2 uJitter;   // this frame's shift of the rays, in pixels
uniform float uTime;    // world clock, seconds (drives cars, water and clouds)
uniform vec3 uSunDir;
uniform vec3 uMoonDir;
uniform vec3 uKeyDir;   // the light that casts shadows: the sun by day, the moon at night
uniform vec3 uKeyCol;
uniform vec3 uSunCol;   // sunlight after its trip through the air (drives disc and clouds)
uniform vec3 uMoonCol;
uniform float uNight;   // 0 by day, 1 in full night
uniform float uLamps;   // 0 lamps off, 1 on
uniform float uHaze;    // fog density multiplier
uniform int uOff;      // features switched off, for the speed test (see OFF in renderer.ts)
bool isOff(int bit) {
  return (uOff & bit) != 0;
}
uniform int uQuality;   // 0 low, 1 medium, 2 high
uniform int uDebug;     // 0 picture, 1 steps, 2 normals, 3 distance
uniform int uZero;      // always 0; stops compilers from unrolling loops
uniform sampler2D uSky; // sky radiance, azimuth by elevation

#define ZERO uZero
const float PI = 3.14159265359;
const float TAU = 6.28318530718;

float saturate(float x) { return clamp(x, 0.0, 1.0); }
float sq(float x) { return x * x; }

// Hashes without sine (Dave Hoskins' construction): the same on every GPU.
float hash11(float p) {
  p = fract(p * 0.1031);
  p *= p + 33.33;
  p *= p + p;
  return fract(p);
}
float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float hash13(vec3 p3) {
  p3 = fract(p3 * 0.1031);
  p3 += dot(p3, p3.zyx + 31.32);
  return fract((p3.x + p3.y) * p3.z);
}
vec2 hash22(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.xx + p3.yz) * p3.zy);
}
vec3 hash32(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yxz + 33.33);
  return fract((p3.xxy + p3.yzz) * p3.zyx);
}
vec4 hash42(vec2 p) {
  vec4 p4 = fract(vec4(p.xyxy) * vec4(0.1031, 0.1030, 0.0973, 0.1099));
  p4 += dot(p4, p4.wzxy + 33.33);
  return fract((p4.xxyz + p4.yzzw) * p4.zywx);
}

// Value noise, 0..1.
float vnoise(vec2 x) {
  vec2 p = floor(x);
  vec2 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash12(p);
  float b = hash12(p + vec2(1.0, 0.0));
  float c = hash12(p + vec2(0.0, 1.0));
  float d = hash12(p + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

// Value noise with its analytic gradient: (value, d/dx, d/dy).
vec3 noised(vec2 x) {
  vec2 p = floor(x);
  vec2 f = fract(x);
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  vec2 du = 30.0 * f * f * (f * (f - 2.0) + 1.0);
  float a = hash12(p);
  float b = hash12(p + vec2(1.0, 0.0));
  float c = hash12(p + vec2(0.0, 1.0));
  float d = hash12(p + vec2(1.0, 1.0));
  float k = a - b - c + d;
  return vec3(a + (b - a) * u.x + (c - a) * u.y + k * u.x * u.y,
              du * (vec2(b - a, c - a) + k * u.yx));
}

float vnoise3(vec3 x) {
  vec3 p = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash13(p), hash13(p + vec3(1, 0, 0)), f.x),
        mix(hash13(p + vec3(0, 1, 0)), hash13(p + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(hash13(p + vec3(0, 0, 1)), hash13(p + vec3(1, 0, 1)), f.x),
        mix(hash13(p + vec3(0, 1, 1)), hash13(p + vec3(1, 1, 1)), f.x), f.y),
    f.z);
}

const mat2 M2 = mat2(0.8, -0.6, 0.6, 0.8);

// A smooth wobble in -1..1 made of sines that bend each other. It shapes the big
// features of the map (coastline, city limits, where forest grows) and costs almost
// nothing, which matters because rays ask for it at every step.
float wave(vec2 p) {
  return sin(p.x + 1.7 * sin(p.y * 0.61 + 1.0)) * sin(p.y * 1.13 + 1.3 * sin(p.x * 0.73 + 2.0));
}

float fbm(vec2 p, int octaves) {
  float a = 0.0;
  float b = 0.5;
  for (int i = ZERO; i < octaves; i++) {
    a += b * vnoise(p);
    b *= 0.5;
    p = M2 * p * 2.02;
  }
  return a;
}

// Distance functions (Inigo Quilez's catalogue).
float sdBox(vec3 p, vec3 b) {
  vec3 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0);
}
float sdBox2(vec2 p, vec2 b) {
  vec2 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
}
float sdRoundBox(vec3 p, vec3 b, float r) {
  vec3 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - r;
}
float sdCappedCylinder(vec3 p, float r, float h) {
  vec2 d = abs(vec2(length(p.xz), p.y)) - vec2(r, h);
  return min(max(d.x, d.y), 0.0) + length(max(d, 0.0));
}
float sdCapsule(vec3 p, vec3 a, vec3 b, float r) {
  vec3 pa = p - a;
  vec3 ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h) - r;
}
float sdEllipsoid(vec3 p, vec3 r) {
  float k0 = length(p / r);
  float k1 = length(p / (r * r));
  return k0 * (k0 - 1.0) / k1;
}
float smin(float a, float b, float k) {
  float h = max(k - abs(a - b), 0.0) / k;
  return min(a, b) - h * h * k * 0.25;
}

// The sky texture stores the upper hemisphere: u is the compass direction, v is the
// elevation, squeezed so the horizon gets most of the rows.
vec3 skyLookup(vec3 rd) {
  float el = asin(clamp(rd.y, 0.0, 1.0));
  float v = sqrt(el / (0.5 * PI));
  float u = atan(rd.z, rd.x) / TAU + 0.5;
  return textureLod(uSky, vec2(u, mix(0.5 / 128.0, 1.0 - 0.5 / 128.0, v)), 0.0).rgb;
}
