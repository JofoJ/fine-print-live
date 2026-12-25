// Whoever a skill carries over low furniture must be able to walk on from where it ends.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { clearIntent } from '../../src/core/intent.js';
import { cancelCast } from '../../src/game/castState.js';
import { changeSheet } from '../../src/game/contestants.js';
import { setDown, travel } from '../../src/game/shapes.js';
import { createSim } from '../../src/game/sim.js';
import { floorAtWorld } from '../../src/world/dungeon.js';
import { castEnds } from './castEnds.mjs';
import { enterRoom, floorSim, local, ordinaryRooms } from './helpers.mjs';

/** Someone on a floor with a skill in the first slot, and how to have them do things. */
function playing(floor, skill) {
  const sim = createSim({ seed: 'set-down', floor, sandbox: true });
  const me = sim.game.local();
  changeSheet(me.body.ctx, me, { ...me.sheet, skills: { ...me.sheet.skills, [skill]: 1 }, loadout: [skill, ...me.sheet.loadout.slice(1)] });
  const step = (steps, act = () => {}) => {
    for (let i = 0; i < steps; i += 1) {
      clearIntent(me.intent);
      act(i);
      sim.game.step();
    }
  };
  const cast = (x, z) => step(70, (i) => {
    Object.assign(me.intent, { hasAim: true, aimX: x, aimZ: z });
    me.intent.skillPressed[0] = i === 0;
  });
  return { sim, me, body: me.body, step, cast };
}

/** How far walking alone gets them, whichever way they try. */
function walksAway({ body, me, step }) {
  const [x, z] = [body.x, body.z];
  let far = 0;
  for (let way = 0; way < 16 && far < 1.5; way += 1) {
    step(60, () => {
      me.intent.moveX = Math.sin((way * Math.PI) / 8);
      me.intent.moveZ = Math.cos((way * Math.PI) / 8);
      far = Math.max(far, Math.hypot(body.x - x, body.z - z));
    });
  }
  return far;
}

// Sofas and the like between two plants, with their backs to the wall. [floor, from x, z, toward x, z]
const BEHIND = [[1, 36, 4.4, 36, 2], [1, 47.5, 43.4, 47.5, 41], [1, 51, 32.4, 51, 30]];

for (const skill of ['stapler', 'phase_step']) {
  for (const [floor, x, z, toX, toZ] of BEHIND) {
    test(`${skill} at the sofa by ${toX}, ${toZ} on Floor ${floor} ends where one can walk away`, () => {
      const played = playing(floor, skill);
      played.body.setPosition(x, z, Math.PI);
      played.step(20);
      played.cast(toX, toZ);
      assert.ok(Math.hypot(played.body.x - x, played.body.z - z) > 0.5, 'it went somewhere');
      assert.ok(walksAway(played) >= 1.5, `held at ${played.body.x.toFixed(2)}, ${played.body.z.toFixed(2)}`);
    });
  }
}

test('the bunk in Deck 1, Cabins closes in a spot that a body fits, and nobody is left there', () => {
  const played = playing(2, 'phase_step');
  const { body, sim } = played;
  const spot = { x: 51.3, z: 6.3 };
  assert.ok(sim.collision.isFree(spot.x, spot.z, body.radius - 1e-6, { as: 'contestant' }), 'it fits');
  body.setPosition(spot.x, spot.z);
  assert.ok(walksAway(played) < 1.5, 'but it is closed in');
  const down = setDown(sim.collision, { x: 53, z: 9 }, spot, body.radius, 'contestant');
  body.setPosition(down.x, down.z);
  assert.ok(walksAway(played) >= 1.5, `held at ${down.x}, ${down.z}`);
});

/** Where a skill of 3 or of 5 metres ends from each `every`th tile that `from` takes, eight ways round. */
function* endsOn({ collision, floor }, radius, every, from = () => true) {
  const tiles = [...floor.dungeon.floorMap.keys()].map((key) => key.split(',').map(Number))
    .map(([x, z]) => ({ x: x + 0.5, z: z + 0.5 }))
    .filter((at) => from(at) && collision.isFree(at.x, at.z, radius, { as: 'contestant' }));
  for (let i = 0; i < tiles.length; i += every) {
    for (let way = 0; way < 8; way += 1) {
      const direction = { x: Math.sin((way * Math.PI) / 4), z: Math.cos((way * Math.PI) / 4) };
      for (const length of [3, 5]) {
        yield { origin: tiles[i], end: travel(tiles[i], direction, length, { radius, collision, as: 'effect' }) };
      }
    }
  }
}

for (const floor of [1, 2, 3, 4, 5, 6]) {
  test(`Floor ${floor}: a skill ends where it did, to the bit, unless that is a place to be stuck in`, () => {
    const sim = createSim({ seed: 'set-down', floor, sandbox: true });
    const { collision } = sim;
    const { radius } = sim.game.local().body;
    const isFree = ({ x, z }) => collision.isFree(x, z, radius - 1e-6, { as: 'contestant' });
    let same = 0;
    for (const { origin, end } of endsOn(sim, radius, 15)) {
      const down = setDown(collision, origin, end, radius, 'contestant');
      if (down.x === end.x && down.z === end.z) {
        same += 1;
        continue;
      }
      const where = `from ${origin.x}, ${origin.z} to ${end.x}, ${end.z}, set down at ${down.x}, ${down.z}`;
      assert.ok(isFree(down), `not free: ${where}`);
      assert.ok(floorAtWorld(sim.floor.dungeon, down.x, down.z), `off the floor: ${where}`);
      if (down.x === origin.x && down.z === origin.z) continue;
      assert.equal(collision.firstHit(end, down, { as: 'effect' }), null, `through something: ${where}`);
    }
    assert.ok(same > 500, `${same} as they were`);
  });
}

test('in a fight nobody is set down out of the room, nor past a Curtain or a door', () => {
  for (const floor of [1, 2]) {
    const rooms = ordinaryRooms(floorSim({ floor })).slice(0, 4).map(({ id }) => id);
    for (const id of rooms) {
      const sim = floorSim({ floor });
      enterRoom(sim, id);
      const { body } = local(sim);
      const inIt = (at) => sim.rooms.roomAt(at)?.id === id;
      assert.equal(sim.rooms.byId(id).state, 'live');
      for (const { origin, end } of endsOn(sim, body.radius, 2, inIt)) {
        assert.ok(inIt(setDown(sim.collision, origin, end, body.radius, 'contestant')) || !inIt(end), `out of room ${id} on Floor ${floor}`);
      }
    }
  }
});

for (const floor of [1, 2, 3, 4, 5, 6]) {
  test(`Floor ${floor}: in the fight for a boss, a key or the way out nobody is set down out of the room`, () => {
    const rooms = floorSim({ floor }).floor.dungeon.rooms.filter(({ role, rank }) => rank || role === 'key' || role === 'exit');
    assert.ok(rooms.length > 1);
    for (const { id, role } of rooms) {
      const sim = floorSim({ floor });
      enterRoom(sim, id);
      const { body } = local(sim);
      const inIt = (at) => sim.rooms.roomAt(at)?.id === id;
      assert.equal(sim.rooms.byId(id).state, 'live', `the ${role} room ${id}`);
      let ends = 0;
      for (const { origin, end } of endsOn(sim, body.radius, 5, inIt)) {
        ends += 1;
        const down = setDown(sim.collision, origin, end, body.radius, 'contestant');
        assert.ok(inIt(down) || !inIt(end), `out of the ${role} room ${id} to ${down.x}, ${down.z}`);
      }
      assert.ok(ends > 100, `${ends} ends in the ${role} room ${id}`);
    }
  });

  test(`Floor ${floor}: with every door shut nobody is set down on the other side of one`, () => {
    const sim = floorSim({ floor });
    const { doors } = sim.floor.interactables;
    const sideOf = (at) => sim.rooms.roomAt(at)?.id ?? 'hall';
    const byDoor = (at) => doors.some(({ x, z }) => Math.hypot(x - at.x, z - at.z) < 5);
    let ends = 0;
    for (const { origin, end } of endsOn(sim, local(sim).body.radius, 9, byDoor)) {
      ends += 1;
      const down = setDown(sim.collision, origin, end, local(sim).body.radius, 'contestant');
      assert.equal(sideOf(down), sideOf(end), `from ${origin.x}, ${origin.z} to ${end.x}, ${end.z}`);
    }
    assert.ok(doors.some(({ locked }) => locked) && ends > 400, `${ends} ends by the doors`);
  });
}

for (const floor of [1, 2, 3, 4, 5, 6]) {
  test(`Floor ${floor}: nobody rolls into a wall or through one from where a skill set them down`, () => {
    const { sim, body, me, step } = playing(floor, 'stapler');
    const { collision } = sim;
    const isFree = ({ x, z }) => collision.isFree(x, z, body.radius - 1e-6, { as: 'contestant' });
    const spots = new Map();
    for (const { origin, end } of endsOn(sim, body.radius, 13)) {
      if (!isFree(end)) spots.set(`${end.x.toFixed(1)},${end.z.toFixed(1)}`, setDown(collision, origin, end, body.radius, 'contestant'));
    }
    const walls = collision.colliders.filter(({ stops, type }) => !stops && type === 'box');
    const isInWall = ({ x, z }) => walls.some((wall) => Math.abs(x - wall.x) < wall.halfX - 0.01 && Math.abs(z - wall.z) < wall.halfZ - 0.01);
    assert.ok(spots.size > 10, `${spots.size} spots`);
    for (const spot of spots.values()) {
      for (let way = 0; way < 8; way += 1) {
        body.setPosition(0, 0);
        Object.assign(body, { x: spot.x, z: spot.z, dodge: null, dodgeCooldown: 0, stamina: body.maxStamina });
        step(24, (i) => {
          Object.assign(me.intent, { moveX: Math.sin((way * Math.PI) / 4), moveZ: Math.cos((way * Math.PI) / 4), dodgePressed: i === way });
          assert.ok(!isInWall(body), `from ${spot.x}, ${spot.z} to ${body.x}, ${body.z}`);
        });
      }
    }
  });
}

test('who is stuck with nowhere in reach goes back to where the skill began', () => {
  const sim = createSim({ seed: 'set-down', floor: 1, sandbox: true });
  const { collision } = sim;
  collision.clear();
  for (const [x, z, halfX, halfZ] of [[0, 5, 5, 4.5], [0, -5, 5, 4.5], [5, 0, 4.5, 5], [-5, 0, 4.5, 5]]) {
    collision.add({ type: 'box', x: x + 30, z: z + 30, halfX, halfZ, stops: ['contestant', 'monster'] });
  }
  assert.deepEqual(setDown(collision, { x: 30, z: 41 }, { x: 30, z: 30 }, 0.26, 'contestant'), { x: 30, z: 41 });
});

test('a dash whose hit ends its own cast goes on without a fault, and leaves nobody stuck', () => {
  const played = playing(1, 'stapler');
  const { body, me, sim } = played;
  body.setPosition(36, 4.4, Math.PI);
  played.step(20);
  sim.combat.byId(sim.combat.spawnDummy({ x: 36, z: 2.2, hp: 600 }).id);
  let ended = false;
  sim.game.events.on('hit', () => {
    if (!me.cast) return;
    ended = true;
    cancelCast(me);
  });
  played.cast(36, 2);
  assert.ok(ended, 'the hit ended the cast');
  assert.ok(walksAway(played) >= 1.5, `held at ${body.x.toFixed(2)}, ${body.z.toFixed(2)}`);
});

test('a dash cut short over a sofa leaves nobody stuck', () => {
  const played = playing(1, 'stapler');
  const { body, me } = played;
  body.setPosition(36, 4.4, Math.PI);
  played.step(20);
  played.step(70, (i) => {
    Object.assign(me.intent, { hasAim: true, aimX: 36, aimZ: 2 });
    me.intent.skillPressed[0] = i === 0;
    if (me.cast?.dash && body.z < 2.5) cancelCast(me);
  });
  assert.ok(walksAway(played) >= 1.5, `held at ${body.x.toFixed(2)}, ${body.z.toFixed(2)}`);
});

test('casts recorded before anybody was set down end where they did, to the bit', () => {
  const recorded = JSON.parse(readFileSync(new URL('./castEnds.json', import.meta.url), 'utf8'));
  for (const [floor, ends] of Object.entries(recorded)) assert.deepEqual(castEnds(Number(floor), ends.length), ends, `Floor ${floor}`);
});
