// A line, and a way that is being straightened, ask only the colliders near them. Each answer here is held
// against asking every one: two players' games stay in step by them.

import test from 'node:test';
import assert from 'node:assert/strict';

import { RNG } from '../../src/core/rng.js';
import { createSim } from '../../src/game/sim.js';
import { CollisionWorld } from '../../src/world/collision.js';
import { FLOORS } from '../../src/world/floors/index.js';
import { NavGrid } from '../../src/world/navigation.js';

const AS = [null, 'effect', 'monster', 'contestant'];
const MAPS = [...Object.keys(FLOORS).map((floor) => [`Floor ${floor}`, { floor: Number(floor) }]), ['A generated floor', { map: 'generated' }]];

/** Draw lines through the world, and hold each against one where every collider says it reaches everywhere. */
function compareLines(collision, rng, count, name) {
  const every = new CollisionWorld({ bounds: collision.bounds });
  every.colliders.push(...collision.colliders.map((collider) => ({ ...collider, reach: Infinity })));
  const told = { hit: 0, clear: 0 };
  for (let i = 0; i < count; i += 1) {
    const beside = rng.pick(collision.colliders);
    const [far, long] = [(beside.reach ?? beside.radius) + 1, rng.pick([0, 0.5, 6, 40])];
    const from = { x: beside.x + rng.float(-far, far), z: beside.z + rng.float(-far, far) };
    const to = { x: from.x + rng.float(-long, long), z: rng.chance(0.2) ? from.z : from.z + rng.float(-long, long) };
    const options = { as: rng.pick(AS), leaving: rng.chance(0.5) };
    const hit = collision.firstHit(from, to, options);
    if (!Object.is(hit, every.firstHit(from, to, options))) assert.fail(`${name}: ${JSON.stringify({ from, to, options, hit })}`);
    // And no point of the line before what it meets is inside of anything.
    const free = collision.firstHit(from, to, { as: options.as });
    for (let t = 0; t < (free ?? 1) - 1e-6; t += 0.1) {
      const at = [from.x + (to.x - from.x) * t, from.z + (to.z - from.z) * t];
      if (!collision.isFree(...at, 0, { as: options.as })) assert.fail(`${name}: passed through something at ${at}, ${JSON.stringify({ from, to, free })}`);
    }
    told[hit === null ? 'clear' : 'hit'] += 1;
  }
  return told;
}

/** Find ways between any two places, and hold each point that is asked about, and each way, against asking every collider. */
function compareWays(t, collision, navGrid, rng, count, name) {
  const { minX, maxX, minZ, maxZ } = collision.bounds;
  const place = () => ({ x: rng.float(minX, maxX), z: rng.float(minZ, maxZ) });
  const ways = Array.from({ length: count }, () => [place(), place(), { allowPartial: true }]);
  const { isFree } = CollisionWorld.prototype;
  let patched = 0;
  const checked = t.mock.method(CollisionWorld.prototype, 'isFree', function check(...args) {
    const free = isFree.apply(this, args);
    if (this !== collision) {
      patched += 1;
      if (free !== isFree.apply(collision, args)) assert.fail(`${name}: a patch says ${free} of ${args}`);
    }
    return free;
  });
  const near = ways.map((way) => navGrid.findPath(...way));
  checked.mock.restore();
  const whole = t.mock.method(collision, 'around', () => collision);
  const every = ways.map((way) => navGrid.findPath(...way));
  whole.mock.restore();
  assert.ok(patched > 100 && near.some(({ points }) => points.length > 2), `${name}: ${patched}`);
  assert.deepEqual(near, every);
}

test('a way among posts is what it would be if every one were asked about every point', (t) => {
  for (let seed = 0; seed < 20; seed += 1) {
    const rng = new RNG(`posts-${seed}`);
    const bounds = { minX: -9, maxX: 9, minZ: -9, maxZ: 9 };
    const collision = new CollisionWorld({ bounds });
    // Most of them near where four patches meet, as that is the furthest from the middle of each.
    const at = () => (rng.chance(0.7) ? rng.pick([-8, -4, 0, 4, 8]) + rng.float(-0.4, 0.4) : rng.float(-9, 9));
    for (let i = 0; i < 40; i += 1) collision.add({ type: 'circle', x: at(), z: at(), radius: rng.float(0.02, 0.2) });
    const navGrid = new NavGrid({ bounds, cellSize: 0.5, collision, clearance: 0.32 });
    navGrid.buildFromCollision();
    compareWays(t, collision, navGrid, rng, 40, `seed ${seed}`);
  }
});

test('a line meets what it would if every collider were asked, wherever they are moved to', () => {
  const told = { hit: 0, clear: 0 };
  for (let seed = 0; seed < 20; seed += 1) {
    const rng = new RNG(`lines-${seed}`);
    const reach = rng.pick([6, 20, 60]);
    const place = () => ({ x: rng.float(-reach, reach), z: rng.float(-reach, reach) });
    const world = new CollisionWorld({ bounds: rng.chance(0.5) ? { minX: -reach, maxX: reach, minZ: -reach, maxZ: reach } : null });
    for (let i = 0; i < 60; i += 1) {
      const at = { ...place(), stops: rng.pick([null, null, ['monster'], ['effect', 'contestant']]) };
      world.add(rng.chance(0.4) ? { ...at, type: 'circle', radius: rng.float(0.05, 2.5) }
        : { ...at, type: 'box', halfX: rng.float(0.05, 6), halfZ: rng.float(0.05, 2), rotation: rng.pick([0, Math.PI / 4, rng.float(-7, 7)]) });
    }
    for (let round = 0; round < 5; round += 1) {
      const some = compareLines(world, rng, 80, `seed ${seed}, round ${round}`);
      for (const answer in told) told[answer] += some[answer];
      for (let i = 0; i < 10; i += 1) Object.assign(rng.pick(world.colliders), place()); // As scenery that turns does.
    }
  }
  assert.ok(Math.min(...Object.values(told)) > 1000, JSON.stringify(told));
});

for (const [name, options] of MAPS) {
  test(`${name}: every line and every way is what it would be if every collider were asked`, (t) => {
    const { collision, floor: { navGrid } } = createSim({ seed: 'near', ...options });
    const rng = new RNG(name);
    const told = compareLines(collision, rng, 100, name);
    assert.ok(Math.min(...Object.values(told)) > 15, JSON.stringify(told));

    compareWays(t, collision, navGrid, rng, 6, name);
  });
}

test('a way asks little of a large floor, and goes by where things stand when it is asked', (t) => {
  const { collision, floor: { navGrid, dungeon: { doors } } } = createSim({ seed: 'near', floor: 1 });
  const [from, to] = [doors[0], doors.at(-1)].map(({ x, z }) => ({ x, z }));
  let [asked, times] = [0, 0];
  const { isFree } = CollisionWorld.prototype;
  const counted = t.mock.method(CollisionWorld.prototype, 'isFree', function count(...args) {
    asked += this.colliders.length;
    times += 1;
    return isFree.apply(this, args);
  });
  const way = navGrid.findPath(from, to, { allowPartial: true });
  counted.mock.restore();
  assert.ok(times > 100 && asked / times < collision.colliders.length / 10, `${asked / times} of ${collision.colliders.length}, ${times} times`);

  // Something moved on to the longest straight piece of the way: no line goes through it, whatever was asked before.
  const [a, b] = way.points.slice(1).map((point, i) => [way.points[i], point])
    .sort(([p, q], [r, s]) => Math.hypot(s.x - r.x, s.z - r.z) - Math.hypot(q.x - p.x, q.z - p.z))[0];
  const thing = collision.add({ type: 'circle', x: -900, z: -900, radius: 0.3 });
  assert.equal(navGrid.lineOfSight(a, b), true);
  Object.assign(thing, { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 });
  assert.equal(navGrid.lineOfSight(a, b), false);
});
