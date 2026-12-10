// Turns the rendered light into a picture: bloom from the mip chain, exposure, a
// filmic tone curve, a slight vignette and a dither against banding.
precision highp float;
uniform sampler2D uScene;     // the raymarched frame and its mip chain
uniform sampler2D uResolved;  // the full-resolution picture built over several frames
uniform float uUseResolved;
uniform vec2 uOutRes;
uniform float uExposure;
uniform float uBloom;
uniform float uSharpen;
uniform float uSeed;
out vec4 outColor;

float hash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

// Smooth (cubic B-spline) sampling of one mip level, from four bilinear taps.
vec3 smoothLod(sampler2D tex, vec2 uv, float lod) {
  vec2 size = vec2(textureSize(tex, int(lod)));
  vec2 st = uv * size - 0.5;
  vec2 f = fract(st);
  vec2 i = st - f;
  vec2 w0 = (1.0 - f) * (1.0 - f) * (1.0 - f) / 6.0;
  vec2 w1 = (4.0 - 6.0 * f * f + 3.0 * f * f * f) / 6.0;
  vec2 w3 = f * f * f / 6.0;
  vec2 w2 = 1.0 - w0 - w1 - w3;
  vec2 g0 = w0 + w1;
  vec2 g1 = w2 + w3;
  vec2 h0 = (i - 0.5 + w1 / g0) / size;
  vec2 h1 = (i + 1.5 + w3 / g1) / size;
  return (textureLod(tex, vec2(h0.x, h0.y), lod).rgb * g0.x + textureLod(tex, vec2(h1.x, h0.y), lod).rgb * g1.x) * g0.y +
         (textureLod(tex, vec2(h0.x, h1.y), lod).rgb * g0.x + textureLod(tex, vec2(h1.x, h1.y), lod).rgb * g1.x) * g1.y;
}

// Light spans a huge range: a lamp next to a night sky is thousands of times brighter.
// Averaging such values lets the bright one win, which turns every enlarged edge into
// hard blocks. So the enlarging is done on values squashed into 0..1 and undone after.
vec3 squash(vec3 c) {
  return c / (1.0 + max(c.r, max(c.g, c.b)));
}
vec3 unsquash(vec3 c) {
  return c / max(1.0 - max(c.r, max(c.g, c.b)), 0.004);
}

// Catmull-Rom weights for the four samples around a position f between the middle two.
vec4 cubic(float f) {
  float f2 = f * f, f3 = f2 * f;
  return vec4(-0.5 * f3 + f2 - 0.5 * f, 1.5 * f3 - 2.5 * f2 + 1.0, -1.5 * f3 + 2.0 * f2 + 0.5 * f, 0.5 * f3 - 0.5 * f2);
}

// The scene is drawn at a lower resolution than the screen: enlarge it with a smooth
// curve through sixteen neighbours instead of straight lines between four.
vec3 enlarge(vec2 uv, float gain) {
  ivec2 size = textureSize(uScene, 0);
  vec2 st = uv * vec2(size) - 0.5;
  vec2 f = fract(st);
  ivec2 base = ivec2(floor(st)) - 1;
  vec4 wx = cubic(f.x), wy = cubic(f.y);
  vec3 sum = vec3(0.0);
  vec3 lo = vec3(1.0), hi = vec3(0.0);
  for (int j = 0; j < 4; j++) {
    for (int i = 0; i < 4; i++) {
      vec3 c = squash(texelFetch(uScene, clamp(base + ivec2(i, j), ivec2(0), size - 1), 0).rgb * gain);
      sum += c * wx[i] * wy[j];
      if (i > 0 && i < 3 && j > 0 && j < 3) {
        lo = min(lo, c);
        hi = max(hi, c);
      }
    }
  }
  // Keep the curve's overshoot small, so edges get crisp but grow no halos.
  vec3 room = (hi - lo) * 0.12;
  return unsquash(clamp(sum, lo - room, hi + room));
}

void main() {
  vec2 uv = gl_FragCoord.xy / uOutRes;
#ifdef LDR
  vec3 col = uSharpen > 0.0 ? enlarge(uv, 1.0) : textureLod(uScene, uv, 0.0).rgb;
#else
  // From here on the light is scaled by the exposure.
  vec3 col;
  if (uUseResolved > 0.5) {
    // Already at screen resolution. Accumulating softens a little; win some edge back.
    vec2 px = 1.0 / vec2(textureSize(uResolved, 0));
    vec3 c = squash(textureLod(uResolved, uv, 0.0).rgb * uExposure);
    vec3 around = (squash(textureLod(uResolved, uv + vec2(px.x, 0.0), 0.0).rgb * uExposure) + squash(textureLod(uResolved, uv - vec2(px.x, 0.0), 0.0).rgb * uExposure) +
                   squash(textureLod(uResolved, uv + vec2(0.0, px.y), 0.0).rgb * uExposure) + squash(textureLod(uResolved, uv - vec2(0.0, px.y), 0.0).rgb * uExposure)) * 0.25;
    col = unsquash(clamp(c + (c - around) * uSharpen, 0.0, 0.996));
  } else {
    col = uSharpen > 0.0 ? enlarge(uv, uExposure) : textureLod(uScene, uv, 0.0).rgb * uExposure;
  }
  if (uBloom > 0.0) {
    // The glow comes from the steady picture when there is one, or it would blink with
    // every shifted frame. That picture is larger, so its levels start one further down.
    vec3 b;
    if (uUseResolved > 0.5) {
      b = smoothLod(uResolved, uv, 3.0) * 0.3 + smoothLod(uResolved, uv, 4.0) * 0.25 + smoothLod(uResolved, uv, 5.0) * 0.2 + smoothLod(uResolved, uv, 6.0) * 0.15 + smoothLod(uResolved, uv, 7.0) * 0.1;
    } else {
      b = smoothLod(uScene, uv, 2.0) * 0.3 + smoothLod(uScene, uv, 3.0) * 0.25 + smoothLod(uScene, uv, 4.0) * 0.2 + smoothLod(uScene, uv, 5.0) * 0.15 + smoothLod(uScene, uv, 6.0) * 0.1;
    }
    col = mix(col, b * uExposure, uBloom);
  }
  // ACES-like filmic curve (Narkowicz's fit).
  col = (col * (2.51 * col + 0.03)) / (col * (2.43 * col + 0.59) + 0.14);
  col = pow(clamp(col, 0.0, 1.0), vec3(1.0 / 2.2));
#endif
  vec2 c = uv - 0.5;
  col *= 1.0 - 0.32 * dot(c, c);
  col += (hash(gl_FragCoord.xy + uSeed) - 0.5) / 255.0;
  outColor = vec4(col, 1.0);
}
