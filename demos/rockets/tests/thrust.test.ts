import assert from 'node:assert/strict';
import { test } from 'node:test';
import { F1, J2 } from '../src/chapters/thrust/engines.ts';
import { cartAtRest, exitAreaFromThrusts, momentum, momentumThrust, throwMass, thrustInAir } from '../src/chapters/thrust/model.ts';

test('a throw conserves momentum exactly, however many are made', () => {
  let cart = cartAtRest(100);
  for (let i = 0; i < 9; i++) cart = throwMass(cart, 5, 12);
  const books = momentum(cart);
  assert.ok(Math.abs(books.total) < 1e-9, `total momentum ${books.total}`);
  assert.ok(books.cart > 0 && books.thrown < 0);
  assert.equal(cart.mass, 55);
});

test('the first throw gives m·u/M, and later throws give more because the cart is lighter', () => {
  const first = throwMass(cartAtRest(100), 5, 12);
  assert.equal(first.velocity, (5 * 12) / 100);
  const second = throwMass(first, 5, 12);
  assert.ok(second.velocity - first.velocity > first.velocity);
  assert.ok(Math.abs(second.velocity - first.velocity - (5 * 12) / 95) < 1e-12);
});

test('a cart cannot throw more than it has', () => {
  const cart = cartAtRest(10);
  assert.equal(throwMass(cart, 10, 5), cart);
  assert.equal(throwMass(cart, 0, 5), cart);
});

test('thrust is mass flow times exhaust speed', () => {
  assert.equal(momentumThrust(300, 3000), 900000);
});

test('air pressure only ever subtracts from thrust', () => {
  const area = exitAreaFromThrusts(914000, 845000);
  assert.ok(Math.abs(area - 0.681) < 0.001);
  assert.ok(Math.abs(thrustInAir(914000, area, 101325) - 845000) < 1e-6);
  assert.equal(thrustInAir(914000, area, 0), 914000);
});

test('the example engines are consistent with their published figures', () => {
  // F-1: 1,522,000 lbf is 6.770 MN; 5,737 lb/s is 2,602 kg/s; 265.4 s is 2,603 m/s.
  assert.ok(Math.abs(F1.seaLevelThrust - 6.7702e6) < 500);
  assert.ok(Math.abs(F1.vacuumThrust - 7.7764e6) < 500);
  assert.ok(Math.abs(F1.massFlow - 2602.3) < 0.1);
  // Thrust recomputed from the published flow and specific impulse agrees with the
  // published thrust to a few parts in ten thousand.
  assert.ok(Math.abs(F1.massFlow * F1.exhaustSpeed - F1.seaLevelThrust) / F1.seaLevelThrust < 1e-3);
  // The exit area implied by the two thrusts is a circle 3.56 m across; the engine is
  // published as 12 ft (3.66 m) wide.
  const diameter = 2 * Math.sqrt(F1.exitArea / Math.PI);
  assert.ok(Math.abs(diameter - 3.56) < 0.01);
  assert.ok(diameter < F1.width && diameter > 0.95 * F1.width);
  assert.ok(Math.abs(thrustInAir(F1.vacuumThrust, F1.exitArea, 101325) - F1.seaLevelThrust) < 1e-6);
  // J-2: 920.59 kN at 218.87 kg/s is 4,206 m/s, which is the reported 428.9 s.
  assert.ok(Math.abs(J2.thrust - 920.59e3) < 50);
  assert.ok(Math.abs(J2.exhaustSpeed / 9.80665 - 428.9) < 0.05);
});
