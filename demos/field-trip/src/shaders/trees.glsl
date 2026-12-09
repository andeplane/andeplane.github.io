// Trees: one candidate per cell of a grid, jittered, kept or dropped by comparing a
// hash with the local forest density. Broadleaves are bumpy ellipsoids on a trunk,
// conifers are tiered cones. They stand on the ground height under the sample, which
// lets one terrain evaluation serve the ground and every tree above it.

const float TREE_CELL = 9.0;
const float TREE_TOP = 13.5;    // no canopy reaches higher above the ground than this
const float TREE_LAYER = 16.0;  // below this height above ground, trees are examined

// The nearest tree at the last sample, for shading.
// x: colour hash, y: height in the tree 0..1, z: 1 for conifers, w: 1 on the trunk
vec4 gTree;

float landUse(vec2 p) {
  return 0.5 + 0.3 * wave(p / 230.0 + vec2(9.2, 4.4)) + 0.26 * wave(M2 * p / 610.0 + vec2(1.4, 7.7));
}

float treeDensity(vec2 c, float cf) {
  if (cf > 0.0) {
    // In town: parks, and the green belt of unbuilt blocks around the edge.
    vec2 cell = floor(c / BLK + 0.5);
    vec2 q = abs(c - cell * BLK);
    if (max(q.x, q.y) > LOT_HALF - 2.5) return 0.0;
    if (!blockInCity(cell)) return 0.4;
    return blockInfo(cell).y > 0.5 ? 0.62 : 0.0;
  }
  return 0.025 + 0.9 * smoothstep(0.52, 0.6, landUse(c));
}

// How well trees do at this ground height: none on the beach or above the treeline.
float treeFit(float ground, float city) {
  return city > 0.0 ? 1.0 : smoothstep(1.4, 3.6, ground) * (1.0 - smoothstep(350.0, 450.0, ground));
}

// One cell's tree, if it has one: its distance from the sample, kept if it is the nearest so far.
void treeInCell(vec2 cell, vec3 p, float y, float city, float fit, inout float best) {
  vec4 r = hash42(cell + 0.5);
  vec2 c = (cell + 0.5 + (r.xy - 0.5) * 0.34) * TREE_CELL;
  float cf = abs(city) < 40.0 ? cityField(c) : city;
  float dens = treeDensity(c, cf);
  if (r.z > dens) return;
  float s = fit * (0.72 + 0.56 * r.w);
  vec3 q = vec3(p.x - c.x, y, p.z - c.y);
  float conifer = step(fract(r.x * 13.7 + r.w * 5.1), cf > 0.0 ? 0.25 : 0.2 + 0.6 * smoothstep(0.62, 0.8, dens));
  float dt;
  float trunk;
  if (conifer > 0.5) {
    float top = 12.0 * s;
    float y0 = 1.3 * s;
    float lr = length(q.xz);
    float tier = 0.72 + 0.28 * fract(-q.y / (1.7 * s));
    float rad = 2.5 * s * saturate((top - q.y) / (top - y0)) * tier;
    dt = max((lr - rad) * 0.9, max(y0 - q.y, q.y - top));
    trunk = sdCapsule(q, vec3(0.0), vec3(0.0, y0 + 0.5, 0.0), 0.2 * s);
  } else {
    dt = sdEllipsoid(q - vec3(0.0, 5.4 * s, 0.0), vec3(3.0, 3.3, 3.0) * s);
    trunk = sdCapsule(q, vec3(0.0), vec3(0.0, 3.4 * s, 0.0), 0.22 * s);
  }
  float onTrunk = step(trunk, dt);
  dt = min(dt, trunk);
  if (dt < best) {
    best = dt;
    gTree = vec4(r.w, saturate(q.y / (9.0 * s)), conifer, onTrunk);
  }
}

float treesSD(vec3 p, float ground, float city) {
  float fit = treeFit(ground, city) * (1.0 - smoothstep(300.0, 430.0, distance(p, uCamPos)));
  // With no tree in the cells looked at, the nearest canopy is at least this far.
  float d = 3.2;
  gReal = false;
  // Above the treeline the nearest tree is as far away as the ground needs to drop.
  if (fit < 0.06) return max(d, (ground - 455.0) * 0.3);
  if (city > 46.0) {
    // In town trees only stand inside lots (parks and unbuilt blocks), and a canopy
    // reaches at most 5 m beyond its trunk's square.
    vec2 blk = floor(p.xz / BLK + 0.5);
    vec2 qb = abs(p.xz - blk * BLK);
    bool built = blockInCity(blk) && blockInfo(blk).y < 0.5;
    if (built && city < 140.0) return d;
    float own = built ? 1.0e9 : sdBox2(qb, vec2(LOT_HALF - 2.5));
    float next = BLK - max(qb.x, qb.y) - (LOT_HALF - 2.5);
    // Well inside town every lot around is in town too, so this holds for the neighbours.
    float clear = min(own, city > 140.0 ? next : 1.0e9) - 5.0;
    if (clear > d) return clear;
  }
  float y = p.y - ground;
  vec2 i0 = floor(p.xz / TREE_CELL - 0.5);
  float best = 1.0e9;
  // The four cells whose centres surround the sample.
  for (int j = ZERO; j < 2; j++)
    for (int i = ZERO; i < 2; i++) treeInCell(i0 + vec2(float(i), float(j)), p, y, city, fit, best);
  // Leafy bumps, only worth computing close to a canopy.
  if (best < 1.6 && gTree.w < 0.5) {
    float bump = vnoise3(p * 0.6) - 0.5;
    best -= fit * (1.3 * bump * (1.0 - gTree.z * 0.6) + 0.3);
    if (best < 0.5) best += fit * 0.28 * (vnoise3(p * 2.3) - 0.5);
  } else if (best < 1.0e8 && gTree.w < 0.5) {
    best -= 0.95;
  }
  gReal = best * 0.65 < d;
  return min(d, best * 0.65);
}
