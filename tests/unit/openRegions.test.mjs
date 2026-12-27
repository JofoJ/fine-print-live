// Open ground as a room: seen from outside, live from the first step onto it, and shut in by the
// Curtain until it is won. The states are every room's; rooms.test.mjs has those.

import test from 'node:test';
import assert from 'node:assert/strict';

import { createSim } from '../../src/game/sim.js';
import { objectiveFacts, objectiveOf } from '../../src/game/objective.js';
import { isKnown } from '../../src/game/rooms.js';
import { roomToRead } from '../../src/game/screening.js';
import { floorAtWorld, roomAtWorld } from '../../src/world/dungeon.js';
import { joinAt, killMonsters, local, monstersIn, settle } from './helpers.mjs';

const MIDWAY = 1;
const FOOD = 3;
const HALL = 5;
const FLOORS_OF_OPEN_GROUND = [3, 6, 9];
const havenSim = (options = {}) => createSim({ seed: 'open', floor: 3, ...options });
const edgesOf = (sim, roomId) => sim.floor.interactables.doors.filter((door) => door.roomId === roomId);
const curtainsOf = (sim) => sim.collision.colliders.filter(({ tag }) => tag === 'curtain');
const INWARD = { west: [-1, 0], east: [1, 0], north: [0, -1], south: [0, 1] };

/** A spot so far into a room over one of its edges, `aside` from its middle; below 0 is outside. */
function over(door, depth, aside = 0) {
  const [x, z] = INWARD[door.side];
  return { x: door.x + x * depth + Math.abs(z) * aside, z: door.z + z * depth + Math.abs(x) * aside };
}
/** The edge of a room that is come over going one way. */
const edge = (sim, roomId, side) => edgesOf(sim, roomId).filter((door) => door.side === side).sort((a, b) => b.width - a.width)[0];

/** Stand outside an edge and walk over it. Returns how many steps it took to be in the room. */
function walkOnto(sim, door, aside = 0, { body, intent } = local(sim)) {
  const from = over(door, -1, aside);
  body.setPosition(from.x, from.z);
  const [moveX, moveZ] = INWARD[door.side];
  for (let i = 1; i <= 120; i += 1) {
    Object.assign(intent, { moveX, moveZ });
    sim.game.step();
    if (sim.rooms.roomAt(body)?.id === door.roomId) {
      Object.assign(intent, { moveX: 0, moveZ: 0 });
      return i;
    }
  }
  throw new Error('never got in');
}

test('open ground is on hold from the start, with everybody in it to be seen, and no way in is shut', () => {
  const sim = havenSim();
  for (const { id, kind } of sim.rooms.rooms) {
    if (kind === 'safe' || sim.floor.dungeon.rooms[id].indoors) continue;
    const room = sim.rooms.byId(id);
    assert.deepEqual([room.state, room.seen, room.barred], ['hold', true, false]);
    assert.ok(!sim.rooms.inUnseenRoom(monstersIn(sim, id)[0]));
    assert.ok(edgesOf(sim, id).every(({ edge: isEdge, collider, locked, state }) => isEdge && !collider && !locked && state === 'open'));
    assert.ok(edgesOf(sim, id).every((door) => sim.rooms.curtains.has(door.id)));
  }
  assert.equal(sim.rooms.byId(HALL).state, 'unseen');
});

test('nothing goes over the edge of ground on hold, but whoever walks', () => {
  const sim = havenSim();
  const door = edge(sim, MIDWAY, 'west');
  const [out, inside] = [over(door, -2), over(door, 2)];
  assert.notEqual(sim.collision.firstHit(out, inside, { as: 'effect' }), null);
  assert.notEqual(sim.collision.firstHit(inside, out, { as: 'monster' }), null);
  assert.equal(sim.collision.firstHit(out, inside, { as: 'contestant' }), null);
});

test('no Interact is needed or offered at an edge', () => {
  const sim = havenSim();
  const { body } = local(sim);
  const door = edge(sim, MIDWAY, 'west');
  const at = over(door, -0.5);
  body.setPosition(at.x, at.z);
  assert.equal(sim.floor.interactables.thingInReach(body), null);
});

test('stepping onto it makes it live at once, the Curtain goes up all round, and it comes down when it is won', () => {
  const sim = havenSim();
  const heard = [];
  for (const type of ['roomLive', 'roomBarred', 'roomCleared']) sim.game.events.on(type, () => heard.push(type));
  walkOnto(sim, edge(sim, MIDWAY, 'west'), 3);
  const room = sim.rooms.byId(MIDWAY);
  assert.deepEqual([room.state, room.barred], ['live', true]);
  assert.deepEqual(heard, ['roomBarred', 'roomLive']);
  for (const door of edgesOf(sim, MIDWAY)) {
    assert.ok(door.barred && door.collider);
    for (const as of ['effect', 'monster', 'contestant']) {
      assert.notEqual(sim.collision.firstHit(over(door, 1), over(door, -1), { as }), null);
    }
  }
  assert.ok(monstersIn(sim, MIDWAY).every(({ held }) => !held));
  killMonsters(sim, MIDWAY);
  settle(sim);
  assert.equal(room.state, 'cleared');
  assert.ok(edgesOf(sim, MIDWAY).every(({ barred, collider }) => !barred && !collider));
  assert.equal(heard.at(-1), 'roomCleared');
  assert.ok(!curtainsOf(sim).some(({ x, z }) => edgesOf(sim, MIDWAY).some((door) => door.x === x && door.z === z)));
});

test('the Curtain has no gap at its corners', () => {
  const sim = havenSim();
  for (const roomId of [MIDWAY, FOOD, 6, 7]) {
    sim.floor.interactables.barRoom(roomId);
    const { floorMap } = sim.floor.dungeon;
    for (const [key, tile] of floorMap) {
      if (tile.type !== 'room' || tile.id !== roomId) continue;
      const [x, z] = key.split(',').map(Number);
      for (const [dx, dz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        if (floorMap.get(`${x + dx},${z + dz}`)?.type !== 'corridor' || floorMap.get(`${x + dx},${z}`)?.id === roomId) continue;
        if (floorMap.get(`${x},${z + dz}`)?.id === roomId && floorMap.get(`${x},${z + dz}`)?.type === 'room') continue;
        const [from, to] = [{ x: x + 0.5, z: z + 0.5 }, { x: x + dx + 0.5, z: z + dz + 0.5 }];
        assert.notEqual(sim.collision.firstHit(from, to, { as: 'effect' }), null, `room ${roomId}: ${key} to ${dx}, ${dz}`);
      }
    }
    sim.floor.interactables.unbarRoom(roomId);
  }
});

test('one left outside is waited for, and brought in by where the first went in', () => {
  const sim = havenSim();
  const far = joinAt(sim, 'b', 150.5, 121.5);
  const door = edge(sim, MIDWAY, 'west');
  walkOnto(sim, door, 4);
  const room = sim.rooms.byId(MIDWAY);
  assert.deepEqual([room.state, room.barred], ['live', false]);
  assert.ok(curtainsOf(sim).length > 0);
  const entered = { ...local(sim).body };
  local(sim).body.refreshBars({ fill: true });
  for (let i = 0; i < 60 * 5 + 2; i += 1) {
    local(sim).body.hurtInvuln = 1;
    sim.game.step();
  }
  assert.equal(sim.rooms.roomAt(far.body)?.id, MIDWAY);
  assert.ok(room.barred);
  assert.ok(Math.hypot(far.body.x - entered.x, far.body.z - entered.z) < 6, 'nowhere near where the first went in');
});

/** Every place by an end of an edge from which open ground can be walked onto, as { door, aside }, in all of its regions. */
function* endsOf(sim) {
  for (const door of sim.floor.interactables.doors.filter(({ edge: isEdge }) => isEdge)) {
    if (sim.rooms.byId(door.roomId).shut) sim.shortcuts.openRound(door.roomId);
    for (const end of [-1, 1]) {
      for (const from of [0.1, 0.3, 0.5]) {
        const aside = end * (door.width / 2 - from);
        const at = over(door, -0.6, aside);
        if (!sim.rooms.roomAt(at) && sim.collision.isFree(at.x, at.z, 0.27, { as: 'contestant' })) yield { door, aside };
      }
    }
  }
}
/** Walk over an edge near its end, or be stopped by what stands there. Returns the room that went live. */
function stepOver(sim, { door, aside }, contestants) {
  const from = over(door, -0.6, aside);
  const [moveX, moveZ] = INWARD[door.side];
  for (const { body } of contestants) body.setPosition(from.x, from.z);
  let live = null;
  for (let i = 0; i < 40 && !live; i += 1) {
    for (const { intent, body } of contestants) {
      Object.assign(intent, { moveX, moveZ });
      body.hurtInvuln = 1;
    }
    sim.game.step();
    live = sim.rooms.rooms.find(({ state }) => state === 'live') ?? null;
  }
  for (const { intent } of contestants) Object.assign(intent, { moveX: 0, moveZ: 0 });
  return live;
}

for (const floor of FLOORS_OF_OPEN_GROUND) test(`floor ${floor}: whichever end of an edge one walks over, the other is brought in to them, and nobody is shut out`, () => {
  const sim = havenSim({ floor, contestants: [null, null] });
  const [one, other] = sim.game.contestants;
  const home = { x: other.body.x, z: other.body.z };
  const seen = new Set();
  for (const end of endsOf(sim)) {
    const room = stepOver(sim, end, [one]);
    if (!room) continue;
    seen.add(room.id);
    const said = `${sim.floor.dungeon.rooms[room.id].name}, ${end.door.side} ${end.aside}`;
    room.gathering = 0.01; // As five seconds later.
    sim.game.step();
    for (const { body } of [one, other]) {
      assert.equal(sim.rooms.roomAt(body), room, said);
      assert.ok(sim.collision.isFree(body.x, body.z, body.radius - 0.02, { as: 'contestant' }), said);
    }
    assert.ok(room.barred, said);
    sim.rooms.reset(room.id);
    for (const { body } of [one, other]) body.setPosition(home.x, home.z);
    sim.game.step();
  }
  const fought = sim.rooms.rooms.filter(({ id, kind }) => sim.rooms.open.has(id) && kind === 'sealed');
  assert.deepEqual([...seen].sort(), fought.map(({ id }) => id).sort());
});

for (const floor of FLOORS_OF_OPEN_GROUND) test(`floor ${floor}: from whichever end of an edge two came in, the way out leaves both outside, and the fight is over`, () => {
  const sim = havenSim({ floor, contestants: [null, null] });
  const { contestants } = sim.game;
  const home = { x: contestants[0].body.x, z: contestants[0].body.z };
  for (const end of endsOf(sim)) {
    const room = stepOver(sim, end, contestants);
    if (!room) continue;
    const said = `${sim.floor.dungeon.rooms[room.id].name}, ${end.door.side} ${end.aside}`;
    room.gathering = 0.01;
    sim.game.step();
    sim.rooms.backOut(room.id, contestants);
    for (const { body } of contestants) assert.equal(sim.rooms.roomAt(body), null, said);
    sim.game.step();
    assert.equal(room.state, 'hold', said);
    for (const { body } of contestants) body.setPosition(home.x, home.z);
    sim.game.step();
  }
});

for (const floor of FLOORS_OF_OPEN_GROUND) test(`floor ${floor}: the way out leaves four of them on ground they can walk from, by any half metre of any edge`, () => {
  const sim = havenSim({ floor, contestants: [null, null, null, null] });
  const { contestants } = sim.game;
  const { dungeon } = sim.floor;
  const wrong = [];
  let tried = 0;
  for (const door of sim.floor.interactables.doors.filter((each) => each.edge)) {
    const room = sim.rooms.byId(door.roomId);
    for (let along = 0.5 - door.width / 2; along < door.width / 2; along += 0.5) {
      const at = over(door, 1.2, along);
      if (!sim.collision.isFree(at.x, at.z, 0.4, { as: 'contestant' })) continue;
      // As if they had walked in here, which is slow to do so many times.
      for (const { body } of contestants) body.setPosition(at.x, at.z);
      Object.assign(room, { state: 'live', entryDoorId: door.id, entryAlong: along });
      sim.rooms.backOut(room.id, contestants);
      tried += 1;
      for (const { id, body: { x, z } } of contestants) {
        const stands = floorAtWorld(dungeon, x, z) && !sim.rooms.roomAt({ x, z }) && sim.collision.isFree(x, z, 0.38, { as: 'contestant' });
        if (!stands) wrong.push(`${dungeon.rooms[room.id].name}, ${door.side} ${along}: ${id} at ${x.toFixed(2)}, ${z.toFixed(2)}`);
      }
    }
  }
  assert.ok(tried > 300, String(tried));
  assert.deepEqual(wrong, []);
});

test('a fight with nobody left in it ends, though one is outside whom there is no bringing in', () => {
  const sim = havenSim({ contestants: [null, null] });
  const [one, other] = sim.game.contestants;
  walkOnto(sim, edge(sim, FOOD, 'east'), 0, one);
  other.body.setPosition = () => {}; // Whatever keeps them there.
  const { id } = sim.rooms.byId(FOOD);
  sim.combat.hurt(one.body, { amount: 1e6, type: 'blunt', x: one.body.x, z: one.body.z, dot: true });
  assert.ok(one.body.dead);
  for (let i = 0; i < 60 * 5 + 2; i += 1) sim.game.step();
  assert.equal(sim.rooms.byId(id).state, 'hold');
  for (let i = 0; i < 60 * 2; i += 1) sim.game.step();
  assert.deepEqual([one.body.alive, other.body.alive, sim.game.gameState], [true, true, 'playing']);
});

test('while one is inside to whom the other cannot be brought, nothing is barred between them', () => {
  const sim = havenSim({ contestants: [null, null] });
  const [one, other] = sim.game.contestants;
  walkOnto(sim, edge(sim, FOOD, 'east'), 0, one);
  other.body.setPosition = () => {};
  for (let i = 0; i < 60 * 11; i += 1) {
    Object.assign(one.body, { hurtInvuln: 1, hp: one.body.maxHp });
    sim.game.step();
  }
  assert.deepEqual([sim.rooms.byId(FOOD).state, sim.rooms.byId(FOOD).barred], ['live', false]);
});

test('left alone it is as it was: to be seen, on hold, with its edge hung again', () => {
  const sim = havenSim();
  walkOnto(sim, edge(sim, FOOD, 'east'));
  sim.rooms.reset(FOOD);
  const room = sim.rooms.byId(FOOD);
  assert.deepEqual([room.state, room.seen, room.barred, room.entryDoorId], ['hold', true, false, null]);
  assert.ok(edgesOf(sim, FOOD).every((door) => !door.barred && !door.collider && sim.rooms.curtains.has(door.id)));
  assert.ok(monstersIn(sim, FOOD).every(({ held }) => held));
});

test('the way out of it stands everyone outside the edge they came over, and all of it is on hold', () => {
  const sim = havenSim();
  const { body } = local(sim);
  walkOnto(sim, edge(sim, FOOD, 'east'), 3);
  const { x, z } = body;
  sim.rooms.backOut(FOOD, sim.game.contestants);
  assert.equal(sim.rooms.roomAt(body), null);
  assert.ok(Math.hypot(body.x - x, body.z - z) < 4);
  assert.equal(sim.rooms.byId(FOOD).state, 'hold');
  assert.ok(edgesOf(sim, FOOD).every((door) => !door.collider && sim.rooms.curtains.has(door.id)));
});

test('its card is read from anywhere along the edge, and from no further than a doorway is', () => {
  const sim = havenSim();
  const { body, derived } = local(sim);
  const door = edge(sim, MIDWAY, 'west');
  const stand = (depth, aside) => {
    const at = over(door, depth, aside);
    body.setPosition(at.x, at.z);
    return roomToRead(sim.rooms, { body, derived })?.room.id ?? null;
  };
  assert.equal(stand(-1, door.width / 2 - 1), MIDWAY);
  assert.equal(stand(-4, 0), null);
});

test('a region that was cleared before this floor was loaded has nothing hung round it, with no event told', () => {
  const sim = havenSim();
  const room = sim.rooms.byId(MIDWAY);
  Object.assign(room, { state: 'cleared', seen: true });
  sim.floor.enemies.removeRoom(MIDWAY);
  sim.floor.interactables.openRoom(MIDWAY);
  let told = 0;
  sim.game.events.on('roomCleared', () => { told += 1; });
  sim.game.step();
  assert.ok(edgesOf(sim, MIDWAY).every((door) => !door.collider && !sim.rooms.curtains.has(door.id)));
  walkOnto(sim, edge(sim, MIDWAY, 'west'));
  assert.deepEqual([room.state, told], ['cleared', 0]);
});

test('a segment there shuts it in again, and lets go of it after', () => {
  const sim = havenSim();
  walkOnto(sim, edge(sim, MIDWAY, 'west'));
  killMonsters(sim, MIDWAY);
  settle(sim);
  sim.rooms.encore(MIDWAY, sim.game.contestants);
  assert.ok(sim.rooms.byId(MIDWAY).barred && edgesOf(sim, MIDWAY).every(({ collider }) => collider));
  sim.rooms.endEncore(MIDWAY);
  assert.equal(sim.rooms.byId(MIDWAY).state, 'cleared');
  assert.ok(edgesOf(sim, MIDWAY).every(({ collider }) => !collider));
  assert.deepEqual(curtainsOf(sim).filter(({ x, z }) => edgesOf(sim, MIDWAY).some((door) => door.x === x && door.z === z)), []);
});

test('a room with walls on the same floor is opened, held and barred as it is anywhere', () => {
  const sim = havenSim();
  const [door] = edgesOf(sim, HALL);
  const { body, intent } = local(sim);
  const at = over(door, -0.8);
  body.setPosition(at.x, at.z);
  intent.interactPressed = true;
  sim.game.step();
  assert.equal(sim.rooms.byId(HALL).state, 'hold');
  walkOnto(sim, door);
  assert.ok(sim.rooms.byId(HALL).barred && door.collider);
});

test('who has a stretch of ground is known to nobody until somebody comes near it', () => {
  const sim = havenSim();
  const { keyRoomId } = sim.floor.dungeon;
  const room = sim.rooms.byId(keyRoomId);
  sim.game.step();
  assert.ok(room.seen && !isKnown(room), 'it is drawn, and that is all');
  assert.doesNotMatch(objectiveOf(objectiveFacts(sim)).text, /key/);
  const near = over(edge(sim, keyRoomId, 'north'), -4);
  local(sim).body.setPosition(near.x, near.z);
  sim.game.step();
  assert.ok(isKnown(room));
});

test('a sign on open ground waits for both, and then the Curtain is round both', () => {
  const sim = havenSim({ contestants: [null, null] });
  const { game, rooms } = sim;
  walkOnto(sim, edge(sim, MIDWAY, 'west'));
  killMonsters(sim, MIDWAY);
  settle(sim);
  assert.equal(rooms.byId(MIDWAY).state, 'cleared');
  sim.segments.open(MIDWAY, 'hold');
  const { sign } = sim.floor.interactables;
  for (const { body } of game.contestants) body.setPosition(sign.x, sign.z);
  const yes = (seat) => {
    game.contestants[seat].intent.interactPressed = true;
    game.step();
  };
  yes(0);
  assert.equal(game.segment, null, 'one yes of two starts nothing');
  yes(1);
  assert.notEqual(game.segment, null);
  assert.equal(rooms.byId(MIDWAY).state, 'live');
  game.step();
  assert.ok(rooms.byId(MIDWAY).barred);
});

test('a rider may be on open ground, drawn from the seed, and there after the ground is left alone again', () => {
  const seed = Array.from({ length: 30 }, (_, i) => `ride-${i}`)
    .find((each) => [...havenSim({ seed: each }).floor.enemies.enemies.values()].some(({ rider, roomId }) => rider && roomId === MIDWAY));
  assert.ok(seed, 'no run in thirty has one on the Midway');
  const ridersOf = (sim) => monstersIn(sim, MIDWAY).filter(({ rider }) => rider).map(({ rider, kind }) => [rider, kind]);
  const sim = havenSim({ seed });
  const before = ridersOf(sim);
  assert.deepEqual(ridersOf(havenSim({ seed })), before);
  walkOnto(sim, edge(sim, MIDWAY, 'west'));
  sim.rooms.reset(MIDWAY);
  assert.deepEqual(ridersOf(sim), before);
});

for (const floor of FLOORS_OF_OPEN_GROUND) test(`floor ${floor}: there is nowhere on open ground that a monster can be shoved and not be got at`, () => {
  const { floor: { dungeon, navGrid, enemies }, collision, rooms } = havenSim({ floor });
  for (const { id, name, ...room } of dungeon.rooms) {
    if (!rooms.byId(id) || !dungeon.doors.some((door) => door.edge && door.roomId === id)) continue;
    const monsters = [...enemies.enemies.values()].filter(({ roomId }) => roomId === id);
    if (monsters.length === 0) continue;
    const middle = navGrid.findPath(monsters[0], monsters[0]).points[0];
    const radius = Math.min(...monsters.map((monster) => monster.radius));
    for (let x = room.x + 0.25; x < room.x + room.width; x += 0.25) {
      for (let z = room.z + 0.25; z < room.z + room.depth; z += 0.25) {
        if (roomAtWorld(dungeon, x, z)?.id !== id || !collision.isFree(x, z, radius, { as: 'monster' })) continue;
        const { points, reached } = navGrid.findPath(middle, { x, z }, { within: id });
        const end = points.at(-1);
        assert.ok(reached && Math.hypot(end.x - x, end.z - z) < 1, `${name}: ${x}, ${z}`);
      }
    }
  }
});
