// Asks the world the questions the player's body needs answered, with the very same
// distance function that draws the picture, so what you see is what you bump into.
// Pixel 0: distance from the body to the nearest surface, and which way is out.
// Pixel 1: height of the floor under the head, ground height, city field, water depth.
uniform vec3 uBody;   // centre of the body
uniform vec3 uHead;   // where the floor probe starts
out vec4 outColor;

void main() {
  gOct = 11;
  if (gl_FragCoord.x < 1.0) {
    float d = map(uBody, true).x;
    vec3 n = vec3(0.0);
    for (int i = ZERO; i < 4; i++) {
      vec3 k = 2.0 * vec3(float(((i + 3) >> 1) & 1), float((i >> 1) & 1), float(i & 1)) - 1.0;
      n += k * map(uBody + k * 0.05, true).x;
    }
    outColor = vec4(d, normalize(n));
  } else {
    // March straight down from the head to find what the feet would stand on.
    float t = 0.0;
    for (int i = ZERO; i < 48; i++) {
      float h = map(uHead - vec3(0.0, t, 0.0), true).x;
      if (h < 0.004) break;
      t += h;
      if (t > 400.0) break;
    }
    float ground = terrainH(uHead.xz, 11);
    outColor = vec4(uHead.y - t, ground, gCity, 0.0);
  }
}
