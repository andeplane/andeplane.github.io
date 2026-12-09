// A faint lattice Boltzmann flow (D2Q9, BGK) that carries smoke, with optional
// living patterns riding on the same flow: Lenia gliders or Gray-Scott spots.
// Everything is simulated on the GPU with WebGL2 fragment shaders.

import { createGpu, framebuffer, NOISE_GLSL, pass, program, texture, type Gpu } from './gl'
import { ORBIUM, ORBIUM_SIZE } from './orbium'
import type { BackgroundSim, Pointer } from './types'

export type FlowOverlay = 'none' | 'lenia' | 'gray-scott'

const LBM_CELL = 6 // CSS px per lattice cell
const DYE_CELL = 3
const LENIA_CELL = 4
const GS_CELL = 3
const LBM_STEPS_PER_SECOND = 60
const LENIA_STEPS_PER_SECOND = 24
const GS_STEPS_PER_SECOND = 240
const LENIA_R = 13
const LENIA_ADVECT = Number(new URLSearchParams(window.location.search).get('bgadvect') ?? 0.6)
const OMEGA = Number(new URLSearchParams(window.location.search).get('bgomega')) || 1.96

const HEADER = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
`

// Bilinear read of a NEAREST texture in cell coordinates, periodic.
const BILINEAR = `
vec4 bilinear(sampler2D t, vec2 cell) {
  ivec2 n = textureSize(t, 0);
  vec2 c = cell - 0.5;
  vec2 f = fract(c);
  ivec2 i = ivec2(floor(c));
  ivec2 i00 = (i % n + n) % n;
  ivec2 i11 = ((i + 1) % n + n) % n;
  vec4 a = texelFetch(t, i00, 0), b = texelFetch(t, ivec2(i11.x, i00.y), 0);
  vec4 c0 = texelFetch(t, ivec2(i00.x, i11.y), 0), d = texelFetch(t, i11, 0);
  return mix(mix(a, b, f.x), mix(c0, d, f.x), f.y);
}`

// Populations are stored as deviations from the rest weights (f_i - w_i) to keep
// precision in half-float textures. A = f1..f4, B = f5..f8, C = (f0, rho, ux, uy).
const LBM_FS = HEADER + `
uniform sampler2D A; uniform sampler2D B; uniform sampler2D C;
uniform ivec2 N;
uniform float omega, kDrive, time, init;
uniform vec4 mouse;     // position (cells), velocity (lattice units)
uniform float mouseR, mouseOn;
uniform vec4 posts[6]; // hidden cylinders the smoke is released from: x, y, radius (cells)
layout(location = 0) out vec4 oA;
layout(location = 1) out vec4 oB;
layout(location = 2) out vec4 oC;
ivec2 wrap(ivec2 p) { return (p % N + N) % N; }
const float W0 = 4.0 / 9.0, W1 = 1.0 / 9.0, W2 = 1.0 / 36.0;

// A gentle, divergence-free "breeze" the fluid is nudged towards: a slow mean
// drift plus a few large periodic swirls whose phases wander in time.
vec2 breeze(vec2 x) {
  float turn = 0.3 * sin(time * 0.021) + 0.15 * sin(time * 0.0071 + 1.0);
  vec2 u = 0.05 * vec2(cos(turn), sin(turn));
  vec2 L = vec2(N);
  vec3 modes[4] = vec3[4](vec3(1, 1, 0.0), vec3(2, -1, 1.7), vec3(1, 2, 3.1), vec3(3, 1, 4.4));
  for (int i = 0; i < 4; i++) {
    vec2 k = 6.2831853 * modes[i].xy / L;
    float ph = modes[i].z + time * (0.05 + 0.03 * float(i));
    // Stream function psi = a sin(k.x + ph) gives u = a cos(k.x + ph) (k.y, -k.x).
    u += (0.012 / (1.0 + 0.6 * float(i))) * cos(dot(k, x) + ph) * vec2(k.y, -k.x) / length(k);
  }
  return u;
}

float feqDev(float w, float rho, float cu, float uu) {
  return w * (rho * (1.0 + 3.0 * cu + 4.5 * cu * cu - 1.5 * uu) - 1.0);
}

void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  vec2 x = vec2(p) + 0.5;
  float g[9];
  if (init > 0.5) {
    // Start already moving with the breeze, at equilibrium.
    vec2 u0 = breeze(x);
    vec2 c0[9] = vec2[9](vec2(0, 0), vec2(1, 0), vec2(0, 1), vec2(-1, 0), vec2(0, -1),
                         vec2(1, 1), vec2(-1, 1), vec2(-1, -1), vec2(1, -1));
    float w0[9] = float[9](W0, W1, W1, W1, W1, W2, W2, W2, W2);
    for (int i = 0; i < 9; i++) g[i] = feqDev(w0[i], 1.0, dot(c0[i], u0), dot(u0, u0));
  } else {
    g[0] = texelFetch(C, p, 0).x;
    g[1] = texelFetch(A, wrap(p - ivec2(1, 0)), 0).x;
    g[2] = texelFetch(A, wrap(p - ivec2(0, 1)), 0).y;
    g[3] = texelFetch(A, wrap(p + ivec2(1, 0)), 0).z;
    g[4] = texelFetch(A, wrap(p + ivec2(0, 1)), 0).w;
    g[5] = texelFetch(B, wrap(p - ivec2(1, 1)), 0).x;
    g[6] = texelFetch(B, wrap(p - ivec2(-1, 1)), 0).y;
    g[7] = texelFetch(B, wrap(p + ivec2(1, 1)), 0).z;
    g[8] = texelFetch(B, wrap(p - ivec2(1, -1)), 0).w;
  }
  float rho = 1.0;
  for (int i = 0; i < 9; i++) rho += g[i];
  vec2 j = vec2(g[1] - g[3] + g[5] - g[6] - g[7] + g[8], g[2] - g[4] + g[5] + g[6] - g[7] - g[8]);
  vec2 u = j / rho;
  bool bad = !(rho > 0.6 && rho < 1.4) || any(isnan(u)) || any(isinf(u));
  if (bad) { rho = 1.0; u = vec2(0.0); for (int i = 0; i < 9; i++) g[i] = 0.0; }

  // Body force (velocity-shift forcing): nudge towards the breeze, and let the
  // cursor act as a soft, porous paddle that drags the fluid with it.
  vec2 ue = u + kDrive * (breeze(x) - u);
  vec2 d = x - mouse.xy;
  d -= vec2(N) * round(d / vec2(N));
  float m = mouseOn * smoothstep(mouseR, mouseR * 0.35, length(d));
  ue = mix(ue, mouse.zw, 0.5 * m);
  for (int i = 0; i < 6; i++) {
    vec2 e = x - posts[i].xy;
    e -= vec2(N) * round(e / vec2(N));
    ue *= 1.0 - 0.9 * smoothstep(posts[i].z, posts[i].z * 0.6, length(e));
  }
  float s = length(ue);
  if (s > 0.12) ue *= 0.12 / s;

  float uu = dot(ue, ue);
  vec2 c[9] = vec2[9](vec2(0, 0), vec2(1, 0), vec2(0, 1), vec2(-1, 0), vec2(0, -1),
                      vec2(1, 1), vec2(-1, 1), vec2(-1, -1), vec2(1, -1));
  float w[9] = float[9](W0, W1, W1, W1, W1, W2, W2, W2, W2);
  float o[9];
  for (int i = 0; i < 9; i++) o[i] = g[i] + omega * (feqDev(w[i], rho, dot(c[i], ue), uu) - g[i]);
  oA = vec4(o[1], o[2], o[3], o[4]);
  oB = vec4(o[5], o[6], o[7], o[8]);
  oC = vec4(o[0], rho, u);
}`

// Smoke: two passive dye channels carried by the flow (semi-Lagrangian). A few
// slowly wandering "incense sticks" release puffs; the dye fades over ~30 s.
const DYE_FS = HEADER + BILINEAR + `
uniform sampler2D dye; uniform sampler2D C;
uniform vec2 dyeN; uniform vec2 N;
uniform float steps, decay;
uniform vec4 emit[6]; // x, y, radius (cells), strength per step
uniform vec2 drift;   // mean flow direction
uniform vec4 mouse; uniform float mouseR, mouseOn;
out vec4 o;
void main() {
  vec2 uv = gl_FragCoord.xy / dyeN;
  vec2 cell = uv * N;
  vec2 u = bilinear(C, cell).zw;
  vec4 d = texture(dye, uv - u * steps / N) * decay;
  for (int i = 0; i < 6; i++) {
    vec2 e = cell - emit[i].xy;
    e -= N * round(e / N);
    // Release smoke at the two shoulders of the cylinder, where the boundary
    // layers separate, so the smoke traces the shear layers and their vortices.
    vec2 side = vec2(-drift.y, drift.x) * emit[i].z * 1.05;
    vec2 a = e - side, b = e + side;
    float puff = emit[i].w * steps * (exp(-dot(a, a) / 2.0) + exp(-dot(b, b) / 2.0));
    if (i % 3 != 2) d.x += puff; else d.y += puff;
  }
  vec2 dm = cell - mouse.xy;
  dm -= N * round(dm / N);
  float speed = length(mouse.zw);
  d.x += mouseOn * min(speed * 8.0, 1.0) * 0.05 * exp(-dot(dm, dm) / 8.0);
  o = vec4(min(d.xy, vec2(1.5)), 0.0, 1.0);
}`

// Generic advection of a field by the flow.
const ADVECT_FS = HEADER + BILINEAR + `
uniform sampler2D field; uniform sampler2D C;
uniform vec2 fieldN; uniform vec2 N;
uniform float steps, scale;
out vec4 o;
void main() {
  vec2 uv = gl_FragCoord.xy / fieldN;
  vec2 u = bilinear(C, uv * N).zw;
  o = bilinear(field, (uv - u * steps * scale / N) * fieldN);
}`

const LENIA_FS = HEADER + `
uniform sampler2D A; uniform sampler2D K;
uniform float mu, sigma, dt, decay;
out vec4 o;
const int R = ${LENIA_R};
void main() {
  ivec2 n = textureSize(A, 0);
  ivec2 p = ivec2(gl_FragCoord.xy);
  float U = 0.0;
  for (int dy = -R; dy <= R; dy++) {
    for (int dx = -R; dx <= R; dx++) {
      float k = texelFetch(K, ivec2(dx + R, dy + R), 0).x;
      if (k > 0.0) U += k * texelFetch(A, ((p + ivec2(dx, dy)) % n + n) % n, 0).x;
    }
  }
  float a = texelFetch(A, p, 0).x;
  float growth = 2.0 * exp(-(U - mu) * (U - mu) / (2.0 * sigma * sigma)) - 1.0;
  o = vec4(clamp(a + dt * growth, 0.0, 1.0) * decay, 0.0, 0.0, 1.0);
}`

const STAMP_FS = HEADER + `
uniform sampler2D A; uniform sampler2D creature;
uniform vec2 center; uniform float angle, size;
out vec4 o;
void main() {
  vec2 n = vec2(textureSize(A, 0));
  vec4 a = texelFetch(A, ivec2(gl_FragCoord.xy), 0);
  vec2 d = gl_FragCoord.xy - center;
  d -= n * round(d / n);
  vec2 r = mat2(cos(angle), sin(angle), -sin(angle), cos(angle)) * d;
  vec2 t = r / size + 0.5;
  float v = 0.0;
  if (all(greaterThan(t, vec2(0.0))) && all(lessThan(t, vec2(1.0)))) v = texture(creature, vec2(t.x, 1.0 - t.y)).x;
  o = vec4(max(a.x, v), a.yzw);
}`

// Gray-Scott chemistry that is fed by the smoke: the feed rate follows the local
// dye density, so spots grow and divide inside the plumes and starve outside them.
const GS_FS = HEADER + `
uniform sampler2D S; uniform sampler2D dye;
uniform float F0, k;
out vec4 o;
void main() {
  ivec2 n = textureSize(S, 0);
  ivec2 p = ivec2(gl_FragCoord.xy);
  #define T(x, y) texelFetch(S, ((p + ivec2(x, y)) % n + n) % n, 0).xy
  vec2 c = T(0, 0);
  vec2 dd = texture(dye, (vec2(p) + 0.5) / vec2(n)).xy;
  float F = F0 * smoothstep(0.03, 0.35, dd.x + dd.y);
  vec2 lap = 0.2 * (T(1, 0) + T(-1, 0) + T(0, 1) + T(0, -1))
           + 0.05 * (T(1, 1) + T(-1, 1) + T(1, -1) + T(-1, -1)) - c;
  float uvv = c.x * c.y * c.y;
  vec2 next = c + vec2(1.0 * lap.x - uvv + F * (1.0 - c.x), 0.5 * lap.y + uvv - (F + k) * c.y);
  o = vec4(clamp(next, 0.0, 1.0), 0.0, 1.0);
}`

const GS_SEED_FS = HEADER + `
uniform sampler2D S; uniform vec2 center; uniform float radius;
out vec4 o;
void main() {
  vec2 n = vec2(textureSize(S, 0));
  vec4 s = texelFetch(S, ivec2(gl_FragCoord.xy), 0);
  vec2 d = gl_FragCoord.xy - center;
  d -= n * round(d / n);
  if (length(d) < radius) s.xy = vec2(0.5, 0.25);
  o = s;
}`

// Coarse occupancy map (8 x 6 blocks) so the CPU can keep the population alive.
const REDUCE_FS = HEADER + `
uniform sampler2D S; uniform vec2 blocks; uniform float gain; uniform int channel;
out vec4 o;
void main() {
  vec2 n = vec2(textureSize(S, 0));
  vec2 b0 = floor(gl_FragCoord.xy) / blocks * n;
  vec2 bs = n / blocks;
  float sum = 0.0;
  for (int y = 0; y < 16; y++) for (int x = 0; x < 16; x++) {
    vec4 v = texelFetch(S, ivec2(b0 + (vec2(x, y) + 0.5) / 16.0 * bs), 0);
    sum += channel == 0 ? v.x : v.y;
  }
  o = vec4(clamp(sum / 256.0 * gain, 0.0, 1.0), 0.0, 0.0, 1.0);
}`

const RENDER_FS = HEADER + NOISE_GLSL + BILINEAR + `
uniform sampler2D dye; uniform sampler2D overlay; uniform sampler2D C;
uniform vec2 screen; uniform int mode, view; uniform float fade, gain;
out vec4 o;
void main() {
  vec2 uv = gl_FragCoord.xy / screen;
  if (view == 1) {
    vec2 n = vec2(textureSize(C, 0));
    vec2 c = uv * n;
    float w = (bilinear(C, c + vec2(1, 0)).w - bilinear(C, c - vec2(1, 0)).w) - (bilinear(C, c + vec2(0, 1)).z - bilinear(C, c - vec2(0, 1)).z);
    float sp = length(bilinear(C, c).zw);
    o = vec4(max(w, 0.0) * 40.0, sp * 8.0, max(-w, 0.0) * 40.0, 1.0);
    return;
  }
  vec2 d = pow(max(texture(dye, uv).xy, 0.0), vec2(0.6));
  vec3 bg = vec3(0.039);
  vec3 indigo = vec3(0.39, 0.40, 0.95), teal = vec3(0.18, 0.72, 0.66);
  vec3 col = bg + d.x * indigo * 0.17 + d.y * teal * 0.11;
  if (mode == 1) {
    float a = texture(overlay, uv).x;
    // Lenia creatures glow softly, brighter at their dense core.
    col += pow(a, 1.4) * vec3(0.55, 0.72, 1.0) * 0.24 + smoothstep(0.6, 1.0, a) * vec3(0.85, 0.92, 1.0) * 0.06;
  } else if (mode == 2) {
    vec2 s = bilinear(overlay, uv * vec2(textureSize(overlay, 0))).xy;
    float v = smoothstep(0.12, 0.34, s.y);
    col += v * vec3(0.78, 0.66, 1.0) * 0.09;
  }
  col = bg + (col - bg) * fade * gain;
  col += (hash12(gl_FragCoord.xy + fract(fade * 7.3) * 91.0) - 0.5) / 255.0;
  o = vec4(col, 1.0);
}`

interface PingPong { tex: [WebGLTexture, WebGLTexture]; fbo: [WebGLFramebuffer, WebGLFramebuffer]; i: number }

function pingPong(gpu: Gpu, w: number, h: number, internal: number, filter: number, data: ArrayBufferView | null = null): PingPong {
  const tex: [WebGLTexture, WebGLTexture] = [texture(gpu, w, h, internal, filter, data), texture(gpu, w, h, internal, filter, data)]
  return { tex, fbo: [framebuffer(gpu, [tex[0]]), framebuffer(gpu, [tex[1]])], i: 0 }
}

// Development aid: ?bggain=6 brightens the background to inspect its structure.
const debugView = new URLSearchParams(window.location.search).get('bgview') === 'flow' ? 1 : 0
const debugGain = Number(new URLSearchParams(window.location.search).get('bggain')) || 1

export function createFlow(canvas: HTMLCanvasElement, overlay: FlowOverlay): BackgroundSim | null {
  const gpu = createGpu(canvas)
  if (!gpu) return null
  const { gl } = gpu
  let width = Math.max(1, canvas.clientWidth)
  let height = Math.max(1, canvas.clientHeight)
  const nx = Math.ceil(width / LBM_CELL), ny = Math.ceil(height / LBM_CELL)
  const dx = Math.ceil(width / DYE_CELL), dy = Math.ceil(height / DYE_CELL)

  let progs
  try {
    progs = {
      lbm: program(gpu, LBM_FS), dye: program(gpu, DYE_FS), render: program(gpu, RENDER_FS),
      advect: program(gpu, ADVECT_FS), lenia: program(gpu, LENIA_FS), stamp: program(gpu, STAMP_FS),
      gs: program(gpu, GS_FS), gsSeed: program(gpu, GS_SEED_FS), reduce: program(gpu, REDUCE_FS),
    }
  } catch (error) {
    console.warn('[background] shader failed', error)
    return null
  }

  // LBM state: two sets of three textures.
  const lbmTex = [0, 1].map(() => [0, 1, 2].map(() => texture(gpu, nx, ny, gpu.precise, gl.NEAREST)))
  const lbmFbo = lbmTex.map(t => framebuffer(gpu, t))
  let lbmI = 0
  const dye = pingPong(gpu, dx, dy, gpu.smooth, gl.LINEAR)

  // Overlays.
  let lx = 0, ly = 0, lenia: PingPong | null = null, kernel: WebGLTexture | null = null, creature: WebGLTexture | null = null
  let gx = 0, gy = 0, gs: PingPong | null = null
  const BX = 8, BY = 6
  const reduceTex = texture(gpu, BX, BY, gl.RGBA8, gl.NEAREST)
  const reduceFbo = framebuffer(gpu, [reduceTex])
  const reducePixels = new Uint8Array(BX * BY * 4)

  if (overlay === 'lenia') {
    lx = Math.ceil(width / LENIA_CELL); ly = Math.ceil(height / LENIA_CELL)
    lenia = pingPong(gpu, lx, ly, gpu.smooth, gl.LINEAR)
    const size = 2 * LENIA_R + 1
    const k = new Float32Array(size * size * 4)
    let sum = 0
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const r = Math.hypot(x - LENIA_R, y - LENIA_R) / LENIA_R
      const v = r > 0 && r < 1 ? Math.exp(4 - 1 / (r * (1 - r))) : 0
      k[(y * size + x) * 4] = v
      sum += v
    }
    for (let i = 0; i < k.length; i += 4) k[i] /= sum
    kernel = gl.createTexture()!
    gl.bindTexture(gl.TEXTURE_2D, kernel)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, size, size, 0, gl.RGBA, gl.FLOAT, k)
    creature = texture(gpu, ORBIUM_SIZE, ORBIUM_SIZE, gl.R8, gl.LINEAR, ORBIUM)
  } else if (overlay === 'gray-scott') {
    gx = Math.ceil(width / GS_CELL); gy = Math.ceil(height / GS_CELL)
    const init = new Float32Array(gx * gy * 4)
    for (let i = 0; i < gx * gy; i++) { init[i * 4] = 1; init[i * 4 + 3] = 1 }
    for (let s = 0; s < Math.max(6, (gx * gy) / 4000); s++) {
      const cx = Math.random() * gx, cy = Math.random() * gy, r = 3 + Math.random() * 4
      for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) {
        if ((x - cx) ** 2 + (y - cy) ** 2 > r * r) continue
        const i = (((y % gy) + gy) % gy) * gx + (((x % gx) + gx) % gx)
        init[i * 4] = 0.5; init[i * 4 + 1] = 0.25
      }
    }
    // Precise format, NEAREST: Gray-Scott needs the precision; we interpolate by hand.
    const data = gpu.precise === gl.RGBA32F ? init : toHalf(init)
    gs = pingPong(gpu, gx, gy, gpu.precise, gl.NEAREST, data)
  }

  const pointer = { x: -1e4, y: -1e4, vx: 0, vy: 0, on: 0 }
  let time = Math.random() * 1000
  let lbmDebt = 0, leniaDebt = 0, gsDebt = 0, sinceCheck = 0
  let leniaDecay = 1
  let fade = 0
  let lastSteps = 1
  // Smoke sources: hidden cylinders that drift very slowly; the flow sheds vortices
  // behind them and carries their smoke away.
  const postCount = Math.max(2, Math.min(6, Math.round((nx * ny) / 6000)))
  const posts = Array.from({ length: 6 }, (_, i) => ({
    x: i < postCount ? ((i + 0.5) / postCount + (Math.random() - 0.5) * 0.15) * nx : -1e4,
    y: i < postCount ? ((i * 0.618 + Math.random() * 0.2) % 1) * ny : -1e4,
    r: 8 + Math.random() * 3, a: Math.random() * 6.28, phase: Math.random() * 100,
  }))
  const postData = new Float32Array(24)
  const emitData = new Float32Array(24)
  const updatePosts = (dt: number) => {
    posts.forEach((e, i) => {
      e.a += (Math.random() - 0.5) * 0.4 * dt
      if (i < postCount) {
        e.x = (e.x + Math.cos(e.a) * 0.4 * dt + nx) % nx
        e.y = (e.y + Math.sin(e.a) * 0.4 * dt + ny) % ny
      }
      // A slight sideways wobble breaks the symmetry so the wakes start shedding vortices.
      const wobble = 0.2 * e.r * Math.sin(time * 0.2 + e.phase)
      postData.set([e.x, e.y + wobble, e.r, 0], i * 4)
      const puff = 0.55 + 0.45 * Math.sin(time * 0.31 + e.phase) * Math.sin(time * 0.11 + e.phase * 1.7)
      emitData.set([e.x, e.y + wobble, e.r, puff * 0.015], i * 4)
    })
  }
  updatePosts(0)

  const lbmStep = (init = false) => {
    const src = lbmTex[lbmI], dst = lbmFbo[1 - lbmI]
    pass(gpu, progs.lbm, dst, nx, ny, { A: src[0], B: src[1], C: src[2] }, u => {
      gl.uniform2i(u('N'), nx, ny)
      gl.uniform1f(u('omega'), OMEGA)
      gl.uniform1f(u('kDrive'), 0.0003)
      gl.uniform1f(u('time'), time)
      gl.uniform1f(u('init'), init ? 1 : 0)
      gl.uniform4f(u('mouse'), pointer.x / LBM_CELL, (height - pointer.y) / LBM_CELL, pointer.vx, pointer.vy)
      gl.uniform1f(u('mouseR'), 7)
      gl.uniform1f(u('mouseOn'), pointer.on)
      gl.uniform4fv(u('posts'), postData)
    })
    lbmI = 1 - lbmI
  }

  const velocity = () => lbmTex[lbmI][2]

  const advect = (pp: PingPong, w: number, h: number, steps: number, scale: number) => {
    pass(gpu, progs.advect, pp.fbo[1 - pp.i], w, h, { field: pp.tex[pp.i], C: velocity() }, u => {
      gl.uniform2f(u('fieldN'), w, h)
      gl.uniform2f(u('N'), nx, ny)
      gl.uniform1f(u('steps'), steps)
      gl.uniform1f(u('scale'), scale)
    })
    pp.i = 1 - pp.i
  }

  const stampOrbium = (cx: number, cy: number) => {
    if (!lenia || !creature) return
    pass(gpu, progs.stamp, lenia.fbo[1 - lenia.i], lx, ly, { A: lenia.tex[lenia.i], creature }, u => {
      gl.uniform2f(u('center'), cx, cy)
      gl.uniform1f(u('angle'), Math.random() * Math.PI * 2)
      gl.uniform1f(u('size'), ORBIUM_SIZE)
    })
    lenia.i = 1 - lenia.i
  }

  const seedGs = (cx: number, cy: number) => {
    if (!gs) return
    pass(gpu, progs.gsSeed, gs.fbo[1 - gs.i], gx, gy, { S: gs.tex[gs.i] }, u => {
      gl.uniform2f(u('center'), cx, cy)
      gl.uniform1f(u('radius'), 4)
    })
    gs.i = 1 - gs.i
  }

  // Read an 8x6 occupancy map of the overlay and keep the population healthy.
  const census = () => {
    const field = lenia ?? gs
    if (!field) return
    const gain = lenia ? 8 : 4
    pass(gpu, progs.reduce, reduceFbo, BX, BY, { S: field.tex[field.i] }, u => {
      gl.uniform2f(u('blocks'), BX, BY)
      gl.uniform1f(u('gain'), gain)
      gl.uniform1i(u('channel'), lenia ? 0 : 1)
    })
    gl.readPixels(0, 0, BX, BY, gl.RGBA, gl.UNSIGNED_BYTE, reducePixels)
    const means: number[] = []
    for (let i = 0; i < BX * BY; i++) means.push(reducePixels[i * 4] / 255 / gain)
    const w = lenia ? lx : gx, h = lenia ? ly : gy
    const blockCells = (w / BX) * (h / BY)
    const mass = means.reduce((a, b) => a + b, 0) * blockCells
    const emptiest = () => {
      const order = means.map((m, i) => [m + Math.random() * 1e-3, i] as const).sort((a, b) => a[0] - b[0])
      const i = order[Math.floor(Math.random() * Math.min(6, order.length))][1]
      return [((i % BX) + 0.2 + 0.6 * Math.random()) * (w / BX), (Math.floor(i / BX) + 0.2 + 0.6 * Math.random()) * (h / BY)]
    }
    if (lenia) {
      const creatures = mass / 71
      const target = Math.min(14, Math.max(3, (lx * ly) / 7000))
      leniaDecay = creatures > target * 3 ? 0.985 : 1 // dissolve if it ever turns into worms
      if (creatures < target) { const [cx, cy] = emptiest(); stampOrbium(cx, cy) }
    } else {
      if (mass < (gx * gy) * 0.004) {
        // Seed where there is smoke to feed on: just downstream of a smoke post.
        const p = posts[Math.floor(Math.random() * postCount)]
        seedGs((p.x + p.r * 1.8) * (LBM_CELL / GS_CELL), (p.y + (Math.random() - 0.5) * p.r) * (LBM_CELL / GS_CELL))
      }
    }
  }

  lbmStep(true)
  if (lenia) for (let i = 0; i < Math.min(14, Math.max(3, (lx * ly) / 7000)); i++) stampOrbium(Math.random() * lx, Math.random() * ly)

  return {
    frame(dt) {
      dt = Math.min(dt, 0.5)
      time += dt
      fade = Math.min(1, fade + dt / 2.5)
      lbmDebt += dt * LBM_STEPS_PER_SECOND
      const steps = Math.floor(lbmDebt)
      lbmDebt -= steps
      updatePosts(dt)
      for (let i = 0; i < steps; i++) lbmStep()
      if (steps > 0) lastSteps = steps
      pointer.on *= pointer.on < 1 ? 0.9 : 1
      if (steps > 0) {
        pass(gpu, progs.dye, dye.fbo[1 - dye.i], dx, dy, { dye: dye.tex[dye.i], C: velocity() }, u => {
          gl.uniform2f(u('dyeN'), dx, dy); gl.uniform2f(u('N'), nx, ny)
          gl.uniform1f(u('steps'), steps); gl.uniform1f(u('decay'), Math.exp(-steps / LBM_STEPS_PER_SECOND / 40))
          gl.uniform4fv(u('emit'), emitData)
          const turn = 0.3 * Math.sin(time * 0.021) + 0.15 * Math.sin(time * 0.0071 + 1.0)
          gl.uniform2f(u('drift'), Math.cos(turn), Math.sin(turn))
          gl.uniform4f(u('mouse'), pointer.x / LBM_CELL, (height - pointer.y) / LBM_CELL, pointer.vx, pointer.vy)
          gl.uniform1f(u('mouseR'), 7); gl.uniform1f(u('mouseOn'), pointer.on)
        })
        dye.i = 1 - dye.i
      }
      if (lenia) {
        leniaDebt += dt * LENIA_STEPS_PER_SECOND
        const n = Math.floor(leniaDebt)
        leniaDebt -= n
        if (n > 0 && LENIA_ADVECT > 0) advect(lenia, lx, ly, lastSteps, LENIA_ADVECT * (LBM_CELL / LENIA_CELL))
        for (let i = 0; i < n; i++) {
          pass(gpu, progs.lenia, lenia.fbo[1 - lenia.i], lx, ly, { A: lenia.tex[lenia.i], K: kernel! }, u => {
            gl.uniform1f(u('mu'), 0.15); gl.uniform1f(u('sigma'), 0.015); gl.uniform1f(u('dt'), 0.1)
            gl.uniform1f(u('decay'), leniaDecay)
          })
          lenia.i = 1 - lenia.i
        }
      }
      if (gs) {
        gsDebt += dt * GS_STEPS_PER_SECOND
        const n = Math.floor(gsDebt)
        gsDebt -= n
        if (n > 0) advect(gs, gx, gy, lastSteps, LBM_CELL / GS_CELL)
        for (let i = 0; i < n; i++) {
          pass(gpu, progs.gs, gs.fbo[1 - gs.i], gx, gy, { S: gs.tex[gs.i], dye: dye.tex[dye.i] }, u => {
            gl.uniform1f(u('F0'), 0.0367); gl.uniform1f(u('k'), 0.0649)
          })
          gs.i = 1 - gs.i
        }
      }
      sinceCheck += dt
      if (sinceCheck > 1.5) { sinceCheck = 0; census() }
    },
    render(full = false) {
      if (full) fade = 1
      const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight
      const ov = lenia ? lenia.tex[lenia.i] : gs ? gs.tex[gs.i] : dye.tex[dye.i]
      pass(gpu, progs.render, null, w, h, { dye: dye.tex[dye.i], overlay: ov, C: velocity() }, u => {
        gl.uniform1i(u('view'), debugView)
        gl.uniform2f(u('screen'), w, h)
        gl.uniform1i(u('mode'), lenia ? 1 : gs ? 2 : 0)
        gl.uniform1f(u('fade'), fade)
        gl.uniform1f(u('gain'), debugGain)
      })
    },
    pointer(p: Pointer) {
      pointer.x = p.x; pointer.y = p.y
      // CSS px per second -> lattice cells per LBM step, gently scaled down.
      const k = 0.25 / LBM_CELL / LBM_STEPS_PER_SECOND
      pointer.vx = clamp(p.vx * k, 0.08); pointer.vy = clamp(-p.vy * k, 0.08)
      pointer.on = p.active ? 1 : 0.99
    },
    resize(w, h) { width = w; height = h },
    dispose() { gl.getExtension('WEBGL_lose_context')?.loseContext() },
  }
}

function clamp(v: number, m: number) { return Math.max(-m, Math.min(m, v)) }

function toHalf(src: Float32Array): Uint16Array {
  const out = new Uint16Array(src.length)
  const f = new Float32Array(1), i = new Uint32Array(f.buffer)
  for (let k = 0; k < src.length; k++) {
    f[0] = src[k]
    const x = i[0]
    const sign = (x >> 16) & 0x8000
    const exp = ((x >> 23) & 0xff) - 127 + 15
    const mant = x & 0x7fffff
    out[k] = exp <= 0 ? sign : exp >= 31 ? sign | 0x7c00 : sign | (exp << 10) | (mant >> 13)
  }
  return out
}
