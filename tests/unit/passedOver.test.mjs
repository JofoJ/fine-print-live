// A circle passes over what is too far off to touch it. Each answer here is held, bit for bit, against a
// world that passes over nothing: two players' games stay in step by them.

import test from 'node:test';
import assert from 'node:assert/strict';

import { RNG } from '../../src/core/rng.js';
import { createSim } from '../../src/game/sim.js';
import { CollisionWorld } from '../../src/world/collision.js';
import { FLOORS } from '../../src/world/floors/index.js';

const AS = [null, 'effect', 'monster', 'contestant'];
const MAPS = [...Object.keys(FLOORS).map((floor) => [`Floor ${floor}`, { floor: Number(floor) }]), ['A generated floor', { map: 'generated' }]];

/** The same world where every collider says it reaches everywhere, so that none is passed over. */
function everyOne(world) {
  const every = new CollisionWorld({ bounds: world.bounds });
  every.colliders.push(...world.colliders.map((collider) => ({ ...collider, reach: Infinity })));
  return every;
}

/** The place on the ray at `angle` from the middle of a collider where a circle of this radius just touches it. */
function touching(collider, angle, radius) {
  const alone = new CollisionWorld();
  alone.colliders.push({ ...collider, stops: null });
  const at = (far) => ({ x: collider.x + Math.cos(angle) * far, z: collider.z + Math.sin(angle) * far });
  let [inside, outside] = [0, (collider.reach ?? collider.radius) + radius + 1];
  for (let i = 0; i < 60; i += 1) {
    const middle = (inside + outside) / 2;
    const { x, z } = at(middle);
    if (alone.isFree(x, z, radius)) outside = middle;
    else inside = middle;
  }
  return at(outside);
}

/** Ask all there is to ask of circles beside, in and just touching what stands here. How many answers were more than "nothing there". */
function compareCircles(world, rng, count, name) {
  const every = everyOne(world);
  const told = { free: 0, taken: 0, pushed: 0, held: 0, near: 0 };
  for (let i = 0; i < count; i += 1) {
    const beside = rng.pick(world.colliders);
    const radius = rng.pick([0.02, 0.26, 0.32, 0.7, 2]);
    // The furthest a circle can be and still touch: along an axis from something round, or off the corner of a box.
    const corner = beside.type === 'box' ? Math.atan2(beside.halfZ, beside.halfX) - beside.rotation : 0;
    const angle = rng.pick([corner, 0, Math.PI / 2, Math.PI, -Math.PI / 2, rng.float(-4, 4)]);
    const edge = touching(beside, angle, radius);
    const off = rng.pick([0, -1e-9, -1e-5, 1e-5, -0.02, rng.float(-1, 0.3)]);
    const to = { x: edge.x + Math.cos(angle) * off, z: edge.z + Math.sin(angle) * off };
    const step = rng.pick([0.1, 1, 8]);
    const from = rng.chance(0.3) ? { x: beside.x, z: beside.z } : { x: to.x + rng.float(-step, step), z: to.z + rng.float(-step, step) };
    const [as, also] = [rng.pick(AS), rng.chance(0.5) ? rng.pick(AS) : null];
    const asked = JSON.stringify({ from, to, radius, as, also });
    const same = (question, ask) => {
      const answer = ask(world);
      assert.deepEqual(answer, ask(every), `${name}: ${question} ${asked}`);
      return answer;
    };
    told[same('isFree', (one) => one.isFree(to.x, to.z, radius, { as })) ? 'free' : 'taken'] += 1;
    same('isFree from', (one) => one.isFree(to.x, to.z, radius, { as, from }));
    const pushed = same('resolveCircle', (one) => one.resolveCircle(to.x, to.z, radius, { as, also, from }));
    if (pushed.contacts.length) told.pushed += 1;
    // What only `also` stops, and what it stood in, holds it back from as far off as it likes.
    const free = same('resolveCircle as itself', (one) => one.resolveCircle(to.x, to.z, radius, { as }));
    if (also && pushed.contacts.length && !free.contacts.length) told.held += 1;
    same('stepCircle', (one) => one.stepCircle(from, to, radius, { as, also, from }));
    same('moveCircle', (one) => one.moveCircle(from, to, radius, { as, also, from }));
    told.near += same('around', (one) => one.around(to.x, to.z, radius).colliders.map((collider) => one.colliders.indexOf(collider))).length;
  }
  return told;
}

test('a circle is told what it would be if nothing were passed over, wherever things are moved, added and taken away', () => {
  const told = { free: 0, taken: 0, pushed: 0, held: 0, near: 0 };
  for (let seed = 0; seed < 30; seed += 1) {
    const rng = new RNG(`circles-${seed}`);
    const size = rng.pick([4, 12, 40]);
    const place = () => ({ x: rng.float(-size, size), z: rng.float(-size, size) });
    const world = new CollisionWorld({ bounds: rng.chance(0.5) ? { minX: -size, maxX: size, minZ: -size, maxZ: size } : null });
    const add = () => {
      const at = { ...place(), stops: rng.pick([null, null, ['effect', 'monster'], ['monster'], ['contestant']]) };
      const [halfX, halfZ] = [rng.float(0.05, 4), rng.float(0.05, 1)];
      // One box in three has a corner straight along an axis, where it reaches furthest.
      world.add(rng.chance(0.4) ? { ...at, type: 'circle', radius: rng.float(0.05, 2.5) }
        : { ...at, type: 'box', halfX, halfZ, rotation: rng.pick([0, Math.atan2(halfZ, halfX), rng.float(-7, 7)]) });
    };
    for (let i = 0; i < 40; i += 1) add();
    for (let round = 0; round < 6; round += 1) {
      const some = compareCircles(world, rng, 60, `seed ${seed}, round ${round}`);
      for (const answer in told) told[answer] += some[answer];
      for (let i = 0; i < 8; i += 1) Object.assign(rng.pick(world.colliders), place(), { rotation: rng.float(-4, 4) }); // As scenery that turns does.
      world.remove(rng.pick(world.colliders));
      add();
    }
  }
  assert.ok(Math.min(...Object.values(told)) > 200, JSON.stringify(told));
});

test('one that stood in something is held back by it, however far past it a push would take it', () => {
  const world = new CollisionWorld();
  world.add({ type: 'box', x: 0, z: 0, halfX: 3, halfZ: 0.25, stops: ['monster'] });
  world.add({ type: 'circle', x: 0, z: 20, radius: 0.5, stops: ['monster'] });
  const options = { as: 'contestant', also: 'monster' };
  for (const [from, to] of [[{ x: 0, z: -0.4 }, { x: 0, z: 9 }], [{ x: 0, z: 19.6 }, { x: 0, z: 40 }]]) {
    const held = world.resolveCircle(to.x, to.z, 0.3, { ...options, from });
    assert.deepEqual(held, everyOne(world).resolveCircle(to.x, to.z, 0.3, { ...options, from }));
    assert.ok(held.contacts.length > 0 && Math.abs(held.z - from.z) < 1, `it went from ${from.z} to ${held.z}`);
  }
});

test('a box that was never added to a world has no reach to go by, and is always asked', () => {
  const box = { type: 'box', x: 0, z: 0, halfX: 3, halfZ: 0.25, rotation: 0, stops: null };
  const world = new CollisionWorld();
  world.colliders.push(box);
  assert.equal(world.isFree(3.2, 0, 0.3), false);
  assert.equal(world.resolveCircle(3.2, 0, 0.3).x, 3.3);
  assert.equal(world.around(3.2, 0, 0.3).colliders[0], box);
});

for (const [name, options] of MAPS) {
  test(`${name}: a circle anywhere is told what it would be if nothing were passed over`, () => {
    const { collision } = createSim({ seed: 'near', ...options });
    const told = compareCircles(collision, new RNG(name), 150, name);
    assert.ok(told.free > 10 && told.taken > 80 && told.pushed > 100 && told.near > 100, JSON.stringify(told));
  });
}
