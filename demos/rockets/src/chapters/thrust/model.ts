/**
 * Chapter 1: the models behind the two experiments. Pure functions, SI units.
 */

/** A cart floating in empty space that throws masses backward. One dimension. */
export interface CartState {
  /** Mass of the cart including everything it has not thrown yet, kg. */
  mass: number;
  /** Velocity of the cart, m/s. Forward is positive. */
  velocity: number;
  /** Everything thrown so far: mass in kg and velocity in m/s, as seen by a bystander. */
  thrown: { mass: number; velocity: number }[];
}

export const cartAtRest = (mass: number): CartState => ({ mass, velocity: 0, thrown: [] });

/**
 * Throw a mass `m` backward so that it leaves at speed `u` relative to the cart.
 *
 * Momentum before equals momentum after:
 *   M·v = (M − m)·v' + m·(v' − u)   →   v' = v + m·u / M
 * where M is the cart's mass before the throw.
 */
export function throwMass(state: CartState, m: number, u: number): CartState {
  if (!(m > 0) || m >= state.mass) return state;
  const velocity = state.velocity + (m * u) / state.mass;
  return {
    mass: state.mass - m,
    velocity,
    thrown: [...state.thrown, { mass: m, velocity: velocity - u }],
  };
}

/** Momentum of the cart, of everything it has thrown, and the total, kg·m/s. */
export function momentum(state: CartState): { cart: number; thrown: number; total: number } {
  const cart = state.mass * state.velocity;
  const thrown = state.thrown.reduce((sum, item) => sum + item.mass * item.velocity, 0);
  return { cart, thrown, total: cart + thrown };
}

/** Thrust from throwing mass continuously: mass flow (kg/s) times exhaust speed (m/s), in newtons. */
export const momentumThrust = (massFlow: number, exhaustSpeed: number): number => massFlow * exhaustSpeed;

/**
 * Thrust of one particular engine as the air pressure around it changes.
 *
 * With the flow inside the nozzle unchanged, the only thing the outside air does is
 * press on the engine everywhere except across the nozzle exit, where the exhaust is.
 * That missing patch leaves a net backward push of p_ambient × A_exit:
 *   F = F_vacuum − p_ambient · A_exit
 */
export const thrustInAir = (vacuumThrust: number, exitArea: number, ambientPressure: number): number =>
  vacuumThrust - ambientPressure * exitArea;

/** The exit area implied by an engine's published vacuum and sea-level thrust, m². */
export const exitAreaFromThrusts = (vacuumThrust: number, seaLevelThrust: number, seaLevelPressure = 101325): number =>
  (vacuumThrust - seaLevelThrust) / seaLevelPressure;
