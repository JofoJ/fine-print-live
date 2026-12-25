// A collider with `stops` is solid to some things and not to others: what each query makes of it,
// and which way the bodies of a fight ask.

import test from 'node:test';
import assert from 'node:assert/strict';

import { CollisionWorld, circleVsBox } from '../../src/world/collision.js';
import { barrelCollider, crateCollider, pillarCollider } from '../../src/world/propColliders.js';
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

const STEP = 1 / 60;
const FLINCH_STEPS = 16; // 0.26 s

/** Where a push of this force along `way` leaves a contestant at `from`, with one collider in the open room. */
function pushed(collider, from, way, force) {
  const sim = practiceSim();
  openRoom(sim);
  const { body } = local(sim);
  body.setPosition(from.x, from.z, 0);
  if (collider) sim.collision.add(collider); // After the body, which may stand in it.
  sim.combat.hurt(body, { amount: 1, type: 'blunt', x: from.x - way.x, z: from.z - way.z, knockback: force });
  stepFor(sim, FLINCH_STEPS * STEP);
  assert.equal(body.flinchTime, 0);
  return { x: body.x, z: body.z };
}

/** The same push by the resolver and nothing else: move, slide off what was met, slow down. */
function resolvedAlone(collider, from, way, force) {
  const world = new CollisionWorld({ bounds: { minX: -12, maxX: 12, minZ: -12, maxZ: 12 } });
  world.add(collider);
  let { x, z } = from;
  let vx = way.x * force;
  let vz = way.z * force;
  for (let step = 0; step < FLINCH_STEPS; step += 1) {
    const at = world.resolveCircle(x + vx * STEP, z + vz * STEP, 0.26, { as: 'contestant' });
    ({ x, z } = at);
    for (const { nx, nz } of at.contacts) {
      const into = Math.min(0, vx * nx + vz * nz);
      vx -= into * nx;
      vz -= into * nz;
    }
    vx *= Math.exp(-7 * STEP);
    vz *= Math.exp(-7 * STEP);
  }
  return { x, z };
}

const nearTo = (actual, expected, note) => assert.ok(
  Math.hypot(actual.x - expected.x, actual.z - expected.z) < 1e-6,
  `${note}: ${JSON.stringify(actual)} is not ${JSON.stringify(expected)}`,
);
const heading = (degrees) => ({ x: Math.sin((degrees * Math.PI) / 180), z: Math.cos((degrees * Math.PI) / 180) });

for (const [name, collider] of [
  ['crate', crateCollider(0, 1)], ['barrel', barrelCollider(0, 1)], ['pillar', pillarCollider(0, 1)],
]) {
  test(`a push slides round a ${name} as the resolver has it`, () => {
    let slid = 0;
    for (const force of [5, 6, 12]) {
      for (const aside of [0, 0.2, 0.45, 0.6, 0.7]) {
        for (const degrees of [0, 20, -20]) {
          const from = { x: aside, z: 0 };
          const ended = pushed(collider, from, heading(degrees), force);
          nearTo(ended, resolvedAlone(collider, from, heading(degrees), force), `${force} from ${aside} at ${degrees}`);
          const free = pushed(null, from, heading(degrees), force);
          if (ended.z > 0.5 && Math.hypot(ended.x - free.x, ended.z - free.z) > 0.01) slid += 1;
        }
      }
    }
    assert.ok(slid > 0, 'no push met it and went on past');
  });
}

const CURTAIN_FACE = 2 - 0.25 - 0.26; // Where a body just touches the near side of the box.

test('a push at an angle into a Curtain slides along it, as along a wall', () => {
  for (const force of [5, 6, 12]) {
    for (const degrees of [45, 60, -45]) {
      const from = { x: 0, z: CURTAIN_FACE - 0.05 };
      const way = heading(degrees);
      const ended = pushed(box(CURTAIN), from, way, force);
      nearTo(ended, pushed(box(undefined), from, way, force), `${force} at ${degrees}, against a wall`);
      const free = pushed(null, from, way, force);
      assert.ok(Math.abs(ended.x - free.x) < 1e-6, `${force} at ${degrees}: ${ended.x} aside, not ${free.x}`);
      assert.ok(ended.z <= CURTAIN_FACE + 1e-6, `${force} at ${degrees}: in as far as ${ended.z}`);
    }
  }
});

test('a push does not throw one who stands in a Curtain about, takes them no further in, and gets them out', () => {
  // Leaning on it, most of the way in, and with the centre inside.
  for (const deep of [0.01, 0.2, 0.4]) {
    const from = { x: 0, z: CURTAIN_FACE + deep };
    for (const degrees of [0, 45, 90, 135, 180]) {
      const ended = pushed(box(CURTAIN), from, heading(degrees), 5);
      const free = pushed(null, from, heading(degrees), 5);
      const expected = { x: free.x, z: Math.min(from.z, free.z) };
      nearTo(ended, expected, `${deep} in, at ${degrees}`);
    }
  }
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

test('a box is passed over for being far off only when it is', () => {
  const box = { type: 'box', x: 3, z: -2, halfX: 1.5, halfZ: 0.2, rotation: 0.7 };
  const world = new CollisionWorld();
  const added = world.add(box);
  for (let x = -1; x <= 7; x += 0.13) {
    for (let z = -6; z <= 2; z += 0.13) assert.deepEqual(circleVsBox(x, z, 0.3, added), circleVsBox(x, z, 0.3, box));
  }
});

// The Corner Office, beside its exit chest: the Regional Manager was pushed in here and came out inside the wall's
// lamp, where nobody could hit him and he could hit nobody. The room never ended.
test('what is pushed into a gap too narrow for it stays where it was, and is not thrown out of the far side', () => {
  const world = new CollisionWorld();
  for (const z of [49.5, 50.5, 51.5, 52.5]) world.add({ type: 'box', x: 30.5, z, halfX: 0.5, halfZ: 0.5 });
  for (const x of [31.5, 32.5]) world.add({ type: 'box', x, z: 52.5, halfX: 0.5, halfZ: 0.5 });
  world.add({ type: 'circle', x: 31.5, z: 51.5, radius: 0.34 });
  world.add({ type: 'circle', x: 32.5, z: 50.5, radius: 0.55 });
  // Where he was, how far whoever stood on him pushed him, and his radius.
  const from = { x: 31.25, z: 50.477 };
  const to = { x: 30.989, z: 51.06 };
  const thrown = world.resolveCircle(to.x, to.z, 0.7);
  assert.ok(Math.hypot(thrown.x - 31.5, thrown.z - 51.5) < 0.34, 'the pushes alone no longer end in the lamp');
  const { x, z } = world.moveCircle(from, to, 0.7);
  assert.deepEqual({ x, z }, from);
  // From open floor he does not get in there at all, wherever he is pushed from, and can walk off again.
  for (let start = 31.75; start < 33; start += 0.1) {
    let at = { x: start, z: 49 };
    for (let i = 0; i < 200; i += 1) at = world.moveCircle(at, { x: at.x + (31.3 - at.x) * 0.2, z: at.z + 0.05 }, 0.7);
    assert.ok(at.x > 31.7 - 1e-3 && at.z < 50.5, `from ${start} he got to ${at.x}, ${at.z}`);
    for (let i = 0; i < 60; i += 1) at = world.moveCircle(at, { x: at.x + 0.02, z: at.z - 0.04 }, 0.7);
    assert.ok(at.z < 48, `from ${start} he is held at ${at.x}, ${at.z}`);
  }
});

test('a move with room for it ends where it always did', () => {
  const world = new CollisionWorld();
  world.add({ type: 'box', x: 0, z: 1, halfX: 2, halfZ: 0.5 });
  const slid = world.resolveCircle(0.1, 0.2, 0.5);
  assert.deepEqual(world.moveCircle({ x: 0, z: 0 }, { x: 0.1, z: 0.2 }, 0.5), slid);
});

test("a body's own step takes it into no wall and through none, and is otherwise the step it always was", () => {
  const world = new CollisionWorld();
  world.add({ type: 'box', x: 0, z: 1, halfX: 3, halfZ: 0.5 }); // a wall
  world.add({ type: 'box', x: 0, z: -0.1, halfX: 1, halfZ: 0.4, stops: ['contestant', 'monster'] }); // a sofa before it
  const wedged = { x: 0, z: 0.3 };
  const thrown = world.resolveCircle(wedged.x, wedged.z, 0.26, { as: 'contestant' });
  assert.ok(thrown.z > 0.5, 'the pushes alone no longer end in the wall');
  const { x, z } = world.stepCircle(wedged, wedged, 0.26, { as: 'contestant' });
  assert.deepEqual({ x, z }, wedged);
  // Along the sofa, and against the bare wall.
  for (const [from, to] of [[{ x: 0, z: -1 }, { x: 0.1, z: -0.7 }], [{ x: 2, z: 0.24 }, { x: 2.1, z: 0.4 }]]) {
    const step = world.resolveCircle(to.x, to.z, 0.26, { as: 'contestant' });
    assert.ok(step.contacts.length > 0);
    assert.deepEqual(world.stepCircle(from, to, 0.26, { as: 'contestant' }), step);
  }
});

test('who stands in a doorway as its door shuts is still pushed out of it, and a Curtain holds up nobody who walks', () => {
  const world = new CollisionWorld();
  world.add(box(null));
  let at = { x: 0, z: 1.9 };
  for (let i = 0; i < 5; i += 1) at = world.stepCircle(at, at, 0.26, { as: 'contestant' });
  assert.ok(at.z <= 2 - 0.25 - 0.26 + 1e-6, `held in the door at ${at.z}`);
  const curtain = new CollisionWorld();
  curtain.add(box(CURTAIN));
  at = { x: 0, z: 1 };
  for (let i = 0; i < 30; i += 1) at = curtain.stepCircle(at, { x: 0, z: at.z + 0.1 }, 0.26, { as: 'contestant' });
  assert.ok(at.z > 3.9);
});
