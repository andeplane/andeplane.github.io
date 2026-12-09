// Where the sun and the moon are, how strong and what colour their light is after
// crossing the air, and how the camera should expose for it. Pure functions of the
// time of day, shared by the renderer and the tests.

export type Vec3 = [number, number, number];

export interface SkyState {
  /** Hours, 0..24. */
  tod: number;
  sunDir: Vec3;
  moonDir: Vec3;
  /** The light that casts shadows: the sun by day, the moon at night. */
  keyDir: Vec3;
  /** Radiance of a white surface facing the key light. */
  keyCol: Vec3;
  /** The same for the sun alone and the moon alone (clouds, glitter, discs). */
  sunCol: Vec3;
  moonCol: Vec3;
  /** Sunlight and moonlight above the atmosphere, for the sky texture. */
  sunE: number;
  moonE: number;
  /** 0 by day, 1 in full night. */
  night: number;
  /** 0 with street lamps off, 1 with them on. */
  lamps: number;
  /** Share of windows that are lit. */
  litFrac: number;
  exposure: number;
}

const SUN_E = 6.0;
const MOON_E = SUN_E * 0.0075;
/** Highest the sun climbs, and how far its path is turned from due east-west. */
const SUN_MAX = (52 * Math.PI) / 180;
const SUN_TURN = (30 * Math.PI) / 180;

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

function orbit(angle: number, maxEl: number, turn: number): Vec3 {
  const x = Math.cos(angle);
  const y = Math.sin(angle) * Math.sin(maxEl);
  const z = -Math.sin(angle) * Math.cos(maxEl);
  return [x * Math.cos(turn) - z * Math.sin(turn), y, x * Math.sin(turn) + z * Math.cos(turn)];
}

/** Sun direction: rises at 6, highest at 12, sets at 18. x is east, y up, z north. */
export function sunDirection(tod: number): Vec3 {
  return orbit(((tod - 6) / 24) * 2 * Math.PI, SUN_MAX, SUN_TURN);
}

/** The moon runs a little under half a day behind the sun: it is up before sunset, nearly full, and sets before dawn. */
export function moonDirection(tod: number): Vec3 {
  return orbit(((tod - 6) / 24) * 2 * Math.PI + Math.PI + 0.35, (44 * Math.PI) / 180, SUN_TURN + 0.5);
}

// The same atmosphere as shaders/skylut.frag, in kilometres.
const RG = 6360;
const RT = 6460;
const BR = [5.802e-3, 13.558e-3, 33.1e-3];
const BME = 4.44e-3;
const BO = [0.65e-3, 1.881e-3, 0.085e-3];

/** Fraction of light from direction `dir` that reaches an observer near the ground. */
export function transmittance(dir: Vec3, turbidity = 1): Vec3 {
  const h0 = RG + 0.25;
  // Planet's shadow, softened like in the shader.
  const b = h0 * dir[1];
  const closest = Math.sqrt(Math.max(h0 * h0 - b * b, 0));
  const shadow = b > 0 ? 1 : smoothstep(RG - 3, RG + 6, closest);
  if (shadow <= 0) return [0, 0, 0];
  const tmax = -b + Math.sqrt(b * b - (h0 * h0 - RT * RT));
  const N = 40;
  let oR = 0;
  let oM = 0;
  let oO = 0;
  const dt = tmax / N;
  for (let i = 0; i < N; i++) {
    const t = (i + 0.5) * dt;
    const x = dir[0] * t;
    const y = h0 + dir[1] * t;
    const z = dir[2] * t;
    const h = Math.max(Math.sqrt(x * x + y * y + z * z) - RG, 0);
    oR += Math.exp(-h / 8) * dt;
    oM += Math.exp(-h / 1.2) * dt;
    oO += Math.max(0, 1 - Math.abs(h - 25) / 15) * dt;
  }
  return [0, 1, 2].map((c) => Math.exp(-(BR[c] * oR + BME * turbidity * oM + BO[c] * oO)) * shadow) as Vec3;
}

/** Share of windows lit, by the clock: busy evenings, a few night owls, early risers. */
export function litFraction(tod: number): number {
  // Count the small hours as a continuation of the evening before.
  const te = tod < 12 ? tod + 24 : tod;
  const evening = smoothstep(16, 19.5, te) * (1 - smoothstep(21.5, 27, te));
  const morning = smoothstep(5, 7, tod) * (1 - smoothstep(7.5, 9.5, tod));
  return 0.1 + 0.5 * evening + 0.22 * morning;
}

export function skyState(tod: number, turbidity = 1): SkyState {
  tod = ((tod % 24) + 24) % 24;
  const sunDir = sunDirection(tod);
  const moonDir = moonDirection(tod);
  const ts = transmittance(sunDir, turbidity);
  const tm = transmittance(moonDir, turbidity);
  const sunCol = ts.map((v) => (v * SUN_E) / Math.PI) as Vec3;
  const moonTint = [0.78, 0.88, 1.0];
  const moonCol = tm.map((v, i) => (v * MOON_E * moonTint[i]) / Math.PI) as Vec3;
  // The sun hands over to the moon just after it has set; both fade through zero so
  // shadows never jump from one light to the other.
  const useSun = sunDir[1] > -0.045;
  const sunK = smoothstep(-0.045, -0.005, sunDir[1]);
  const moonK = smoothstep(-0.03, 0.06, moonDir[1]) * (1 - smoothstep(-0.11, -0.045, sunDir[1]));
  const keyDir = useSun ? sunDir : moonDir;
  const keyCol = (useSun ? sunCol.map((v) => v * sunK) : moonCol.map((v) => v * moonK)) as Vec3;
  const night = 1 - smoothstep(-0.22, -0.02, sunDir[1]);
  const lamps = smoothstep(0.07, -0.04, sunDir[1]);
  // Exposure opens up as the light goes, as an eye or a camera would.
  const dark = smoothstep(0.14, -0.26, sunDir[1]);
  const exposure = Math.exp(Math.log(0.95) + (Math.log(15) - Math.log(0.95)) * dark);
  return {
    tod,
    sunDir,
    moonDir,
    keyDir,
    keyCol,
    sunCol: sunCol.map((v) => v * smoothstep(-0.06, 0.0, sunDir[1])) as Vec3,
    moonCol: moonCol.map((v) => v * smoothstep(-0.04, 0.04, moonDir[1])) as Vec3,
    sunE: SUN_E,
    moonE: MOON_E,
    night,
    lamps,
    litFrac: litFraction(tod),
    exposure,
  };
}

/** "18:42" */
export function clockText(tod: number): string {
  const t = ((tod % 24) + 24) % 24;
  const h = Math.floor(t);
  const m = Math.floor((t - h) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}
