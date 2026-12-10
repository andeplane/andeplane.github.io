// Builds a sharp picture out of several coarse ones. The world is raymarched at a
// lower resolution than the screen, and every frame the rays are shifted by a
// different fraction of a pixel. This pass keeps a full-resolution picture from the
// previous frames, finds where each of its pixels was last frame (the distance to the
// surface is known, so that is plain geometry), and blends the new samples in. Standing
// still, the picture converges to full sharpness; moving, it stays close.
precision highp float;
uniform sampler2D uScene;    // this frame: light in rgb, distance along the ray in a
uniform sampler2D uAux;      // this frame: which way each pixel's surface moves
uniform sampler2D uHistory;  // the picture built so far
uniform vec2 uOutRes;
uniform vec2 uJitter;        // this frame's shift, in scene pixels
uniform vec3 uCamPos;
uniform mat3 uCam;
uniform float uTanFov;
uniform vec3 uPrevPos;
uniform mat3 uPrevCam;
uniform float uPrevTanFov;
uniform float uExposure;
uniform float uKeep;         // 0 when there is no usable history
uniform float uCarStep;      // metres the traffic moved since the last frame
out vec4 outColor;

// Blending is done on light squashed into 0..1, or one bright lamp outweighs everything.
vec3 squash(vec3 c) {
  return c / (1.0 + max(c.r, max(c.g, c.b)));
}
vec3 unsquash(vec3 c) {
  return c / max(1.0 - max(c.r, max(c.g, c.b)), 0.004);
}

// Brightness and two colour differences. Bounding the history in this form catches a
// wrong hue (a red bus's trail on a grey wall) that bounds on red, green and blue miss.
vec3 toYcc(vec3 c) {
  return vec3(0.25 * c.r + 0.5 * c.g + 0.25 * c.b, 0.5 * c.r - 0.5 * c.b, -0.25 * c.r + 0.5 * c.g - 0.25 * c.b);
}
vec3 fromYcc(vec3 c) {
  return vec3(c.x + c.y - c.z, c.x + c.z, c.x - c.y - c.z);
}

// Catmull-Rom sampling of the history from five bilinear taps, so that moving the
// picture around frame after frame does not blur it.
vec3 historyAt(vec2 uv) {
  vec2 sp = uv * uOutRes;
  vec2 tc = floor(sp - 0.5) + 0.5;
  vec2 f = sp - tc;
  vec2 w0 = f * (-0.5 + f * (1.0 - 0.5 * f));
  vec2 w1 = 1.0 + f * f * (-2.5 + 1.5 * f);
  vec2 w2 = f * (0.5 + f * (2.0 - 1.5 * f));
  vec2 w3 = f * f * (-0.5 + 0.5 * f);
  vec2 w12 = w1 + w2;
  vec2 t0 = (tc - 1.0) / uOutRes;
  vec2 t3 = (tc + 2.0) / uOutRes;
  vec2 t12 = (tc + w2 / w12) / uOutRes;
  vec3 sum = textureLod(uHistory, vec2(t12.x, t0.y), 0.0).rgb * (w12.x * w0.y) +
             textureLod(uHistory, vec2(t0.x, t12.y), 0.0).rgb * (w0.x * w12.y) +
             textureLod(uHistory, vec2(t12.x, t12.y), 0.0).rgb * (w12.x * w12.y) +
             textureLod(uHistory, vec2(t3.x, t12.y), 0.0).rgb * (w3.x * w12.y) +
             textureLod(uHistory, vec2(t12.x, t3.y), 0.0).rgb * (w12.x * w3.y);
  float total = w12.x * w0.y + w0.x * w12.y + w12.x * w12.y + w3.x * w12.y + w12.x * w3.y;
  return max(sum / total, 0.0);
}

void main() {
  ivec2 size = textureSize(uScene, 0);
  vec2 uv = gl_FragCoord.xy / uOutRes;
  // Where this pixel lies among this frame's samples: sample i sits at i + 0.5 here.
  vec2 s = uv * vec2(size) - uJitter;
  ivec2 i0 = ivec2(floor(s));

  // The nine samples around it: their range bounds what the history may say, and
  // the nearest surface among them is the one this pixel most likely shows.
  vec3 n[9];
  vec3 lo = vec3(2.0);
  vec3 hi = vec3(-2.0);
  vec3 m1 = vec3(0.0);
  vec3 m2 = vec3(0.0);
  float depth = 1.0e9;
  ivec2 front = i0;
  for (int k = 0; k < 9; k++) {
    ivec2 q = clamp(i0 + ivec2(k % 3 - 1, k / 3 - 1), ivec2(0), size - 1);
    vec4 c = texelFetch(uScene, q, 0);
    n[k] = toYcc(squash(c.rgb * uExposure));
    lo = min(lo, n[k]);
    hi = max(hi, n[k]);
    m1 += n[k];
    m2 += n[k] * n[k];
    if (c.a < depth) {
      depth = c.a;
      front = q;
    }
  }

  // This frame's light here, between the four nearest samples.
  vec2 b = s - 0.5;
  ivec2 bi = ivec2(floor(b)) - i0 + 1;   // 0 or 1 along each axis
  vec2 bf = fract(b);
  int k0 = bi.x + bi.y * 3;
  vec3 cur = mix(mix(n[k0], n[k0 + 1], bf.x), mix(n[k0 + 3], n[k0 + 4], bf.x), bf.y);

  // How close the nearest new sample landed to this pixel's centre, in screen pixels.
  vec2 off = (s - (vec2(i0) + 0.5)) * (uOutRes / vec2(size));
  float near = exp(-2.0 * dot(off, off));

  // Where this point of the world was on screen last frame.
  vec2 ndc = (2.0 * gl_FragCoord.xy - uOutRes) / uOutRes.y;
  vec3 rd = normalize(uCam * vec3(ndc * uTanFov, 1.0));
  // Cars are the one thing that moves by itself: step back along their lane.
  // A car's surface: which way it drives on the ground (b marks a car).
  vec3 aux = texelFetch(uAux, front, 0).rgb;
  vec2 drive = aux.b > 0.5 ? aux.rg * 2.0 - 1.0 : vec2(0.0);
  vec3 v = depth > 6.0e4 ? rd : rd * depth + (uCamPos - uPrevPos) - vec3(drive.x, 0.0, drive.y) * uCarStep;
  vec3 l = v * uPrevCam;
  vec2 prevUv = (l.xy / (max(l.z, 1.0e-5) * uPrevTanFov) * uOutRes.y + uOutRes) / (2.0 * uOutRes);
  bool known = uKeep > 0.5 && l.z > 1.0e-4 && all(greaterThan(prevUv, vec2(0.0))) && all(lessThan(prevUv, vec2(1.0)));

  vec3 col = cur;
  if (known) {
    vec3 hist = toYcc(squash(historyAt(prevUv) * uExposure));
    // History that disagrees with everything seen around here now is out of date
    // (something moved, or came into view): pull it back into today's range, which is
    // the nine samples' extremes, tightened to their mean plus or minus their spread.
    vec3 mean = m1 / 9.0;
    vec3 spread = sqrt(max(m2 / 9.0 - mean * mean, 0.0)) * 1.6 + 0.003;
    vec3 kept = clamp(hist, max(lo, mean - spread), min(hi, mean + spread));
    float stale = clamp(distance(hist, kept) * 3.0, 0.0, 1.0);
    // Measured on a still night street, frame against frame: more weight on new samples
    // makes edges shimmer, less leaves the clamping to jitter them. This is the calm middle.
    float alpha = mix(0.03, 0.08, near) + 0.15 * stale;
    // Around a car or a person the history is least trustworthy: what was behind them a
    // moment ago is not what is behind them now. Lean on the new samples there, so no
    // trail of blocks follows them.
    float moving = 0.0;
    for (int k = 0; k < 4; k++) {
      ivec2 q = clamp(i0 + bi - 1 + ivec2(k & 1, k >> 1), ivec2(0), size - 1);
      moving = max(moving, texelFetch(uAux, q, 0).b);
    }
    alpha = max(alpha, 0.5 * step(0.5, moving));
    col = mix(kept, cur, alpha);
  }
  outColor = vec4(unsquash(clamp(fromYcc(col), 0.0, 0.996)) / uExposure, 1.0);
}
