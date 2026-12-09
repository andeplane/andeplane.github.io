// Turns the rendered light into a picture: bloom from the mip chain, exposure, a
// filmic tone curve, a slight vignette and a dither against banding.
precision highp float;
uniform sampler2D uScene;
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
vec3 smoothLod(vec2 uv, float lod) {
  vec2 size = vec2(textureSize(uScene, int(lod)));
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
  return (textureLod(uScene, vec2(h0.x, h0.y), lod).rgb * g0.x + textureLod(uScene, vec2(h1.x, h0.y), lod).rgb * g1.x) * g0.y +
         (textureLod(uScene, vec2(h0.x, h1.y), lod).rgb * g0.x + textureLod(uScene, vec2(h1.x, h1.y), lod).rgb * g1.x) * g1.y;
}

void main() {
  vec2 uv = gl_FragCoord.xy / uOutRes;
  vec3 col = textureLod(uScene, uv, 0.0).rgb;
  if (uSharpen > 0.0) {
    // The scene is drawn at a lower resolution than the screen; win back some edge.
    vec2 px = 1.0 / vec2(textureSize(uScene, 0));
    vec3 blur = (textureLod(uScene, uv + vec2(px.x, 0.0), 0.0).rgb + textureLod(uScene, uv - vec2(px.x, 0.0), 0.0).rgb +
                 textureLod(uScene, uv + vec2(0.0, px.y), 0.0).rgb + textureLod(uScene, uv - vec2(0.0, px.y), 0.0).rgb) * 0.25;
    col = max(col + (col - blur) * uSharpen, 0.0);
  }
#ifndef LDR
  if (uBloom > 0.0) {
    vec3 b = smoothLod(uv, 2.0) * 0.3 + smoothLod(uv, 3.0) * 0.25 + smoothLod(uv, 4.0) * 0.2 + smoothLod(uv, 5.0) * 0.15 + smoothLod(uv, 6.0) * 0.1;
    col = mix(col, b, uBloom);
  }
  col *= uExposure;
  // ACES-like filmic curve (Narkowicz's fit).
  col = (col * (2.51 * col + 0.03)) / (col * (2.43 * col + 0.59) + 0.14);
  col = pow(clamp(col, 0.0, 1.0), vec3(1.0 / 2.2));
#endif
  vec2 c = uv - 0.5;
  col *= 1.0 - 0.32 * dot(c, c);
  col += (hash(gl_FragCoord.xy + uSeed) - 0.5) / 255.0;
  outColor = vec4(col, 1.0);
}
