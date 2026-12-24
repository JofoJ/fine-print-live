// A collider with `stops` is solid to some things and not to others: what each query makes of it,
// and which way the bodies of a fight ask.

import test from 'node:test';
import assert from 'node:assert/strict';

import { CollisionWorld } from '../../src/world/collision.js';
import { dummyAt, local, openRoom, practiceSim, press, stepFor } from './helpers.mjs';

/** A box across the way at z = 2, 6 m wide. */
const box = (stops) => ({ type: 'box', x: 0, z: 2, halfX: 3, halfZ: 0.25, stops });
const CURTAIN = ['effect', 'monster'];

const WAYS = [null, 'effect', 'monster', 'contestant'];

for (const [name, collider] of [
  ['box', box], ['round one', (stops) => ({ type: 'circle', x: 0, z: 2, radius: 0.5, stops })],
]) {
  test(`a ${name} with stops counts only for what it names`, () => {
    const world = new CollisionWorld();
    world.add(collider(CURTAIN));
    for (const as of WAYS) {
      const counts = CURTAIN.includes(as);
      const options = { as };
      assert.equal(world.firstHit({ x: 0, z: 0 }, { x: 0, z: 4 }, options) !== null, counts, `firstHit as ${as}`);
      assert.equal(world.isFree(0, 2, 0.3, options), !counts, `isFree as ${as}`);
      assert.equal(world.resolveCircle(0, 1.9, 0.3, options).contacts.length > 0, counts, `resolveCircle as ${as}`);
    }
    assert.equal(world.firstHit({ x: 0, z: 0 }, { x: 0, z: 4 }), null);
    assert.equal(world.isFree(0, 2, 0.3), true);
    assert.deepEqual(world.resolveCircle(0, 1.9, 0.3), { x: 0, z: 1.9, contacts: [] });
  });

  test(`a ${name} without stops counts for everything, and the bounds always do`, () => {
    const world = new CollisionWorld({ bounds: { minX: -5, maxX: 5, minZ: -5, maxZ: 5 } });
    for (const as of WAYS) {
      assert.equal(world.isFree(0, 5, 0.3, { as }), false, `bounds as ${as}`);
      assert.equal(world.firstHit({ x: 0, z: 0 }, { x: 0, z: 10 }, { as }), 0.5, `bounds as ${as}`);
      assert.equal(world.resolveCircle(0, 9, 0.3, { as }).z, 4.7, `bounds as ${as}`);
    }
    world.add(collider(undefined));
    for (const as of WAYS) {
      assert.equal(world.isFree(0, 2, 0.3, { as }), false, `isFree as ${as}`);
      assert.notEqual(world.firstHit({ x: 0, z: 0 }, { x: 0, z: 4 }, { as }), null, `firstHit as ${as}`);
      assert.notEqual(world.resolveCircle(0, 1.9, 0.3, { as }).contacts.length, 0, `resolveCircle as ${as}`);
    }
  });
}

test('stops is kept as a frozen copy, and is null when not given', () => {
  const world = new CollisionWorld();
  const stops = ['effect'];
  const kept = world.add(box(stops));
  stops.push('contestant');
  assert.deepEqual(kept.stops, ['effect']);
  assert.equal(Object.isFrozen(kept.stops), true);
  assert.equal(world.add(box(undefined)).stops, null);
});

test('stops must be an array of the three words', () => {
  const world = new CollisionWorld();
  for (const stops of ['effect', {}, 3, ['ghost'], ['effect', null]]) {
    assert.throws(() => world.add(box(stops)), TypeError, JSON.stringify(stops));
  }
});

/** The open room with the box in it. */
function room(stops) {
  const sim = practiceSim();
  openRoom(sim);
  // Open the nav grid too, so that a monster heads straight for the box and not round the fixture's props.
  sim.floor.navGrid.blocked.fill(0);
  sim.collision.add(box(stops));
  return { sim, ...local(sim) };
}

for (const [how, start, dodge] of [['walking', 0, false], ['rolling', 1.2, true]]) {
  test(`a contestant ${how} goes through what does not stop it, and not through what does`, () => {
    const cross = (stops) => {
      const { sim, body, intent } = room(stops);
      body.setPosition(0, start, 0);
      intent.moveZ = 1;
      if (dodge) press(sim, 'dodgePressed');
      stepFor(sim, dodge ? 0.4 : 1.5);
      return body.z;
    };
    assert.ok(cross(CURTAIN) > 2.5, `ended at ${cross(CURTAIN)}`);
    assert.ok(cross(null) < 2, `ended at ${cross(null)}`);
  });
}

test('a push takes a contestant through what stops monsters alone, not through what stops effects or contestants', () => {
  const knocked = (stops) => {
    const { sim, body } = room(stops);
    body.setPosition(0, 1.2, 0);
    sim.combat.hurt(body, { amount: 1, type: 'sharp', x: 0, z: 0, knockback: 12 });
    stepFor(sim, 0.3);
    return body.z;
  };
  assert.ok(knocked(['monster']) > 2.25, `ended at ${knocked(['monster'])}`);
  assert.ok(knocked(CURTAIN) < 1.75, `ended at ${knocked(CURTAIN)}`);
  assert.ok(knocked(['contestant']) < 1.75, `ended at ${knocked(['contestant'])}`);
});

test('a dummy is not knocked back through what stops monsters', () => {
  const knocked = (stops) => {
    const { sim } = room(stops);
    const dummy = dummyAt(sim, 0, 1.2);
    sim.combat.hurt(dummy, { amount: 1, type: 'sharp', x: 0, z: 0, knockback: 12 });
    stepFor(sim, 0.5);
    return dummy.z;
  };
  assert.ok(knocked(CURTAIN) < 2, `ended at ${knocked(CURTAIN)}`);
  assert.ok(knocked(['effect', 'contestant']) > 2.25, 'and through what does not');
});

for (const kind of ['skeleton', 'rat', 'slime']) {
  test(`a ${kind} chasing does not come through what stops monsters`, () => {
    const nearest = (stops) => {
      const { sim } = room(stops);
      const { enemies } = sim.floor;
      const monster = sim.combat.byId(enemies.spawnEnemy(kind, { x: 0, z: 3.5, facing: Math.PI }).id);
      monster.aggro = true;
      let z = monster.z;
      for (let step = 0; step < 50; step += 1) {
        stepFor(sim, 0.1);
        z = Math.min(z, monster.z);
      }
      return z;
    };
    assert.ok(nearest(CURTAIN) > 2.25, `came to ${nearest(CURTAIN)}`);
    assert.ok(nearest(['effect']) < 1.75, 'and comes through what does not');
  });
}
