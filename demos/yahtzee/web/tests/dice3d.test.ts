import assert from "node:assert/strict";
import { test } from "node:test";
import { Quaternion, Vector3 } from "three";
import { applyAction, newGame, NO_HOLD } from "../src/engine.ts";
import { FACE_NORMALS, FACE_VALUES, faceUpValue, orientationShowing, supportHeight, tiltOf } from "../src/dice3d/orientation.ts";
import { slidePath, tossPath, visualRandom } from "../src/dice3d/motion.ts";
import { planRoll, slotX, type DiePose } from "../src/dice3d/layout.ts";

test("faces: opposite faces sum to seven and every value appears once", () => {
  assert.deepEqual([...FACE_VALUES].sort(), [1, 2, 3, 4, 5, 6]);
  for (let i = 0; i < 6; i += 2) {
    assert.equal(FACE_VALUES[i] + FACE_VALUES[i + 1], 7);
    assert.ok(FACE_NORMALS[i].clone().add(FACE_NORMALS[i + 1]).length() < 1e-9);
  }
});

test("an orientation showing a value reads back as that value, at any yaw", () => {
  for (let value = 1; value <= 6; value++)
    for (let yaw = -Math.PI; yaw <= Math.PI; yaw += 0.37) {
      const q = orientationShowing(value, yaw);
      assert.equal(faceUpValue(q), value, `value ${value} yaw ${yaw}`);
      assert.ok(tiltOf(q) < 1e-6);
      assert.ok(Math.abs(supportHeight(q) - 0.5) < 1e-9);
    }
});

test("support height: a die on its corner stands taller than a die on its face", () => {
  const corner = new Quaternion().setFromUnitVectors(new Vector3(1, 1, 1).normalize(), new Vector3(0, 1, 0));
  assert.ok(supportHeight(corner) > 0.75);
  assert.ok(Math.abs(supportHeight(new Quaternion()) - 0.5) < 1e-12);
});

test("every toss lands exactly on the engine's value, never sinks into the felt, and really tumbles", () => {
  const random = visualRandom(99);
  for (let trial = 0; trial < 400; trial++) {
    const value = 1 + (trial % 6);
    const fromHand = trial % 3 === 0;
    const from = {
      p: new Vector3((random() - 0.5) * 6, fromHand ? 1.4 : 0.5, fromHand ? 4 : 0),
      q: fromHand ? new Quaternion().random() : orientationShowing(1 + ((trial * 7) % 6), random() * 6),
    };
    const to = { p: new Vector3((random() - 0.5) * 6, 0.5, (random() - 0.5) * 0.3), q: orientationShowing(value, random() * 6) };
    const path = tossPath(from, to, random, { fromHand, duration: 0.85, delay: 0.04 * (trial % 4) });
    const pose = { p: new Vector3(), q: new Quaternion() };
    let maxHeight = 0;
    let turned = 0;
    let previous = from.q.clone();
    for (let t = 0; t <= path.end; t += 1 / 240) {
      path.sample(t, pose);
      assert.ok(pose.p.y - supportHeight(pose.q) > -1e-9, `sank at t=${t}`);
      assert.ok(Number.isFinite(pose.p.x + pose.p.y + pose.p.z));
      maxHeight = Math.max(maxHeight, pose.p.y);
      turned += previous.angleTo(pose.q);
      previous = pose.q.clone();
    }
    path.sample(path.end, pose);
    assert.equal(faceUpValue(pose.q), value);
    assert.ok(pose.q.angleTo(to.q) < 1e-6);
    assert.ok(pose.p.distanceTo(to.p) < 1e-9);
    assert.ok(maxHeight > 1.2, "the die leaves the felt");
    assert.ok(turned > Math.PI * 2, "the die tumbles at least a full turn");
    assert.ok(path.impacts.length >= 3 && path.impacts.every((t, i) => i === 0 || t > path.impacts[i - 1]));
  }
});

test("a slide between hold and release ends exactly at its target", () => {
  const from = { p: new Vector3(0, 0.5, 0), q: orientationShowing(4, 0.3) };
  const to = { p: new Vector3(0, 0.5, 0.6), q: orientationShowing(4, 0.1) };
  const path = slidePath(from, to, 0.2);
  const pose = { p: new Vector3(), q: new Quaternion() };
  path.sample(0.2, pose);
  assert.ok(pose.p.distanceTo(to.p) < 1e-9);
  assert.equal(faceUpValue(pose.q), 4);
});

test("a planned roll shows exactly the engine's dice and leaves held dice where they are", () => {
  let state = newGame(4242);
  let poses: (DiePose | null)[] = Array(6).fill(null);
  const holds = [NO_HOLD, [true, false, true, false, false, false], [false, true, true, true, true, false]];
  for (let turn = 0; turn < 3; turn++) {
    for (const hold of holds) {
      const first = state.dice === null;
      state = applyAction(state, { type: "roll", hold: first ? [...NO_HOLD] : hold });
      const rolled = state.held.map((h) => !h);
      const plan = planRoll(poses, state.dice!, state.held, rolled, 1000 + turn);
      const pose = { p: new Vector3(), q: new Quaternion() };
      const shown = plan.paths.map((path, i) => {
        if (path) path.sample(plan.end, pose);
        else {
          pose.p.copy(plan.rest[i].p);
          pose.q.copy(plan.rest[i].q);
        }
        return faceUpValue(pose.q);
      });
      assert.deepEqual(shown, [...state.dice!]);
      for (let i = 0; i < 6; i++) {
        if (!rolled[i]) {
          assert.equal(plan.paths[i], null, "held dice do not move");
          assert.ok(poses[i] && plan.rest[i].q.angleTo(poses[i]!.q) < 1e-6);
        }
      }
      poses = plan.rest;
      if (rolled.some((r) => r) && state.dice && turn === 0) {
        // Rest poses sit in their columns, so a tap on a column means that die.
        for (let i = 0; i < 6; i++) assert.ok(Math.abs(plan.rest[i].p.x - slotX(i)) < 0.2);
      }
    }
    const category = (["ones", "twos", "threes"] as const)[turn];
    state = applyAction(state, { type: "strike", category });
    poses = Array(6).fill(null);
  }
});
