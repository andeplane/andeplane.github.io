// What surfaces look like and how light falls on them.

uniform float uLitFrac;   // share of windows with the lights on
uniform float uExposure;

struct Surf {
  vec3 albedo;
  vec3 emit;
  float spec;   // strength of the highlight from the key light
  float gloss;  // its sharpness
  float refl;   // mirror reflection of the sky, 0..1 (Fresnel is applied on top)
  float f0;     // reflectance looking straight on
  float trans;  // light passing through (leaves)
};

Surf newSurf(vec3 albedo) {
  return Surf(albedo, vec3(0.0), 0.03, 12.0, 0.0, 0.04, 0.0);
}

// A box filter over a stripe pattern: the share of [x - w/2, x + w/2] where
// fract(x) < duty. Keeps thin lines from shimmering in the distance.
float stripe(float x, float duty, float w) {
  w = max(w, 1.0e-4);
  float a = x - 0.5 * w;
  float b = x + 0.5 * w;
  float ia = floor(a) * duty + min(fract(a), duty);
  float ib = floor(b) * duty + min(fract(b), duty);
  return (ib - ia) / w;
}
// A line of half-width hw around x = 0, filtered over a footprint w.
float lineMask(float x, float hw, float w) {
  return saturate((hw - abs(x)) / max(w, 1.0e-4) + 0.5);
}

// The share of a pixel w wide, centred at x, that falls between a and b.
float cover(float x, float a, float b, float w) {
  return saturate((min(x + 0.5 * w, b) - max(x - 0.5 * w, a)) / w);
}

// ---------------------------------------------------------------- natural ground

// The colour of farmland at p: crops in rows, and between the fields hedgerows, farm
// tracks or plain ploughed edges. Every border is averaged over the pixel's footprint,
// so far away it fades into the fields instead of staying a crisp line a pixel wide.
vec3 fieldColour(vec2 p, float footprint) {
  vec2 w = fieldWarp(p);
  vec2 id = floor(w / FIELD);
  float h = hash12(id + 2.5);
  vec3 c = h < 0.28 ? vec3(0.36, 0.3, 0.13)
         : h < 0.52 ? vec3(0.12, 0.2, 0.055)
         : h < 0.7 ? vec3(0.2, 0.145, 0.095)
         : h < 0.92 ? vec3(0.19, 0.25, 0.08)
         : vec3(0.42, 0.37, 0.07);
  // Rows of the crop.
  float ang = hash12(id + 9.1) * PI;
  float row = dot(w, vec2(cos(ang), sin(ang))) / 2.4;
  float rows = stripe(row, 0.5, footprint / 2.4);
  c *= 0.93 + 0.14 * rows;
  // A headland of rougher grass round every field.
  float kind, along;
  float e = fieldBorder(w, kind, along);
  vec3 headland = vec3(0.1, 0.15, 0.05) * (0.8 + 0.4 * vnoise(p / 4.0));
  c = mix(c, headland, cover(e, -4.0, 4.0, footprint) * 0.6);
  if (hedgeHere(kind, p)) {
    // A hedgerow: dark, bushy, of uneven width.
    float hw = 1.3 + 0.9 * vnoise(vec2(along / 9.0, kind * 40.0));
    vec3 bush = vec3(0.04, 0.075, 0.026) * (0.55 + 0.9 * vnoise(p / 2.2));
    c = mix(c, bush, cover(e, -hw, hw, footprint));
  } else if (kind < 0.8) {
    // A farm track: two pale wheel ruts with grass between.
    vec3 dirt = vec3(0.3, 0.26, 0.19) * (0.85 + 0.3 * vnoise(p / 1.7));
    c = mix(c, dirt, cover(e, -1.5, 1.5, footprint));
    c = mix(c, headland, cover(e, -0.3, 0.3, footprint));
  }
  return c;
}

Surf terrainSurf(vec3 p, vec3 n, float t) {
  float h = p.y;
  float steep = 1.0 - n.y;
  float footprint = uPixel * t;
  float n1 = vnoise(p.xz / 41.0);
  float n2 = fbm(p.xz / 7.0, 3) * 1.14;
  float fine = mix(vnoise(p.xz * 1.7), 0.5, saturate(footprint * 1.5));
  // Rock, banded like sediment.
  float band = 0.5 + 0.5 * sin(p.y * 0.21 + 7.0 * n1 + 2.0 * n2);
  band = mix(band, 0.5, saturate(footprint * 0.25));
  vec3 rock = mix(vec3(0.15, 0.135, 0.125), vec3(0.3, 0.27, 0.235), 0.3 * band + 0.7 * n2);
  // Cliffs are textured in 3D so the pattern does not smear down steep faces.
  float crag = mix(vnoise3(p * 0.45) * 0.65 + vnoise3(p * 1.9) * 0.35, 0.5, saturate(footprint * 0.7));
  rock *= 0.62 + 0.76 * crag;
  // Grass, tawnier with height.
  vec3 grass = mix(vec3(0.085, 0.15, 0.035), vec3(0.19, 0.225, 0.055), n1) * (0.75 + 0.5 * n2);
  grass = mix(grass, vec3(0.135, 0.14, 0.06) * (0.7 + 0.6 * n2), smoothstep(200.0, 450.0, h));
  // Up close, blades and clumps.
  float blades = mix(vnoise(p.xz * 9.0) * 0.6 + vnoise(p.xz * 31.0) * 0.4, 0.5, saturate(footprint * 9.0));
  grass *= 0.72 + 0.56 * blades;
  float meadow = vnoise(p.xz / 13.0) * 0.6 + vnoise(p.xz / 3.1) * 0.4;
  grass *= (0.88 + 0.24 * fine) * (0.72 + 0.56 * meadow);
  grass = mix(grass, vec3(0.2, 0.19, 0.07), 0.35 * smoothstep(0.62, 0.85, vnoise(p.xz / 57.0 + 3.0)));
  float scree = smoothstep(0.55, 0.8, vnoise(p.xz / 23.0 + 5.0) + 0.3 * n2) * smoothstep(180.0, 380.0, h);
  float g = smoothstep(0.5, 0.3, steep + 0.25 * (n2 - 0.5)) * (1.0 - smoothstep(430.0, 600.0, h + 120.0 * (n1 - 0.5))) * (1.0 - 0.8 * scree);
  Surf s = newSurf(mix(rock, grass, g));
  // Farmland on the gentle low ground, forest where the trees are.
  float use = landUse(p.xz);
  float lowland = smoothstep(120.0, 80.0, h) * smoothstep(2.5, 5.0, h) * smoothstep(0.14, 0.06, steep);
  // Not every valley is ploughed: farms cluster, with open meadow between.
  float farm = farmCluster(p.xz) * lowland;
  if (farm > 0.001) {
    vec3 fc = fieldColour(p.xz, footprint) * (0.85 + 0.3 * n2);
    s.albedo = mix(s.albedo, fc, farm);
  }
  float forest = smoothstep(0.5, 0.6, use) * treeFit(h, -1.0) * g;
  if (forest > 0.001) {
    // Beyond the range where trees are drawn as shapes, paint their crowns.
    float farK = smoothstep(300.0, 430.0, t);
    vec2 cell = p.xz / TREE_CELL;
    float crown = mix(hash12(floor(cell)) * (1.0 - 1.6 * length(fract(cell) - 0.5)), 0.25, saturate(footprint / TREE_CELL));
    vec3 canopy = vec3(0.035, 0.085, 0.025) * (0.6 + 1.6 * crown);
    vec3 floorCol = s.albedo * vec3(0.55, 0.6, 0.45);
    s.albedo = mix(s.albedo, mix(floorCol, canopy, farK), forest);
  }
  // Sand by the water, dark where it is wet.
  float sand = smoothstep(3.2, 1.3, h + 1.6 * (n2 - 0.5));
  vec3 sandCol = vec3(0.46, 0.39, 0.26) * (0.8 + 0.3 * n2) * mix(0.5, 1.0, smoothstep(-0.1, 0.9, h));
  s.albedo = mix(s.albedo, sandCol, sand);
  s.spec = mix(s.spec, 0.25, sand * (1.0 - smoothstep(0.0, 0.8, h)));
  // Snow on the heights, where it is not too steep to stay.
  float sn = smoothstep(0.0, 1.0, (h - 430.0 + 170.0 * (n1 - 0.5)) / 110.0) *
             smoothstep(0.62, 0.36, steep + 0.2 * (n2 - 0.5));
  s.albedo = mix(s.albedo, vec3(0.80, 0.84, 0.92), sn);
  s.spec = mix(s.spec, 0.22, sn);
  s.gloss = mix(s.gloss, 36.0, sn);
  return s;
}

// ---------------------------------------------------------------- city ground

Surf streetSurf(vec3 p, float t) {
  float footprint = uPixel * t / max(0.25, abs(normalize(p - uCamPos).y));
  float grain = vnoise(p.xz * 2.3);
  float blotch = vnoise(p.xz / 6.0);
  Surf s = newSurf(vec3(0.0));
  // The nearest carriageway, and how far this point is from any other road's: inside
  // a junction that is negative, and just before one is where the crossings go.
  float edge = 1.0e3;
  float other = 1.0e3;
  Seg near = Seg(vec2(0.0), vec2(1.0, 0.0), 0.0, 0.0, 0.0, -1.0);
  vec2 nuv = vec2(0.0);
  ivec2 c = cityCell(p.xz);
  if (c.x >= 0 && !isOff(256)) {
    vec4 cell = texelFetch(uCityCells, c, 0);
    int n = int(cell.y);
    int start = int(cell.x);
    // One pass: the nearest segment, and the nearest of any other road (the two best
    // roads, kept apart). A segment's shape is one texel; the nearest is read in full after.
    int bestI = -1;
    float road1 = -1.0, road2 = -2.0, e2 = 1.0e3;
    for (int k = ZERO; k < 32; k++) {
      if (k >= n) break;
      int code = cityIdx(start + k);
      int i = segOf(code);
      vec4 t0 = texelFetch(uCitySegs, ivec2((2 * i) & 1023, (2 * i) >> 10), 0);
      float r = texelFetch(uCitySegs, ivec2((2 * i + 1) & 1023, (2 * i + 1) >> 10), 0).w;
      vec2 ab = t0.zw - t0.xy;
      float len = length(ab);
      vec2 q = p.xz - t0.xy;
      float u = dot(q, ab) / len;
      float e = length(q - ab * (clamp(u, 0.0, len) / len)) - hwOf(code);
      if (r == road1) {
        if (e < edge) { edge = e; bestI = i; }
      } else if (e < edge) {
        e2 = edge; road2 = road1;
        edge = e; road1 = r; bestI = i;
      } else if (r == road2) {
        e2 = min(e2, e);
      } else if (e < e2) {
        e2 = e; road2 = r;
      }
    }
    other = e2;
    if (bestI >= 0) {
      near = citySeg(bestI);
      nuv = segUV(near, p.xz);
    }
  }
  if (edge < 0.0) {
    // Roadway.
    vec3 col = vec3(0.06, 0.061, 0.065) * (0.8 + 0.35 * blotch + 0.15 * grain);
    s.spec = 0.35;
    s.gloss = 28.0;
    if (other > 0.0) {
      float lateral = abs(nuv.y);
      float along = near.arc + nuv.x;
      vec3 white = vec3(0.55);
      float clear = step(5.6, other);
      if (near.hw > 6.0) {
        // Double centre line, and a dashed line beside each parking strip.
        float cl = lineMask(lateral - 0.2, 0.07, footprint);
        col = mix(col, vec3(0.5, 0.36, 0.04), cl * clear);
        float dash = lineMask(lateral - (near.hw - 2.4), 0.06, footprint) * stripe(along / 5.0, 0.45, footprint / 5.0);
        col = mix(col, white, dash * clear);
      } else {
        float dash = lineMask(lateral, 0.06, footprint) * stripe(along / 4.0, 0.5, footprint / 4.0);
        col = mix(col, white, dash * clear);
      }
      // Stop line and zebra crossing before the junction.
      float stopl = lineMask(other - 5.0, 0.2, footprint) * step(0.4, lateral);
      float zebra = step(0.9, other) * step(other, 4.1) * stripe(lateral / 1.1 + 0.25, 0.5, footprint / 1.1);
      col = mix(col, white, max(stopl, zebra) * 0.9);
    }
    s.albedo = col;
  } else if (edge < PAVEMENT) {
    // Pavement and kerb.
    vec2 slab = abs(fract(p.xz / 1.6) - 0.5) * 1.6;
    float joint = 1.0 - lineMask(min(slab.x, slab.y), 0.025, footprint);
    vec3 col = vec3(0.23, 0.225, 0.215) * (0.86 + 0.2 * blotch) * mix(0.8, 1.0, joint);
    col = mix(col, vec3(0.33), smoothstep(0.3, 0.15, edge));
    s.albedo = col;
  } else {
    vec4 m = cityMask(p.xz);
    vec3 lawn = mix(vec3(0.075, 0.14, 0.035), vec3(0.15, 0.2, 0.05), blotch) * (0.85 + 0.3 * grain);
    vec2 tile = abs(fract(p.xz / 3.0) - 0.5) * 3.0;
    float joint = 1.0 - lineMask(min(tile.x, tile.y), 0.03, footprint);
    vec3 paved = vec3(0.2, 0.19, 0.18) * (0.85 + 0.25 * blotch) * mix(0.75, 1.0, joint);
    s.albedo = mix(paved, lawn, smoothstep(0.3, 0.7, m.g));
  }
  return s;
}

// ---------------------------------------------------------------- rooms

// Interior mapping: a window shows a whole room without any geometry. The ray
// through the glass is followed into a box (the room) behind the facade and
// coloured by whichever of its walls, floor or ceiling it reaches first, plus
// one piece of furniture. rd and o are in room axes: x along the facade, y into
// the building, z up; o is the point on the glass, size the room's extent.
vec3 roomRadiance(vec3 rd, vec3 o, vec3 size, float seed, float l2, float lit, vec3 warm, int kind, float footprint) {
  rd.y = max(rd.y, 0.04);
  rd.xz = sign(rd.xz + 1.0e-9) * max(abs(rd.xz), vec2(1.0e-4));
  vec3 inv = 1.0 / rd;
  vec3 far = (step(0.0, rd) * size - o) * inv;
  float t = min(min(far.x, far.y), far.z);
  vec3 h = o + rd * t;
  // Colours of this room.
  vec3 tint = hash32(vec2(seed * 31.0, l2 * 17.0));
  vec3 wallC = mix(vec3(0.7, 0.66, 0.58), tint, 0.2);
  if (kind == 1) wallC = mix(vec3(0.62, 0.64, 0.66), tint, 0.12);
  vec3 floorC = fract(seed * 11.0) < 0.6 ? vec3(0.34, 0.21, 0.11) : vec3(0.24, 0.25, 0.27);
  vec3 col;
  float edge = 0.0;
  if (t == far.z) {
    if (rd.z < 0.0) {
      col = floorC * (0.85 + 0.15 * stripe(h.x * 4.0, 0.92, footprint * 4.0));
      if (kind != 1 && floorC.r > 0.3) col = mix(col, mix(vec3(0.5, 0.2, 0.15), tint, 0.5) * 0.7, step(abs(h.x - size.x * 0.5), size.x * 0.3) * step(abs(h.y - size.y * 0.45), size.y * 0.25));
    } else {
      col = vec3(0.78);
      edge = 1.0;
    }
  } else if (t == far.y) {
    col = wallC;
    // A picture, or a door to the next room.
    vec2 pc = vec2(size.x * (0.3 + 0.4 * l2), 1.55);
    vec2 d = abs(h.xz - pc) - vec2(0.38, 0.28) * (0.7 + 0.6 * fract(l2 * 9.0));
    if (kind == 1) col = mix(col, vec3(0.15, 0.17, 0.2), step(abs(h.x - size.x * 0.75), 0.45) * step(h.z, 2.1));
    else col = mix(col, mix(vec3(0.1), hash32(vec2(l2, seed)) * 0.6, step(max(d.x, d.y), -0.03)), step(max(d.x, d.y), 0.0));
  } else {
    col = wallC * 0.82;
  }
  // One piece of furniture: a sofa or sideboard against the back wall, a desk in
  // an office, a counter in a shop.
  vec3 bmin = kind == 1 ? vec3(size.x * 0.15, size.y * 0.35, 0.0) : vec3(size.x * (0.15 + 0.2 * l2), size.y - 0.9, 0.0);
  vec3 bmax = kind == 1 ? vec3(size.x * 0.85, size.y * 0.35 + 0.8, 0.76) : bmin + vec3(size.x * 0.45, 0.85, kind == 2 ? 1.0 : 0.8);
  vec3 t0 = (bmin - o) * inv, t1 = (bmax - o) * inv;
  vec3 tn = min(t0, t1), tf = max(t0, t1);
  float tin = max(max(tn.x, tn.y), tn.z);
  float tout = min(min(tf.x, tf.y), tf.z);
  if (tin < tout && tin > 0.0 && tin < t) {
    t = tin;
    h = o + rd * t;
    vec3 fc = kind == 1 ? vec3(0.28, 0.26, 0.24) : mix(vec3(0.2, 0.17, 0.15), tint * 0.6, 0.5);
    col = fc * (tin == tn.z ? 1.25 : 0.8);
  }
  // Light: daylight from the window falls off into the room; at night the ceiling
  // lamp lights it, brightest under the lamp.
  float back = h.y / size.y;
  vec3 day = skyLookup(vec3(0.0, 1.0, 0.0)) * (1.4 * (1.0 - uNight)) * (1.0 - 0.5 * back);
  vec3 lamp = vec3(size.x * 0.5, size.y * 0.5, size.z);
  float dl = length(h - lamp);
  vec3 night = warm * (lit * 0.12 / (1.0 + 0.1 * dl * dl)) * (1.0 - 0.6 * edge);
  vec3 L = col * (day + night + 0.004);
  // The lamp itself.
  float glow = edge * smoothstep(0.32, 0.26, length(h.xy - lamp.xy));
  L = mix(L, warm * (0.2 + 1.2 * lit), glow * max(lit, 0.0));
  // Far away a room is only a few pixels: show its average.
  vec3 avg = wallC * (skyLookup(vec3(0.0, 1.0, 0.0)) * (0.9 * (1.0 - uNight)) + warm * (lit * 0.045));
  return mix(L, avg, smoothstep(0.12, 0.35, footprint / size.x));
}

// ---------------------------------------------------------------- buildings

Surf buildingSurf(vec3 p, vec3 nw, vec3 rdw, float t) {
  // Work in the building's own frame.
  vec2 l = bldLocal(p.xz, gBc, gBrot);
  vec3 q = vec3(l.x, p.y - CITY_Y, l.y);
  vec3 n = vec3(dot(nw.xz, gBrot), nw.y, dot(nw.xz, vec2(-gBrot.y, gBrot.x)));
  vec4 r = gBr;
  float footprint = uPixel * t;
  float id = hash12(gBc * 0.31);
  Surf s = newSurf(vec3(0.2));
  // Wall material.
  float pick = fract(r.w * 5.3 + r.x * 2.9);
  vec3 wall = pick < 0.24 ? vec3(0.30, 0.12, 0.085)     // brick
            : pick < 0.46 ? vec3(0.44, 0.36, 0.26)      // sandstone
            : pick < 0.68 ? vec3(0.32, 0.32, 0.31)      // concrete
            : pick < 0.86 ? vec3(0.52, 0.5, 0.46)       // pale render
            : vec3(0.09, 0.095, 0.11);                  // dark metal
  bool tower = gBkind > 0.5 && gBkind < 3.5;
  bool glassy = tower && fract(r.y * 9.7) < 0.6;
  bool house = gBkind > 3.5;
  if (house) wall = pick < 0.4 ? vec3(0.55, 0.53, 0.48) : (pick < 0.7 ? vec3(0.36, 0.1, 0.07) : vec3(0.42, 0.33, 0.2));
  wall *= 0.9 + 0.2 * vnoise(p.xz * 0.7 + p.y * 0.9);

  if (n.y > 0.5) {
    // Roofs.
    if (house && q.y > gBh + 0.05) {
      vec3 tile = fract(r.z * 3.1) < 0.5 ? vec3(0.21, 0.075, 0.05) : vec3(0.075, 0.08, 0.09);
      s.albedo = tile * (0.8 + 0.3 * stripe(q.z * 2.2, 0.6, footprint * 2.2));
    } else {
      s.albedo = vec3(0.115, 0.115, 0.12) * (0.8 + 0.4 * vnoise(p.xz * 1.3));
    }
    return s;
  }
  if (n.y < -0.5) {
    s.albedo = wall * 0.6;
    return s;
  }
  // Position along the wall and up it.
  float u;
  if (gBkind > 1.5 && gBkind < 2.5) u = atan(q.z, q.x) * min(gBhalf.x, gBhalf.y);
  else u = abs(n.x) > abs(n.z) ? q.z : q.x;
  float v = q.y;
  float floorH = 3.3;
  float bay = glassy ? 1.65 : (house ? 2.6 : 2.3 + 1.3 * r.z);
  vec2 g = vec2(u / bay + 0.5, v / floorH);
  vec2 cellId = floor(g);
  vec2 f = fract(g);
  vec2 fw = vec2(footprint / bay, footprint / floorH);
  float winX, winY;
  float recess = 1.0;
  bool shop = !house && v < 4.3 && gBh > 12.0;
  if (shop) {
    // Shop fronts at street level.
    winX = stripe(g.x + 0.44, 0.88, fw.x);
    winY = saturate((v - 0.5) / max(footprint, 1.0e-3)) * saturate((3.5 - v) / max(footprint, 1.0e-3));
  } else if (glassy) {
    winX = stripe(g.x + 0.46, 0.92, fw.x);
    winY = stripe(g.y - 0.07, 0.8, fw.y);
  } else {
    float wx = house ? 0.42 : 0.5 + 0.2 * r.x;
    winX = stripe(g.x + 0.5 * wx, wx, fw.x);
    winY = stripe(g.y - 0.3, 0.46, fw.y);
    // A pale stone surround, and the shadow of the lintel on the recessed glass.
    float surround = stripe(g.x + 0.5 * wx + 0.035, wx + 0.07, fw.x) * stripe(g.y - 0.27, 0.52, fw.y);
    wall = mix(wall, wall * 1.35 + 0.03, (surround - winX * winY) * step(0.3, v) * step(v, gBh - 0.8) * saturate(1.0 - fw.y * 6.0));
    recess = 1.0 - 0.55 * smoothstep(0.72, 0.97, fract(g.y - 0.3) / 0.46) * saturate(1.0 - fw.y * 6.0);
  }
  float win = winX * winY * step(0.3, v) * step(v, gBh - 0.8);
  if (house && fract(cellId.x * 0.37 + r.z) < 0.3) win = 0.0;
  // What is behind the glass.
  float wh = hash12(cellId + id * 91.0 + (abs(n.x) > abs(n.z) ? 13.0 : 0.0));
  float group = glassy ? hash12(vec2(floor(cellId.x / 4.0), cellId.y) + id * 57.0) : wh;
  // Some buildings are home to night owls, some empty out after work.
  float habit = mix(0.3, 1.15, hash12(gBc * 0.173 + 5.0));
  float litChance = shop ? 0.75 : (glassy ? 0.6 : 1.0) * uLitFrac * habit;
  float lit = step(mix(wh, group, 0.7), litChance) * uLamps;
  float tone = hash12(cellId + 3.1 + id * 7.0);
  vec3 warm = tone < 0.55 ? vec3(1.0, 0.56, 0.22) : (tone < 0.9 ? vec3(1.0, 0.76, 0.48) : vec3(0.62, 0.8, 1.0));
  if (glassy) warm = mix(warm, vec3(0.8, 0.9, 1.0), 0.4);
  if (shop) warm = mix(vec3(1.0, 0.8, 0.55), hash32(vec2(floor(cellId.x / 3.0), id * 5.0)), 0.18);
  vec3 glass = vec3(0.028, 0.034, 0.04);
  s.albedo = mix(wall, glass, win);
  if (win > 0.0 && !isOff(128)) {
    // The room behind the glass.
    bool isRound = gBkind > 1.5 && gBkind < 2.5;
    vec3 rl = vec3(dot(rdw.xz, gBrot), rdw.y, dot(rdw.xz, vec2(-gBrot.y, gBrot.x)));
    vec2 nn = normalize(n.xz);
    vec2 dU = isRound ? vec2(-nn.y, nn.x) : (abs(n.x) > abs(n.z) ? vec2(0.0, 1.0) : vec2(1.0, 0.0));
    float span = shop ? 3.0 : (glassy ? 4.0 : 1.0);
    vec2 room = vec2(floor(g.x / span), shop ? 0.0 : cellId.y);
    float W = bay * span;
    float oa = fract(g.x / span) * W;
    float H = shop ? 4.3 : floorH - 0.3;
    float oc = shop ? v : f.y * floorH;
    float deep = isRound ? min(gBhalf.x, gBhalf.y) * 0.6 : (abs(n.x) > abs(n.z) ? gBhalf.x : gBhalf.y);
    float D = clamp(deep * 0.9, 2.0, shop ? 8.0 : 6.0);
    float seed = hash12(room + id * 91.0 + (abs(n.x) > abs(n.z) ? 13.0 : 0.0));
    float l2 = hash12(room * 1.7 + id * 13.0 + 4.0);
    s.emit = roomRadiance(vec3(dot(rl.xz, dU), -dot(rl.xz, nn), rl.y), vec3(oa, 0.0, oc), vec3(W, D, H),
                          seed, l2, lit, warm, shop ? 2 : (glassy ? 1 : 0), footprint);
    // Blinds part-way down some windows.
    if (!glassy && !shop) {
      float wy = (f.y - 0.3) / 0.46;
      float blind = fract(seed * 23.0) < 0.4 ? mix(0.15, 0.75, fract(seed * 57.0)) : 0.0;
      float cover = smoothstep(1.0 - blind - fw.y * 2.0, 1.0 - blind + fw.y * 2.0, wy);
      vec3 bc = house ? mix(vec3(0.6, 0.55, 0.45), vec3(0.5, 0.2, 0.15), step(0.5, fract(seed * 7.0))) : vec3(0.62, 0.6, 0.55);
      vec3 behind = bc * (skyLookup(vec3(0.0, 1.0, 0.0)) * 0.4 * (1.0 - uNight) + warm * (lit * 0.09));
      s.emit = mix(s.emit, behind, cover);
    }
    // What the glass reflects it does not let through.
    float fr = s.f0 + (1.0 - s.f0) * pow(1.0 - saturate(dot(nw, -rdw)), 5.0);
    s.emit *= win * (1.0 - 0.85 * recess * fr);
  }
  s.refl = win * 0.85 * recess;
  s.f0 = glassy ? 0.16 : 0.1;
  s.spec = mix(0.04, 0.6, win);
  s.gloss = mix(10.0, 180.0, win);
  if (glassy) {
    // Curtain wall: tinted glass in a fine metal frame.
    s.albedo = mix(vec3(0.07, 0.075, 0.08), mix(vec3(0.015, 0.03, 0.04), vec3(0.03, 0.025, 0.02), r.x), win);
  } else if (!house) {
    // A cornice line above each floor.
    s.albedo *= 1.0 - 0.18 * lineMask(f.y - 0.04, 0.035, fw.y) * (1.0 - win);
  }
  if (shop) {
    // A sign band over the shop.
    float band2 = step(3.55, v) * step(v, 4.15);
    float sh = hash12(vec2(floor(g.x / 3.0), id * 31.0));
    vec3 sc = sh < 0.25 ? vec3(0.42, 0.07, 0.05) : sh < 0.5 ? vec3(0.06, 0.1, 0.24) : sh < 0.7 ? vec3(0.06, 0.2, 0.11) : sh < 0.85 ? vec3(0.5, 0.45, 0.34) : vec3(0.1, 0.1, 0.11);
    float has = step(0.45, hash12(vec2(floor(g.x / 3.0), id * 17.0)));
    s.albedo = mix(s.albedo, mix(wall * 0.7, sc * 0.35, has), band2);
    s.emit += (sc + 0.15) * (band2 * has * uLamps * 0.06);
  }
  return s;
}

// ---------------------------------------------------------------- cars, trees, lamps

// Size of a pixel on the surface being shaded, metres.
float gFootprint = 0.0;

Surf carSurf(vec3 n) {
  vec3 q = gCarQ;
  vec4 r = gCarR;
  bool van = r.y > 0.82;
  float pc = r.z;
  vec3 paint = pc < 0.2 ? vec3(0.55)
             : pc < 0.38 ? vec3(0.015)
             : pc < 0.52 ? vec3(0.2, 0.21, 0.23)
             : pc < 0.64 ? vec3(0.4, 0.02, 0.015)
             : pc < 0.76 ? vec3(0.02, 0.07, 0.25)
             : pc < 0.86 ? vec3(0.55, 0.38, 0.02)
             : pc < 0.93 ? vec3(0.03, 0.16, 0.09)
             : vec3(0.45, 0.2, 0.05);
  if (van) paint = mix(vec3(0.6), paint, step(0.6, r.w));
  Surf s = newSurf(paint);
  s.spec = 0.9;
  s.gloss = 90.0;
  s.refl = 0.55;
  s.f0 = 0.06;
  // Wheels.
  vec2 w = vec2(abs(q.x) - 1.34, q.y - 0.34);
  if (abs(q.z) > 0.72 && length(w) < 0.36) {
    s.albedo = mix(vec3(0.012), vec3(0.3), step(length(w), 0.17));
    s.spec = 0.1;
    s.refl = 0.0;
    return s;
  }
  // Glass: a band around the cabin.
  bool glass = van ? (q.y > 1.25 && q.y < 1.85 && (q.x > 0.4 || abs(q.z) > 0.8) && q.x < 2.2 && abs(n.y) < 0.6)
                   : (q.y > 1.0 && q.y < 1.4 && abs(n.y) < 0.75);
  if (glass) {
    s.albedo = vec3(0.01, 0.012, 0.015);
    s.refl = 0.95;
    s.f0 = 0.1;
    return s;
  }
  // Lamps: white ahead, red behind. Each is averaged over the patch of car a pixel
  // covers, so a far car's lights stay lit instead of blinking as the pixel lands on
  // or off a lamp from one frame to the next.
  float fw = max(gFootprint, 0.02);
  float lampZone = cover(abs(q.z), 0.42, 0.8, fw) * cover(q.y, (van ? 0.75 : 0.72) - 0.1, (van ? 0.75 : 0.72) + 0.1, fw);
  if (q.x > 1.9 && n.x > 0.5) {
    s.emit = vec3(1.0, 0.93, 0.78) * lampZone * mix(0.2, 2.6, uLamps);
    s.albedo = mix(s.albedo, vec3(0.6), lampZone);
  } else if (q.x < -1.9 && n.x < -0.5) {
    s.emit = vec3(1.0, 0.03, 0.01) * lampZone * mix(0.08, 0.75, uLamps);
    s.albedo = mix(s.albedo, vec3(0.25, 0.01, 0.01), lampZone);
  }
  return s;
}

Surf treeSurf(vec3 p) {
  Surf s;
  if (gTree.w > 0.5) {
    s = newSurf(vec3(0.085, 0.06, 0.04) * (0.7 + 0.6 * vnoise(p.xz * 9.0 + p.y * 3.0)));
    return s;
  }
  float hsh = gTree.x;
  vec3 leaf = mix(vec3(0.045, 0.105, 0.02), vec3(0.12, 0.17, 0.03), hsh);
  leaf = mix(leaf, vec3(0.2, 0.15, 0.03), smoothstep(0.86, 1.0, hsh));     // a few turning gold
  if (gTree.z > 0.5) leaf = mix(vec3(0.02, 0.06, 0.03), vec3(0.04, 0.095, 0.04), hsh);
  float mottle = vnoise3(p * 1.9);
  // Darker inside and low down, brighter at the tips.
  leaf *= (0.45 + 0.75 * gTree.y) * (0.7 + 0.6 * mottle);
  s = newSurf(leaf);
  s.trans = 0.55;
  s.spec = 0.06;
  return s;
}

Surf personSurf() {
  vec3 q = gWalkQ;
  vec4 r = gWalkR;
  vec3 top = hash32(r.xy * 17.0 + 3.0);
  vec3 shirt = mix(vec3(0.05), top * top, 0.8);
  float tr = fract(r.w * 13.1);
  vec3 trousers = tr < 0.4 ? vec3(0.03, 0.04, 0.08) : (tr < 0.7 ? vec3(0.06) : vec3(0.22, 0.19, 0.14));
  float tone = fract(r.y * 7.3);
  vec3 skin = mix(vec3(0.42, 0.24, 0.15), vec3(0.11, 0.06, 0.035), tone);
  vec3 hair = fract(r.z * 5.7) < 0.7 ? vec3(0.03, 0.02, 0.015) : vec3(0.3, 0.2, 0.08);
  vec3 col = q.y < 0.92 ? trousers : shirt;
  if (q.y < 0.14) col = vec3(0.025);                          // shoes
  if (q.y > 1.45) col = q.y > 1.62 && q.x < 0.06 ? hair : skin;
  if (q.y < 1.0 && q.y > 0.88 && abs(q.z) > 0.2) col = skin;  // hands
  Surf s = newSurf(col);
  s.spec = 0.15;
  s.gloss = 12.0;
  return s;
}

Surf lampSurf() {
  vec3 q = gLampQ;
  Surf s = newSurf(vec3(0.05, 0.055, 0.06));
  s.spec = 0.4;
  s.gloss = 40.0;
  float g = gLampGrow;
  if (q.y > LAMP_H - 0.12 - g && q.x > 1.3 - g) {
    // The glowing underside of the head. Far away, where the head has been fattened,
    // the whole of it glows, dimmed by how much bigger it was made.
    float under = smoothstep(LAMP_H - 0.02, LAMP_H - 0.1, q.y);
    float far = saturate(g / 0.06);
    float dim = 0.24 * 0.86 / ((0.24 + 2.0 * g) * (0.86 + 2.0 * g));
    s.emit = vec3(1.0, 0.74, 0.42) * uLamps * 3.5 * mix(under, 0.7 * dim, far);
    s.albedo = mix(s.albedo, vec3(0.0), far);
  }
  return s;
}

// ---------------------------------------------------------------- light

const vec3 LAMP_COL = vec3(1.0, 0.7, 0.38);

vec3 applyFog(vec3 col, vec3 ro, vec3 rd, float t) {
  // Haze that thins out with height (closed form of the integral along the ray).
  float b = 1.0 / 700.0;
  float k = rd.y * b;
  float integ = abs(k) < 1.0e-6 ? t : (1.0 - exp(-t * k)) / k;
  float amount = uHaze * 4.5e-5 * exp(-max(ro.y, 0.0) * b) * integ;
  vec3 f = 1.0 - exp(-amount * vec3(0.75, 1.0, 1.45));
  vec3 fogCol = skyLookup(normalize(vec3(rd.x, max(rd.y, 0.0) + 0.045, rd.z)));
  return mix(col, fogCol, f);
}

vec3 lightSurface(vec3 p, vec3 n, vec3 rd, Surf s, float sha, float occ, float city) {
  vec3 zen = skyLookup(vec3(0.0, 1.0, 0.0));
  vec3 hor = skyLookup(normalize(vec3(n.x, 0.1, n.z) + vec3(0.0, 1.0e-3, 0.0)));
  vec3 amb = mix(hor * 0.75, zen * 1.6, 0.5 + 0.5 * n.y) * 1.25;
  float ndl = saturate(dot(n, uKeyDir));
  vec3 key = uKeyCol * ndl * sha;
  // Light bounced off the sunlit ground into surfaces that face down or sideways.
  vec3 bounce = uKeyCol * saturate(uKeyDir.y) * 0.1 * saturate(0.6 - 0.6 * n.y) * vec3(0.85, 0.75, 0.6);
  vec3 dif = key + (amb + bounce) * occ;
#ifdef FEATURE_CITY
  if (city > 0.0 && uLamps > 0.0 && p.y < CITY_Y + 30.0 && !isOff(512)) {
    dif += LAMP_COL * (uLamps * occ) * lampLight(p, n) * 0.3;
    if (p.y < CITY_Y + 0.4 && n.y > 0.8) dif += vec3(1.0, 0.92, 0.8) * (uLamps * 0.3) * headlightPool(p);
    dif += vec3(1.0, 0.72, 0.45) * 0.006 * uLamps * occ;
  }
#endif
  vec3 col = s.albedo * dif;
  if (s.trans > 0.0) {
    // Leaves glow when the light is behind them.
    float back = pow(saturate(dot(rd, uKeyDir)), 2.0) * saturate(0.5 - 0.5 * dot(n, uKeyDir) + 0.3);
    col += s.albedo * vec3(1.3, 1.5, 0.5) * uKeyCol * (s.trans * back * (0.3 + 0.7 * sha));
  }
  vec3 hv = normalize(uKeyDir - rd);
  float sp = pow(saturate(dot(n, hv)), s.gloss) * s.spec * (s.gloss + 8.0) / 25.0;
  col += uKeyCol * (sp * ndl * sha);
  if (s.refl > 0.0) {
    float fr = s.f0 + (1.0 - s.f0) * pow(1.0 - saturate(dot(n, -rd)), 5.0);
    vec3 rr = reflect(rd, n);
    vec3 env = skyDome(p, rr) * mix(0.55, 1.0, occ);
    col = mix(col, env, s.refl * fr);
  }
  return col + s.emit;
}

// Colour of the surface a ray has hit at distance t. `lite` skips shadows and
// occlusion; it is used for what the water mirrors.
// Direction of travel of what the pixel shows (cars), zero for everything that stands still.
vec2 gMotion = vec2(0.0);
bool gMover = false;
const float WALK_SPEED = 1.35;
const float CAR_SPEED = 11.0;

vec3 shade(vec3 ro, vec3 rd, float t, float mat, bool lite) {
  vec3 p = ro + rd * t;
  gFootprint = uMarchPixel * t;
  gAmpCut = 0.0;
  int oct = min(octFor(t) + 1, 11);
  float ground = terrainH(p.xz, oct);
  float city = gCity;
  Surf s;
  vec3 n;
  if (mat < 1.5) {
    n = terrainNormal(p.xz, t);
    if (city > 0.0) {
      s = streetSurf(p, t);
    } else {
      s = terrainSurf(p, n, t);
      // Small roughness the height function is too coarse to carry: craggy on steep
      // rock, soft tussocks on grass. It fades out where a pixel covers more than a bump.
      float fadeD = saturate(1.0 - uPixel * t * 1.2);
      if (fadeD > 0.0) {
        float steep = saturate((1.0 - n.y) * 2.5);
        vec3 w = vec3(vnoise3(p * 1.1 + 11.0), vnoise3(p * 1.1 + 37.0), vnoise3(p * 1.1 + 73.0)) - 0.5;
        vec2 tuft = noised(p.xz * 2.6).yz * 0.05 + noised(p.xz * 0.55).yz * 0.1;
        n = normalize(n + (w * 0.55 * steep + vec3(tuft.x, 0.0, tuft.y) * (1.0 - steep)) * fadeD);
      }
    }
  } else {
    bool car = !lite && mat > 2.5 && mat < 3.5;
    bool person = !lite && mat > 5.5;
    // The normal first, then the point itself, which leaves its details for shading.
    if (person) {
      n = personNormal(p, t);
      walkersSD(p, true);
      // People move too, at walking pace.
      gMotion = gWalkDir * (WALK_SPEED / CAR_SPEED);
      gMover = true;
    } else if (car) {
      n = carNormal(p, t);
      carsSD(p, true);
      // Cars and people are the things that move: note which way, for the pass that
      // follows each point of the picture from frame to frame.
      gMotion = gCarDir;
      gMover = true;
    } else {
      n = objectNormal(p, ground, city, t);
      objectsMap(p, ground, city, false, true);
    }
    if (mat < 2.5) s = buildingSurf(p, n, rd, t);
    else if (mat < 3.5) s = carSurf(n);
    else if (mat < 4.5) s = treeSurf(p);
    else if (mat < 5.5) s = lampSurf();
    else s = personSurf();
  }
  if (uDebug == 2) return n * 0.5 + 0.5;
  float occ = 1.0;
  float sha = 1.0;
  if (!lite) {
    bool crowded = city > -90.0 || (p.y - ground < TREE_LAYER && mat > 1.5) || landUse(p.xz) > 0.5;
    if (crowded && t < 700.0 && uQuality > 0 && !isOff(32)) occ = objectsAO(p, n, ground, city);
    if (!isOff(16) && dot(uKeyCol, vec3(1.0)) > 1.0e-4 && (dot(n, uKeyDir) > 0.0 || s.trans > 0.0)) {
      sha = softShadow(p + n * (0.03 + 0.002 * t), uKeyDir, 0.05 + 0.004 * t, uQuality > 1 ? 48 : (uQuality > 0 ? 32 : 20));
      sha *= cloudShadow(p);
    }
  }
  return lightSurface(p, n, rd, s, sha, occ, city);
}

// ---------------------------------------------------------------- water

vec3 waterNormal(vec2 p, float t) {
  float calm = 1.0 / (1.0 + t * 0.0012);
  vec2 g = vec2(0.0);
  g += noised(p * 0.045 + vec2(0.05, 0.02) * uTime).yz * 0.9;
  g += noised(M2 * p * 0.16 - vec2(0.09, -0.06) * uTime).yz * 0.55;
  float fineFade = saturate(1.0 - uPixel * t * 0.9);
  if (fineFade > 0.0) {
    g += noised(p * 0.6 + vec2(-0.2, 0.31) * uTime).yz * 0.3 * fineFade;
    g += noised(M2 * p * 1.9 + vec2(0.5, 0.4) * uTime).yz * 0.14 * fineFade * fineFade;
  }
  return normalize(vec3(-g.x * 0.16 * calm, 1.0, -g.y * 0.16 * calm));
}

// below: colour of whatever the ray hit under the surface (or negative for nothing),
// through: how farK the ray travelled under water to reach it.
vec3 shadeWater(vec3 ro, vec3 rd, float tW, vec3 below, float through) {
  vec3 p = ro + rd * tW;
  vec3 n = waterNormal(p.xz, tW);
  float bed = terrainH(p.xz, 6);
  float depth = max(-bed, 0.0);
  float sunUp = saturate(uKeyDir.y * 3.0);
  vec3 zen = skyLookup(vec3(0.0, 1.0, 0.0));
  // Light scattered back out of the water body.
  vec3 body = vec3(0.012, 0.075, 0.085) * (uKeyCol * (0.35 + 0.65 * sunUp) + zen * 2.2);
  vec3 absorb = vec3(0.42, 0.075, 0.055);
  float path = min(through, depth * 2.2 + 0.2);
  vec3 tr = exp(-absorb * path);
  vec3 under = below.x < 0.0 ? body : below * tr + body * (1.0 - tr);
  // Mirror.
  float cosv = saturate(dot(n, -rd));
  float fr = 0.02 + 0.98 * pow(1.0 - cosv, 5.0);
  vec3 rr = reflect(rd, n);
  rr.y = abs(rr.y) + 0.002;
  rr = normalize(rr);
  vec3 refl = skyDome(p, rr);
#ifdef FEATURE_REFLECT
  if (uQuality > 0 && rr.y < 0.4 && !isOff(64)) {
    float rm;
    float steps0 = gSteps;
    float tr2 = march(p + vec3(0.0, 0.05, 0.0), rr, 0.5, 2600.0, 48, false, rm);
    gSteps = steps0;
    if (tr2 > 0.0) refl = applyFog(shade(p, rr, tr2, rm, true), p, rr, tr2);
  }
#endif
  vec3 col = mix(under, refl, fr);
  // Glitter: the sun and the moon in the facets of the waves.
  float farK = saturate(tW / 2500.0);
  float glossS = mix(700.0, 90.0, farK);
  vec3 hs = normalize(uSunDir - rd);
  col += uSunCol * pow(saturate(dot(n, hs)), glossS) * (glossS / 40.0) * smoothstep(-0.02, 0.05, uSunDir.y) * cloudShadow(p);
  vec3 hm = normalize(uMoonDir - rd);
  col += uMoonCol * pow(saturate(dot(n, hm)), glossS * 0.25) * (glossS / 500.0) * smoothstep(-0.02, 0.05, uMoonDir.y);
  // Foam where the water meets the shore.
  float foamN = fbm(p.xz * 0.9 + vec2(uTime * 0.12, 0.0), 3);
  float surge = 0.25 + 0.2 * sin(uTime * 0.7 + p.x * 0.05 + p.z * 0.07);
  float foam = smoothstep(surge + 0.5, surge, depth + 0.7 * (foamN - 0.5)) * step(-0.5, bed);
  vec3 foamCol = vec3(0.75) * (uKeyCol * (0.3 + 0.7 * sunUp) + zen * 2.0);
  return mix(col, foamCol, foam * 0.75);
}
