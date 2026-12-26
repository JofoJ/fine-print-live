// The revolves of Backstage on the floor as it is played: whatever position they are in, everybody
// can get to the key, the exit and all else, nothing is shut in a wall, and a save puts them back.

import test from 'node:test';
import assert from 'node:assert/strict';

import { RNG } from '../../src/core/rng.js';
import { RevolveSystem, TURN_SECONDS, isOnRevolve } from '../../src/game/revolve.js';
import { createSim } from '../../src/game/sim.js';
import { hashSim } from '../../src/game/stateHash.js';
import { floorAtWorld } from '../../src/world/dungeon.js';
import { newWorld, saveOf } from '../../src/game/worldSave.js';
import { clearRoom, enterRoom, floorSim, joinAt, killMonsters, local, monstersIn, reloaded, stepFor, worldSim } from './helpers.mjs';

const CONTESTANT = 0.26;
const MAGNET = 2.4; // How far an item comes to somebody.
const CELL = 0.25;
const QUARTERS = [0, 1, 2, 3];

const backstage = (options = {}) => {
  const sim = floorSim({ floor: 8, seed: 'revolve-floor', ...options });
  sim.floor.traps.enabled = false;
  return sim;
};
const stateOf = (sim, id) => sim.game.revolves.find((revolve) => revolve.id === id);
const setTo = (sim, positions) => sim.revolves.restore(sim.game.revolves.map(({ id }, i) => ({ id, at: positions[i], phase: 'rest', clock: 5 })));

/** Open every door there is, for good. */
function openAll(sim) {
  for (const { id } of sim.floor.dungeon.rooms) sim.floor.interactables.openRoom(id);
}

/** Every spot on a grid somebody this wide can get to from a point, as a set of 'ix,iz'. */
function spotsFrom(sim, { x, z }, radius) {
  const key = (ix, iz) => `${ix},${iz}`;
  const isOpen = (ix, iz) => sim.collision.isFree(ix * CELL, iz * CELL, radius, { as: 'contestant' }) && floorAtWorld(sim.floor.dungeon, ix * CELL, iz * CELL);
  const at = [Math.round(x / CELL), Math.round(z / CELL)];
  // The spot of the grid that is nearest may be in the wall that somebody stands against.
  const first = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]].map(([i, j]) => [at[0] + i, at[1] + j]).find((spot) => isOpen(...spot));
  const found = new Set([key(...first)]);
  const next = [first];
  while (next.length > 0) {
    const [ix, iz] = next.pop();
    for (const [nx, nz] of [[ix + 1, iz], [ix - 1, iz], [ix, iz + 1], [ix, iz - 1]]) {
      if (found.has(key(nx, nz)) || !isOpen(nx, nz)) continue;
      found.add(key(nx, nz));
      next.push([nx, nz]);
    }
  }
  return found;
}

const isNear = (found, { x, z }, reach) => {
  const span = Math.ceil(reach / CELL);
  const [ix, iz] = [Math.round(x / CELL), Math.round(z / CELL)];
  for (let i = -span; i <= span; i += 1) {
    for (let j = -span; j <= span; j += 1) {
      if (found.has(`${ix + i},${iz + j}`) && Math.hypot((ix + i) * CELL - x, (iz + j) * CELL - z) <= reach) return true;
    }
  }
  return false;
};

/** What a contestant has to be able to get to, each with how near is near enough. */
function placesOf(sim) {
  const { dungeon, interactables, enemies } = sim.floor;
  return [
    ...interactables.doors.map((door) => [`the door ${door.id}`, door, 0.8]),
    ...interactables.chests.map((chest) => [`the crate ${chest.id}`, chest, 1.3]),
    ...interactables.stations.map((station) => [`the ${station.station}`, station, 1.6]),
    ...interactables.speakers.map((speaker) => [speaker.id, speaker, 1.9]),
    ...[...enemies.enemies.values()].map((enemy) => [`${enemy.kind} in ${dungeon.rooms[enemy.roomId].name}`, enemy, 0.6]),
    ['the stairs', interactables.stairs, 1],
  ];
}

test('no two rooms have the same name, as a save goes by it', () => {
  const names = backstage().floor.dungeon.rooms.map(({ name }) => name);
  assert.equal(new Set(names).size, names.length);
});

test('in every position of all three, everything on the floor can be walked to, and so can whatever falls on it', () => {
  const sim = backstage();
  openAll(sim);
  const { dungeon, navGrid } = sim.floor;
  const [body] = [local(sim).body];
  const places = placesOf(sim);
  const { bounds } = dungeon;
  for (const a of QUARTERS) {
    for (const b of QUARTERS) {
      for (const c of QUARTERS) {
        // Each is a floor of its own as far as the others go: all three of the same quarter, and each alone.
        if (new Set([a, b, c]).size > 1 && [a, b, c].filter((at) => at !== 0).length > 1) continue;
        const where = `at ${a}, ${b}, ${c}`;
        setTo(sim, [a, b, c]);
        const found = spotsFrom(sim, body, CONTESTANT);
        for (const [name, place, reach] of places) assert.ok(isNear(found, place, reach), `${name} is cut off ${where}`);
        for (const place of [sim.floor.interactables.stairs, ...sim.floor.interactables.doors.filter(({ roomId }) => [dungeon.keyRoomId, dungeon.exitRoomId].includes(roomId))]) {
          const path = navGrid.findPath(body, place);
          assert.ok(path?.length > 0, `the grid has no way there ${where}`);
        }
        // A strip of floor behind the furniture is as good as a wall to whatever falls on it.
        for (let x = bounds.minX; x <= bounds.maxX; x += 0.5) {
          for (let z = bounds.minZ; z <= bounds.maxZ; z += 0.5) {
            if (floorAtWorld(dungeon, x, z) && sim.collision.isFree(x, z, 0)) assert.ok(isNear(found, { x, z }, MAGNET), `${x}, ${z} is out of reach ${where}`);
          }
        }
      }
    }
  }
});

for (const [id, seconds] of [['dock', 77], ['last', 93]]) {
  test(`${id}: two contestants, its monsters, gold, items and the key all come through a whole round of it in a fight`, () => {
    const sim = backstage();
    const revolve = stateOf(sim, id);
    const { roomId, x, z, radius } = revolve;
    const one = local(sim);
    const two = joinAt(sim, 'two', one.body.x, one.body.z);
    for (const { body } of [one, two]) sim.onBeforeStep(() => { Object.assign(body, { maxHp: 1e7, hp: 1e7 }); }); // One blow of these is more than all of a new contestant.
    if (id === 'last') sim.game.hasKey = true;
    enterRoom(sim, roomId);
    for (const [i, { body }] of [one, two].entries()) body.setPosition(x + (i ? 1.6 : -1.6), z + (i ? 1 : -1), 0);
    stepFor(sim, 0.1);
    assert.equal(sim.rooms.byId(roomId).state, 'live');
    const { pickups, collision } = sim;
    const mobs = monstersIn(sim, roomId);
    assert.ok(mobs.length >= 1);
    const seen = new Set();
    // All over it: a live drop on every spot, still falling and so nobody's yet, and an item and the key among them.
    const spots = [];
    for (let dx = -radius; dx <= radius; dx += 0.7) {
      for (let dz = -radius; dz <= radius; dz += 0.7) {
        const spot = { x: x + dx, z: z + dz };
        if (isOnRevolve(revolve, spot) && collision.isFree(spot.x, spot.z, 0.3)) spots.push(spot);
      }
    }
    sim.sponsors.drops.push(...spots.map((spot, i) => ({ id: `drop at ${i}`, contestantId: 'two', sponsorId: 'none', entry: null, ...spot, left: 1e6 })));
    pickups.items.push({ ...spots[9], id: 'an item', itemId: 'healing_potion', type: 'item', y: 0.14, vx: 0, vz: 0, vy: 0, age: 0, magnet: false, grounded: true, bob: 0 });
    pickups.key = { ...spots.at(-9), id: 'the key', type: 'key', y: 0.28, age: 0, spin: 0, bob: 0 };
    const lying = () => [...sim.sponsors.drops, ...pickups.items.filter(({ magnet }) => !magnet), pickups.key].filter(Boolean);
    const [a, b] = [one.intent, two.intent];
    for (let i = 0; i < 60 * seconds; i += 1) {
      const angle = i * 0.013;
      Object.assign(a, { moveX: Math.cos(angle), moveZ: Math.sin(angle * 1.3) });
      Object.assign(b, { moveX: -Math.sin(angle * 0.6), moveZ: Math.cos(angle) });
      for (const mob of mobs) mob.hp = mob.maxHp;
      sim.game.step();
      assert.equal(sim.rooms.byId(roomId).state, 'live');
      for (const { body } of [one, two]) assert.equal(sim.rooms.fightOf(body)?.id, roomId, 'whoever fights in a shut room stays in it');
      seen.add(`${revolve.at} ${revolve.phase}`);
      const when = `after ${(i / 60).toFixed(2)} s, ${revolve.phase} from ${revolve.at}`;
      for (const { body } of [one, two]) assert.ok(collision.isFree(body.x, body.z, body.radius - 1e-3, { as: 'contestant' }), `a contestant is in a wall ${when}`);
      for (const mob of mobs) assert.ok(collision.isFree(mob.x, mob.z, mob.radius * 0.5, { as: 'monster' }), `${mob.kind} is in a wall ${when}`);
      for (const thing of lying()) assert.ok(collision.isFree(thing.x, thing.z, 0.29), `${thing.id} is in a wall ${when}`);
      if (i % 97 > 0) continue; // A flood is slow. This falls on every part of a turn.
      const found = spotsFrom(sim, one.body, CONTESTANT - 0.01);
      for (const thing of [two.body, ...mobs, ...lying()]) assert.ok(isNear(found, thing, 0.6), `${thing.kind ?? thing.id} is cut off ${when}`);
    }
    for (const at of QUARTERS) for (const phase of ['rest', 'warned', 'turning']) assert.ok(seen.has(`${at} ${phase}`), `never ${phase} at ${at}`);
  });
}

test('whoever is brought into a room with a revolve, or put out of it, stands on open floor in any position', () => {
  for (const id of ['dock', 'last']) {
    const drawn = backstage();
    const { roomId } = stateOf(drawn, id);
    const doors = drawn.floor.interactables.doors.filter((door) => door.roomId === roomId).map((door) => door.id);
    for (const doorId of doors) {
      for (const at of QUARTERS) {
        const sim = backstage();
        const people = [local(sim), joinAt(sim, 'two', local(sim).body.x, local(sim).body.z), joinAt(sim, 'three', local(sim).body.x, local(sim).body.z)];
        sim.game.hasKey = true;
        enterRoom(sim, roomId, sim.floor.interactables.doors.find((door) => door.id === doorId));
        setTo(sim, sim.game.revolves.map(() => at));
        for (const mob of monstersIn(sim, roomId)) sim.combat.applyStatus(mob, 'stunned', 600);
        stepFor(sim, 6);
        assert.ok(sim.rooms.byId(roomId).barred, `${doorId} never shut`);
        for (const { body } of people) {
          assert.equal(sim.rooms.roomAt(body)?.id, roomId);
          assert.ok(sim.collision.isFree(body.x, body.z, body.radius - 1e-3, { as: 'contestant' }), `${body.id} by ${doorId} at ${at}`);
        }
      }
    }
  }
});

test('what a clear lays out in the middle of a turn goes round with it, and so does a live drop', () => {
  const sim = backstage();
  const revolve = stateOf(sim, 'dock');
  sim.revolves.restore([{ id: 'dock', at: 0, phase: 'turning', clock: TURN_SECONDS / 2 }]);
  sim.rooms.byId(revolve.roomId).state = 'cleared';
  const { interactables } = sim.floor;
  const spot = { x: revolve.x + 3, z: revolve.z };
  interactables.offer(revolve.roomId, [{ gearId: 'patient_star', ...spot }], [local(sim).id]);
  interactables.sign = { id: 's', kind: 'sign', segment: 'none', roomId: revolve.roomId, ...spot, closedTo: [], agreed: [] };
  sim.sponsors.drops.push({ id: 'd', contestantId: local(sim).id, sponsorId: 'none', entry: null, ...spot, left: 9 });
  interactables.finds.push({ id: 'find-f', kind: 'find', favourId: 'f', roomId: revolve.roomId, ...spot, forIds: [] });
  const angle = revolve.angle;
  for (let i = 0; revolve.phase === 'turning'; i += 1) sim.revolves.update(1 / 60);
  const by = Math.PI / 2 - angle;
  for (const thing of [interactables.offers[0], interactables.sign, sim.sponsors.drops[0], interactables.finds[0]]) {
    assert.ok(Math.hypot(thing.x - revolve.x - 3 * Math.cos(by), thing.z - revolve.z + 3 * Math.sin(by)) < 1e-6, JSON.stringify(thing));
  }
});

test('gold that is left when a room is shut again is where the scenery is not', () => {
  const sim = backstage();
  const revolve = stateOf(sim, 'dock');
  sim.revolves.restore([{ id: 'dock', at: 1, phase: 'rest', clock: 3 }]);
  const spots = [];
  for (let dx = -4.5; dx <= 4.5; dx += 0.5) for (let dz = -4.5; dz <= 4.5; dz += 0.5) spots.push({ x: revolve.x + dx, z: revolve.z + dz });
  const free = spots.filter((spot) => isOnRevolve(revolve, spot) && sim.collision.isFree(spot.x, spot.z, 0.2));
  sim.pickups.coins.push(...free);
  sim.revolves.update(1 / 60);
  assert.equal(revolve.at, 0);
  for (const { x, z } of free) assert.ok(sim.collision.isFree(x, z, 0.19), `${x}, ${z}`);
});

test('a partner who is brought in late lands inside, off the revolve and with a way to all the rest, at any moment of any turn', () => {
  const moments = [['rest', 5], ['warned', 0.5], ...[1, 0.8, 0.5, 0.2].map((share) => ['turning', TURN_SECONDS * share])];
  for (const id of ['dock', 'last']) {
    const sim = backstage();
    const { interactables } = sim.floor;
    const revolve = stateOf(sim, id);
    const { roomId } = revolve;
    const room = sim.rooms.byId(roomId);
    const one = local(sim);
    const home = { x: one.body.x, z: one.body.z };
    const others = ['two', 'three', 'four'].map((name) => joinAt(sim, name, home.x, home.z));
    sim.onBeforeStep(() => { for (const { body } of sim.game.contestants) Object.assign(body, { maxHp: 1e7, hp: 1e7 }); });
    enterRoom(sim, roomId);
    const arrived = [];
    sim.game.events.on('broughtIn', (event) => arrived.push(event.id));
    for (const door of interactables.doors.filter((each) => each.roomId === roomId)) {
      for (const at of QUARTERS) {
        for (const [phase, clock] of moments) {
          // Once with the first of them still in there, and once with everybody outside: they stepped out again.
          for (const isLeft of [true, false]) {
            const when = `${id} by ${door.id}, ${phase} from ${at} with ${clock}`;
            arrived.length = 0;
            Object.assign(room, { barred: false, entryDoorId: door.id, gathering: 1 / 120 });
            for (const { body } of isLeft ? others : [one, ...others]) body.setPosition(home.x, home.z, 0);
            sim.revolves.restore([{ id, at, phase, clock }]);
            sim.game.step();
            assert.equal(arrived.length, isLeft ? 3 : 4, when);
            assert.equal(room.barred, true, when);
            const found = spotsFrom(sim, others[0].body, CONTESTANT - 0.01);
            for (const { body } of [...others, ...(isLeft ? [] : [one])]) {
              assert.equal(sim.rooms.roomAt(body)?.id, roomId, when);
              assert.ok(!isOnRevolve(revolve, body, body.radius), `${body.id} is on the revolve, ${when}`);
              assert.ok(sim.collision.isFree(body.x, body.z, body.radius - 1e-3, { as: 'contestant' }), `${body.id} is in a wall, ${when}`);
            }
            for (const there of [one.body, ...others.map(({ body }) => body), ...monstersIn(sim, roomId)]) assert.ok(isNear(found, there, 0.6), `${there.id} is cut off, ${when}`);
          }
        }
      }
    }
  }
});

test('nobody who is brought into any room of the floor lands in what stands in it, by whichever door', () => {
  const sim = backstage();
  const { interactables, dungeon } = sim.floor;
  const people = [local(sim), ...['two', 'three', 'four'].map((name) => joinAt(sim, name, local(sim).body.x, local(sim).body.z))];
  const home = { x: people[0].body.x, z: people[0].body.z };
  sim.revolves.update = () => {};
  for (const { id, name, monsters } of dungeon.rooms) {
    if (monsters.length === 0) continue;
    const room = sim.rooms.byId(id);
    for (const door of interactables.doors.filter(({ roomId }) => roomId === id)) {
      Object.assign(room, { state: 'live', barred: false, entryDoorId: door.id, gathering: 1 / 120 });
      for (const { body } of people) body.setPosition(home.x, home.z, 0);
      sim.rooms.updateCrossings(sim.game.contestants, 1 / 60);
      for (const { body } of people) {
        assert.equal(sim.rooms.roomAt(body)?.id, id, `${body.id} by ${door.id} of ${name}`);
        assert.ok(sim.collision.isFree(body.x, body.z, body.radius - 1e-3, { as: 'contestant' }), `${body.id} is in a wall by ${door.id} of ${name}`);
      }
    }
    room.state = 'cleared';
  }
});

test('a room with a revolve is not left live with everybody outside it: whoever steps out is brought back, and a fall brings the rest in', () => {
  for (const id of ['dock', 'last']) {
    for (const falls of [false, true]) {
      const sim = backstage();
      const { roomId } = stateOf(sim, id);
      const one = local(sim);
      const two = joinAt(sim, 'two', one.body.x, one.body.z);
      const home = { x: two.body.x, z: two.body.z };
      for (const { body } of falls ? [two] : [one, two]) sim.onBeforeStep(() => { Object.assign(body, { maxHp: 1e7, hp: 1e7 }); });
      enterRoom(sim, roomId);
      if (falls) sim.combat.hurt(one.body, { amount: 1e9, type: 'blunt', x: one.body.x, z: one.body.z, bypassGuard: true });
      else one.body.setPosition(home.x, home.z, 0);
      stepFor(sim, 5.2);
      assert.equal(sim.rooms.byId(roomId).barred, true);
      for (const { body } of sim.game.contestants) if (body.alive) assert.equal(sim.rooms.fightOf(body)?.id, roomId, `${body.id} in ${id}`);
      assert.equal(one.body.alive, !falls);
    }
  }
});

test('at each quarter, and as it turns to the next, the cells of a revolve are what they would be if every collider were asked', (t) => {
  const [sim, asksAll] = [backstage(), backstage()];
  t.mock.method(asksAll.collision, 'around', () => asksAll.collision);
  const rng = new RNG('rim');
  // Things on both sides of every rim, as near it as may be: some reach over it and some only just do not.
  const { navGrid } = sim.floor;
  for (const { x, z, radius } of sim.game.revolves) {
    // First one that only just touches the last cell of it, straight out from the middle.
    const cells = Array.from(navGrid.blocked, (_, i) => navGrid.cellToWorld(i % navGrid.cols, Math.floor(i / navGrid.cols)));
    const gap = (cell) => Math.hypot(cell.x - x, cell.z - z);
    const last = cells.filter((cell) => gap(cell) <= radius).sort((a, b) => gap(b) - gap(a))[0];
    const out = (navGrid.clearance + 0.1 - 1e-3) / gap(last);
    for (const each of [sim, asksAll]) each.collision.add({ type: 'circle', x: last.x + (last.x - x) * out, z: last.z + (last.z - z) * out, radius: 0.1 });
    for (let i = 0; i < 24; i += 1) {
      const angle = rng.pick([0, 1, 2, 3, rng.float(0, 4)]) * Math.PI / 2;
      const far = radius + rng.float(-0.6, 1.2);
      const thing = { type: 'circle', x: x + Math.cos(angle) * far, z: z + Math.sin(angle) * far, radius: rng.float(0.05, 0.6), stops: rng.pick([null, ['monster'], ['contestant']]) };
      for (const each of [sim, asksAll]) each.collision.add(thing);
    }
  }
  const same = (when) => assert.deepEqual(sim.floor.navGrid.blocked, asksAll.floor.navGrid.blocked, when);
  for (const { id, roomId } of sim.game.revolves) {
    if (roomId !== null) for (const each of [sim, asksAll]) each.rooms.byId(roomId).state = 'live';
    const quarters = QUARTERS.map((at) => {
      for (const each of [sim, asksAll]) each.revolves.restore([{ id, at, phase: 'rest', clock: 5 }]);
      same(`${id} at ${at}`);
      const grid = sim.floor.navGrid.blocked.join('');
      // The step that it starts to turn on: the scenery is stood at the next quarter, asked about and put back.
      for (const each of [sim, asksAll]) {
        each.revolves.restore([{ id, at, phase: 'warned', clock: 0.01 }]);
        each.revolves.update(1 / 60);
        assert.equal(stateOf(each, id).phase, 'turning');
      }
      same(`${id} from ${at}`);
      return grid;
    });
    assert.ok(new Set(quarters).size > 1, `${id} opens and shuts nothing`);
  }
});

// ---- Saving ------------------------------------------------------------------------

test('a position, a warning and a turn all come back from a record, scenery, grid and all, and tell nobody', () => {
  for (const state of [
    { at: 2, phase: 'rest', clock: 4 }, { at: 1, phase: 'warned', clock: 0.8 }, { at: 3, phase: 'turning', clock: 1.2 },
  ]) {
    const [one, two] = [backstage(), backstage()];
    const heard = [];
    for (const type of ['revolveWarned', 'revolveTurning', 'revolveSet']) two.game.events.on(type, () => heard.push(type));
    for (const sim of [one, two]) for (const { roomId } of sim.game.revolves) if (roomId !== null) sim.rooms.byId(roomId).state = 'cleared';
    one.revolves.restore(one.game.revolves.map(({ id }) => ({ id, ...state })));
    const record = JSON.parse(JSON.stringify(one.revolves.record()));
    two.revolves.restore(record);
    assert.deepEqual(two.game.revolves, one.game.revolves);
    assert.equal(hashSim(two), hashSim(one));
    assert.deepEqual(heard, []);
    assert.notEqual(hashSim(two), hashSim(backstage()), 'where they are is in the hash');
    for (const sim of [one, two]) stepFor(sim, 8);
    assert.equal(hashSim(two), hashSim(one));
  }
});

test('a world saved with all three turned, the key lying and some rooms won opens the same, with everything to be had', () => {
  const sim = worldSim({ world: { ...newWorld('7'), floor: 8 } });
  sim.floor.traps.enabled = false;
  const { body } = local(sim);
  const home = { x: body.x, z: body.z };
  sim.onBeforeStep(() => { Object.assign(body, { maxHp: 1e7, hp: 1e7 }); });
  const { rooms, keyRoomId } = sim.floor.dungeon;
  const until = (isSo) => {
    for (let i = 0; i < 60 * 120 && !isSo(); i += 1) sim.game.step();
    assert.ok(isSo());
  };
  // The dock is won in the middle of a turn, and the last room with its revolve at rest.
  sim.game.hasKey = true;
  for (const [id, at, phase] of [['dock', 1, 'turning'], ['last', 3, 'rest']]) {
    const revolve = stateOf(sim, id);
    enterRoom(sim, revolve.roomId);
    until(() => revolve.at === at && revolve.phase === phase);
    until(() => {
      killMonsters(sim, revolve.roomId);
      return sim.rooms.byId(revolve.roomId).state === 'cleared';
    });
    body.setPosition(home.x, home.z, 0);
  }
  sim.game.hasKey = false;
  clearRoom(sim, rooms.find(({ name }) => name === 'The Prop Store').id);
  clearRoom(sim, keyRoomId);
  body.setPosition(home.x, home.z, 0);
  assert.ok(sim.pickups.key);
  // On the way through, too, and in the middle of a turn.
  const crossover = stateOf(sim, 'crossover');
  sim.pickups.items.push({ ...sim.pickups.items[0], id: 'left there', itemId: 'healing_potion', x: crossover.x, z: crossover.z, magnet: false });
  until(() => crossover.at === 1 && crossover.phase === 'turning' && crossover.clock < TURN_SECONDS / 2);
  assert.deepEqual(sim.game.revolves.map(({ id, at, phase }) => [id, at, phase]), [['crossover', 1, 'turning'], ['dock', 2, 'rest'], ['last', 3, 'rest']]);

  const again = reloaded(sim);
  assert.deepEqual(saveOf(again), saveOf(sim));
  const flats = ({ collision }) => collision.colliders.filter(({ tag }) => tag === 'flat');
  const isClose = (a, b, by) => assert.ok(Math.hypot(a.x - b.x, a.z - b.z) < by, `${a.x}, ${a.z} is not ${b.x}, ${b.z}`);
  const isSame = () => {
    assert.deepEqual(again.game.revolves.map(({ at, phase }) => [at, phase]), sim.game.revolves.map(({ at, phase }) => [at, phase]));
    flats(again).forEach((flat, i) => isClose(flat, flats(sim)[i], 0.05));
    assert.equal(again.pickups.items.length, sim.pickups.items.length);
    again.pickups.items.forEach((thing, i) => isClose(thing, sim.pickups.items[i], 0.05));
    isClose(again.pickups.key, sim.pickups.key, 0.05);
  };
  isSame();
  for (const each of [sim, again]) stepFor(each, 25);
  assert.deepEqual(again.floor.navGrid.blocked, sim.floor.navGrid.blocked); // With the way back open, which is so from the first step.
  isSame();
  assert.equal(again.pickups.coins.length, sim.pickups.coins.length);

  openAll(again);
  again.floor.traps.enabled = false;
  for (const at of QUARTERS) {
    again.revolves.restore([{ id: 'crossover', at, phase: 'rest', clock: 5 }]);
    const found = spotsFrom(again, local(again).body, CONTESTANT);
    for (const [name, place, reach] of placesOf(again)) assert.ok(isNear(found, place, reach), `${name} is cut off at ${at}`);
    for (const thing of [...again.pickups.items, ...again.pickups.coins]) assert.ok(isNear(found, thing, MAGNET), `${thing.id} is out of reach at ${at}`);
    assert.ok(isNear(found, again.pickups.key, 0.6), 'the key is out of reach');
  }
});

test('a record of what is not there, or cannot be, changes nothing', () => {
  const sim = backstage();
  const before = hashSim(sim);
  sim.revolves.restore([
    { id: 'gone', at: 1, phase: 'rest', clock: 1 }, { id: 'dock', at: 4, phase: 'rest', clock: 1 }, { id: 'dock', at: 1, phase: 'odd', clock: 1 },
    { id: 'dock', at: 1, phase: 'turning', clock: 99 }, { id: 'last', at: 1, phase: 'rest', clock: Number.NaN },
  ]);
  assert.equal(hashSim(sim), before);
  assert.ok(sim.revolves instanceof RevolveSystem);
});

for (const startAt of ['keeper', 'boss']) {
  test(`a run that starts at the ${startAt}'s door is not shut in there, whatever is turned`, () => {
    const contestant = { name: 'Pip', look: { body: 0, color: 0 }, race: 'human', cls: 'electrician', level: 34 };
    const sim = createSim({ seed: 'revolve-floor', floor: 8, startAt, contestant });
    const home = local(createSim({ seed: 'revolve-floor', floor: 8, contestant })).body;
    for (const at of QUARTERS) {
      setTo(sim, [at, 0, 0]);
      const found = spotsFrom(sim, local(sim).body, CONTESTANT);
      assert.ok(isNear(found, home, 1), `the entrance, with the crossover at ${at}`);
    }
  });
}

test('a segment in the dock is played on a floor that stands still, and its marks are clear of the scenery', () => {
  for (const at of QUARTERS) {
    const sim = backstage();
    const roomId = stateOf(sim, 'dock').roomId;
    const { interactables, enemies } = sim.floor;
    Object.assign(sim.rooms.byId(roomId), { state: 'cleared', seen: true, entryDoorId: interactables.doors.find((door) => door.roomId === roomId).id });
    enemies.removeRoom(roomId);
    interactables.openRoom(roomId);
    setTo(sim, [0, at, 0]);
    sim.segments.open(roomId, 'marks');
    const { body, id } = local(sim);
    body.setPosition(interactables.sign.x, interactables.sign.z);
    sim.game.events.emit('segmentChosen', { id });
    let [over, last] = [null, null];
    sim.game.events.on('segmentOver', (event) => { over = event; });
    for (let step = 0; step < 60 * 60 && !over; step += 1) {
      const { mark } = sim.game.segment;
      if (mark && mark !== last) {
        assert.ok(sim.collision.isFree(mark.x, mark.z, body.radius, { as: 'contestant' }), `a mark in the scenery, at ${at}`);
        body.setPosition(mark.x, mark.z);
        last = mark;
      }
      Object.assign(body, { hurtInvuln: 1e6, hp: body.maxHp });
      sim.game.step();
      assert.deepEqual([stateOf(sim, 'dock').at, stateOf(sim, 'dock').phase], [at, 'rest']);
    }
    assert.equal(over?.won, true);
  }
});
