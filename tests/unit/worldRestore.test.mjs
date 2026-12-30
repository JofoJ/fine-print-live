// A run saved, and built again from the save.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { deepFreeze } from '../../src/core/freeze.js';
import { classOffer } from '../../src/game/careers.js';
import { changeSheet } from '../../src/game/contestants.js';
import { FORMATS } from '../../src/game/content/live/formats.js';
import { SEGMENTS, SEGMENT_IDS, SEGMENT_TUNING } from '../../src/game/content/live/segments.js';
import { RACES } from '../../src/game/races.js';
import { newSheet } from '../../src/game/sheet.js';
import { createSim } from '../../src/game/sim.js';
import { hashSim } from '../../src/game/stateHash.js';
import { MILESTONES, dealFormats } from '../../src/game/subscriberPerks.js';
import { newWorld, readSave, readSheet, saveOf } from '../../src/game/worldSave.js';
import { FLOORS } from '../../src/world/floors/index.js';
import {
  MEMBERS, clearRoom, enterRoom, joinAt, killMonsters, local, monstersIn, openDoorOf, ordinaryRooms, press, pressTogether, reloaded, send,
  settle, showFloors, standAtStation, stepFor, worldAtSign, worldSim,
} from './helpers.mjs';

const BREAK_ROOM = 7; // Floor 1's second safe room.
const numbers = Object.keys(FLOORS).map(Number);
const LAST = Math.max(...numbers);
const change = (sim, fields, who = local(sim)) => changeSheet(who.body.ctx, who, { ...who.sheet, ...fields });
const cents = (value) => Math.round(value * 100) / 100;
const spot = ({ x, z, value, itemId }) => ({ x: cents(x), z: cents(z), value, itemId });
const spots = ({ coins, items, key }) => ({ coins: coins.map(spot), items: items.map(spot), key: key && spot(key) });

/** What a room has laid out for a choice. The rack a run starts by is another matter. */
const offersOf = (sim) => sim.floor.interactables.offers.filter(({ rack }) => !rack);
const rackOf = (sim) => sim.floor.interactables.offers.filter(({ rack }) => rack);

function pressAt(sim, { x, z }, who = local(sim)) {
  who.body.setPosition(x, z, 0);
  who.intent.interactPressed = true;
  settle(sim);
}

/** Stand on everything that lies about until it is all taken. */
function gather(sim) {
  const { pickups } = sim;
  for (let i = 0; i < 200 && pickups.coins.length + pickups.items.length > 0; i += 1) {
    const { x, z } = pickups.coins[0] ?? pickups.items[0];
    local(sim).body.setPosition(x, z, 0);
    stepFor(sim, 0.3);
  }
  assert.equal(pickups.coins.length + pickups.items.length, 0);
}

function die(sim) {
  for (const { body } of sim.game.contestants) sim.combat.hurt(body, { amount: 9999, type: 'blunt', x: body.x, z: body.z });
  stepFor(sim, 6);
  assert.equal(sim.game.gameState, 'playing');
}

/** Clear the boss's room and have everybody stand on the stairs until the results are up. */
function finishFloor(sim) {
  if (sim.game.turf) sim.turf.winForStart(); // Nobody goes up to the last room of a floor that gangs hold before that.
  clearRoom(sim, sim.floor.dungeon.exitRoomId);
  const { stairs } = sim.floor.interactables;
  for (const [off, seconds] of [[1.6, 0.2], [0, 0.8]]) {
    for (const { body } of sim.game.contestants) body.setPosition(stairs.x + off, stairs.z, 0);
    stepFor(sim, seconds);
  }
  assert.equal(sim.game.gameState, 'results');
}

for (const floor of numbers) for (const count of [1, 2]) {
  test(`floor ${floor} with ${count}: saved, loaded and saved again is the same`, () => {
    const sim = worldSim({ world: { ...newWorld('7'), floor }, members: MEMBERS.slice(0, count) });
    clearRoom(sim, (ordinaryRooms(sim)[0] ?? sim.rooms.rooms.find(({ kind }) => kind === 'sealed')).id); // Floor 7 has blocks instead.
    assert.deepEqual(saveOf(reloaded(sim)), saveOf(sim));
  });
}

/** What a floor holds, whoever stands on it: what a save has to give back. */
function floorOf({ rooms, floor, pickups, game, collision, segments }) {
  const { doors, chests, offers, speakers, stairs, sign } = floor.interactables;
  const monsters = [...floor.enemies.enemies.values()].filter(({ alive }) => alive);
  return {
    rooms: rooms.rooms.map(({ id, state, seen }) => [id, state, seen]),
    doors: doors.map(({ id, locked, barred, collider }) => [id, locked, barred, Boolean(collider)]),
    crates: chests.map(({ id, opened, collider }) => [id, opened, Boolean(collider)]),
    offers, // with the rack
    speakers: speakers.map(({ id, name, roomId, x, z }) => [id, name, roomId, x, z]),
    record: game.record,
    stairs: [stairs.x, stairs.z],
    key: [game.hasKey, pickups.key && spot(pickups.key)],
    sign,
    segments: segments.snapshot(),
    beaten: game.beaten,
    // Its hazards: what carries, what is trapped, and what stands in the way.
    walkways: floor.walkways,
    traps: floor.traps.traps.map(({ kind, roomId, x, z }) => [kind, roomId, x, z]),
    blocked: floor.navGrid.blocked,
    colliders: collision.colliders.length,
    // In no order: a room that was filled again comes last here, and in its place on a floor put back.
    monsters: monsters.map(({ kind, roomId, x, z, hp, state }) => [kind, roomId, x, z, hp, state]).sort((a, b) => a[1] - b[1] || a[2] - b[2] || a[3] - b[3]),
  };
}

/** Let whoever is off to somewhere else get there: on a floor put back they are there already. */
function letArrive(sim) {
  const isOff = ({ walk, wait }) => Boolean(walk) || wait > 0;
  for (let i = 0; i < 90 && sim.floor.interactables.speakers.some(isOff); i += 1) stepFor(sim, 1);
  assert.ok(!sim.floor.interactables.speakers.some(isOff));
}

/** The same, as a save gives it back: a safe room is known, but its door takes another press. The first one's never does. */
function withSafeRoomsShut(sim) {
  const was = floorOf(sim);
  const isOpenSafe = ({ roomId, collider }) => !collider && roomId !== sim.floor.dungeon.startRoomId
    && sim.rooms.byId(roomId).kind === 'safe';
  const open = sim.floor.interactables.doors.filter(isOpenSafe).map(({ id }) => id);
  return {
    ...was,
    doors: was.doors.map((door) => (open.includes(door[0]) ? [...door.slice(0, 3), true] : door)),
    colliders: was.colliders + open.length,
  };
}

/** Into the safe room, by its door if it has one: in the open there is none, and one stands before its cot. */
function goIntoSafe(sim, { id }) {
  if (sim.floor.interactables.doors.some(({ roomId }) => roomId === id)) enterRoom(sim, id);
  else {
    const { x, z } = sim.floor.interactables.stations.find(({ roomId, station }) => roomId === id && station === 'cot');
    local(sim).body.setPosition(x, z + 1.5, 0);
    sim.game.step();
  }
  assert.equal(sim.rooms.roomAt(local(sim).body)?.id, id);
}

function useCrates(sim) {
  for (const crate of sim.floor.interactables.chests) {
    if (!crate.opened && sim.rooms.byId(crate.roomId).state === 'cleared') pressAt(sim, { x: crate.x, z: crate.z + 1 });
  }
}

/** Play the segment whose sign is up until it is over. */
function playSegment(sim) {
  const { sign } = sim.floor.interactables;
  for (const { body } of sim.game.contestants) {
    body.setPosition(sign.x, sign.z, 0);
    body.hurtInvuln = 1e6;
  }
  pressTogether(sim);
  for (let i = 0; i < 6000 && sim.game.segment; i += 1) {
    if (i % 60 === 0) killMonsters(sim, sim.game.segment.roomId);
    settle(sim);
  }
  assert.equal(sim.game.segment, null);
}

// Floors 4 to 6 have moving walkways, and bosses with hazards of their own. They are drawn, so a seed
// changes what lies about and what the show puts on. One that gangs hold has turfSave.test.mjs.
for (const floor of showFloors()) for (const seed of floor > 3 ? ['7', '20418'] : ['7']) {
  test(`floor ${floor}, seed ${seed}: all that was done on it is there again, and two go on alike`, () => {
    let sim = worldSim({ world: { ...newWorld(seed), floor }, members: MEMBERS.slice(0, 2) });
    const { rooms, keyRoomId, exitRoomId } = sim.floor.dungeon;
    /** Gone on with from here, so that a later break is a break in a world that had one. */
    const breakHere = () => {
      stepFor(sim, 1);
      letArrive(sim);
      const again = reloaded(sim);
      assert.deepEqual(saveOf(again), saveOf(sim));
      again.game.step(); // The ways back that are won open on the first.
      assert.deepEqual(floorOf(again), withSafeRoomsShut(sim));
      sim = again;
    };
    const safe = rooms.find(({ id, role }) => role === 'safe' && id !== sim.floor.dungeon.startRoomId);
    if (safe) goIntoSafe(sim, safe);
    for (const { id } of ordinaryRooms(sim).slice(0, 3)) {
      clearRoom(sim, id);
      if (signOf(sim)) break;
    }
    useCrates(sim);
    breakHere();
    assert.ok(!safe || sim.rooms.byId(safe.id).seen);
    if (safe) goIntoSafe(sim, safe);
    playSegment(sim);
    breakHere();
    // Floor 3's is shut until two are cleared.
    for (const { id } of ordinaryRooms(sim)) if (sim.rooms.byId(keyRoomId).shut && sim.rooms.byId(id).state !== 'cleared') clearRoom(sim, id);
    clearRoom(sim, keyRoomId);
    breakHere();
    const { key } = sim.pickups;
    local(sim).body.setPosition(key.x, key.z, 0);
    stepFor(sim, 0.2);
    assert.deepEqual([sim.game.hasKey, sim.pickups.key], [true, null]);
    clearRoom(sim, exitRoomId);
    breakHere();
    assert.equal(sim.game.beaten.at(-1).floor, floor);

    const left = rooms.find(({ id }) => sim.rooms.byId(id).state === 'unseen');
    const [a, b] = [reloaded(sim), reloaded(sim)];
    for (const each of [a, b]) {
      if (left) enterRoom(each, left.id);
      for (let tick = 0; tick < 300; tick += 1) {
        Object.assign(local(each).intent, { moveX: Math.cos(tick * 0.013), moveZ: Math.sin(tick * 0.02) });
        if (tick % 23 === 0) press(each, 'attackPressed');
        each.game.step();
      }
    }
    assert.equal(hashSim(a), hashSim(b));
    finishFloor(sim);
    const { world } = saveOf(sim);
    assert.deepEqual([world.floor, world.finished], floor === LAST ? [LAST, true] : [floor + 1, false]);
    if (floor < LAST) assert.equal(reloaded(sim).game.floorNumber, floor + 1);
  });
}

test('a new world is saved as it was made, but for the safe room it starts in', () => {
  assert.deepEqual(saveOf(worldSim()).world, { ...newWorld('7'), safeRooms: ['Entrance Lobby'] });
});

test('a save is not changed by the game made from it', () => {
  const sim = worldSim({ members: MEMBERS.slice(0, 2) });
  clearRoom(sim, 1);
  const { world, members } = deepFreeze(JSON.parse(JSON.stringify(saveOf(sim))));
  const again = worldSim({ world, members: MEMBERS.slice(0, 2).map((one, i) => ({ ...one, sheet: members[i].sheet })) });
  clearRoom(again, 2);
  gather(again);
});

test('two loaded from one save play the same', () => {
  const sim = worldSim();
  clearRoom(sim, 1);
  const [a, b] = [reloaded(sim), reloaded(sim)];
  for (const each of [a, b]) {
    for (let tick = 0; tick < 600; tick += 1) {
      Object.assign(local(each).intent, { moveX: Math.cos(tick * 0.013), moveZ: Math.sin(tick * 0.02) });
      if (tick % 23 === 0) press(each, 'attackPressed');
      if (tick % 31 === 0) press(each, 'interactPressed');
      each.game.step();
    }
  }
  assert.equal(hashSim(a), hashSim(b));
});

test('a cleared room is open and empty, and one half fought is shut and full', () => {
  const sim = worldSim();
  const monstersAtFirst = monstersIn(sim, 2).length;
  clearRoom(sim, 1);
  enterRoom(sim, 2);
  const [monster] = monstersIn(sim, 2);
  sim.combat.hurt(monster, { amount: 9999, type: 'blunt', x: monster.x, z: monster.z, bypassGuard: true });
  const again = reloaded(sim);
  assert.equal(again.rooms.byId(1).state, 'cleared');
  assert.equal(again.rooms.byId(1).seen, true);
  assert.equal(monstersIn(again, 1).length, 0);
  assert.ok(again.floor.interactables.doors.filter(({ roomId }) => roomId === 1).every(({ collider }) => !collider));
  assert.equal(again.rooms.byId(2).state, 'unseen');
  assert.equal(monstersIn(again, 2).length, monstersAtFirst);
});

test('coming back pays nothing and announces nothing', () => {
  const sim = worldSim();
  clearRoom(sim, 1);
  pressAt(sim, sim.floor.interactables.chests[0]);
  const again = reloaded(sim);
  assert.deepEqual(again.game.beats, {});
  assert.deepEqual(again.loot.eventCounts, worldSim().loot.eventCounts);
  assert.equal(again.floor.interactables.lastEvent, null);
  assert.equal(local(again).sheet.xp, local(sim).sheet.xp);
});

test('you come back in the starting safe room with full bars and your gold', () => {
  const sim = worldSim();
  clearRoom(sim, 1);
  local(sim).body.hp = 3;
  change(sim, { gold: 40 });
  const again = reloaded(sim);
  const { body } = local(again);
  assert.equal(again.rooms.roomAt(body).id, again.floor.dungeon.startRoomId);
  assert.equal(body.hp, body.maxHp);
  assert.equal(local(again).sheet.gold, 40);
});

test('contestants are known by their number, whatever their seat', () => {
  const sim = worldSim({ members: [MEMBERS[2], MEMBERS[0]], local: 1 });
  assert.deepEqual(sim.game.contestants.map(({ id, name }) => [id, name]), [['c3', 'Pip'], ['c1', 'Ana']]);
  assert.equal(sim.game.localId, 'c1');
  assert.deepEqual(saveOf(sim).members.map(({ number }) => number), [3, 1]);
});

test('a death after coming back wakes you by the last cot you used', () => {
  const sim = worldSim();
  const cot = sim.floor.interactables.stations.find(({ station, roomId }) => station === 'cot' && roomId === BREAK_ROOM);
  pressAt(sim, { x: cot.x, z: cot.z + 1 });
  assert.equal(local(sim).cotRoomId, BREAK_ROOM);
  const again = reloaded(sim);
  die(again);
  assert.equal(again.rooms.roomAt(local(again).body).id, BREAK_ROOM);
});

test('a cot that has gone, or was in another\'s use, wakes you where the floor starts', () => {
  const cots = [{ number: 1, room: 'Cubicle Farm, Row A' }, { number: 1, room: 'No Such Room' }, { number: 2, room: 'Break Room' }];
  const sim = worldSim({ world: { ...newWorld('7'), cots } });
  die(sim);
  assert.equal(sim.rooms.roomAt(local(sim).body).id, sim.floor.dungeon.startRoomId);
});

test('gold, items and the key are where they lay', () => {
  const sim = worldSim();
  clearRoom(sim, sim.floor.dungeon.keyRoomId);
  const again = reloaded(sim);
  assert.ok(sim.pickups.coins.length > 0);
  assert.deepEqual(spots(again.pickups), spots(sim.pickups));
  assert.ok(again.pickups.key);
  assert.equal(again.game.hasKey, false);
  assert.ok([...again.pickups.coins, ...again.pickups.items].every(({ grounded, vx, vz }) => grounded && vx === 0 && vz === 0));
});

test('gold in a corridor stays there, and is its owner\'s while they are in the game', () => {
  const { x, z } = worldSim().floor.interactables.doors.find(({ roomId }) => roomId === 0);
  const gold = [1, 2].map((owner) => ({ room: null, x: x + 1.5, z, value: 5, owner }));
  const { pickups } = worldSim({ world: { ...newWorld('7'), gold } });
  assert.deepEqual(pickups.coins.map(({ x: at, ownerId, value }) => [at, ownerId, value]), [[x + 1.5, 'c1', 5], [x + 1.5, null, 5]]);
});

test('a key taken is held, and one that was lost is given back', () => {
  const sim = worldSim();
  clearRoom(sim, sim.floor.dungeon.keyRoomId);
  const cleared = saveOf(sim).world;
  const { x, z } = sim.pickups.key;
  local(sim).body.setPosition(x, z, 0);
  stepFor(sim, 0.2);
  assert.equal(sim.game.hasKey, true);
  assert.equal(saveOf(sim).world.key, 'held');
  assert.equal(reloaded(sim).game.hasKey, true);
  assert.equal(worldSim({ world: { ...cleared, key: null } }).game.hasKey, true); // The keeper's room is cleared.
  assert.equal(worldSim().game.hasKey, false);
});

test('the key still opens the boss\'s door after its first opening was not saved', () => {
  const sim = worldSim({ world: { ...newWorld('7'), key: 'held' } });
  const { exitRoomId } = sim.floor.dungeon;
  enterRoom(sim, exitRoomId);
  const again = reloaded(sim);
  const door = again.floor.interactables.doors.find(({ roomId }) => roomId === exitRoomId);
  assert.equal(door.locked, true);
  assert.equal(again.game.hasKey, true);
  openDoorOf(again, exitRoomId);
  assert.equal(door.locked, false);
});

test('loot in a wall, or in a room that has gone, is not lost', () => {
  const lying = { value: 5, owner: null };
  const gold = [{ room: 'Cubicle Farm, Row A', x: -999, z: 0, ...lying }, { room: 'No Such Room', x: 0, z: 0, ...lying }];
  const again = worldSim({ world: { ...newWorld('7'), gold } });
  assert.deepEqual(again.pickups.coins.map((coin) => again.rooms.roomAt(coin).id), [1, again.floor.dungeon.startRoomId]);
});

/** A spot of a room, off its middle, that is floor with furniture on it. */
function inFurniture(sim, roomId) {
  const { x, z, width, depth, cx, cz } = sim.floor.dungeon.rooms[roomId];
  for (let atX = x + 0.5; atX < x + width; atX += 0.5) {
    for (let atZ = z + 0.5; atZ < z + depth; atZ += 0.5) {
      if (Math.hypot(atX - cx, atZ - cz) > 1 && !sim.collision.isFree(atX, atZ, 0)) return { x: atX, z: atZ };
    }
  }
  return assert.fail('no furniture in this room');
}

test('gold and items at rest inside furniture come back where they lay', () => {
  const sim = worldSim();
  clearRoom(sim, 5);
  const at = inFurniture(sim, 5);
  sim.pickups.clear();
  sim.pickups.lay({ gold: [{ ...at, value: 5, ownerId: null }], items: [{ ...at, itemId: 'healing_potion' }] });
  const again = reloaded(sim);
  for (const [thing] of [again.pickups.coins, again.pickups.items]) assert.deepEqual({ x: thing.x, z: thing.z }, at);
  assert.deepEqual(saveOf(again), saveOf(sim));
});

test('an item or the key that would lie out of reach, in the middle of the pool, lies beside it', () => {
  const sim = worldSim({ world: { ...newWorld('7'), floor: 2 } });
  const { id, name, cx, cz } = sim.floor.dungeon.rooms[sim.floor.dungeon.keyRoomId];
  assert.ok(!sim.collision.isFree(cx, cz, 0, { as: 'contestant' }));
  const lying = [{ x: cx, z: cz }, { x: -9, z: -9 }]; // there, and in a wall: a thing from there goes to the middle
  const items = lying.map((at) => ({ room: name, ...at, itemId: 'stale_bagel' }));
  const { pickups, collision, rooms } = worldSim({ world: { ...newWorld('7'), floor: 2, items, key: { room: name, x: cx, z: cz } } });
  assert.equal(pickups.items.length, 2);
  for (const item of [...pickups.items, pickups.key]) {
    assert.ok(collision.isFree(item.x, item.z, 0.29, { as: 'contestant' }));
    assert.equal(rooms.roomAt(item).id, id);
  }
});

test('a key whose spot has furniture on it now lies in its room where somebody can stand', () => {
  const at = inFurniture(worldSim(), 5);
  const { pickups, collision, rooms } = worldSim({ world: { ...newWorld('7'), key: { room: 'Copy Room', ...at } } });
  assert.notDeepEqual({ x: pickups.key.x, z: pickups.key.z }, at);
  assert.ok(collision.isFree(pickups.key.x, pickups.key.z, 0.3));
  assert.equal(rooms.roomAt(pickups.key).id, 5);
});

test('a key whose room has gone lies where somebody can stand', () => {
  for (const floor of numbers) {
    const { pickups, collision, rooms } = worldSim({ world: { ...newWorld('7'), floor, key: { room: 'No Such Room', x: 0, z: 0 } } });
    assert.ok(collision.isFree(pickups.key.x, pickups.key.z, 0.3), `floor ${floor}`);
    assert.equal(rooms.roomAt(pickups.key).id, 0);
  }
});

test('an opened crate stays open and gives nothing twice', () => {
  const sim = worldSim();
  const at = sim.floor.interactables.chests[0];
  pressAt(sim, at);
  gather(sim);
  const again = reloaded(sim);
  const crate = again.floor.interactables.chests[0];
  pressAt(again, at);
  assert.equal(crate.opened, true);
  assert.equal(crate.collider, null);
  assert.equal(again.floor.chestCells.has(crate.id), false);
  assert.deepEqual(again.floor.navGrid.blocked, sim.floor.navGrid.blocked);
  assert.deepEqual(saveOf(again).members, saveOf(sim).members);
  assert.equal(again.pickups.coins.length, 0);
});

test('gear on offer waits for those who were there, and is not for a latecomer', () => {
  const sim = worldSim({ members: MEMBERS.slice(0, 2) });
  clearRoom(sim, 1);
  pressAt(sim, offersOf(sim)[0]);
  assert.equal(sim.floor.interactables.mayTake(1, 'c1'), false);
  sim.game.removeContestant('c2');
  const { world } = saveOf(sim);
  assert.deepEqual(world.offers.map((offer) => [offer.pieces.length, offer.for, offer.taken]), [[3, [1, 2], [1]]]);
  const again = worldSim({ world, members: MEMBERS.slice(1) });
  const { interactables } = again.floor;
  assert.equal(interactables.mayTake(1, 'c1'), false);
  assert.equal(interactables.mayTake(1, 'c2'), true);
  assert.equal(interactables.mayTake(1, 'c3'), false);
  assert.deepEqual(offersOf(again).map(({ gearId, x, z }) => [gearId, again.rooms.roomAt({ x, z }).id]),
    world.offers[0].pieces.map((id) => [id, 1]));
  const [, dov, pip] = [null, ...again.game.contestants];
  pressAt(again, offersOf(again)[1], pip);
  assert.deepEqual(pip.sheet.gear, {});
  pressAt(again, offersOf(again)[1], dov);
  assert.equal(Object.keys(dov.sheet.gear).length, 1);
  assert.deepEqual(offersOf(again), []);
});

test('an offer that nobody is left to take is not laid out', () => {
  const offer = { room: 'Cubicle Farm, Row A', pieces: ['dull_dagger'], for: [], taken: [] };
  const offers = [offer, { ...offer, for: [1], taken: [1] }, { ...offer, room: 'No Such Room', for: [1] }];
  for (const each of offers) {
    assert.deepEqual(offersOf(worldSim({ world: { ...newWorld('7'), offers: [each] } })), []);
  }
});

test('without a save, an offer goes when the one who had not chosen leaves', () => {
  const sim = createSim({ seed: '7', floor: 1 });
  joinAt(sim, 'c2', 0, 0);
  clearRoom(sim, 1);
  pressAt(sim, offersOf(sim)[0]);
  assert.equal(offersOf(sim).length, 3);
  sim.game.removeContestant('c2');
  assert.deepEqual(offersOf(sim), []);
});

const standing = (offers) => offers.map(({ gearId, roomId, x, z, rack }) => ({ gearId, roomId, x, z, rack }));

test('the rack is where it was for whoever has not taken from it, and gone once everybody has', () => {
  const sim = worldSim({ members: MEMBERS.slice(0, 2) });
  const [ana, dov] = sim.game.contestants;
  const laid = standing(rackOf(sim));
  assert.ok(laid.length > 1);
  assert.deepEqual(standing(rackOf(reloaded(sim))), laid);

  pressAt(sim, laid[0], ana);
  assert.deepEqual([ana.sheet.racked, dov.sheet.racked], [true, false]);
  assert.deepEqual(saveOf(sim).world.offers, []);
  const again = reloaded(sim);
  const { startRoomId } = again.floor.dungeon;
  assert.deepEqual(standing(rackOf(again)), laid);
  assert.deepEqual(['c1', 'c2'].map((id) => again.floor.interactables.mayTake(startRoomId, id)), [false, true]);

  const held = again.game.contestants[0].sheet.gear;
  pressAt(again, laid[1], again.game.contestants[0]);
  assert.deepEqual(again.game.contestants[0].sheet.gear, held);
  pressAt(again, laid[1], again.game.contestants[1]);
  assert.deepEqual(Object.keys(again.game.contestants[1].sheet.gear), [laid[1].gearId]);
  assert.deepEqual(rackOf(again), []);
  assert.deepEqual(rackOf(reloaded(again)), []);
});

test('the rack waits for one who is away, and a choice laid out in a room is still beside it', () => {
  const sim = worldSim({ members: MEMBERS.slice(0, 2) });
  const laid = standing(rackOf(sim));
  const away = JSON.parse(JSON.stringify(saveOf(sim).members[1].sheet));
  pressAt(sim, laid[0]);
  sim.game.removeContestant('c2');
  clearRoom(sim, 1);
  const { world, members } = saveOf(sim);
  assert.deepEqual(rackOf(worldSim({ world, members: [{ ...MEMBERS[0], sheet: members[0].sheet }] })), []);
  const again = worldSim({ world, members: [{ ...MEMBERS[1], sheet: readSheet(away, 'human') }] });
  assert.deepEqual(standing(rackOf(again)), laid);
  assert.deepEqual(rackOf(again).map(({ forIds }) => forIds), laid.map(() => ['c2']));
  assert.equal(offersOf(again).length, 3);
});

test('what has happened comes back, and a world from before that was kept knows the rooms of its floor', () => {
  const sim = worldSim({ world: { ...newWorld('7'), floor: 2, record: ['f1:beat:regional_manager', 'f1:cleared:copy_room'] } });
  clearRoom(sim, 1);
  const record = ['f1:beat:regional_manager', 'f1:cleared:copy_room', 'f2:cleared:the_dining_room'];
  assert.deepEqual(sim.game.record, record);
  assert.deepEqual(reloaded(sim).game.record, record);
  const written = [];
  const old = worldSim({ world: { ...saveOf(sim).world, record: [] } });
  old.game.events.on('recordWritten', ({ id }) => written.push(id));
  old.game.step();
  assert.deepEqual([old.game.record, written], [['f2:cleared:the_dining_room'], []]);
});

test('what has been said and asked on a floor comes back with whoever heard it', () => {
  const sim = worldSim({ world: { ...newWorld('7'), floor: 2 } });
  const talks = { f2_pianist: { times: 2, said: ['hello'], last: 'hello' } };
  const favours = { f2_quiet: { state: 'taken', seen: [] } };
  change(sim, { talks, favours });
  const { sheet } = local(reloaded(sim));
  assert.deepEqual([sheet.talks, sheet.favours], [talks, favours]);
});

test('a belt place a live drop has borrowed is saved as it was before', () => {
  const sim = worldSim();
  change(sim, { items: { healing_potion: 1, stale_bagel: 1 }, belt: { restorative: 'healing_potion', gadget: null } });
  sim.sponsors.lent.c1 = { slot: 'restorative', was: 'stale_bagel', itemId: 'healing_potion' };
  assert.equal(saveOf(sim).members[0].sheet.belt.restorative, 'stale_bagel');
  assert.equal(local(sim).sheet.belt.restorative, 'healing_potion');
});

test('an item lobbed into a room on hold is still in the pack that is saved', () => {
  const sim = worldSim();
  change(sim, { items: { stasis_plate: 1 } });
  openDoorOf(sim, 1);
  const { cx, cz } = sim.floor.dungeon.rooms[1];
  const { x, z } = local(sim).body;
  const length = Math.hypot(cx - x, cz - z);
  const answer = send(sim, { type: 'lob', itemId: 'stasis_plate', x: x + ((cx - x) / length) * 3, z: z + ((cz - z) / length) * 3 });
  assert.equal(answer.event, 'commandDone', answer.reason);
  assert.equal(local(sim).sheet.items.stasis_plate, undefined);
  assert.equal(saveOf(sim).members[0].sheet.items.stasis_plate, 1);
});

/** A crate thrown to somebody in trouble, with the room cleared and the crate not picked up. `falling` leaves it in the air. */
function withDropLeft({ falling = false } = {}) {
  const sim = worldSim();
  const me = local(sim);
  enterRoom(sim, 1);
  change(sim, { sponsors: [{ id: 'unit_7', favor: 0, deliveries: 0 }], items: { throwing_knife: 1 } });
  me.audience.viewers = 5000;
  me.body.hp = me.body.maxHp * 0.25;
  sim.game.step();
  const [drop] = sim.sponsors.drops;
  assert.deepEqual(drop.entry, { kind: 'item', itemId: 'throwing_knife', count: 3 });
  const { x, z, width, depth } = sim.floor.dungeon.rooms[1];
  const far = [[x + 1, z + 1], [x + width - 1, z + depth - 1]]
    .find(([atX, atZ]) => Math.hypot(atX - drop.x, atZ - drop.z) > 3);
  me.body.setPosition(...far, 0);
  killMonsters(sim, 1);
  sim.game.step();
  if (!falling) stepFor(sim, 2);
  assert.equal(sim.rooms.byId(1).state, 'cleared');
  assert.equal(sim.sponsors.drops.length, 1);
  assert.equal(drop.left > 0, falling);
  return sim;
}

for (const falling of [false, true]) {
  test(`a live drop ${falling ? 'still falling' : 'left lying'} is in the pack that is saved, and only there`, () => {
    const sim = withDropLeft({ falling });
    const { sheet } = local(sim);
    const [{ sheet: saved }] = saveOf(sim).members;
    assert.deepEqual([saved.items.throwing_knife, saved.locker.throwing_knife], [3, 1]);
    assert.deepEqual(saved.belt, sheet.belt);
    assert.equal(local(sim).sheet, sheet);
    assert.equal(sheet.items.throwing_knife, 1);
    const again = reloaded(sim);
    const thrown = [];
    again.game.events.on('liveDrop', (drop) => thrown.push(drop));
    stepFor(again, 2);
    assert.deepEqual([thrown, again.sponsors.drops], [[], []]);
    assert.deepEqual([local(again).sheet.items.throwing_knife, local(again).sheet.locker.throwing_knife], [3, 1]);
    assert.deepEqual(saveOf(again).members, saveOf(sim).members);
  });
}

test('a live drop left on a finished floor is left there', () => {
  const sim = withDropLeft();
  finishFloor(sim);
  assert.equal(sim.sponsors.drops.length, 1);
  const [{ sheet }] = saveOf(sim).members;
  assert.deepEqual([sheet.items.throwing_knife, sheet.locker.throwing_knife], [1, undefined]);
});

test('what was done is counted on', () => {
  const world = { ...newWorld('7'), floor: 2, slain: 12, deaths: 1, saves: 6, seconds: 640, beaten: [{ floor: 1, name: 'The Regional Manager' }] };
  const sim = worldSim({ world });
  assert.deepEqual([sim.game.saved, sim.game.saves, sim.game.time], [true, 6, 0]);
  stepFor(sim, 2.5);
  const { slain, deaths, saves, seconds, beaten } = saveOf(sim).world;
  assert.deepEqual([slain, deaths, saves, seconds, beaten], [12, 1, 6, 642, world.beaten]);
});

test('a boss beaten is remembered with its floor, once', () => {
  const sim = worldSim({ world: { ...newWorld('7'), beaten: [{ floor: 1, name: 'Somebody Else' }, { floor: 9, name: 'Another' }] } });
  clearRoom(sim, 1);
  assert.equal(sim.game.beaten[0].name, 'Somebody Else');
  const { exitRoomId } = sim.floor.dungeon;
  const { bossName } = monstersIn(sim, exitRoomId).find(({ boss }) => boss);
  clearRoom(sim, exitRoomId);
  assert.deepEqual(sim.game.beaten, [{ floor: 9, name: 'Another' }, { floor: 1, name: bossName }]);
  const plain = createSim({ seed: '7', floor: LAST });
  finishFloor(plain);
  assert.equal(plain.game.beaten.length, 1);
  press(plain, 'interactPressed');
  plain.game.step();
  assert.deepEqual(plain.game.beaten, []);
});

test('at the results the record stands at the next floor, and after the last it is finished', () => {
  const recordAfter = (floor) => {
    const sim = worldSim({ world: { ...newWorld('7'), floor } });
    finishFloor(sim);
    return saveOf(sim).world;
  };
  const [one, last] = [recordAfter(1), recordAfter(LAST)];
  assert.deepEqual([one.floor, one.rooms, one.gold, one.key], [2, [], [], null]);
  assert.deepEqual([one.safeRooms, one.crates, one.offers, one.items, one.cots, one.finished], [[], [], [], [], [], false]);
  assert.deepEqual([last.floor, last.finished], [LAST, true]);
  assert.equal(last.beaten.length, 1);
});

for (const last of numbers.filter((number) => number < LAST)) {
  test(`a world that was finished when Floor ${last} was the last opens at the floor after it`, () => {
    const sim = worldSim({ world: { ...newWorld('7'), floor: last, finished: true, slain: 9 } });
    assert.equal(sim.game.floorNumber, last + 1);
    assert.equal(sim.game.gameState, 'playing');
    const { floor, finished, slain } = saveOf(sim).world;
    assert.deepEqual([floor, finished, slain], [last + 1, false, 9]);
  });
}

test('a world finished on the last floor there is does not open', () => {
  assert.throws(() => worldSim({ world: { ...newWorld('7'), floor: LAST, finished: true } }), TypeError);
});

test('a world on a floor that is not there is refused', () => {
  assert.throws(() => worldSim({ world: { ...newWorld('7'), floor: 40 } }), { name: 'TypeError', message: /No such floor/ });
});

test('interact on the last card of a saved world does not start the run over', () => {
  const sim = worldSim({ world: { ...newWorld('7'), floor: LAST } });
  finishFloor(sim);
  press(sim, 'interactPressed');
  sim.game.step();
  assert.equal(sim.game.gameState, 'results');
  assert.equal(sim.game.floorNumber, LAST);
});

test('interact on any other card goes down, to a floor nothing was done on', () => {
  const sim = worldSim();
  clearRoom(sim, 1);
  const again = reloaded(sim);
  finishFloor(again);
  press(again, 'interactPressed');
  again.game.step();
  assert.equal(again.game.floorNumber, 2);
  assert.deepEqual(saveOf(again).world.rooms, []);
});

// ---- Bars, races and classes ----------------------------------------------------

const barsOf = (sim) => {
  const { loadout, spare, bar } = local(sim).sheet;
  return { loadout, spare, bar };
};
function swap(sim) {
  press(sim, 'swapPressed');
  sim.game.step();
}

test('both bars come back, and which of them is at hand', () => {
  const first = ['stapler', null, 'walk_it_off', null];
  const second = [null, 'hot_coffee', 'stapler', null];
  const sim = worldSim();
  change(sim, { skills: { stapler: 3, walk_it_off: 0, hot_coffee: 1 }, loadout: first, spare: second });
  swap(sim);
  assert.deepEqual(barsOf(sim), { loadout: second, spare: first, bar: 1 });
  const again = reloaded(sim);
  assert.deepEqual(local(again).sheet, local(sim).sheet);
  assert.deepEqual(local(again).derived, local(sim).derived);
  swap(again);
  assert.deepEqual(barsOf(again), { loadout: first, spare: second, bar: 0 });
  assert.deepEqual(barsOf(reloaded(again)), barsOf(again));
});

test('a sheet from before the second bar has an empty one', () => {
  const raw = JSON.parse(readFileSync(new URL('./saves/v1.json', import.meta.url)));
  assert.equal('spare' in raw.sheet || 'bar' in raw.sheet, false);
  const sheet = readSheet(raw.sheet, raw.sheet.race);
  const sim = worldSim({ world: readSave(raw.world), members: [{ ...MEMBERS[2], sheet }] });
  const bars = { loadout: raw.sheet.loadout, spare: [null, null, null, null], bar: 0 };
  assert.deepEqual(barsOf(sim), bars);
  swap(sim);
  assert.deepEqual(barsOf(sim), bars);
});

test('a contestant of every race comes back as it was', () => {
  for (const { id: race, perk } of Object.values(RACES)) {
    const sim = worldSim({ members: [{ ...MEMBERS[0], race, sheet: newSheet(race) }] });
    stepFor(sim, 0.5);
    const again = reloaded(sim);
    const [me, before] = [local(again), local(sim)];
    assert.equal(me.sheet.race, race);
    assert.deepEqual(me.sheet, before.sheet, race);
    assert.deepEqual(me.derived, before.derived, race);
    for (const field of ['weak', 'resist', 'immune']) {
      assert.ok(perk[field].every((type) => me.body[field].includes(type)), `${race} ${field}`);
    }
    for (const field of ['maxHp', 'mods', 'rollMult', 'staminaMult', 'steady', 'haunts']) {
      assert.deepEqual(me.body[field], before.body[field], `${race} ${field}`);
    }
    assert.equal(me.body.hp, me.body.maxHp);
  }
});

const FAIR = Object.values(FLOORS).find(({ fair }) => fair).number;

test(`a class can still be signed for after coming back to Floor ${FAIR}`, () => {
  const sim = worldSim({ world: { ...newWorld('7'), floor: FAIR } });
  clearRoom(sim, ordinaryRooms(sim)[0].id);
  const offers = classOffer(local(sim).sheet);
  const again = reloaded(sim);
  assert.equal(local(again).sheet.cls, null);
  assert.deepEqual(classOffer(local(again).sheet), offers);
  standAtStation(again, 'careers');
  const { cls } = offers.find(({ slot }) => slot === 'race') ?? offers[0];
  const answer = send(again, { type: 'signClass', cls });
  assert.equal(answer.event, 'commandDone', answer.reason);
  const signed = reloaded(again);
  assert.equal(local(signed).sheet.cls, cls);
  assert.deepEqual(barsOf(signed), barsOf(again));
});

// ---- Segments ------------------------------------------------------------------

const signOf = (sim) => sim.floor.interactables.sign;
const nextRoom = (sim) => ordinaryRooms(sim).find(({ id }) => sim.rooms.byId(id).state === 'unseen').id;
/** The world of a save with its segment changed. */
const withSegment = (sim, change) => {
  const { world } = saveOf(sim);
  return worldSim({ world: { ...world, ...change(world) } });
};

test('a sign that is up is still up, and one that was used does not come back', () => {
  for (const id of SEGMENT_IDS) {
    const sim = worldAtSign(id);
    const again = reloaded(sim);
    assert.ok(signOf(again), id);
    assert.deepEqual(signOf(again), signOf(sim));
    assert.deepEqual(saveOf(again), saveOf(sim));
    assert.deepEqual(again.segments.snapshot(), sim.segments.snapshot());
    pressTogether(sim);
    if (!SEGMENTS[id].deal) sim.rooms.backOut(sim.game.segment.roomId, sim.game.contestants);
    settle(sim);
    assert.equal(sim.game.segment, null, id);
    const used = reloaded(sim);
    assert.equal(signOf(used), null, id);
    clearRoom(used, nextRoom(used));
    assert.equal(signOf(used), null, id);
  }
});

test('a sign that nobody has used asks everybody again', () => {
  const sim = worldAtSign('hold', { members: MEMBERS.slice(0, 2) });
  press(sim, 'interactPressed');
  settle(sim);
  assert.deepEqual(signOf(sim).agreed, ['c1']);
  assert.deepEqual(signOf(reloaded(sim)), { ...signOf(sim), agreed: [] });
});

test('the next sign goes up after as many rooms as without a break', () => {
  const roomOfTheSign = (seed, onClear) => {
    let sim = worldSim({ world: { ...newWorld(seed), floor: 2 } });
    for (const { id } of ordinaryRooms(sim)) {
      clearRoom(sim, id);
      sim = onClear(sim);
      if (signOf(sim)) return signOf(sim).roomId;
    }
    return null;
  };
  const found = ['7', '8', '9', '10'].map((seed) => {
    const unbroken = roomOfTheSign(seed, (sim) => sim);
    assert.notEqual(unbroken, null);
    assert.equal(roomOfTheSign(seed, reloaded), unbroken);
    return unbroken;
  });
  assert.ok(new Set(found).size > 1);
});

test('who signed Mutual Liability is still bound by it, and may not sign twice', () => {
  const sim = worldAtSign('liability', { members: MEMBERS.slice(0, 2) });
  press(sim, 'interactPressed');
  settle(sim);
  const again = reloaded(sim);
  assert.deepEqual(again.segments.signed, ['c1']);
  assert.deepEqual(signOf(again).closedTo, ['c1']);
  const [ana, dov] = again.game.contestants;
  const taken = ({ body }) => {
    Object.assign(body, { hurtInvuln: 0, hp: body.maxHp });
    const { damage } = again.combat.hurt(body, { amount: 20, type: 'blunt', x: body.x + 1, z: body.z, flat: true });
    return damage;
  };
  assert.ok(taken(ana) > taken(dov));
});

test('Riders still come for unclaimed property, once', () => {
  const sim = worldAtSign('property');
  pressTogether(sim);
  assert.equal(sim.segments.lien, 'next');
  const again = reloaded(sim);
  const ridden = (roomId) => monstersIn(again, roomId).filter(({ rider }) => rider).length;
  const roomId = nextRoom(again);
  const before = ridden(roomId);
  enterRoom(again, roomId);
  assert.ok(ridden(roomId) > before);
  killMonsters(again, roomId);
  stepFor(again, 2);
  killMonsters(again, roomId); // Some get up again.
  stepFor(again, 1);
  assert.equal(again.rooms.byId(roomId).state, 'cleared');
  assert.equal(reloaded(again).segments.lien, null);
});

test('a sign whose spot has furniture on it now stands clear in its room', () => {
  const sim = worldAtSign('hold');
  const { roomId, x, z } = signOf(sim);
  const at = inFurniture(sim, roomId);
  const again = withSegment(sim, ({ segment }) => ({ segment: { ...segment, sign: { ...segment.sign, ...at } } }));
  assert.deepEqual([signOf(again).roomId, signOf(again).x, signOf(again).z], [roomId, x, z]);
});

test('a sign whose room has gone goes up in another that is cleared, or not at all', () => {
  const sim = worldAtSign('hold');
  const moved = withSegment(sim, ({ segment }) => ({ segment: { ...segment, sign: { ...segment.sign, room: 'No Such Room' } } }));
  const { roomId, x, z } = signOf(moved);
  assert.equal(moved.rooms.byId(roomId).state, 'cleared');
  assert.equal(moved.rooms.roomAt({ x, z }).id, roomId);
  const none = withSegment(sim, () => ({ rooms: [] }));
  assert.equal(signOf(none), null);
  assert.equal(none.segments.offered, true);
});

test('in a room cleared before the break, a partner is brought in and the way out works', () => {
  const sim = reloaded(worldAtSign('hold', { members: MEMBERS.slice(0, 2) }));
  const { roomId, x, z } = signOf(sim);
  const [ana, dov] = sim.game.contestants;
  for (const { body } of [ana, dov]) body.setPosition(x, z, 0);
  pressTogether(sim);
  assert.equal(sim.game.segment.id, 'hold');
  const { cx, cz } = sim.floor.dungeon.rooms[sim.floor.dungeon.startRoomId];
  dov.body.setPosition(cx, cz, 0);
  stepFor(sim, 6);
  assert.equal(sim.rooms.roomAt(dov.body)?.id, roomId);
  sim.rooms.backOut(roomId, sim.game.contestants);
  settle(sim);
  assert.equal(sim.game.segment, null);
  assert.notEqual(sim.rooms.roomAt(ana.body)?.id, roomId);
});

test('a wager quit half way gives the stake back', () => {
  const sim = worldAtSign('wager');
  change(sim, { gold: 200 });
  let filed = null;
  sim.game.events.on('checkpoint', () => { filed = JSON.parse(JSON.stringify(saveOf(sim))); });
  stepFor(sim, 5.1);
  pressTogether(sim);
  stepFor(sim, 6);
  assert.equal(local(sim).sheet.gold, 200 - SEGMENT_TUNING.wager.stake[2]);
  assert.equal(sim.closingSave(), null);
  const again = worldSim({ world: readSave(filed.world), members: [{ ...MEMBERS[0], sheet: readSheet(filed.members[0].sheet, 'human') }] });
  assert.equal(local(again).sheet.gold, 200);
  assert.equal(signOf(again)?.segment, 'wager');
  assert.equal(again.game.segment, null);
});

test('the next floor starts with no segment, also from the save made at the results', () => {
  const sim = worldAtSign('liability');
  pressTogether(sim);
  assert.deepEqual(saveOf(sim).world.segment, { offered: true, lien: false, signed: [1], sign: null });
  finishFloor(sim);
  assert.equal(saveOf(sim).world.segment, null);
  const again = reloaded(sim);
  press(sim, 'interactPressed');
  sim.game.step();
  assert.equal(sim.game.floorNumber, 3);
  for (const each of [sim, again]) {
    assert.deepEqual(each.segments.snapshot(), { cleared: 0, offered: false, signed: [], lien: null });
    assert.equal(saveOf(each).world.segment, null);
  }
});

test('Format Changes are dealt once', () => {
  const sim = worldSim();
  const dealt = local(sim).sheet.formats;
  assert.deepEqual(dealt, dealFormats(sim.game.runSeed, 'c1'));
  const [other] = Object.keys(FORMATS).filter((id) => !dealt.includes(id));
  const formats = dealt.map((id) => id && other); // As they would be from an older deck.
  change(sim, { formats });
  assert.deepEqual(local(reloaded(sim)).sheet.formats, formats);
});

test('a sheet of version 1 is dealt its Format Changes, by the number of its member', () => {
  const raw = JSON.parse(readFileSync(new URL('./saves/v1.json', import.meta.url)));
  const sheet = readSheet(raw.sheet, raw.sheet.race);
  assert.equal('formats' in sheet, false);
  const sim = worldSim({ world: readSave(raw.world), members: [{ ...MEMBERS[2], sheet }] });
  const { formats } = local(sim).sheet;
  assert.equal(formats.length, MILESTONES.length);
  assert.deepEqual(formats, dealFormats(sim.game.runSeed, 'c3'));
  assert.deepEqual(local(reloaded(sim)).sheet.formats, formats);
  assert.equal(signOf(sim).segment, 'liability');
});

test('the generators do not repeat the rolls of the first room', () => {
  const later = worldSim({ world: { ...newWorld('7'), saves: 4 } });
  for (const rngOf of [({ loot }) => loot.rng, ({ pickups }) => pickups.rng, ({ combat }) => combat.rng]) {
    assert.notEqual(rngOf(later).state, rngOf(worldSim({})).state);
    assert.equal(rngOf(worldSim({})).state, rngOf(createSim({ seed: '7', floor: 1 })).state);
  }
});

test('names are unique on a floor and no room has two crates', () => {
  for (const floor of numbers) {
    const { dungeon, interactables } = worldSim({ world: { ...newWorld('7'), floor } }).floor;
    const names = dungeon.rooms.map(({ name }) => name);
    const crateRooms = interactables.chests.map(({ roomId }) => roomId);
    assert.equal(new Set(names).size, names.length);
    assert.equal(new Set(crateRooms).size, crateRooms.length);
  }
});
