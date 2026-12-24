// The leap, the dash through, the beam and the lobbed circle: what each does that no older shape did.

import test from 'node:test';
import assert from 'node:assert/strict';

import { deepFreeze } from '../../src/core/freeze.js';
import { resolveAttack } from '../../src/game/attacks.js';
import { lastFit } from '../../src/game/shapes.js';
import { SKILLS } from '../../src/game/skills.js';
import { snapshotSim } from '../../src/game/stateHash.js';
import { dummyAt, local, openRoom, practiceSim, press, stepFor, withLoadout } from './helpers.mjs';

/** The open room with these walls, the four skills that move or reach in the slots. */
function setup(...walls) {
  const sim = practiceSim();
  const me = local(sim);
  openRoom(sim);
  sim.collision.addMany(walls);
  withLoadout(sim, ['gravity_assist', 'before_you_blink', 'loophole', 'meteor_hand_thrown']);
  const seen = { effectsLanded: [], beam: [], skillCancelled: [], hit: [] };
  for (const [type, list] of Object.entries(seen)) sim.game.events.on(type, (payload) => list.push(payload));
  const cast = (slot) => {
    press(sim, 'skillPressed', slot);
    sim.game.step();
    assert.equal(me.cast?.slot, slot, 'was not cast');
  };
  const until = (done, what) => {
    for (let i = 0; i < 180; i += 1) {
      if (done()) return;
      sim.game.step();
    }
    assert.fail(`never ${what}`);
  };
  return { sim, me, body: me.body, seen, cast, until, dummy: (x, z) => dummyAt(sim, x, z) };
}

const near = (actual, expected, slack = 1e-6) => assert.ok(Math.abs(actual - expected) <= slack, `${actual} is not ${expected}`);

// ---- The leap ------------------------------------------------------------------

test('a leap passes over a foe between and hits the one at its end', () => {
  const { sim, me, body, seen, cast, until, dummy } = setup();
  const end = dummy(0, 4.6);
  cast(0);
  const between = dummy(0, 1.5); // After the aim was taken.
  until(() => me.cast?.leap, 'left the ground');
  const heights = [];
  let z = 0;
  while (me.cast.leap) {
    assert.equal(body.hold, 'rooted');
    assert.ok(body.pose.leap >= 0 && body.pose.leap <= 1);
    heights.push(body.pose.leap);
    assert.ok(body.z >= z, 'it goes one way');
    z = body.z;
    local(sim).intent.moveX = heights.length < 23 ? 1 : 0; // Unheeded in the air.
    sim.game.step();
    assert.equal(body.x, 0);
  }
  assert.equal(heights.length, 24, '0.4 s');
  near(heights[12], 0.5);
  assert.deepEqual([body.z, me.cast.phase, body.hold], [4.6, 'recovery', 'free']);
  assert.equal(body.pose.leap, undefined);
  assert.deepEqual([end.hp, between.hp], [571, 600]);
  assert.deepEqual(seen.effectsLanded, [{ id: 'c1', castId: 1, skillId: 'gravity_assist', hits: 1 }]);
});

test('a leap with no foe ahead goes its whole range', () => {
  const { sim, body, seen, cast } = setup();
  cast(0);
  stepFor(sim, 1);
  near(body.z, 5);
  assert.deepEqual(seen.effectsLanded, []);
});

for (const [what, walls, from, edge] of [
  ['at a wall', [{ type: 'box', x: 0, z: 3, halfX: 12, halfZ: 0.25 }], 0, 2.75],
  ["at the floor's edge", [], 9, 12],
  ['onto a crate', [{ type: 'box', x: 0, z: 3, halfX: 0.5, halfZ: 0.5 }], 0, 2.5],
  ['onto a barrel', [{ type: 'circle', x: 0, z: 3, radius: 0.4 }], 0, 2.6],
]) {
  test(`a leap ${what} ends where the body fits, on the near side`, () => {
    const { sim, body, cast } = setup(...walls);
    body.setPosition(0, from, 0);
    cast(0);
    stepFor(sim, 1);
    const limit = edge - body.radius;
    assert.ok(body.z <= limit + 1e-6 && body.z > limit - 0.06, `at ${body.z}, not just short of ${limit}`);
    assert.ok(sim.collision.isFree(body.x, body.z, body.radius - 1e-6));
  });
}

test('where a body started always counts as fitting', () => {
  const sim = practiceSim();
  openRoom(sim);
  sim.collision.add({ type: 'box', x: 0, z: 1, halfX: 1, halfZ: 1.2 });
  assert.deepEqual(lastFit(sim.collision, { x: 0, z: 0 }, { x: 0, z: 1 }, 0.26), { x: 0, z: 0 });
});

for (const [what, stop] of [
  ['a stun', (sim, body) => sim.combat.applyStatus(body, 'stunned', 1)],
  ['a flinch', (sim, body) => sim.combat.hurt(body, { amount: 1, type: 'blunt', x: 0, z: 9 })],
]) {
  test(`${what} during a leap cancels it and leaves the body on open floor`, () => {
    // A post beside the line: the line is clear of it, the body is not.
    const { sim, me, body, seen, cast, until, dummy } = setup({ type: 'box', x: 0.2, z: 2.5, halfX: 0.05, halfZ: 0.3 });
    const target = dummy(0, 4.6);
    cast(0);
    until(() => body.z > 2.3, 'got alongside the post');
    assert.ok(!sim.collision.isFree(body.x, body.z, body.radius), 'it is over the post');
    stop(sim, body);
    sim.game.step();
    assert.equal(me.cast, null);
    assert.ok(sim.collision.isFree(body.x, body.z, body.radius - 1e-6), `left at ${body.x}, ${body.z}`);
    near(body.x, 0, 0.05);
    assert.ok(body.z < 2.3 && body.z > 1.5, `back along the line, at ${body.z}`);
    stepFor(sim, 1);
    assert.deepEqual([target.hp, seen.effectsLanded, seen.skillCancelled.map(({ phase }) => phase)],
      [600, [], ['active']]);
  });
}

test('a monster cannot leap or dash through', () => {
  const { sim } = setup();
  const source = sim.combat.byId(sim.combat.spawnDummy({ x: 0, z: 0 }).id);
  for (const id of ['gravity_assist', 'before_you_blink']) {
    assert.throws(() => resolveAttack(local(sim).body.ctx, { source, record: SKILLS[id], origin: source, facing: 0 }),
      /Only a cast can/);
  }
});

// ---- The dash through -----------------------------------------------------------

test('a dash through hits three foes in a line once each', () => {
  const { sim, me, body, seen, cast, until, dummy } = setup();
  const row = [dummy(0, 1), dummy(0, 2.2), dummy(0, 3.4)];
  cast(1);
  until(() => me.cast?.dash, 'set off');
  const struck = [];
  while (me.cast?.dash) {
    sim.game.step();
    if (me.cast?.dash) struck.push([...me.cast.dash.struck]);
  }
  assert.deepEqual(struck.at(-1), row.map(({ id }) => id));
  near(body.z, 5);
  assert.deepEqual(row.map(({ hp }) => hp), [578, 578, 578]);
  assert.equal(seen.hit.length, 3);
  assert.deepEqual(seen.effectsLanded, [{ id: 'c1', castId: 1, skillId: 'before_you_blink', hits: 1 }]);
});

test('a dash through stops at a wall, having hit and reported the foe it passed', () => {
  const { sim, me, body, seen, cast, dummy } = setup({ type: 'box', x: 0, z: 3, halfX: 12, halfZ: 0.25 });
  const target = dummy(0, 1.5);
  cast(1);
  stepFor(sim, 1);
  assert.ok(body.z <= 2.75 - body.radius + 1e-6 && body.z > 2.3, `stopped at ${body.z}`);
  assert.deepEqual([target.hp, me.cast], [578, null]);
  assert.deepEqual(seen.effectsLanded, [{ id: 'c1', castId: 1, skillId: 'before_you_blink', hits: 1 }]);
});

test('a guard stops the damage of a dash through on its foe, not the dash', () => {
  const { sim, body, seen, cast } = setup();
  const { id } = sim.floor.enemies.spawnEnemy('skeleton', { x: 0, z: 1.5, facing: Math.PI, hp: 600 });
  const skeleton = sim.combat.byId(id);
  sim.floor.enemies.update = () => {}; // It stands as it is, its guard up.
  skeleton.onIncomingHit = () => ({ blocked: true });
  cast(1);
  stepFor(sim, 1);
  near(body.z, 5);
  assert.deepEqual([skeleton.hp, seen.effectsLanded], [600, []]);
});

// ---- The beam -------------------------------------------------------------------

test('a beam hits only the nearer of two in line, and ends there', () => {
  const { sim, body, seen, cast, dummy } = setup();
  const nearer = dummy(0, 3);
  const further = dummy(0, 5);
  cast(2);
  stepFor(sim, 0.5);
  assert.deepEqual([nearer.hp, further.hp, body.mp], [568, 600, 19]);
  assert.deepEqual(seen.beam, [{ points: [{ x: 0, z: 0 }, { x: 0, z: 3 }], skillId: 'loophole' }]);
});

test('a beam that pierces hits both, and reaches its range', () => {
  const { sim, body, seen, dummy } = setup();
  const record = deepFreeze({ ...SKILLS.loophole, shape: { ...SKILLS.loophole.shape, pierce: true } });
  const row = [dummy(0, 3), dummy(0, 5), dummy(0.6, 7), dummy(0.7, 7), dummy(0, -1)];
  resolveAttack(body.ctx, { source: body, record, origin: { x: 0, z: 0 }, facing: 0 });
  stepFor(sim, 0.1);
  assert.deepEqual(row.map(({ hp }) => hp < 600), [true, true, true, false, false], 'half its width, and the foe');
  near(seen.beam[0].points[1].z, 9);
});

test('a beam with nobody near the way it goes is still seen, straight ahead', () => {
  const { sim, seen, cast, dummy } = setup();
  const aside = dummy(4, 1);
  sim.game.local().intent.moveZ = 1; // Asked for this way: it seeks nobody to the side.
  cast(2);
  stepFor(sim, 0.5);
  assert.equal(aside.hp, 600);
  assert.equal(seen.beam.length, 1);
  near(seen.beam[0].points[1].x, 0);
  near(seen.beam[0].points[1].z, 9);
  assert.deepEqual(seen.effectsLanded, []);
});

test('a beam stops where a projectile would: a post that only its width meets', () => {
  const { sim, seen, cast, dummy } = setup({ type: 'box', x: 0.25, z: 3, halfX: 0.1, halfZ: 0.1 });
  const behind = dummy(0, 5);
  cast(2);
  stepFor(sim, 0.5);
  assert.equal(behind.hp, 600);
  assert.ok(seen.beam[0].points[1].z < 3, `ended at ${seen.beam[0].points[1].z}`);
});

// ---- The lobbed circle -------------------------------------------------------------

test('a lobbed circle remembers where it was thrown from, and no other does', () => {
  const { sim, body, cast, dummy } = setup();
  dummy(0, 5);
  body.setPosition(0, 1, 0);
  cast(3);
  stepFor(sim, 0.6);
  const [zone] = snapshotSim(sim).fields.zones;
  assert.deepEqual([zone.throwX, zone.throwZ, zone.z], [0, 1, 5]);

  const anvil = setup();
  anvil.sim.fields.spawnZone({ source: anvil.body, record: SKILLS.filing_cabinet, x: 0, z: 3 });
  assert.equal(Object.hasOwn(anvil.sim.fields.zones[0], 'throwX'), false);
});
