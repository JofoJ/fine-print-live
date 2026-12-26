// Whoever a skill carries over low furniture must be able to walk on from where it ends.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { clearIntent } from '../../src/core/intent.js';
import { cancelCast } from '../../src/game/castState.js';
import { changeSheet } from '../../src/game/contestants.js';
import { setDown, travel } from '../../src/game/shapes.js';
import { TURN_SECONDS, isOnRevolve } from '../../src/game/revolve.js';
import { createSim } from '../../src/game/sim.js';
import { CollisionWorld } from '../../src/world/collision.js';
import { floorAtWorld } from '../../src/world/dungeon.js';
import { FLOORS } from '../../src/world/floors/index.js';
import { GROUND } from '../../src/world/worldFloor.js';
import { castEnds } from './castEnds.mjs';
import { enterRoom, floorSim, local, openPermits, ordinaryRooms } from './helpers.mjs';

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

/** Where a skill of 3 or of 5 metres ends from each `every`th tile that `from` takes, eight ways round. Of a large place it takes fewer, `most` at the most. */
function* endsOn({ collision, floor }, radius, every, from = () => true, most = 120) {
  const tiles = [...floor.dungeon.floorMap.keys()].map((key) => key.split(',').map(Number))
    .map(([x, z]) => ({ x: x + 0.5, z: z + 0.5 }))
    .filter((at) => from(at) && collision.isFree(at.x, at.z, radius, { as: 'contestant' }));
  for (let i = 0; i < tiles.length; i += Math.max(every, Math.ceil(tiles.length / most))) {
    for (let way = 0; way < 8; way += 1) {
      const direction = { x: Math.sin((way * Math.PI) / 4), z: Math.cos((way * Math.PI) / 4) };
      for (const length of [3, 5]) {
        yield { origin: tiles[i], end: travel(tiles[i], direction, length, { radius, collision, as: 'effect' }) };
      }
    }
  }
}

for (const floor of Object.keys(FLOORS).map(Number)) {
  test(`Floor ${floor}: a skill ends where it did, to the bit, unless that is a place to be stuck in`, () => {
    const sim = createSim({ seed: 'set-down', floor, sandbox: true });
    const { collision } = sim;
    const { radius } = sim.game.local().body;
    const isFree = ({ x, z }) => collision.isFree(x, z, radius - 1e-6, { as: 'contestant' });
    let same = 0;
    for (const { origin, end } of endsOn(sim, radius, 15)) {
      const down = setDown(collision, origin, end, radius, 'contestant');
      if (down.x === end.x && down.z === end.z) {
        assert.ok(floorAtWorld(sim.floor.dungeon, end.x, end.z), `left off the floor: from ${origin.x}, ${origin.z} at ${end.x}, ${end.z}`);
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

for (const floor of Object.keys(FLOORS).map(Number)) {
  test(`Floor ${floor}: in the fight for a boss, a key or the way out nobody is set down out of the room`, () => {
    const rooms = floorSim({ floor }).floor.dungeon.rooms.filter(({ role, rank }) => rank || role === 'key' || role === 'exit');
    assert.ok(rooms.length > 1);
    for (const { id, role } of rooms) {
      const sim = floorSim({ floor });
      if (sim.game.turf) sim.turf.restore({ ...sim.turf.record(), unsealed: true }); // No key opens the tower of Floor 7.
      openPermits(sim);
      enterRoom(sim, id);
      const { body } = local(sim);
      const inIt = (at) => sim.rooms.roomAt(at)?.id === id;
      assert.equal(sim.rooms.byId(id).state, 'live', `the ${role} room ${id}`);
      let ends = 0;
      for (const { origin, end } of endsOn(sim, body.radius, 5, inIt, 24)) {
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
      const said = `from ${origin.x}, ${origin.z} to ${end.x}, ${end.z}`;
      if (floorAtWorld(sim.floor.dungeon, end.x, end.z)) assert.equal(sideOf(down), sideOf(end), said);
      // Water is on neither side of a door: whoever would end in it goes to the bank, and through nothing.
      else if (down.x !== origin.x || down.z !== origin.z) assert.equal(sim.collision.firstHit(end, down, { as: 'effect' }), null, said);
    }
    const isOpen = doors.some(({ roomId, edge }) => edge && roomId === sim.floor.dungeon.exitRoomId); // It has a permit, and no lock.
    assert.ok((isOpen || doors.some(({ locked }) => locked)) && ends > 400, `${ends} ends by the doors`);
  });
}

/** Whether a point is in anything that stops everybody, however far round it is turned: where it stands as this is asked. */
function wallsOf(collision) {
  const walls = collision.colliders.filter(({ stops, type }) => !stops && type === 'box');
  return ({ x, z }) => walls.some((wall) => {
    const [cos, sin] = [Math.cos(wall.rotation), Math.sin(wall.rotation)];
    const [dx, dz] = [x - wall.x, z - wall.z];
    return Math.abs(dx * cos - dz * sin) < wall.halfX - 0.01 && Math.abs(dx * sin + dz * cos) < wall.halfZ - 0.01;
  });
}

for (const floor of Object.keys(FLOORS).map(Number)) {
  test(`Floor ${floor}: nobody rolls into a wall or through one from where a skill set them down`, () => {
    const { sim, body, me, step } = playing(floor, 'stapler');
    const { collision } = sim;
    const isFree = ({ x, z }) => collision.isFree(x, z, body.radius - 1e-6, { as: 'contestant' });
    const spots = new Map();
    for (const { origin, end } of endsOn(sim, body.radius, 13)) {
      if (!isFree(end)) spots.set(`${end.x.toFixed(1)},${end.z.toFixed(1)}`, setDown(collision, origin, end, body.radius, 'contestant'));
    }
    const isInWall = wallsOf(collision);
    assert.ok(spots.size > 10, `${spots.size} spots`);
    // A few dozen of them, from all over the floor: each is rolled away from eight ways.
    const few = [...spots.values()].filter((spot, i, { length }) => i % Math.ceil(length / 40) === 0);
    for (const spot of few) {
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

// Out of doors there is ground that nobody may stand on, with only something low before it: the river, and
// what is past the tape. [what, whether a tile of the world with no floor is that]
const NO_FLOOR = [
  ['the river', (kind) => kind === GROUND.water],
  ['the tape', (kind) => kind === GROUND.open],
];
const FLOORS_OF_OPEN_GROUND = [3, 6, 9];

/** Tiles of the open country with this in front of them, two metres on and for three metres more, and the way it lies. */
function facing({ floor: { dungeon } }, isIt) {
  const { floorMap, world } = dungeon;
  const isOut = (x, z) => !floorMap.has(`${x},${z}`) && x >= 0 && x < world.width && z >= 0 && z < world.depth && isIt(world.ground[z * world.width + x]);
  return [...floorMap].filter(([, { type }]) => type === 'corridor').flatMap(([key]) => {
    const [x, z] = key.split(',').map(Number);
    return [[0, 1], [0, -1], [1, 0], [-1, 0]].filter(([dx, dz]) => [2, 3, 4].every((n) => isOut(x + dx * n, z + dz * n)))
      .map(([dx, dz]) => ({ x: x + 0.5, z: z + 0.5, dx, dz }));
  });
}

for (const floor of FLOORS_OF_OPEN_GROUND) {
  for (const [what, isIt] of NO_FLOOR) {
    for (const skill of ['stapler', 'phase_step']) {
      test(`Floor ${floor}: ${skill} over ${what} ends on the floor, where one can walk away`, () => {
        const played = playing(floor, skill);
        const { sim, me, body } = played;
        const spots = facing(sim, isIt).filter((at) => sim.collision.isFree(at.x, at.z, body.radius, { as: 'contestant' }));
        assert.ok(spots.length > 12, `${spots.length} places to try it`);
        let went = 0;
        for (let i = 0; i < 12; i += 1) {
          const { x, z, dx, dz } = spots[Math.floor((i * spots.length) / 12)];
          me.cooldowns = {};
          body.setPosition(x, z, 0);
          played.cast(x + dx * 8, z + dz * 8);
          const said = `from ${x}, ${z} by ${dx}, ${dz} to ${body.x.toFixed(2)}, ${body.z.toFixed(2)}`;
          assert.ok(floorAtWorld(sim.floor.dungeon, body.x, body.z), `off the floor ${said}`);
          if (Math.hypot(body.x - x, body.z - z) > 0.5) went += 1;
          assert.ok(walksAway(played) >= 1.5, `held ${said}`);
        }
        assert.ok(went > 0, 'none of them went anywhere');
      });
    }
  }
}

// Where a review found somebody left off the floor: [floor, skill, x, z], cast each way round.
const FOUND = [[3, 'blood_price', 108, 119], [3, 'blink_strike', 159, 66], [6, 'frontstab', 148, 60], [6, 'the_usual', 173, 62]];
for (const [floor, skill, x, z] of FOUND.filter(([on]) => FLOORS_OF_OPEN_GROUND.includes(on))) {
  test(`Floor ${floor}: ${skill} from ${x}, ${z} ends on the floor, whichever way`, () => {
    const played = playing(floor, skill);
    const { sim, me, body } = played;
    for (let way = 0; way < 16; way += 1) {
      me.cooldowns = {};
      body.setPosition(x, z, 0);
      played.step(12);
      played.cast(x + Math.sin((way * Math.PI) / 8) * 8, z + Math.cos((way * Math.PI) / 8) * 8);
      assert.ok(floorAtWorld(sim.floor.dungeon, body.x, body.z), `off the floor at ${body.x.toFixed(2)}, ${body.z.toFixed(2)}`);
    }
  });
}

test('ground that is no floor is not a place to be set down on, however free it is', () => {
  const collision = new CollisionWorld();
  collision.setGround(new Set(['0,0', '1,0', '0,1', '1,1', '0,2', '1,2']));
  const onFloor = ({ x, z }) => x >= 0 && x < 2 && z >= 0 && z < 3;
  assert.ok(onFloor(setDown(collision, { x: 1, z: 1 }, { x: 3.2, z: 1 }, 0.26, 'contestant')));
  assert.deepEqual(setDown(collision, { x: 1, z: 1 }, { x: 9, z: 1 }, 0.26, 'contestant'), { x: 1, z: 1 }, 'none in reach');
  assert.deepEqual(setDown(collision, { x: 1, z: 1 }, { x: 1, z: 2 }, 0.26, 'contestant'), { x: 1, z: 2 }, 'the floor itself is as it was');
  collision.clear();
  assert.deepEqual(setDown(collision, { x: 1, z: 1 }, { x: 9, z: 1 }, 0.26, 'contestant'), { x: 9, z: 1 }, 'with no ground given it is all floor');
});

// On Floor 8 the scenery goes round. The floor under it stays floor, so the ground is as it was; where a
// skill may end is not. Each quarter is looked at as it stands, and the turns from one to the next.
/** Have a revolve stand at `at`, `turned` of the way to the quarter after it. */
function standAt(sim, { id, every }, at, turned = 0) {
  sim.revolves.restore([turned > 0 ? { id, at, phase: 'turning', clock: TURN_SECONDS * (1 - turned) } : { id, at, phase: 'rest', clock: every }]);
}

/** Someone on Floor 8 with a skill, and a revolve that goes round: one in a room nobody has opened would be put back at once. */
function playingBy(id, skill) {
  const played = playing(8, skill);
  const revolve = played.sim.game.revolves.find((each) => each.id === id);
  if (revolve.roomId !== null) played.sim.rooms.byId(revolve.roomId).state = 'cleared';
  return { ...played, revolve };
}

const spun = createSim({ seed: 'set-down', floor: 8, sandbox: true }).game.revolves;
for (const { id, x, z, radius: round } of spun) {
  test(`Floor 8: however far round ${id} is, a skill on it ends on the floor, where one can walk off`, () => {
    const sim = createSim({ seed: 'set-down', floor: 8, sandbox: true });
    const { collision } = sim;
    const { radius } = sim.game.local().body;
    const revolve = sim.game.revolves.find((each) => each.id === id);
    let tried = 0;
    for (const [at, turned] of [[0], [1], [2], [3], [0, 0.3], [1, 0.5], [2, 0.7]]) {
      standAt(sim, revolve, at, turned);
      for (const { origin, end } of endsOn(sim, radius, 3, (from) => isOnRevolve(revolve, from, 2))) {
        const down = setDown(collision, origin, end, radius, 'contestant');
        const where = `quarter ${at}, ${turned}: from ${origin.x}, ${origin.z} to ${end.x}, ${end.z}, set down at ${down.x}, ${down.z}`;
        const isAsItWas = down.x === end.x && down.z === end.z; // Then it may touch something that it is pushed clear of.
        assert.ok(isAsItWas || collision.isFree(down.x, down.z, radius - 1e-6, { as: 'contestant' }), `not free: ${where}`);
        assert.ok(floorAtWorld(sim.floor.dungeon, down.x, down.z), `off the floor: ${where}`);
        tried += 1;
      }
    }
    assert.ok(tried > 300, `${tried}`);
  });

  test(`Floor 8: whoever rolls against the scenery of ${id} as it turns is neither in it, nor through it, nor held`, () => {
    const { revolve, ...played } = playingBy(id, 'stapler');
    const { sim, body, me, step } = played;
    const flats = sim.collision.colliders.filter(({ tag }) => tag === 'flat');
    const isInWall = wallsOf(sim.collision);
    let rolled = 0;
    for (let n = 0; n < 32; n += 1) {
      standAt(sim, revolve, n % 4, 0.02);
      const near = flats.filter((flat) => isOnRevolve(revolve, flat));
      const flat = near[n % near.length];
      // Beside a piece, on the one side or the other, and as close to it as they can stand.
      const [along, off] = [(((n >> 2) % 5) - 2) * 0.24, ((n >> 1) % 2 ? 1 : -1) * (Math.min(flat.halfX, flat.halfZ) + body.radius + 0.01)];
      const isWide = flat.halfX > flat.halfZ;
      const [lx, lz] = isWide ? [along * flat.halfX * 2, off] : [off, along * flat.halfZ * 2];
      const [cos, sin] = [Math.cos(flat.rotation), Math.sin(flat.rotation)];
      const spot = { x: flat.x + lx * cos + lz * sin, z: flat.z - lx * sin + lz * cos };
      if (!sim.collision.isFree(spot.x, spot.z, body.radius, { as: 'contestant' })) continue;
      rolled += 1;
      body.setPosition(spot.x, spot.z);
      Object.assign(body, { dodge: null, dodgeCooldown: 0, stamina: body.maxStamina });
      const sideOf = () => Math.sign(isWide ? (body.x - flat.x) * Math.sin(flat.rotation) + (body.z - flat.z) * Math.cos(flat.rotation)
        : (body.x - flat.x) * Math.cos(flat.rotation) - (body.z - flat.z) * Math.sin(flat.rotation));
      const side = sideOf();
      const said = `${n}, from ${spot.x.toFixed(2)}, ${spot.z.toFixed(2)}`;
      // Straight at it, again and again, until it has stopped.
      step(Math.ceil(TURN_SECONDS * 60) + 6, (i) => {
        const [dx, dz] = [flat.x - body.x, flat.z - body.z];
        const long = Math.hypot(dx, dz) || 1;
        Object.assign(me.intent, { moveX: dx / long, moveZ: dz / long, dodgePressed: i % 40 === n % 7 });
        assert.ok(!isInWall(body), `in it at step ${i}, ${said}: ${body.x}, ${body.z}`);
        const [away, half] = isWide ? [(body.x - flat.x) * Math.cos(flat.rotation) - (body.z - flat.z) * Math.sin(flat.rotation), flat.halfX]
          : [(body.x - flat.x) * Math.sin(flat.rotation) + (body.z - flat.z) * Math.cos(flat.rotation), flat.halfZ];
        if (Math.abs(away) < half * 0.7) assert.equal(sideOf(), side, `through it at step ${i}, ${said}`);
      });
      assert.equal(revolve.at, (n + 1) % 4, `it went round, ${said}`);
      assert.ok(walksAway(played) >= 1.5, `held, ${said}: ${body.x}, ${body.z}`);
    }
    assert.ok(rolled > 12, `${rolled}`);
  });

  for (const skill of ['stapler', 'phase_step', 'antigrav_lift']) {
    test(`Floor 8: ${skill} on to ${id} as it turns leaves nobody in the scenery`, () => {
      const { revolve, ...played } = playingBy(id, skill);
      const { sim, me, body } = played;
      let went = 0;
      for (let n = 0; n < 24; n += 1) {
        const way = (n * Math.PI) / 8;
        const from = { x: x + Math.sin(way) * (round - 0.6), z: z + Math.cos(way) * (round - 0.6) };
        standAt(sim, revolve, n % 4, 0.05 + (n % 5) * 0.15);
        if (!sim.collision.isFree(from.x, from.z, body.radius, { as: 'contestant' })) continue;
        me.cooldowns = {};
        body.setPosition(from.x, from.z, 0);
        const aside = way + Math.PI + ((n % 3) - 1) * 0.5;
        const { angle } = revolve;
        played.cast(from.x + Math.sin(aside) * 8, from.z + Math.cos(aside) * 8);
        assert.notEqual(revolve.angle, angle, 'it was turning');
        const said = `cast ${n} from ${from.x.toFixed(2)}, ${from.z.toFixed(2)}: at ${body.x.toFixed(2)}, ${body.z.toFixed(2)}`;
        assert.ok(sim.collision.isFree(body.x, body.z, body.radius - 0.02, { as: 'contestant' }), `in something, ${said}`);
        assert.ok(floorAtWorld(sim.floor.dungeon, body.x, body.z), `off the floor, ${said}`);
        assert.ok(walksAway(played) >= 1.5, `held, ${said}`);
        if (Math.hypot(body.x - from.x, body.z - from.z) > 0.5) went += 1;
      }
      assert.ok(went > 6, `${went} went anywhere`);
    });
  }
}

test('casts recorded before anybody was set down end where they did, to the bit', () => {
  const recorded = JSON.parse(readFileSync(new URL('./castEnds.json', import.meta.url), 'utf8'));
  for (const [floor, ends] of Object.entries(recorded)) assert.deepEqual(castEnds(Number(floor), ends.length), ends, `Floor ${floor}`);
});
