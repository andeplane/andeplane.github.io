import assert from 'node:assert/strict';
import { test } from 'node:test';
import { F1, J2, MODEL_ENGINE_VACUUM_THRUST } from '../src/chapters/thrust/engines.ts';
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

test('the example engines match the dossier', () => {
  // F-1: 6.7702 MN and 265 s give 2,598.8 m/s and 2,605 kg/s.
  assert.ok(Math.abs(F1.thrust - 6.7702e6) < 500);
  assert.ok(Math.abs(F1.exhaustSpeed - 2598.8) < 0.1);
  assert.ok(Math.abs(F1.massFlow - 2605) < 1);
  // J-2: 920.59 kN at 218.87 kg/s is 4,206 m/s, which is the reported 428.9 s.
  assert.ok(Math.abs(J2.thrust - 920.59e3) < 50);
  assert.ok(Math.abs(J2.exhaustSpeed / 9.80665 - 428.9) < 0.05);
  // Model engine, dossier test case C: 179.7 kN in vacuum, 163.5 kN at sea level.
  assert.ok(Math.abs(MODEL_ENGINE_VACUUM_THRUST - 179.7e3) < 100);
  assert.ok(Math.abs(thrustInAir(MODEL_ENGINE_VACUUM_THRUST, 0.16, 101325) - 163.5e3) < 100);
});
