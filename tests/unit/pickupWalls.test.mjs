// What falls on a real floor stays inside the walls of the room it was dropped in.

import { FLOORS } from '../../src/world/floors/index.js';
import test from 'node:test';
import assert from 'node:assert/strict';

import { createSim } from '../../src/game/sim.js';
import { hashSim } from '../../src/game/stateHash.js';
import { corridorAtWorld, floorAtWorld, roomAtWorld } from '../../src/world/dungeon.js';

function floorOf(seed, floor = 1) {
  const sim = createSim({ seed, floor });
  return { sim, pickups: sim.pickups, dungeon: sim.rooms.dungeon, body: sim.game.local().body };
}

/** Let what was thrown come to rest, with nobody near enough to take it unless `at` says where one stands. */
function rest({ sim, pickups, body }, seconds, at = { x: -99, z: -99 }) {
  Object.assign(body, at);
  for (let i = 0; i < seconds * 60; i += 1) pickups.update(1 / 60, i / 60, sim.game.contestants);
}

/** Corners and the middle of each side, `inset` from the walls. */
function edgesOf({ x, z, width, depth }, inset) {
  const across = [x + inset, x + width / 2, x + width - inset];
  const down = [z + inset, z + depth / 2, z + depth - inset];
  return across.flatMap((px) => down.map((pz) => ({ x: px, z: pz })));
}

/** Executive Wing, South, and a spot by where the room is, which moves as the floor is drawn again. */
const wingOf = (dungeon) => dungeon.rooms.find(({ name }) => name === 'Executive Wing, South');
const inWing = (dungeon, x, z) => ({ x: wingOf(dungeon).x + x, z: wingOf(dungeon).z + z });
/** The two that came to rest in its south wall on seed delta, where the bots walked to and fro for good. */
const lostIn = (dungeon) => [inWing(dungeon, -0.4, 11.9), inWing(dungeon, 0.2, 11.8)];

test('the two coins that ended in a wall on seed delta stay in their room, and can be picked up', () => {
  const floor = floorOf('delta');
  const { sim, pickups, dungeon, body } = floor;
  const room = wingOf(dungeon);
  const from = inWing(dungeon, 1, 10);
  for (const { x, z } of lostIn(dungeon)) {
    assert.equal(floorAtWorld(dungeon, x, z), null, 'that is inside a wall');
    // Thrown from inside the room, straight at where it was found.
    pickups.spawnCoins(from.x, from.z, 1, { scatter: false });
    Object.assign(pickups.coins.at(-1), { vx: (x - from.x) * 2, vz: (z - from.z) * 2, vy: 4.2 });
    // And let fall in the same wall, as from a monster that died against it.
    pickups.spawnCoins(x, room.z + 11.05, 1);
  }
  rest(floor, 4);
  assert.equal(pickups.coins.length, 4);
  for (const coin of pickups.coins) {
    assert.equal(roomAtWorld(dungeon, coin.x, coin.z), room, `${coin.id} at ${coin.x}, ${coin.z}`);
  }
  const stand = inWing(dungeon, 2.5, 10.4);
  assert.ok(sim.collision.isFree(stand.x, stand.z, body.radius));
  rest(floor, 3, stand);
  assert.equal(pickups.coins.length, 0);
  assert.equal(sim.game.local().sheet.gold, 4);
});

test('coins and items thrown at every wall of every room and corridor stay in it', () => {
  for (const number of Object.keys(FLOORS).map(Number)) {
    const floor = floorOf('walls', number);
    const { pickups, dungeon } = floor;
    for (const place of [...dungeon.rooms, ...dungeon.corridors]) {
      // A room need not be square: a corner of it can be wall.
      const from = edgesOf(place, 0.1).filter(({ x, z }) => floorAtWorld(dungeon, x, z));
      for (const { x, z } of from) {
        pickups.spawnCoins(x, z, 4, { spread: 2.8 });
        pickups.spawnItem(x, z, 'panacea');
      }
      rest(floor, 3);
      const thrown = [...pickups.coins, ...pickups.items];
      assert.equal(thrown.length, from.length * 5);
      for (const { id, x, z } of thrown) {
        const at = `floor ${number}, ${id} at ${x}, ${z}`;
        assert.ok(floorAtWorld(dungeon, x, z), at);
        // Out of doors there is no wall to stop it, and it can be walked to wherever it rolls.
        if (dungeon.world && !place.indoors) continue;
        assert.equal(roomAtWorld(dungeon, x, z) ?? corridorAtWorld(dungeon, x, z), place, at);
      }
      pickups.clear();
    }
  }
});

test('the key lies where a contestant can reach it, even from a monster that died inside a wall', () => {
  for (const number of Object.keys(FLOORS).map(Number)) {
    const floor = floorOf('walls', number);
    const { sim, pickups, dungeon, body } = floor;
    for (const room of dungeon.rooms) {
      for (const inset of [0.5, 0, -0.9]) {
        for (const { x, z } of edgesOf(room, inset)) {
          const from = floorAtWorld(dungeon, x, z);
          const said = pickups.spawnKey(x, z);
          rest(floor, 1);
          const { key } = pickups;
          assert.deepEqual(said, { x: key.x, z: key.z });
          assert.ok(floorAtWorld(dungeon, key.x, key.z), `floor ${number}: in a wall at ${key.x}, ${key.z}`);
          if (from) assert.deepEqual(floorAtWorld(dungeon, key.x, key.z), from);
          assert.ok(sim.collision.isFree(key.x, key.z, body.radius), `floor ${number}: nobody can stand at ${key.x}, ${key.z}`);
        }
      }
    }
  }
});

test('nothing is pulled into a wall by one who stands on the other side of it', () => {
  const floor = floorOf('delta');
  const { pickups, dungeon } = floor;
  const { x: across, z: down } = wingOf(dungeon);
  pickups.spawnCoins(across, down + 10.6, 1, { scatter: false });
  pickups.spawnItem(across, down + 11, 'panacea');
  // Past the wall, near enough to pull, who then walks off.
  rest(floor, 0.4, { x: across, z: down + 13.3 });
  rest(floor, 2);
  for (const { id, x, z } of [...pickups.coins, ...pickups.items]) {
    assert.equal(roomAtWorld(dungeon, x, z), wingOf(dungeon), `${id} at ${x}, ${z}`);
  }
  assert.equal(pickups.coins.length + pickups.items.length, 2);
  rest(floor, 2, { x: across, z: down + 9.5 });
  assert.equal(pickups.coins.length + pickups.items.length, 0);
});

test('what bounces off a wall does it the same twice', () => {
  const play = () => {
    const floor = floorOf('delta');
    for (const { x } of lostIn(floor.dungeon)) {
      floor.pickups.spawnCoins(x, wingOf(floor.dungeon).z + 10.8, 8);
      floor.pickups.spawnItem(x, wingOf(floor.dungeon).z + 10.8, 'panacea');
    }
    const hashes = [];
    for (let i = 0; i < 4; i += 1) {
      rest(floor, 0.5);
      hashes.push(hashSim(floor.sim));
    }
    return hashes;
  };
  const first = play();
  assert.equal(new Set(first).size > 1, true);
  assert.deepEqual(play(), first);
});
