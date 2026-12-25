// The revolves of Backstage: rounds of floor that go round a quarter at a time and change which
// way is open. Above all, that no turn of one can shut anybody in, crush anybody or part anybody.

import test from 'node:test';
import assert from 'node:assert/strict';

import { LIVE_MONSTERS } from '../../src/game/content/live/monsters.js';
import { lobProblem } from '../../src/game/placed.js';
import {
  EDGE, QUARTER, RevolveSystem, TURN_SECONDS, WARN_SECONDS, flatColliders, isOnRevolve,
} from '../../src/game/revolve.js';
import { hashSim } from '../../src/game/stateHash.js';
import { CollisionWorld } from '../../src/world/collision.js';
import { floorAtWorld } from '../../src/world/dungeon.js';
import { layoutFloor } from '../../src/world/floorLayout.js';
import { FLOORS } from '../../src/world/floors/index.js';
import { NavGrid } from '../../src/world/navigation.js';
import { enterRoom, floorSim, joinAt, local, openDoorOf } from './helpers.mjs';

const STEP = 1 / 60;
const CONTESTANT = 0.26;
/** Everybody the floor can put in a room is thinner than this. */
const BIGGEST = 0.8;

const dungeon = FLOORS[8].build({ seed: 'revolve' });
const { colliders } = layoutFloor(dungeon);

/** The colliders near a revolve that are not on it. */
const around = ({ x, z, radius }) => colliders.filter((collider) => (
  Math.hypot(collider.x - x, collider.z - z) < radius + 12 + Math.max(collider.halfX ?? 0, collider.halfZ ?? 0)));

function worldOf(list) {
  const world = new CollisionWorld();
  world.setBounds(dungeon.bounds);
  world.addMany(list);
  return world;
}

const CELL = 0.25;
const REACH = 1.5; // Past the rim: far enough that the way round it is all in the picture.

/** How many pieces the floor on and round a revolve is in, for somebody this wide, with its scenery this far round. */
function pieces(revolve, still, radius, angle) {
  const scenery = worldOf(flatColliders(revolve, angle));
  const span = Math.ceil((revolve.radius + REACH) / CELL);
  const open = new Set();
  for (let ix = -span; ix <= span; ix += 1) {
    for (let iz = -span; iz <= span; iz += 1) {
      const [x, z] = [revolve.x + ix * CELL, revolve.z + iz * CELL];
      if (!isOnRevolve(revolve, { x, z }, REACH) || !floorAtWorld(dungeon, x, z)) continue;
      if (still(ix, iz, x, z, radius) && scenery.isFree(x, z, radius, { as: 'monster' })) open.add(`${ix},${iz}`);
    }
  }
  let count = 0;
  while (open.size > 0) {
    count += 1;
    const next = [open.values().next().value];
    open.delete(next[0]);
    while (next.length > 0) {
      const [ix, iz] = next.pop().split(',').map(Number);
      for (const key of [`${ix + 1},${iz}`, `${ix - 1},${iz}`, `${ix},${iz + 1}`, `${ix},${iz - 1}`]) {
        if (open.delete(key)) next.push(key);
      }
    }
  }
  return count;
}

test('Backstage has three revolves: one in a passage, one in a fight and one in the last room', () => {
  assert.equal(dungeon.revolves.length, 3);
  assert.equal(dungeon.revolves.filter(({ roomId }) => roomId === null).length, 1);
  assert.ok(dungeon.revolves.some(({ roomId }) => roomId === dungeon.exitRoomId));
  assert.equal(new Set(dungeon.revolves.map(({ id }) => id)).size, 3);
  for (const { every } of dungeon.revolves) assert.ok(every >= WARN_SECONDS + TURN_SECONDS, 'it rests for longer than it moves');
});

test('nobody on the floor is as wide as the edge that is kept free inside and outside every rim', () => {
  const kinds = new Set(dungeon.rooms.flatMap(({ monsters }) => monsters));
  for (const kind of kinds) assert.ok(LIVE_MONSTERS[kind].radius <= BIGGEST, `${kind} is ${LIVE_MONSTERS[kind].radius}`);
  assert.ok(BIGGEST < EDGE);
});

for (const revolve of dungeon.revolves) {
  test(`${revolve.id}: its scenery keeps inside the rim, and all else outside, by more than anybody is wide`, () => {
    for (const { x, z, halfX, halfZ } of revolve.flats) {
      assert.ok(Math.hypot(Math.abs(x) + halfX, Math.abs(z) + halfZ) <= revolve.radius - EDGE + 1e-9, `a flat at ${x}, ${z} is over the edge`);
    }
    const world = worldOf(around(revolve));
    for (let i = 0; i < 720; i += 1) {
      for (let r = 0; r <= revolve.radius; r += 0.25) {
        const [x, z] = [revolve.x + Math.cos(i * Math.PI / 360) * r, revolve.z + Math.sin(i * Math.PI / 360) * r];
        assert.ok(floorAtWorld(dungeon, x, z), 'it is all on floor');
        assert.ok(world.isFree(x, z, EDGE, { as: 'monster' }), `something stands at ${x.toFixed(1)}, ${z.toFixed(1)}`);
      }
    }
  });

  test(`${revolve.id}: at every degree of a whole round, the floor on it and round it is in one piece for anybody`, () => {
    const world = worldOf(around(revolve));
    const known = new Map();
    const still = (ix, iz, x, z, radius) => {
      const key = `${ix},${iz},${radius}`;
      if (!known.has(key)) known.set(key, world.isFree(x, z, radius, { as: 'monster' }));
      return known.get(key);
    };
    for (let degree = 0; degree < 360; degree += 1) {
      for (const radius of [CONTESTANT, BIGGEST]) {
        assert.equal(pieces(revolve, still, radius, (degree * Math.PI) / 180), 1, `at ${degree} degrees, for a radius of ${radius}`);
      }
    }
  });

  test(`${revolve.id}: nobody who stands on it or by it is touched by anything, wherever they stand, in any turn`, () => {
    const { system, game, combat, collision } = alone(revolve);
    for (let quarter = 0; quarter < 4; quarter += 1) {
      combat.targets.clear();
      for (const radius of [CONTESTANT, BIGGEST]) {
        for (let dx = -revolve.radius - 2; dx <= revolve.radius + 2; dx += 0.4) {
          for (let dz = -revolve.radius - 2; dz <= revolve.radius + 2; dz += 0.4) {
            const body = { x: revolve.x + dx, z: revolve.z + dz, radius };
            if (floorAtWorld(dungeon, body.x, body.z) && collision.isFree(body.x, body.z, radius, { as: 'monster' })) {
              combat.targets.set(`${radius}/${dx}/${dz}`, body);
            }
          }
        }
      }
      assert.ok(combat.targets.size > 200);
      const [state] = game.revolves;
      state.clock = 0;
      system.update(STEP); // The warning.
      state.clock = 0;
      system.update(STEP); // Off it goes.
      for (let i = 0; state.phase === 'turning'; i += 1) {
        assert.ok(i < 60 * TURN_SECONDS + 2, 'it stops');
        system.update(STEP);
        for (const { x, z, radius } of combat.targets.values()) {
          assert.ok(collision.isFree(x, z, radius - 1e-6, { as: 'monster' }), `caught at ${x.toFixed(2)}, ${z.toFixed(2)}`);
        }
      }
      assert.equal(state.at, (quarter + 1) % 4);
    }
  });
}

/** One revolve by itself, in a passage, so that nothing decides for it when it may turn. */
function alone(revolve) {
  const collision = worldOf(around(revolve));
  const game = { revolves: [], contestants: [] };
  const combat = { targets: new Map() };
  const seen = [];
  const events = { emit: (name, payload) => seen.push({ name, ...payload }) };
  const pickups = { coins: [], items: [], key: null };
  const system = new RevolveSystem({ game, combat, collision, events, rooms: null }, { pickups });
  system.load({ revolves: [{ ...revolve, roomId: null }] });
  return { system, game, combat, collision, pickups, seen };
}

const [passage] = dungeon.revolves.filter(({ roomId }) => roomId === null);

test('it rests, warns for long enough to step off, goes a quarter round, and rests', () => {
  const { system, game, seen } = alone(passage);
  const [state] = game.revolves;
  const phases = [];
  let seconds = 0;
  while (state.at === 0) {
    if (phases.at(-1)?.phase !== state.phase) phases.push({ phase: state.phase, from: seconds });
    system.update(STEP);
    seconds += STEP;
  }
  assert.deepEqual(phases.map(({ phase }) => phase), ['rest', 'warned', 'turning']);
  assert.ok(Math.abs(phases[1].from - passage.every) < 0.1);
  assert.ok(Math.abs(phases[2].from - phases[1].from - WARN_SECONDS) < 0.1);
  assert.ok(Math.abs(seconds - phases[2].from - TURN_SECONDS) < 0.1);
  assert.deepEqual(seen.map(({ name }) => name), ['revolveWarned', 'revolveTurning', 'revolveSet']);
  assert.equal(state.angle, QUARTER);
  assert.deepEqual([state.phase, state.clock], ['rest', passage.every]);
});

test('whatever is on it goes round with it, once: contestants, the fallen, decoys, gold, items and the key', () => {
  const { system, game, combat, pickups } = alone(passage);
  const at = (dx, dz, more) => ({ x: passage.x + dx, z: passage.z + dz, ...more });
  const body = at(2, 0, { radius: CONTESTANT });
  game.contestants.push({ body });
  combat.targets.set('same', body);
  combat.targets.set('foe', at(0, 3.9, { radius: 0.4, alive: false }));
  pickups.coins.push(at(-1, 0));
  pickups.items.push(at(0, -3));
  pickups.key = at(1, 1);
  const off = at(passage.radius + 0.1, 0, { radius: 0.4 });
  combat.targets.set('off', off);
  Object.assign(game.revolves[0], { phase: 'turning', clock: TURN_SECONDS });
  while (game.revolves[0].phase === 'turning') system.update(STEP);
  const close = (thing, dx, dz) => assert.ok(Math.hypot(thing.x - passage.x - dx, thing.z - passage.z - dz) < 1e-6, `${thing.x - passage.x}, ${thing.z - passage.z}`);
  close(body, 0, -2);
  close(combat.targets.get('foe'), 3.9, 0);
  close(pickups.coins[0], 0, 1);
  close(pickups.items[0], -3, 0);
  close(pickups.key, 1, -1);
  close(off, passage.radius + 0.1, 0);
});

test('after four turns its scenery is exactly where it began', () => {
  const { system, game, collision } = alone(passage);
  const flats = () => collision.colliders.filter(({ tag }) => tag === 'flat').map(({ x, z, rotation }) => ({ x, z, rotation }));
  const before = flats();
  for (let i = 0; i < 4; i += 1) {
    game.revolves[0].clock = 0;
    system.update(STEP);
    game.revolves[0].clock = 0;
    do system.update(STEP); while (game.revolves[0].phase === 'turning');
  }
  assert.deepEqual(flats(), before);
});

// ---- On the floor ----------------------------------------------------------------

const dockOf = (sim) => sim.floor.dungeon.revolves.find(({ id }) => id === 'dock').roomId;
const stateOf = (sim, id) => sim.game.revolves.find((revolve) => revolve.id === id);
const backstage = (options) => {
  const sim = floorSim({ floor: 8, ...options });
  Object.assign(local(sim).body, { maxHp: 1e6, hp: 1e6 });
  return sim;
};

/** Step until this is so. */
function until(sim, isSo, seconds, why) {
  for (let i = 0; i < seconds * 60; i += 1) {
    if (isSo()) return;
    sim.game.step();
  }
  assert.fail(why);
}

test('one in a room waits until the room is fought in, and one in a passage does not wait', () => {
  const sim = backstage();
  until(sim, () => stateOf(sim, 'crossover').at === 1, 30, 'the passage never turned');
  assert.deepEqual([stateOf(sim, 'dock').at, stateOf(sim, 'dock').phase], [0, 'rest']);
  enterRoom(sim, dockOf(sim));
  until(sim, () => stateOf(sim, 'dock').at === 1, 30, 'the dock never turned');
});

test('it stands still in a cleared room, at the quarter it has got to, and a turn that is under way ends', () => {
  const sim = backstage();
  const roomId = dockOf(sim);
  enterRoom(sim, roomId);
  until(sim, () => stateOf(sim, 'dock').phase === 'turning', 30, 'it never turned');
  for (const monster of sim.floor.enemies.enemies.values()) if (monster.roomId === roomId) monster.hp = 0.01;
  sim.rooms.byId(roomId).state = 'cleared';
  until(sim, () => stateOf(sim, 'dock').phase === 'rest', 10, 'it never stopped');
  assert.equal(stateOf(sim, 'dock').at, 1);
  for (let i = 0; i < 60 * 25; i += 1) sim.game.step();
  assert.deepEqual([stateOf(sim, 'dock').at, stateOf(sim, 'dock').phase], [1, 'rest']);
});

test('a room that is shut again has its revolve back as it was drawn, and its grid with it', () => {
  const sim = backstage();
  const roomId = dockOf(sim);
  const blocked = () => sim.floor.navGrid.blocked.join('');
  const before = blocked();
  const crossover = stateOf(sim, 'crossover');
  crossover.every = 1e6;
  crossover.clock = 1e6;
  enterRoom(sim, roomId);
  until(sim, () => stateOf(sim, 'dock').at === 1, 30, 'it never turned');
  assert.notEqual(blocked(), before, 'the way through it is another one now');
  sim.rooms.backOut(roomId, sim.game.contestants);
  assert.equal(sim.rooms.byId(roomId).state, 'hold');
  sim.game.step();
  assert.deepEqual([stateOf(sim, 'dock').at, stateOf(sim, 'dock').angle], [0, 0]);
  assert.equal(blocked(), before);
});

test('the grid says at once which way will be open, before the scenery gets there', () => {
  const sim = backstage();
  const crossover = stateOf(sim, 'crossover');
  const { navGrid } = sim.floor;
  const wall = { x: crossover.x, z: crossover.z - 1.5 };
  const next = { x: crossover.x - 1.5, z: crossover.z };
  const isShut = ({ x, z }) => { const { ix, iz } = navGrid.worldToCell(x, z); return navGrid.isBlocked(ix, iz); };
  assert.deepEqual([isShut(wall), isShut(next)], [true, false]);
  until(sim, () => crossover.phase === 'turning', 30, 'it never turned');
  assert.deepEqual([isShut(wall), isShut(next)], [false, true]);
});

test('two contestants on and off a revolve always have a way to each other, whatever it is doing', () => {
  const sim = backstage();
  const { x, z } = stateOf(sim, 'crossover');
  const one = local(sim);
  const two = joinAt(sim, 'two', x + 5.6, z);
  one.body.setPosition(x, z, 0);
  Object.assign(two.body, { maxHp: 1e6, hp: 1e6 });
  const grid = new NavGrid({ bounds: { minX: x - 7, maxX: x + 7, minZ: z - 7, maxZ: z + 7 }, cellSize: 0.25, collision: sim.collision, clearance: CONTESTANT });
  for (let i = 0; i < 60 * 40; i += 1) {
    const angle = i * 0.007;
    Object.assign(one.intent, { moveX: Math.cos(angle), moveZ: Math.sin(angle * 1.3) });
    Object.assign(two.intent, { moveX: -Math.sin(angle * 0.6), moveZ: Math.cos(angle) });
    sim.game.step();
    for (const { body } of [one, two]) assert.ok(sim.collision.isFree(body.x, body.z, body.radius - 1e-3, { as: 'contestant' }), 'in the scenery');
    if (i % 30 > 0) continue;
    grid.buildFromCollision();
    const inside = [one, two].every(({ body }) => Math.abs(body.x - x) < 6.5 && Math.abs(body.z - z) < 6.5);
    if (inside) assert.ok(grid.findPath(one.body, two.body)?.length > 0, `parted after ${(i / 60).toFixed(1)} s`);
  }
});

test('nothing can be lobbed onto a revolve or over its rim', () => {
  const sim = backstage();
  const { x, z, radius } = stateOf(sim, 'dock');
  const me = local(sim);
  me.sheet.items = { ...me.sheet.items, explosive_rune: 1 };
  openDoorOf(sim, dockOf(sim), sim.floor.interactables.doors.find((door) => door.roomId === dockOf(sim) && door.x < x - radius));
  const problem = (off) => lobProblem(me.body.ctx, me, { itemId: 'explosive_rune', x: x - radius - off, z });
  assert.deepEqual([problem(1), problem(2.5)], ['blocked', null]);
});

test('a floor with revolves plays the same twice, turns and all', () => {
  const [one, two] = [0, 1].map(() => {
    const sim = backstage({ seed: 'round', ai: true });
    for (let i = 0; i < 60 * 60; i += 1) sim.game.step();
    assert.ok(sim.game.revolves.some(({ at }) => at > 0));
    return hashSim(sim);
  });
  assert.equal(one, two);
});

test('a floor without any has none', () => {
  const sim = floorSim({ floor: 1 });
  sim.game.step();
  assert.deepEqual(sim.game.revolves, []);
});
