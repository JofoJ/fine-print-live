import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveAttack } from '../../src/game/attacks.js';
import { paceOf, slow } from '../../src/game/pace.js';
import { linesOf, marksOf } from '../../src/game/shapes.js';
import { dummyAt, local, openRoom, practiceSim, stepFor } from './helpers.mjs';

const STEP = 1 / 60;
const record = (shape, extra = {}) => ({
  id: 'test', shape, hits: 'foes', heavy: false, hitPause: 0, shake: 0,
  effects: [{ kind: 'damage', type: 'blunt', base: 10 }], ...extra,
});
const monster = { id: 'm', side: 'monster', x: 0, z: 0, radius: 0.4, facing: 0, statuses: {}, stats: {} };

function setup() {
  const sim = practiceSim();
  openRoom(sim);
  const { game, combat, collision, fields, rooms } = sim;
  const { body } = local(sim);
  const ctx = { game, combat, collision, fields, rooms, events: game.events };
  return { sim, body, ctx, at: (x, z) => body.setPosition(x, z, 0) };
}

test('a line hits along its length and no wider than it is', () => {
  const { body, ctx, at } = setup();
  const attack = () => resolveAttack(ctx, { source: monster, origin: monster, facing: 0, record: record({ kind: 'line', length: 6, width: 1 }) }).length;
  at(0, 5);
  assert.equal(attack(), 1);
  at(1, 5); // Half the width and the body come to 0.76.
  assert.equal(attack(), 0);
  at(0, 6.5);
  assert.equal(attack(), 0);
  at(0, -1);
  assert.equal(attack(), 0);
  assert.ok(body.hp < body.maxHp);
});

test('a fan starts at its source, and crossing lines meet at the aim', () => {
  const fan = linesOf({ length: 6, width: 1, angles: [-0.4, 0, 0.4] }, { x: 0, z: 0 }, 0, null);
  assert.deepEqual(fan.map(({ x, z }) => [x, z]), [[0, 0], [0, 0], [0, 0]]);
  const cross = linesOf({ length: 8, width: 1, angles: [-0.785, 0.785], through: true }, { x: 0, z: 0 }, 0, { x: 0, z: 5 });
  for (const { x, z, facing } of cross) {
    assert.ok(Math.abs(x + Math.sin(facing) * 4) < 1e-9);
    assert.ok(Math.abs(z + Math.cos(facing) * 4 - 5) < 1e-9);
  }
});

test('crossing lines hit whoever stands where they meet once', () => {
  const { ctx, at } = setup();
  at(0, 5);
  const shape = { kind: 'line', length: 8, width: 1, angles: [-0.785, 0.785], through: true };
  assert.equal(resolveAttack(ctx, { source: monster, origin: monster, facing: 0, aim: { x: 0, z: 5 }, record: record(shape) }).length, 1);
});

test('a wave reaches each body once, as its edge passes', () => {
  const { sim, body, ctx, at } = setup();
  at(0, 5);
  resolveAttack(ctx, { source: monster, origin: monster, facing: 0, record: record({ kind: 'wave', radius: 8, speed: 5, width: 0.6 }) });
  assert.equal(sim.fields.waves.length, 1);
  stepFor(sim, 0.7);
  assert.equal(body.hp, body.maxHp);
  stepFor(sim, 0.4);
  assert.equal(body.maxHp - body.hp, 10);
  stepFor(sim, 0.8);
  assert.equal(body.maxHp - body.hp, 10);
  assert.equal(sim.fields.waves.length, 0);
});

test('a wave passes under a roll', () => {
  const { sim, body, ctx, at } = setup();
  at(0, 5);
  resolveAttack(ctx, { source: monster, origin: monster, facing: 0, record: record({ kind: 'wave', radius: 8, speed: 5, width: 0.6 }) });
  stepFor(sim, 0.8);
  local(sim).intent.dodgePressed = true;
  local(sim).intent.moveZ = -1; // Into it, and out behind it.
  stepFor(sim, STEP);
  local(sim).intent.dodgePressed = false;
  stepFor(sim, 0.8);
  assert.equal(body.hp, body.maxHp);
});

test('a homing projectile bends toward its foe, and one that does not flies on', () => {
  for (const [turn, hit] of [[0, false], [2.5, true]]) {
    const { sim, body, ctx, at } = setup();
    at(3, 5);
    resolveAttack(ctx, {
      source: monster, origin: monster, facing: 0,
      record: record({ kind: 'projectile', speed: 4, range: 10, radius: 0.2, burst: 0.3, turn }),
    });
    stepFor(sim, 2.6);
    assert.equal(body.hp < body.maxHp, hit, `turn ${turn}`);
  }
});

test('marks land on the aim and round it, and the harmless one hurts nobody', () => {
  const shape = { kind: 'circle', range: 9, radius: 1, delay: 0.5, marks: 3, spread: 2.2 };
  const points = marksOf(shape, { x: 0, z: 5 }, 0);
  assert.equal(points.length, 3);
  assert.deepEqual(points[0], { x: 0, z: 5 });
  for (const { x, z } of points.slice(1)) assert.ok(Math.abs(Math.hypot(x, z - 5) - 2.2) < 1e-9);

  for (const [harmless, hurt] of [[0, false], [1, true]]) {
    const { sim, body, ctx, at } = setup();
    at(0, 5);
    resolveAttack(ctx, { source: monster, origin: monster, facing: 0, aim: { x: 0, z: 5 }, harmless, record: record(shape) });
    assert.deepEqual(sim.fields.zones.map((zone) => zone.harmless), [0, 1, 2].map((i) => i === harmless));
    stepFor(sim, 0.7);
    assert.equal(body.hp < body.maxHp, hurt);
  }
});

test("'allies' reaches the source's own side and nobody else", () => {
  const { sim, body, ctx, at } = setup();
  at(1, 0);
  const friend = dummyAt(sim, -1, 0);
  const shield = record({ kind: 'circle', range: 0, radius: 3 }, {
    hits: 'allies', effects: [{ kind: 'status', id: 'shielded', seconds: 4, amount: 9 }],
  });
  resolveAttack(ctx, { source: monster, origin: monster, facing: 0, record: shield });
  assert.ok(friend.statuses.shielded);
  assert.equal(body.statuses.shielded, undefined);
});

test('Slowed lasts the longer of two times, and a slowed contestant covers less ground', () => {
  const target = { slowed: 0 };
  assert.equal(paceOf(target), 1);
  slow(target, 3);
  slow(target, 1);
  assert.equal(target.slowed, 3);
  assert.equal(paceOf(target), 0.6);

  const walked = (seconds) => {
    const { sim, body, ctx, at } = setup();
    at(0, 0);
    if (seconds) {
      resolveAttack(ctx, {
        source: monster, origin: { x: 0, z: 0 }, facing: 0,
        record: record({ kind: 'circle', range: 0, radius: 2 }, { effects: [{ kind: 'slow', seconds }] }),
      });
    }
    local(sim).intent.moveX = 1;
    stepFor(sim, 1.5);
    return [body.x, body.slowed];
  };
  const [free] = walked(0);
  const [slowed, left] = walked(4);
  assert.ok(slowed < free * 0.7 && slowed > free * 0.5, `${slowed} of ${free}`);
  assert.ok(Math.abs(left - 2.5) < 0.05);
  const [, over] = walked(1);
  assert.equal(over, 0);
});
