// WebGL2 plumbing. Four small passes, each a single full-screen triangle:
//   sky    scattered skylight into a 256x128 texture, once per frame
//   scene  the raymarched world, at a resolution chosen to hold the frame rate
//   post   bloom, exposure, tone curve, dither, scaled up to the screen
//   query  two pixels that tell the player's body what it touches
import commonSrc from './shaders/common.glsl?raw';
import skySrc from './shaders/sky.glsl?raw';
import cityDataSrc from './shaders/citydata.glsl?raw';
import terrainSrc from './shaders/terrain.glsl?raw';
import citySrc from './shaders/city.glsl?raw';
import carsSrc from './shaders/cars.glsl?raw';
import walkersSrc from './shaders/walkers.glsl?raw';
import treesSrc from './shaders/trees.glsl?raw';
import worldSrc from './shaders/world.glsl?raw';
import shadeSrc from './shaders/shade.glsl?raw';
import sceneSrc from './shaders/scene.frag?raw';
import querySrc from './shaders/query.frag?raw';
import postSrc from './shaders/post.frag?raw';
import resolveSrc from './shaders/resolve.frag?raw';
import skyLutSrc from './shaders/skylut.frag?raw';
import vertSrc from './shaders/fullscreen.vert?raw';
import { cameraBasis, type Camera } from './camera.ts';
import type { SkyState, Vec3 } from './sky.ts';
import { PLATOON } from './world.ts';
import { CELL, FIELD_NX, FIELD_NZ, IDS_NX, IDS_NZ, GRID_NX, GRID_NZ, GRID_X0, GRID_Z0, MASK_NX, MASK_NZ, MASK_RES, TEX_W, type CityTables } from './citygen.ts';

export interface FrameParams {
  camera: Camera;
  sky: SkyState;
  /** World clock, seconds. */
  time: number;
  quality: number;
  debug: number;
  cloudCover: number;
  haze: number;
  /** Split the scene pass into this many strips (for slow software GPUs). */
  tiles?: number;
  /** False to draw this frame on its own, without the picture built over earlier frames. */
  accumulate?: boolean;
  /** Features switched off (OFF bits), for the speed test. */
  off?: number;
}

/** Bits of FrameParams.off: what the speed test can switch off to see what it costs. */
export const OFF = {
  cars: 1, people: 2, lamps: 4, trees: 8, shadows: 16, occlusion: 32, reflections: 64,
  rooms: 128, markings: 256, lampLight: 512, city: 4096,
} as const;

// Shifts of the rays within a pixel, a different one each frame (Halton 2,3): over
// sixteen frames they cover the pixel evenly.
function halton(index: number, base: number): number {
  let f = 1;
  let r = 0;
  for (let i = index; i > 0; i = Math.floor(i / base)) {
    f /= base;
    r += f * (i % base);
  }
  return r;
}
const JITTER: [number, number][] = Array.from({ length: 16 }, (_, i) => [halton(i + 1, 2) - 0.5, halton(i + 1, 3) - 0.5]);

export interface QueryResult {
  /** Distance from the body to the nearest surface, and the direction away from it. */
  dist: number;
  normal: Vec3;
  /** Height of the first surface under the head. */
  floor: number;
  /** Height of the bare ground. */
  ground: number;
  /** > 0 inside the city. */
  city: number;
}

/** Metres per second of traffic. */
export const CAR_SPEED = 11;
/** Walking pace of the people on the pavements, metres per second. */
export const WALK_SPEED = 1.35;

type Uniforms = Record<string, WebGLUniformLocation | null>;

interface Program {
  program: WebGLProgram;
  uniforms: Uniforms;
}

export class Renderer {
  readonly gl: WebGL2RenderingContext;
  readonly hdr: boolean;
  private syncPixel = new Uint8Array(4);
  readonly canQuery: boolean;
  private scene!: Program;
  private post!: Program;
  private resolve!: Program;
  private skyLut!: Program;
  private queryProg!: Program;
  private pending: { program: WebGLProgram; vs: WebGLShader; fs: WebGLShader; name: string; assign: (p: Program) => void }[] = [];
  private parallel: { COMPLETION_STATUS_KHR: number } | null;
  private skyTex: WebGLTexture;
  private skyFbo: WebGLFramebuffer;
  private sceneTex: WebGLTexture | null = null;
  private auxTex: WebGLTexture | null = null;
  private prevTime = 0;
  private sceneFbo: WebGLFramebuffer;
  private queryTex: WebGLTexture | null = null;
  private queryFbo: WebGLFramebuffer | null = null;
  private queryBuf = new Float32Array(8);
  private sceneW = 0;
  private sceneH = 0;
  private frame = 0;
  // The picture built over several frames: two textures at screen resolution, written in turn.
  private histTex: WebGLTexture[] = [];
  private histFbo: WebGLFramebuffer[] = [];
  private histW = 0;
  private histH = 0;
  private histIndex = 0;
  private histValid = false;
  private prevPos: Vec3 = [0, 0, 0];
  private prevCam: number[] = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  private prevTanFov = 1;
  private skyKey = '';
  private cityTex: WebGLTexture[] = [];
  readonly canvas: HTMLCanvasElement;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('WebGL2 is not available');
    this.gl = gl;
    const floatBuf = gl.getExtension('EXT_color_buffer_float');
    const halfBuf = gl.getExtension('EXT_color_buffer_half_float');
    this.hdr = Boolean(floatBuf || halfBuf);
    this.canQuery = Boolean(floatBuf);
    this.parallel = gl.getExtension('KHR_parallel_shader_compile');

    const defines = ['#define FEATURE_CITY', '#define FEATURE_TREES', '#define FEATURE_REFLECT'];
    if (!this.hdr) defines.push('#define LDR');
    const head = `#version 300 es\n${defines.join('\n')}\n`;
    const world = [commonSrc, skySrc, cityDataSrc, terrainSrc, citySrc, carsSrc, walkersSrc, treesSrc, worldSrc].join('\n');
    this.start('scene', vertSrc, head + world + shadeSrc + sceneSrc, (p) => (this.scene = p));
    this.start('post', vertSrc, head + postSrc, (p) => (this.post = p));
    if (this.hdr) this.start('resolve', vertSrc, head + resolveSrc, (p) => (this.resolve = p));
    this.start('sky', vertSrc, head + skyLutSrc, (p) => (this.skyLut = p));
    this.start('query', vertSrc, head + world + querySrc, (p) => (this.queryProg = p));

    this.skyTex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, this.skyTex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, this.hdr ? gl.RGBA16F : gl.RGBA8, 256, 128);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.skyFbo = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.skyFbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.skyTex, 0);
    this.sceneFbo = gl.createFramebuffer()!;

    if (this.canQuery) {
      this.queryTex = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, this.queryTex);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, 2, 1);
      this.queryFbo = gl.createFramebuffer()!;
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.queryFbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.queryTex, 0);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindVertexArray(gl.createVertexArray());
  }

  private start(name: string, vsSrc: string, fsSrc: string, assign: (p: Program) => void): void {
    const gl = this.gl;
    const compile = (type: number, src: string) => {
      const sh = gl.createShader(type)!;
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      return sh;
    };
    const vs = compile(gl.VERTEX_SHADER, `#version 300 es\n${vsSrc}`);
    const fs = compile(gl.FRAGMENT_SHADER, fsSrc);
    const program = gl.createProgram()!;
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    this.pending.push({ program, vs, fs, name, assign });
  }

  /** Resolves once every shader has compiled; rejects with the compiler's message. */
  async ready(): Promise<void> {
    const gl = this.gl;
    for (const job of this.pending) {
      if (this.parallel) {
        // Let the browser compile in the background instead of freezing the page.
        while (!gl.getProgramParameter(job.program, this.parallel.COMPLETION_STATUS_KHR)) {
          await new Promise((resolve) => setTimeout(resolve, 30));
        }
      }
      if (!gl.getProgramParameter(job.program, gl.LINK_STATUS)) {
        const log = [gl.getShaderInfoLog(job.vs), gl.getShaderInfoLog(job.fs), gl.getProgramInfoLog(job.program)].filter(Boolean).join('\n');
        throw new Error(`Shader "${job.name}" failed to compile:\n${log}`);
      }
      const uniforms: Uniforms = {};
      const count = gl.getProgramParameter(job.program, gl.ACTIVE_UNIFORMS) as number;
      for (let i = 0; i < count; i++) {
        const info = gl.getActiveUniform(job.program, i)!;
        uniforms[info.name] = gl.getUniformLocation(job.program, info.name);
      }
      job.assign({ program: job.program, uniforms });
    }
    this.pending = [];
  }

  /** Size of the drawing buffer the picture is scaled up to. */
  setOutputSize(width: number, height: number): void {
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }
    if (this.hdr && (this.histW !== width || this.histH !== height)) {
      const gl = this.gl;
      for (let i = 0; i < 2; i++) {
        if (this.histTex[i]) gl.deleteTexture(this.histTex[i]);
        this.histTex[i] = gl.createTexture()!;
        gl.bindTexture(gl.TEXTURE_2D, this.histTex[i]);
        // With a mip chain, for the glow around bright things.
        gl.texStorage2D(gl.TEXTURE_2D, Math.min(8, Math.floor(Math.log2(Math.max(width, height))) + 1), gl.RGBA16F, width, height);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        this.histFbo[i] ??= gl.createFramebuffer()!;
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.histFbo[i]);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.histTex[i], 0);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      this.histW = width;
      this.histH = height;
      this.histValid = false;
    }
  }

  /** Resolution the world is raymarched at. */
  setSceneSize(width: number, height: number): void {
    width = Math.max(16, Math.round(width));
    height = Math.max(16, Math.round(height));
    if (width === this.sceneW && height === this.sceneH) return;
    const gl = this.gl;
    if (this.sceneTex) gl.deleteTexture(this.sceneTex);
    this.sceneTex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, this.sceneTex);
    const levels = this.hdr ? Math.min(7, Math.floor(Math.log2(Math.max(width, height))) + 1) : 1;
    gl.texStorage2D(gl.TEXTURE_2D, levels, this.hdr ? gl.RGBA16F : gl.RGBA8, width, height);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, levels > 1 ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    // Second target of the scene pass: the direction each pixel's surface moves in.
    if (this.auxTex) gl.deleteTexture(this.auxTex);
    this.auxTex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, this.auxTex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, width, height);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.sceneFbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.sceneTex, 0);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, this.auxTex, 0);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.sceneW = width;
    this.sceneH = height;
  }

  get sceneSize(): [number, number] {
    return [this.sceneW, this.sceneH];
  }

  /** Forget the picture built so far (after a jump to somewhere else). */
  resetHistory(): void {
    this.histValid = false;
  }

  private worldUniforms(p: Program, f: FrameParams, width: number, height: number, jitter: [number, number] = [0, 0], detail = 1): void {
    const gl = this.gl;
    const u = p.uniforms;
    const cam = f.camera;
    const { right, up, forward } = cameraBasis(cam.yaw, cam.pitch);
    const tanFov = Math.tan(cam.fov / 2);
    gl.uniform2f(u.uRes, width, height);
    gl.uniform3fv(u.uCamPos, cam.pos);
    gl.uniformMatrix3fv(u.uCam, false, [...right, ...up, ...forward]);
    gl.uniform1f(u.uTanFov, tanFov);
    // Patterns and normals may be finer than this frame's pixels when frames are accumulated.
    gl.uniform1f(u.uPixel, ((2 * tanFov) / height) * detail);
    gl.uniform1f(u.uMarchPixel, (2 * tanFov) / height);
    gl.uniform2f(u.uJitter, jitter[0], jitter[1]);
    // Wrapped so the numbers stay small and precise however long the page is open.
    gl.uniform1f(u.uTime, f.time % 7200);
    gl.uniform1f(u.uCarDist, (f.time * CAR_SPEED) % (PLATOON * 1024));
    gl.uniform1f(u.uWalkDist, (f.time * WALK_SPEED) % (13 * 4096));
    gl.uniform3fv(u.uSunDir, f.sky.sunDir);
    gl.uniform3fv(u.uMoonDir, f.sky.moonDir);
    gl.uniform3fv(u.uKeyDir, f.sky.keyDir);
    gl.uniform3fv(u.uKeyCol, f.sky.keyCol);
    gl.uniform3fv(u.uSunCol, f.sky.sunCol);
    gl.uniform3fv(u.uMoonCol, f.sky.moonCol);
    gl.uniform1f(u.uNight, f.sky.night);
    gl.uniform1f(u.uLamps, f.sky.lamps);
    gl.uniform1f(u.uLitFrac, f.sky.litFrac);
    gl.uniform1f(u.uExposure, f.sky.exposure);
    gl.uniform1f(u.uHaze, f.haze);
    gl.uniform1f(u.uCloudCover, f.cloudCover);
    gl.uniform1f(u.uSkyTurn, (f.sky.tod / 24) * 2 * Math.PI);
    gl.uniform1i(u.uQuality, f.quality);
    gl.uniform1i(u.uDebug, f.debug);
    gl.uniform1i(u.uOff, f.off ?? 0);
    gl.uniform1i(u.uZero, 0);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.skyTex);
    gl.uniform1i(u.uSky, 0);
    const names = ['uCityCells', 'uCityList', 'uCitySegs', 'uCityBlds', 'uCityLamps', 'uCityMask', 'uCityField', 'uCityIds'];
    this.cityTex.forEach((tex, i) => {
      gl.activeTexture(gl.TEXTURE3 + i);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.uniform1i(u[names[i]], 3 + i);
    });
    gl.uniform4f(u.uCityGrid, GRID_X0, GRID_Z0, CELL, 1 / CELL);
    gl.uniform2i(u.uCityN, GRID_NX, GRID_NZ);
    gl.uniform2f(u.uMaskScale, 1 / (MASK_NX * MASK_RES), 1 / (MASK_NZ * MASK_RES));
    gl.activeTexture(gl.TEXTURE0);
  }

  /** Hands the city plan's tables to the shaders. */
  setCity(t: CityTables): void {
    const gl = this.gl;
    const make = (w: number, h: number, internal: number, format: number, type: number, data: ArrayBufferView, linear = false) => {
      const tex = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, format, type, data);
      const filter = linear ? gl.LINEAR : gl.NEAREST;
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return tex;
    };
    this.cityTex = [
      make(GRID_NX, GRID_NZ * 2, gl.RGBA32F, gl.RGBA, gl.FLOAT, t.cells),
      make(TEX_W, t.listRows, gl.R32F, gl.RED, gl.FLOAT, t.list),
      make(TEX_W, t.segRows, gl.RGBA32F, gl.RGBA, gl.FLOAT, t.segs),
      make(TEX_W, t.bldRows, gl.RGBA32F, gl.RGBA, gl.FLOAT, t.blds),
      make(TEX_W, t.lampRows, gl.RGBA32F, gl.RGBA, gl.FLOAT, t.lamps),
      make(MASK_NX, MASK_NZ, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, t.mask, true),
      make(FIELD_NX, FIELD_NZ, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, t.field, true),
      make(IDS_NX, IDS_NZ, gl.RGBA32UI, gl.RGBA_INTEGER, gl.UNSIGNED_INT, t.ids),
    ];
  }

  render(f: FrameParams): void {
    const gl = this.gl;
    this.frame++;
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.SCISSOR_TEST);

    // Sky texture: only when the sun or the moon has moved enough to tell (a tenth of
    // a degree), which is a few times per second at most.
    const skyKey = [...f.sky.sunDir, ...f.sky.moonDir].map((v) => Math.round(v * 600)).join() + f.haze.toFixed(3);
    if (skyKey !== this.skyKey) {
      this.skyKey = skyKey;
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.skyFbo);
      gl.viewport(0, 0, 256, 128);
      gl.useProgram(this.skyLut.program);
      gl.uniform3fv(this.skyLut.uniforms.uSunDir, f.sky.sunDir);
      gl.uniform3fv(this.skyLut.uniforms.uMoonDir, f.sky.moonDir);
      gl.uniform1f(this.skyLut.uniforms.uSunE, f.sky.sunE);
      gl.uniform1f(this.skyLut.uniforms.uMoonE, f.sky.moonDir[1] > -0.2 ? f.sky.moonE : 0);
      gl.uniform1f(this.skyLut.uniforms.uTurbidity, f.haze);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    // The world, with the rays shifted within the pixel when frames are accumulated.
    const accumulate = this.hdr && f.accumulate !== false && this.histTex.length === 2;
    const jitter: [number, number] = accumulate ? JITTER[this.frame % JITTER.length] : [0, 0];
    // With accumulation, patterns can carry detail down to about a pixel and a half of the screen.
    const detail = accumulate ? Math.min(1, Math.max(0.5, (1.5 * this.sceneH) / this.histH)) : 1;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.sceneFbo);
    gl.viewport(0, 0, this.sceneW, this.sceneH);
    gl.useProgram(this.scene.program);
    this.worldUniforms(this.scene, f, this.sceneW, this.sceneH, jitter, detail);
    const tiles = f.tiles ?? 1;
    if (tiles > 1) {
      gl.enable(gl.SCISSOR_TEST);
      for (let i = 0; i < tiles; i++) {
        const y0 = Math.floor((i * this.sceneH) / tiles);
        const y1 = Math.floor(((i + 1) * this.sceneH) / tiles);
        gl.scissor(0, y0, this.sceneW, y1 - y0);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.finish();
      }
      gl.disable(gl.SCISSOR_TEST);
    } else {
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.sceneTex);
    if (this.hdr) gl.generateMipmap(gl.TEXTURE_2D);

    // Blend this frame into the picture built so far.
    const cam = f.camera;
    const { right, up, forward } = cameraBasis(cam.yaw, cam.pitch);
    const camMatrix = [...right, ...up, ...forward];
    const tanFov = Math.tan(cam.fov / 2);
    if (accumulate) {
      const target = 1 - this.histIndex;
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.histFbo[target]);
      gl.viewport(0, 0, this.histW, this.histH);
      gl.useProgram(this.resolve.program);
      const ru = this.resolve.uniforms;
      gl.uniform1i(ru.uScene, 0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, this.histTex[this.histIndex]);
      gl.uniform1i(ru.uHistory, 1);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, this.auxTex);
      gl.uniform1i(ru.uAux, 2);
      // The traffic's step since the last frame; none after a pause or a jump in time.
      const elapsed = f.time - this.prevTime;
      gl.uniform1f(ru.uCarStep, elapsed > 0 && elapsed < 0.5 ? elapsed * CAR_SPEED : 0);
      gl.uniform2f(ru.uOutRes, this.histW, this.histH);
      gl.uniform2f(ru.uJitter, jitter[0], jitter[1]);
      gl.uniform3fv(ru.uCamPos, cam.pos);
      gl.uniformMatrix3fv(ru.uCam, false, camMatrix);
      gl.uniform1f(ru.uTanFov, tanFov);
      gl.uniform3fv(ru.uPrevPos, this.prevPos);
      gl.uniformMatrix3fv(ru.uPrevCam, false, this.prevCam);
      gl.uniform1f(ru.uPrevTanFov, this.prevTanFov);
      gl.uniform1f(ru.uExposure, f.sky.exposure);
      gl.uniform1f(ru.uKeep, this.histValid ? 1 : 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindTexture(gl.TEXTURE_2D, this.histTex[target]);
      if (f.debug === 0) gl.generateMipmap(gl.TEXTURE_2D);
      this.histIndex = target;
      this.histValid = true;
      this.prevPos = [...cam.pos];
      this.prevCam = camMatrix;
      this.prevTanFov = tanFov;
      this.prevTime = f.time;
    } else {
      this.histValid = false;
    }

    // To the screen.
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.useProgram(this.post.program);
    const pu = this.post.uniforms;
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, accumulate ? this.histTex[this.histIndex] : this.sceneTex);
    gl.uniform1i(pu.uResolved, 1);
    gl.uniform1f(pu.uUseResolved, accumulate ? 1 : 0);
    gl.activeTexture(gl.TEXTURE0);
    gl.uniform1i(pu.uScene, 0);
    gl.uniform2f(pu.uOutRes, this.canvas.width, this.canvas.height);
    gl.uniform1f(pu.uExposure, f.sky.exposure);
    gl.uniform1f(pu.uBloom, f.debug === 0 ? 0.1 : 0);
    gl.uniform1f(pu.uSharpen, accumulate ? 0.3 : this.sceneW < this.canvas.width * 0.95 ? 0.35 : 0);
    gl.uniform1f(pu.uSeed, (this.frame * 7.13) % 97);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /**
   * Wait until the picture just drawn is finished, by reading one pixel of it back. The
   * time from the start of the frame to the end of this call is the graphics card's
   * real work for the frame, which is what the resolution control needs to know.
   */
  sync(): void {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, this.syncPixel);
  }

  /** Ask the world what is around the body. Null when the GPU cannot answer. */
  query(f: FrameParams, body: Vec3, head: Vec3): QueryResult | null {
    if (!this.canQuery || !this.queryFbo) return null;
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.queryFbo);
    gl.viewport(0, 0, 2, 1);
    gl.useProgram(this.queryProg.program);
    this.worldUniforms(this.queryProg, f, 2, 1);
    gl.uniform3fv(this.queryProg.uniforms.uBody, body);
    gl.uniform3fv(this.queryProg.uniforms.uHead, head);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.readPixels(0, 0, 2, 1, gl.RGBA, gl.FLOAT, this.queryBuf);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    const q = this.queryBuf;
    if (!Number.isFinite(q[0]) || !Number.isFinite(q[4])) return null;
    return { dist: q[0], normal: [q[1], q[2], q[3]], floor: q[4], ground: q[5], city: q[6] };
  }
}
