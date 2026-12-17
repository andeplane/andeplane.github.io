/**
 * Chapter 8: the engine model behind "From the pad to space". Pure functions, SI units.
 *
 * An ideal nozzle (steady, one-dimensional, isentropic flow of a perfect gas with one
 * constant γ from chamber to exit, choked throat), as in chapter 4, with one extra
 * number per engine, the nozzle efficiency η, applied to the momentum part of the thrust
 * coefficient only. Source of the model and of the fitting method: the chapter dossier
 * (docs/research/part-2-spacex-engines.md, sections 2 to 4), which follows NASA SP-125
 * (Huzel and Huang), chapter 1, and NACA Report 1135.
 *
 *   F    = p_c · A_t · C_F
 *   C_F  = η · C_F,mom(ε, γ) + (p_e/p_c − p_a/p_c) · ε
 *   ṁ    = p_c · A_t / c*
 *   Isp  = F / (ṁ · g0)
 *
 * Throttling lowers p_c with everything else fixed. Because p_e/p_c is set by ε and γ
 * alone, thrust is then F = τ·F_vac − p_a·A_e: the air takes the same bite at every
 * throttle setting, so it takes a bigger share of a throttled engine.
 */
import { G0, P_SEA_LEVEL } from '../../physics/constants.ts';
import { machFromAreaRatio, pressureRatio } from '../../physics/nozzle.ts';

/** The numbers the model needs for one engine. */
export interface EngineModel {
  /** Effective ratio of specific heats of the exhaust (a fitting constant, not a measurement). */
  gamma: number;
  /** Chamber pressure at full throttle, Pa. */
  pc: number;
  /** Nozzle exit area over throat area. */
  eps: number;
  /** Nozzle efficiency on the momentum term (divergence, friction). */
  eta: number;
  /**
   * Characteristic velocity, m/s; null when no published figure fixes it. Thrust does not
   * depend on it, only mass flow and specific impulse do, so those are then not computed.
   */
  cstar: number | null;
  /** Throat area, m². */
  At: number;
}

/** Exit pressure over chamber pressure for a nozzle of area ratio ε that flows full. */
export function exitPressureRatio(eps: number, gamma: number): number {
  return pressureRatio(machFromAreaRatio(eps, gamma, true), gamma);
}

/** The momentum part of the ideal thrust coefficient, without η (SP-125 eq. 1-33, first term). */
export function momentumCoefficient(eps: number, gamma: number): number {
  const g = gamma;
  const r = exitPressureRatio(eps, g);
  return Math.sqrt(((2 * g * g) / (g - 1)) * Math.pow(2 / (g + 1), (g + 1) / (g - 1)) * (1 - Math.pow(r, (g - 1) / g)));
}

/** Thrust coefficient with efficiency η at outside pressure p_a and chamber pressure p_c. */
export function thrustCoefficient(eps: number, gamma: number, eta: number, pc: number, pa: number): number {
  return eta * momentumCoefficient(eps, gamma) + (exitPressureRatio(eps, gamma) - pa / pc) * eps;
}

/**
 * Below this fraction of the outside pressure the exit flow is taken to have left the
 * wall. NASA's early practice and Summerfield's criterion use 0.4, "today considered a
 * conservative design value" (Schmucker, NASA TM-77396; NASA SP-8120); real nozzles
 * separate somewhere between about 0.2 and 0.5 (verified addendum).
 */
export const SEPARATION_CONSERVATIVE = 0.4;
/** Below this the flow has certainly left the wall and the ideal numbers mean nothing. */
export const SEPARATION_CERTAIN = 0.2;

/**
 * attached: at or above the conservative rule.
 * held: below the rule, but no lower than a point at which the builder publishes the
 *   engine running (so the real bell does hold on there, whatever the rule says).
 * marginal: below the rule and outside anything published: may separate.
 * separated: below the lower bound: the flow has left the wall.
 */
export type FlowState = 'attached' | 'held' | 'marginal' | 'separated';

export interface EngineState {
  /** Chamber pressure, Pa. */
  pc: number;
  /** Exit pressure of the full-flowing nozzle, Pa. */
  pe: number;
  /** Thrust coefficient. */
  cf: number;
  /** Thrust, N (the ideal full-flowing value even when separated: check `flow`). */
  thrust: number;
  /** Mass flow, kg/s; null when the engine's c* is unknown. */
  massFlow: number | null;
  /** Specific impulse, s; null when the engine's c* is unknown. */
  isp: number | null;
  /** Exit pressure over outside pressure; Infinity in vacuum. */
  peOverPa: number;
  flow: FlowState;
}

/**
 * Classify the exit flow. `publishedFloor` is the lowest p_e/p_a (in this model) at which
 * the builder publishes the engine operating, for example its sea-level thrust; pass
 * Infinity when there is none.
 */
export function classifyFlow(peOverPa: number, publishedFloor = Infinity): FlowState {
  if (peOverPa >= SEPARATION_CONSERVATIVE) return 'attached';
  if (peOverPa >= publishedFloor * (1 - 1e-3)) return 'held';
  if (peOverPa >= SEPARATION_CERTAIN) return 'marginal';
  return 'separated';
}

/** The engine at a throttle setting τ (fraction of full chamber pressure) and outside pressure p_a. */
export function engineState(engine: EngineModel, throttle: number, pa: number, publishedFloor = Infinity): EngineState {
  const pc = throttle * engine.pc;
  const pe = pc * exitPressureRatio(engine.eps, engine.gamma);
  const cf = thrustCoefficient(engine.eps, engine.gamma, engine.eta, pc, pa);
  const thrust = pc * engine.At * cf;
  const massFlow = engine.cstar === null ? null : (pc * engine.At) / engine.cstar;
  const peOverPa = pa > 0 ? pe / pa : Infinity;
  return { pc, pe, cf, thrust, massFlow, isp: massFlow === null ? null : thrust / (massFlow * G0), peOverPa, flow: classifyFlow(peOverPa, publishedFloor) };
}

/** Exit area, m². */
export const exitArea = (engine: EngineModel): number => engine.At * engine.eps;

/** Throttle τ at which the engine gives thrust F at outside pressure p_a (bisection). */
export function throttleForThrust(engine: EngineModel, thrust: number, pa: number): number {
  let low = 0.01;
  let high = 2;
  for (let i = 0; i < 100; i++) {
    const mid = (low + high) / 2;
    if (engineState(engine, mid, pa).thrust < thrust) low = mid;
    else high = mid;
  }
  return (low + high) / 2;
}

/** Share of its own vacuum thrust (at the same throttle) that the engine delivers at p_a. */
export function shareOfVacuumThrust(engine: EngineModel, throttle: number, pa: number): number {
  return engineState(engine, throttle, pa).thrust / engineState(engine, throttle, 0).thrust;
}

// ------------------------------------------------------------------------- fitting
// The three ways the dossier turns published figures into model parameters (section 4.2).

const bisect = (f: (x: number) => number, low: number, high: number): number => {
  let a = low;
  let b = high;
  let fa = f(a);
  for (let i = 0; i < 200; i++) {
    const m = (a + b) / 2;
    const fm = f(m);
    if (fa * fm <= 0) b = m;
    else {
      a = m;
      fa = fm;
    }
  }
  return (a + b) / 2;
};

/**
 * From a sea-level thrust and a pair of specific impulses (sea level, vacuum), with γ,
 * p_c and η assumed: find the area ratio whose sea-level/vacuum thrust coefficients have
 * the published ratio, then c* and the throat. Used for Merlin 1D.
 */
export function fitFromIspPair(input: { gamma: number; pc: number; eta: number; ispSeaLevel: number; ispVacuum: number; thrustSeaLevel: number }): EngineModel {
  const { gamma, pc, eta } = input;
  const target = input.ispSeaLevel / input.ispVacuum;
  const eps = bisect((e) => thrustCoefficient(e, gamma, eta, pc, P_SEA_LEVEL) / thrustCoefficient(e, gamma, eta, pc, 0) - target, 2, 60);
  const cstar = (input.ispVacuum * G0) / thrustCoefficient(eps, gamma, eta, pc, 0);
  const At = input.thrustSeaLevel / (pc * thrustCoefficient(eps, gamma, eta, pc, P_SEA_LEVEL));
  return { gamma, pc, eps, eta, cstar, At };
}

/**
 * From a sea-level thrust and a vacuum specific impulse, with γ, p_c, ε and η assumed:
 * c* from the vacuum figure, the throat from the sea-level thrust. Used for Raptor.
 */
export function fitFromVacuumIsp(input: { gamma: number; pc: number; eps: number; eta: number; ispVacuum: number; thrustSeaLevel: number }): EngineModel {
  const { gamma, pc, eps, eta } = input;
  const cstar = (input.ispVacuum * G0) / thrustCoefficient(eps, gamma, eta, pc, 0);
  const At = input.thrustSeaLevel / (pc * thrustCoefficient(eps, gamma, eta, pc, P_SEA_LEVEL));
  return { gamma, pc, eps, eta, cstar, At };
}

/**
 * From both thrusts, the vacuum specific impulse, the chamber pressure and the area ratio
 * (all published): the exit area is (F_vac − F_SL)/p_a, the throat follows from ε, the
 * mass flow from the vacuum figures, then c* and η. Only γ is assumed. If the assumed γ
 * would need an efficiency above 1, which no nozzle has, η is set to 1 and the effective
 * γ is solved for instead. Used for RS-25 and F-1.
 */
export function fitFromThrustPair(input: { gamma: number; pc: number; eps: number; thrustSeaLevel: number; thrustVacuum: number; ispVacuum: number }): EngineModel {
  const { pc, eps } = input;
  const At = (input.thrustVacuum - input.thrustSeaLevel) / P_SEA_LEVEL / eps;
  const massFlow = input.thrustVacuum / (input.ispVacuum * G0);
  const cstar = (pc * At) / massFlow;
  const target = input.thrustVacuum / (pc * At);
  const etaFor = (g: number) => (target - exitPressureRatio(eps, g) * eps) / momentumCoefficient(eps, g);
  let gamma = input.gamma;
  let eta = etaFor(gamma);
  if (eta > 1) {
    gamma = bisect((g) => etaFor(g) - 1, 1.05, input.gamma);
    eta = 1;
  }
  return { gamma, pc, eps, eta, cstar, At };
}

/**
 * From a sea-level thrust alone, with γ, p_c, ε and η all assumed: the throat follows,
 * and nothing else does. c* stays unknown, so the model gives thrust but no specific
 * impulse. Used for Merlin 1D, whose builder publishes only its thrust.
 */
export function fitFromSeaLevelThrust(input: { gamma: number; pc: number; eps: number; eta: number; thrustSeaLevel: number }): EngineModel {
  const { gamma, pc, eps, eta } = input;
  const At = input.thrustSeaLevel / (pc * thrustCoefficient(eps, gamma, eta, pc, P_SEA_LEVEL));
  return { gamma, pc, eps, eta, cstar: null, At };
}

/**
 * A vacuum engine sharing another engine's chamber (same γ, p_c, c*), with its own area
 * ratio and η, sized to a published vacuum thrust. Used for Merlin Vacuum.
 */
export function vacuumVersion(chamber: EngineModel, input: { eps: number; eta: number; thrustVacuum: number }): EngineModel {
  const { gamma, pc, cstar } = chamber;
  const At = input.thrustVacuum / (pc * thrustCoefficient(input.eps, gamma, input.eta, pc, 0));
  return { gamma, pc, cstar, eps: input.eps, eta: input.eta, At };
}

// ---------------------------------------------------------------- small arithmetic

/** Tonnes-force to newtons (1 tf = 1,000 kg × standard gravity). */
export const tonnesForce = (tf: number): number => tf * 1000 * G0;

/** Thrust-to-weight: thrust in newtons over the weight of a mass in kilograms at standard gravity. */
export const thrustToWeight = (thrust: number, mass: number): number => thrust / (mass * G0);

/** Thrust per square metre of a circular base of the given diameter, N/m². */
export const thrustPerBaseArea = (thrust: number, diameter: number): number => thrust / (Math.PI * (diameter / 2) ** 2);
