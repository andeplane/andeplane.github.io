// Draws the simulation with WebGL2: smooth crystal grains, a glow where the water
// moves, sparks where atoms attach or detach, and the free atoms as specks.

import type { KarstSim } from './sim'

const FULLSCREEN_VS = `#version 300 es
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`

const FIELD_FS = `#version 300 es
precision highp float;
uniform sampler2D field;   // r: crystal, g: just attached, b: just detached, a: flow speed
uniform vec2 screen, grid;
uniform float gain, fade;
out vec4 o;

// Smooth (cubic B-spline) lookup from four bilinear taps.
vec4 smoothTex(vec2 cell) {
  vec2 st = cell - 0.5;
  vec2 i = floor(st), f = st - i;
  vec2 w0 = (1.0 - f) * (1.0 - f) * (1.0 - f) / 6.0;
  vec2 w1 = (4.0 - 6.0 * f * f + 3.0 * f * f * f) / 6.0;
  vec2 w2 = (1.0 + 3.0 * f + 3.0 * f * f - 3.0 * f * f * f) / 6.0;
  vec2 w3 = f * f * f / 6.0;
  vec2 g0 = w0 + w1, g1 = w2 + w3;
  vec2 h0 = (i - 0.5 + w1 / g0) / grid, h1 = (i + 1.5 + w3 / g1) / grid;
  return g0.y * (g0.x * texture(field, vec2(h0.x, h0.y)) + g1.x * texture(field, vec2(h1.x, h0.y)))
       + g1.y * (g0.x * texture(field, vec2(h0.x, h1.y)) + g1.x * texture(field, vec2(h1.x, h1.y)));
}
float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
void main() {
  vec2 cell = gl_FragCoord.xy / screen * grid;
  vec4 v = smoothTex(cell);
  float e = 1.0;
  float sx = smoothTex(cell + vec2(e, 0.0)).r - smoothTex(cell - vec2(e, 0.0)).r;
  float sy = smoothTex(cell + vec2(0.0, e)).r - smoothTex(cell - vec2(0.0, e)).r;
  float aa = max(fwidth(v.r) * 0.75, 0.015);
  float rock = smoothstep(0.56 - aa, 0.56 + aa, v.r);

  vec3 bg = vec3(0.039);
  // Crystal: a shade lighter than the page, lit softly from the upper left so grains read as solid.
  vec3 normal = normalize(vec3(-sx, -sy, 0.55));
  float light = dot(normal, normalize(vec3(-0.5, 0.6, 0.62)));
  vec3 rockCol = vec3(0.058, 0.061, 0.078) + vec3(0.030, 0.034, 0.055) * (light - 0.6);
  // A thin glint along the crystal edge.
  float edge = smoothstep(0.56, 0.66, v.r) * (1.0 - smoothstep(0.66, 0.92, v.r));
  rockCol += vec3(0.020, 0.026, 0.055) * edge;

  // Pores: dark, glowing where the fluid moves.
  float speed = v.a * v.a;
  vec3 flow = vec3(0.16, 0.30, 0.95) * speed * 0.42 + vec3(0.30, 0.65, 1.0) * speed * speed * 0.25;
  vec3 pore = vec3(0.026, 0.027, 0.034) + flow;

  vec3 col = mix(pore, rockCol, rock);
  // Sparks: teal where an atom just attached, warm where one just detached.
  col += vec3(0.10, 0.75, 0.62) * v.g * 0.55;
  col += vec3(1.00, 0.45, 0.28) * v.b * 0.45;

  col = bg + (col - bg) * fade * gain;
  col += (hash12(gl_FragCoord.xy) - 0.5) / 255.0;
  o = vec4(col, 1.0);
}`

const ATOM_VS = `#version 300 es
layout(location = 0) in vec3 a; // x, y (cells), brightness
uniform vec2 grid;
uniform float size;
out float bright;
void main() {
  bright = a.z;
  gl_Position = vec4(a.xy / grid * 2.0 - 1.0, 0.0, 1.0);
  gl_PointSize = size;
}`

const ATOM_FS = `#version 300 es
precision highp float;
uniform float points, alpha;
in float bright;
out vec4 o;
void main() {
  float m = 1.0;
  if (points > 0.5) {
    vec2 d = gl_PointCoord - 0.5;
    m = smoothstep(0.5, 0.15, length(d));
  }
  o = vec4(vec3(0.62, 0.78, 1.0) * bright * m * alpha, 1.0);
}`

function compile(gl: WebGL2RenderingContext, vs: string, fs: string) {
  const make = (type: number, src: string) => {
    const s = gl.createShader(type)!
    gl.shaderSource(s, src); gl.compileShader(s)
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader')
    return s
  }
  const p = gl.createProgram()!
  gl.attachShader(p, make(gl.VERTEX_SHADER, vs)); gl.attachShader(p, make(gl.FRAGMENT_SHADER, fs))
  gl.linkProgram(p)
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? 'link')
  return p
}

export class Renderer {
  private gl: WebGL2RenderingContext
  private field: WebGLProgram
  private atomsProgram: WebGLProgram
  private tex: WebGLTexture
  private pixels: Uint8Array
  private vao: WebGLVertexArrayObject
  private buffer: WebGLBuffer
  private lineData: Float32Array
  private pointData: Float32Array
  gain = 1.7
  showAtoms = true
  showSparks = true

  constructor(private canvas: HTMLCanvasElement, private sim: KarstSim) {
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: true })
    if (!gl) throw new Error('WebGL2 is not available')
    this.gl = gl
    this.field = compile(gl, FULLSCREEN_VS, FIELD_FS)
    this.atomsProgram = compile(gl, ATOM_VS, ATOM_FS)
    this.tex = gl.createTexture()!
    gl.bindTexture(gl.TEXTURE_2D, this.tex)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT)
    this.pixels = new Uint8Array(sim.nx * sim.ny * 4)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, sim.nx, sim.ny, 0, gl.RGBA, gl.UNSIGNED_BYTE, this.pixels)
    this.vao = gl.createVertexArray()!
    this.buffer = gl.createBuffer()!
    this.lineData = new Float32Array(sim.maxAtoms * 6)
    this.pointData = new Float32Array(sim.maxAtoms * 3)
    gl.bindVertexArray(this.vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer)
    gl.bufferData(gl.ARRAY_BUFFER, this.lineData.byteLength, gl.DYNAMIC_DRAW)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0)
    gl.bindVertexArray(null)
  }

  render() {
    const { gl, sim, pixels } = this
    const { nx, ny } = sim
    const speedScale = 1 / (sim.p.q0 * 14)
    const { n, soft, born, died, ux, uy, solid } = sim
    for (let c = 0, i = 0; c < n; c++, i += 4) {
      pixels[i] = soft[c] * 255
      pixels[i + 1] = this.showSparks ? born[c] * 255 : 0
      pixels[i + 2] = this.showSparks ? died[c] * 255 : 0
      const s = solid[c] ? 0 : Math.sqrt(Math.hypot(ux[c], uy[c]) * speedScale)
      pixels[i + 3] = s > 1 ? 255 : s * 255
    }
    const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight
    gl.viewport(0, 0, w, h)
    gl.disable(gl.BLEND)
    gl.bindTexture(gl.TEXTURE_2D, this.tex)
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, nx, ny, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
    const u = (p: WebGLProgram, name: string) => gl.getUniformLocation(p, name)
    gl.useProgram(this.field)
    gl.activeTexture(gl.TEXTURE0)
    gl.uniform1i(u(this.field, 'field'), 0)
    gl.uniform2f(u(this.field, 'screen'), w, h)
    gl.uniform2f(u(this.field, 'grid'), nx, ny)
    gl.uniform1f(u(this.field, 'gain'), this.gain)
    gl.uniform1f(u(this.field, 'fade'), 1)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    if (!this.showAtoms || sim.atoms === 0) return

    const { ax, ay, avx, avy, atoms } = sim
    const { lineData, pointData } = this
    const tail = 0.11
    for (let i = 0; i < atoms; i++) {
      const sp = Math.hypot(avx[i], avy[i])
      const b = 0.35 + Math.min(0.65, sp * 0.06)
      lineData[i * 6] = ax[i]; lineData[i * 6 + 1] = ay[i]; lineData[i * 6 + 2] = b
      lineData[i * 6 + 3] = ax[i] - avx[i] * tail; lineData[i * 6 + 4] = ay[i] - avy[i] * tail; lineData[i * 6 + 5] = 0
      pointData[i * 3] = ax[i]; pointData[i * 3 + 1] = ay[i]; pointData[i * 3 + 2] = b
    }
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE)
    gl.useProgram(this.atomsProgram)
    gl.bindVertexArray(this.vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer)
    gl.uniform2f(u(this.atomsProgram, 'grid'), nx, ny)
    gl.uniform1f(u(this.atomsProgram, 'alpha'), 0.3 * this.gain)
    gl.uniform1f(u(this.atomsProgram, 'points'), 0)
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, lineData, 0, atoms * 6)
    gl.drawArrays(gl.LINES, 0, atoms * 2)
    gl.uniform1f(u(this.atomsProgram, 'points'), 1)
    gl.uniform1f(u(this.atomsProgram, 'size'), Math.max(2, 2.6 * (w / this.canvas.clientWidth)))
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, pointData, 0, atoms * 3)
    gl.drawArrays(gl.POINTS, 0, atoms)
    gl.bindVertexArray(null)
    gl.disable(gl.BLEND)
  }

  dispose() { this.gl.getExtension('WEBGL_lose_context')?.loseContext() }
}
