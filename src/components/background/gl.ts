// Small WebGL2 helpers for the background simulations: full-screen passes that
// read some textures and write into others (ping-pong).

export const FULLSCREEN_VS = `#version 300 es
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`

export interface Gpu {
  gl: WebGL2RenderingContext
  /** Internal format for precise state (LBM populations). */
  precise: number
  /** Internal format for smooth fields (dye, Lenia, Gray-Scott). Always linearly filterable. */
  smooth: number
}

export function createGpu(canvas: HTMLCanvasElement): Gpu | null {
  const gl = canvas.getContext('webgl2', {
    alpha: false, antialias: false, depth: false, stencil: false,
    powerPreference: 'low-power', preserveDrawingBuffer: false,
  })
  if (!gl) return null
  const full = gl.getExtension('EXT_color_buffer_float')
  const half = full ? null : gl.getExtension('EXT_color_buffer_half_float')
  if (!full && !half) return null
  const gpu: Gpu = { gl, precise: full ? gl.RGBA32F : gl.RGBA16F, smooth: gl.RGBA16F }
  // Make sure we can actually render into these formats on this device.
  for (const format of [gpu.precise, gpu.smooth]) {
    const t = texture(gpu, 4, 4, format, gl.NEAREST)
    const f = gl.createFramebuffer()
    gl.bindFramebuffer(gl.FRAMEBUFFER, f)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0)
    const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.deleteFramebuffer(f)
    gl.deleteTexture(t)
    if (!ok) {
      if (format === gl.RGBA32F) { gpu.precise = gl.RGBA16F; continue }
      return null
    }
  }
  return gpu
}

export function texture(gpu: Gpu, w: number, h: number, internal: number, filter: number,
  data: ArrayBufferView | null = null): WebGLTexture {
  const { gl } = gpu
  const t = gl.createTexture()!
  gl.bindTexture(gl.TEXTURE_2D, t)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT)
  const format = internal === gl.R8 ? gl.RED : gl.RGBA
  const type = internal === gl.R8 || internal === gl.RGBA8 ? gl.UNSIGNED_BYTE
    : internal === gl.RGBA32F ? gl.FLOAT : gl.HALF_FLOAT
  gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, format, type, data)
  return t
}

export function framebuffer(gpu: Gpu, textures: WebGLTexture[]): WebGLFramebuffer {
  const { gl } = gpu
  const f = gl.createFramebuffer()!
  gl.bindFramebuffer(gl.FRAMEBUFFER, f)
  textures.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0))
  gl.drawBuffers(textures.map((_, i) => gl.COLOR_ATTACHMENT0 + i))
  gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  return f
}

export interface Program {
  program: WebGLProgram
  uniform(name: string): WebGLUniformLocation | null
}

export function program(gpu: Gpu, fs: string): Program {
  const { gl } = gpu
  const compile = (type: number, src: string) => {
    const s = gl.createShader(type)!
    gl.shaderSource(s, src)
    gl.compileShader(s)
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader')
    return s
  }
  const p = gl.createProgram()!
  gl.attachShader(p, compile(gl.VERTEX_SHADER, FULLSCREEN_VS))
  gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fs))
  gl.linkProgram(p)
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? 'link')
  const cache = new Map<string, WebGLUniformLocation | null>()
  return {
    program: p,
    uniform(name) {
      if (!cache.has(name)) cache.set(name, gl.getUniformLocation(p, name))
      return cache.get(name)!
    },
  }
}

/** Run one full-screen pass. `inputs` are bound to texture units in order. */
export function pass(gpu: Gpu, prog: Program, target: WebGLFramebuffer | null, w: number, h: number,
  inputs: Record<string, WebGLTexture>, set?: (u: (n: string) => WebGLUniformLocation | null) => void) {
  const { gl } = gpu
  gl.useProgram(prog.program)
  gl.bindFramebuffer(gl.FRAMEBUFFER, target)
  gl.viewport(0, 0, w, h)
  let unit = 0
  for (const [name, tex] of Object.entries(inputs)) {
    gl.activeTexture(gl.TEXTURE0 + unit)
    gl.bindTexture(gl.TEXTURE_2D, tex)
    gl.uniform1i(prog.uniform(name), unit)
    unit++
  }
  set?.(n => prog.uniform(n))
  gl.drawArrays(gl.TRIANGLES, 0, 3)
}

/** Cheap 2D noise used by several shaders. */
export const NOISE_GLSL = `
float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1, 0)), u.x),
             mix(hash12(i + vec2(0, 1)), hash12(i + vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p) {
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) { s += a * vnoise(p); p = p * 2.03 + 17.1; a *= 0.5; }
  return s / 0.9375;
}`
