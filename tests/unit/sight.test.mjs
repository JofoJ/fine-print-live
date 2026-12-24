// What no attack does: reach through something solid. Each shape is tried twice, with and without a wall in the way.

import test from 'node:test';
import assert from 'node:assert/strict';

import { castPoint, resolveAttack } from '../../src/game/attacks.js';
import { canReach, travel } from '../../src/game/shapes.js';
import { createSim } from '../../src/game/sim.js';
import { SKILLS } from '../../src/game/skills.js';
import { hasStatus } from '../../src/game/statuses.js';
import { CollisionWorld } from '../../src/world/collision.js';
import { dummyAt, local, openRoom, practiceSim, press, stepFor, withLoadout } from './helpers.mjs';

/** A wall across the room, 0.5 m thick unless told, with its middle at `z`. */
const across = (z, halfZ = 0.25) => ({ type: 'box', x: 0, z, halfX: 12, halfZ });

/** The open room with these walls in it. `use` lands a record from where the contestant stands. */
function setup(...walls) {
  const sim = practiceSim();
  openRoom(sim);
  sim.collision.addMany(walls);
  const { body } = local(sim);
  const use = (record, aim = null) => resolveAttack(body.ctx, {
    source: body, record: SKILLS[record] ?? record, origin: { x: body.x, z: body.z }, facing: body.facing, aim,
  });
  const monster = (kind, options) => sim.combat.byId(sim.floor.enemies.spawnEnemy(kind, options).id);
  return { sim, body, use, monster, dummy: (x, z) => dummyAt(sim, x, z) };
}

const wasHit = ({ hp, maxHp }) => hp < maxHp;

/** Assert that something happens in the open, and does not with the walls up. */
function onlyInTheOpen(walls, happens) {
  assert.equal(happens(setup()), true, 'in the open');
  assert.equal(happens(setup(...walls)), false, 'behind a wall');
}

for (const [shape, id] of [
  ['an arc', 'cleave_allegedly'], ['a cone', 'strongly_worded'], ['a circle on the caster', 'make_a_scene'],
]) {
  test(`${shape} does not reach through a wall`, () => {
    onlyInTheOpen([across(0.75)], ({ use, dummy }) => {
      const target = dummy(0, 1.5);
      use(id);
      return wasHit(target) || hasStatus(target, 'taunted'); // Make a Scene deals no damage.
    });
  });
}

test('a circle cannot be placed past a wall: it lands on the near side, and stays on it', () => {
  const { sim, use, dummy } = setup(across(2.75));
  const near = dummy(0, 1.5);
  const beyond = dummy(0, 3.5);
  const aimedAt = dummy(0, 5);
  use('filing_cabinet', { x: 0, z: 5 });
  const [{ x, z }] = sim.fields.zones;
  assert.ok(x === 0 && z < 2.5 && z > 2.45, `landed at ${x}, ${z}`);
  stepFor(sim, 1.1);
  assert.deepEqual([near, beyond, aimedAt].map(wasHit), [true, false, false]);

  const open = setup();
  const target = open.dummy(0, 5);
  open.use('filing_cabinet', { x: 0, z: 5 });
  assert.equal(open.sim.fields.zones[0].z, 5);
  stepFor(open.sim, 1.1);
  assert.equal(wasHit(target), true);
});

test('a cast seeks the nearest foe in sight, not a nearer one behind a wall', () => {
  const { body, dummy } = setup({ type: 'box', x: 0, z: 2, halfX: 0.6, halfZ: 0.25 });
  dummy(0, 3); // Nearer, and hidden.
  const seen = dummy(2, 4.5);
  for (const id of ['filing_cabinet', 'extension_cord']) {
    const point = castPoint(body.ctx, { source: body, record: SKILLS[id], origin: body, facing: body.facing });
    assert.deepEqual(point, { x: seen.x, z: seen.z }, id);
  }
});

test('a circle that lands at once is pulled back too', () => {
  const record = { ...SKILLS['filing_cabinet'], shape: { kind: 'circle', radius: 1, range: 7 } };
  onlyInTheOpen([across(2.75)], ({ use, dummy }) => {
    const target = dummy(0, 5);
    use(record, { x: 0, z: 5 });
    return wasHit(target);
  });
});

test('a circle aimed out of the room stays inside it', () => {
  const { sim, body, use } = setup();
  body.setPosition(0, 9, 0);
  use('localized_weather', { x: 0, z: 15 });
  const [{ z }] = sim.fields.zones;
  assert.ok(z < 12 && z > 11.9, `landed at ${z}`);
});

test('a lingering zone looks again at every landing', () => {
  onlyInTheOpen([across(2.25)], ({ sim, use, dummy }) => {
    const target = dummy(0, 3.2);
    use('localized_weather', { x: 0, z: 1.5 });
    stepFor(sim, 1);
    return hasStatus(target, 'soaked');
  });

  const { sim, use, dummy } = setup(across(2.25));
  const target = dummy(0, 3.2);
  use('localized_weather', { x: 0, z: 1.5 });
  stepFor(sim, 1);
  target.z = 1.2;
  stepFor(sim, 0.6);
  assert.equal(hasStatus(target, 'soaked'), true, 'round the wall and into the rain');
  target.z = 3.2;
  stepFor(sim, 5);
  assert.equal(hasStatus(target, 'soaked'), false, 'and back out of it');
});

test('the splash of a projectile does not pass a wall', () => {
  // The wall is off the line of flight, between where it bursts and a bystander.
  onlyInTheOpen([{ type: 'box', x: 0.9, z: 4, halfX: 0.1, halfZ: 0.5 }], ({ sim, use, dummy }) => {
    const target = dummy(0, 4);
    const bystander = dummy(1.5, 4);
    use('hot_coffee');
    stepFor(sim, 0.5);
    assert.equal(wasHit(target), true);
    return wasHit(bystander);
  });
});

test('a projectile that bursts on a wall hurts nothing behind it', () => {
  onlyInTheOpen([across(4.25)], ({ sim, use, dummy }) => {
    const beside = dummy(1.2, 3.5);
    const behind = dummy(0, 4.95);
    use('hot_coffee');
    stepFor(sim, 0.6);
    assert.equal(wasHit(beside), true);
    return wasHit(behind);
  });
});

test('the first link of a chain needs sight of its foe from the caster', () => {
  onlyInTheOpen([across(2)], ({ use, dummy }) => {
    const target = dummy(0, 4);
    use('extension_cord');
    return wasHit(target);
  });
});

test('a jump of a chain needs sight from the foe before', () => {
  onlyInTheOpen([across(4.5)], ({ use, dummy }) => {
    const first = dummy(0, 3);
    const second = dummy(0, 6);
    use('extension_cord', { x: 0, z: 3 });
    assert.equal(wasHit(first), true);
    return wasHit(second);
  });
});

test('a chain may go round a corner, foe by foe', () => {
  // The caster cannot see the second foe, but the first can.
  const { body, use, dummy } = setup({ type: 'box', x: 1, z: 1.5, halfX: 0.2, halfZ: 1 });
  const first = dummy(0, 4);
  const second = dummy(2.5, 3);
  assert.equal(canReach(body.collision, body, second), false);
  use('extension_cord', { x: 2.5, z: 3 });
  assert.deepEqual([wasHit(first), wasHit(second)], [true, true]);
});

test('a Conducted jump needs sight from the foe that was struck', () => {
  onlyInTheOpen([across(3.25)], ({ sim, body, dummy }) => {
    const struck = dummy(0, 2);
    const soaked = dummy(0, 4.5);
    for (const target of [struck, soaked]) sim.combat.applyStatus(target, 'soaked', 9);
    sim.combat.hurt(struck, { amount: 20, type: 'shock', source: body, x: 0, z: 0 });
    assert.equal(sim.combat.hitCount > 0 && wasHit(struck), true);
    return wasHit(soaked);
  });
});

test('a dash neither hits nor stops for a foe behind a thin wall beside its way', () => {
  onlyInTheOpen([{ type: 'box', x: 0.3, z: 1.5, halfX: 0.03, halfZ: 1.5 }], ({ sim, body, dummy }) => {
    withLoadout(sim, ['shield_bash', null, null, null]);
    const target = dummy(0.76, 1.2);
    press(sim, 'skillPressed', 0);
    stepFor(sim, 0.4);
    if (!wasHit(target)) assert.ok(body.z > 1.7, `stopped at ${body.z}`);
    return wasHit(target);
  });
});

for (const [what, id] of [
  ['a leap', 'gravity_assist'], ['a beam', 'loophole'], ['a dash through', 'before_you_blink'],
]) {
  test(`${what} does not reach through a wall`, () => {
    onlyInTheOpen([across(2.75, 0.1)], ({ sim, dummy }) => {
      withLoadout(sim, [id, null, null, null]);
      const target = dummy(0, 4);
      press(sim, 'skillPressed', 0);
      stepFor(sim, 1.2);
      return wasHit(target);
    });
  });
}

test("a monster's attack and a torch sweep stop at a wall too", () => {
  onlyInTheOpen([across(0.52, 0.2)], ({ sim, body, monster }) => {
    const skeleton = monster('skeleton', { x: 0, z: 1.2, facing: Math.PI });
    Object.assign(skeleton, { aggro: true, state: 'windup', stateTime: 0.54 });
    stepFor(sim, 0.1);
    assert.equal(sim.floor.enemies.eventCounts.enemySwing, 1);
    return wasHit(body);
  });
  onlyInTheOpen([across(0.52, 0.2)], ({ sim, monster }) => {
    monster('rat', { x: 0, z: 1.2 });
    return sim.floor.enemies.applyTorchRecoil({ x: 0, z: 0, radius: 1.5 }) === 1;
  });
});

test('neither an open doorway nor a combatant in the way blocks', () => {
  const wall = (x) => ({ type: 'box', x, z: 1.8, halfX: 5, halfZ: 0.25 });
  const { use, dummy } = setup(wall(-5.7), wall(5.7));
  const row = [dummy(0, 1), dummy(0, 2.6), dummy(0, 4)];
  use('strongly_worded');
  assert.deepEqual(row.map(wasHit), [true, true, true]);
});

test('a closed door blocks until it opens, on whatever floor is loaded', () => {
  const sim = createSim({ seed: 'doors' });
  // A safe room's: the doorway of a sealed one gets a Curtain, which blocks too.
  const sides = () => {
    const { interactables, dungeon } = sim.floor;
    const { x, z, orientation } = interactables.doors.find(({ roomId }) => roomId === dungeon.safeRoomId);
    const [dx, dz] = orientation === 'vertical' ? [0.8, 0] : [0, 0.8];
    return [{ x: x - dx, z: z - dz }, { x: x + dx, z: z + dz }];
  };
  const { collision } = local(sim).body.ctx;
  assert.equal(canReach(collision, ...sides()), false);
  sim.floor.interactables.openAllDoors();
  assert.equal(canReach(collision, ...sides()), true);
  sim.restartFloor();
  assert.equal(canReach(collision, ...sides()), false);
});

test('firstHit is how far along a segment the nearest solid thing is', () => {
  const world = new CollisionWorld({ bounds: { minX: -10, maxX: 10, minZ: -10, maxZ: 10 } });
  world.add({ type: 'box', x: 4, z: 0, halfX: 1, halfZ: 1 });
  world.add({ type: 'circle', x: 0, z: 5, radius: 1 });
  world.add({ type: 'box', x: -5, z: 0, halfX: 1, halfZ: 1, rotation: Math.PI / 4 });
  const hit = (from, to) => world.firstHit({ x: from[0], z: from[1] }, { x: to[0], z: to[1] });
  const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-9, `${actual}, not ${expected}`);
  near(hit([0, 0], [6, 0]), 0.5);
  near(hit([0, 0], [0, 8]), 0.5);
  near(hit([0, 0], [-10, 0]), (5 - Math.SQRT2) / 10);
  near(hit([0, -5], [0, -15]), 0.5);
  assert.equal(hit([4, 0], [4, 0]), 0, 'inside one');
  assert.equal(hit([0, 0], [2.9, 0]), null, 'short of one');
  assert.equal(hit([0, 0], [0, 0]), null);
  assert.equal(hit([0, 1.1], [6, 1.1]), null, 'past the side of one');
  assert.equal(hit([-1.1, 0], [-1.1, 9]), null, 'past a round one');
  assert.equal(hit([0, 8], [0, 7]), null, 'away from one');
  // Two that meet at a corner leave no gap.
  world.add({ type: 'box', x: 6.5, z: -6.5, halfX: 0.5, halfZ: 0.5 });
  world.add({ type: 'box', x: 7.5, z: -5.5, halfX: 0.5, halfZ: 0.5 });
  near(hit([6, -5], [8, -7]), 0.5);
});

/** A box across the way at z = 2, 6 m wide, that stops only what it names, or everything. */
const boxAcross = (stops) => ({ type: 'box', x: 0, z: 2, halfX: 3, halfZ: 0.25, stops });
const BOXES = [['one that stops effects and monsters', ['effect', 'monster']], ['a plain one', undefined]];

/** Cast a skill from one spot with a dummy at another; whether it did anything to the dummy. */
function castAt(walls, id, from, to) {
  const { sim, body, dummy } = setup(...walls);
  withLoadout(sim, [id, null, null, null]);
  body.setPosition(0, from, to > from ? 0 : Math.PI);
  const target = dummy(0, to);
  press(sim, 'skillPressed', 0);
  let touched = false;
  for (let i = 0; i < 150; i += 1) {
    sim.game.step();
    touched ||= wasHit(target) || Object.keys(target.statuses).length > 0;
  }
  return touched;
}

test('a circle that overlaps something as it sets off may leave it, and go along it, but not further in', () => {
  const world = new CollisionWorld();
  world.add({ ...boxAcross(['effect', 'monster']), halfX: 1 });
  world.add({ type: 'box', x: 1.5, z: 0, halfX: 0.5, halfZ: 3 }); // A wall down the right of the way.
  const go = (z, x, dirX, dirZ) => travel({ x, z }, { x: dirX, z: dirZ }, 3, { radius: 0.26, collision: world });
  // Touching it, a little into it, and just short of its middle, from where the far side is nearer than a step.
  for (const z of [1.5, 1.8, 1.97]) {
    const away = go(z, 0, 0, -1);
    assert.deepEqual([away.distance, away.blocked], [3, false], `away from ${z}`);
    const further = go(z, 0, 0, 1);
    assert.deepEqual([further.distance, further.blocked], [0, true], `into it from ${z}`);
    // The wall it comes to on its way out, or along, still stops it.
    for (const [dirX, dirZ] of [[1, 0], [0.8, -0.6]]) {
      const { x, blocked } = go(z, 0, dirX, dirZ);
      assert.ok(blocked && x > 0.6 && x < 0.75, `ended at ${x} from ${z}`);
    }
  }
});

for (const [name, stops] of BOXES) {
  test(`no skill in the table gets past ${name}`, () => {
    for (const { id, hits } of Object.values(SKILLS)) {
      // The longer pair is out of some skills' reach even in the open; the shorter is out of none.
      for (const [from, to] of [[0, 3], [3, 0], [1.3, 2.7], [2.7, 1.3]]) {
        assert.equal(castAt([boxAcross(stops)], id, from, to), false, `${id} from ${from} to ${to}`);
      }
      if (hits !== 'foes') continue;
      assert.equal(castAt([], id, 1.3, 2.7), true, `${id} in the open`);
      assert.equal(castAt([], id, 2.7, 1.3), true, `${id} in the open, the other way`);
    }
  });

  test(`a dash, a leap and a blink stop short of ${name}`, () => {
    for (const id of ['stapler', 'before_you_blink', 'gravity_assist', 'phase_step']) {
      const endsAt = (walls) => {
        const { sim, body } = setup(...walls);
        withLoadout(sim, [id, null, null, null]);
        press(sim, 'skillPressed', 0);
        stepFor(sim, 1);
        return body.z;
      };
      assert.ok(endsAt([]) > 2.5, `${id} in the open`);
      const z = endsAt([boxAcross(stops)]);
      assert.ok(z > 1 && z < 2, `${id} ended at ${z}`);
    }
  });
}
