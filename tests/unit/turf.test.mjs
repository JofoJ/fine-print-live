// The turf war of Floor 7: who holds each block, what taking one opens, the raids on it, and what is left of it for the boss.

import test from 'node:test';
import assert from 'node:assert/strict';
import { GANGS, TURF_TUNING } from '../../src/game/content/live/gangs.js';
import { HARDSHIP, isFirstEased } from '../../src/game/hardship.js';
import { objectiveFacts, objectiveOf } from '../../src/game/objective.js';
import { ridersOf } from '../../src/game/riders.js';
import { segmentsOf } from '../../src/game/segments.js';
import { shopStock } from '../../src/game/shop.js';
import { createSim } from '../../src/game/sim.js';
import { hashSim } from '../../src/game/stateHash.js';
import { adviceOn } from '../../src/game/turf.js';
import { FLOORS } from '../../src/world/floors/index.js';
import { clearRoom, enterRoom, joinAt, killMonsters, local, monstersIn, settle, stepFor } from './helpers.mjs';

const { needed, raids, first, answer } = TURF_TUNING;
const STRIP = 'The Strip';
const LEADERS = ['Chop Row', 'The Arcade', 'Karaoke Alley'];
const OUTPOSTS = ['The Underpass', 'The Wash', 'The Antenna Farm'];

function blocks(options = {}) {
  const sim = createSim({ seed: 'turf', floor: 7, contestant: { name: 'Bot', race: 'human', look: { body: 0, color: 0 }, level: 40 }, ...options });
  const heard = [];
  for (const name of ['blockTaken', 'gangBroken', 'towerUnsealed', 'raidCalled', 'raidWon', 'blockLost', 'guardLeft', 'gearGained', 'parcelGranted', 'warOver']) {
    sim.game.events.on(name, (event) => heard.push({ name, ...event }));
  }
  const idOf = (name) => sim.floor.dungeon.rooms.find((room) => room.name === name).id;
  const blockOf = (name) => sim.game.turf.blocks.find(({ roomId }) => roomId === idOf(name));
  const count = (name) => heard.filter((event) => event.name === name).length;
  const inStreet = () => {
    const { cx, cz } = sim.floor.dungeon.rooms[idOf(STRIP)];
    local(sim).body.setPosition(cx, cz, 0);
    local(sim).body.hp = local(sim).body.maxHp;
  };
  const take = (...names) => {
    for (const name of names) {
      const { body } = local(sim);
      body.hp = body.maxHp;
      clearRoom(sim, idOf(name), streetDoor(sim, idOf(name)));
      settle(sim);
    }
    inStreet();
    settle(sim);
  };
  /** Let the clock run out, and give a raid two seconds to be called. The time itself has a test of its own. */
  const awaitRaid = () => {
    const { turf } = sim.game;
    turf.clock = Math.min(turf.clock, 0.05);
    for (let i = 0; i < 120 && !turf.raid; i += 1) sim.game.step();
    return turf.raid;
  };
  /** Let the raid's notice run out with nobody there. */
  const ignoreRaid = () => {
    sim.game.turf.raid.left = 0.05;
    stepFor(sim, 0.2);
  };
  return { sim, heard, idOf, blockOf, count, take, awaitRaid, ignoreRaid, inStreet };
}

const streetDoor = (sim, roomId) => {
  const { cx } = sim.floor.dungeon.rooms.find(({ name }) => name === STRIP);
  return sim.floor.interactables.doors.filter((door) => door.roomId === roomId)
    .reduce((a, b) => (Math.abs(a.x - cx) <= Math.abs(b.x - cx) ? a : b));
};
const exitDoor = ({ floor }) => floor.interactables.doors.find(({ roomId }) => roomId === floor.dungeon.exitRoomId);
const kindsIn = (sim, roomId) => monstersIn(sim, roomId).map(({ kind }) => kind).sort();

test('three gangs hold two blocks each, one with its leader and one with a lieutenant', () => {
  const { sim, blockOf } = blocks();
  const { turf } = sim.game;
  assert.equal(turf.blocks.length, 6);
  for (const id of Object.keys(GANGS)) {
    const held = turf.blocks.filter(({ gang, holder }) => gang === id && holder === 'gang');
    assert.deepEqual(held.map(({ home }) => home).sort(), [false, true], id);
    assert.deepEqual(turf.gangs[id], { broken: false, raids });
  }
  for (const name of LEADERS) assert.equal(blockOf(name).home, true, name);
  for (const name of OUTPOSTS) assert.equal(blockOf(name).home, false, name);
  assert.equal(turf.unsealed, false);
});

test('a floor without gangs has no turf', () => {
  assert.equal(createSim({ seed: 'turf', floor: 6 }).game.turf, null);
  assert.equal(createSim({ seed: 'turf' }).game.turf, null);
});

test('the street is open from the start: nobody lives there, and no door is in the way', () => {
  const { sim, idOf } = blocks();
  const street = sim.floor.dungeon.rooms[idOf(STRIP)];
  assert.deepEqual([street.kind, street.monsters], ['street', []]);
  assert.equal(sim.rooms.byId(street.id).state, 'safe');
  assert.equal(sim.rooms.byId(street.id).seen, true);
  assert.ok(sim.floor.interactables.doors.every(({ roomId }) => roomId !== street.id));
  assert.ok(sim.floor.navGrid.findPath(sim.floor.layout.start, { x: street.cx, z: street.cz }).reached);
  assert.ok(Math.min(street.width, street.depth) >= 10, 'it is wide');
});

test('beating who holds a block takes it, and opens its stall and its back alley', () => {
  const { sim, idOf, blockOf, count, take } = blocks();
  const roomId = idOf('The Underpass');
  const stall = sim.floor.interactables.stations.find((station) => station.roomId === roomId);
  const alley = sim.floor.interactables.doors.find((door) => door.roomId === roomId && door !== streetDoor(sim, roomId));
  assert.deepEqual([stall.station, stall.closed], ['shop', true]);
  assert.ok(alley.collider);
  take('The Underpass');
  assert.equal(blockOf('The Underpass').holder, 'contestants');
  assert.equal(count('blockTaken'), 1);
  assert.equal(stall.closed, false);
  assert.equal(alley.collider, null);
});

test('the map is whole without its alleys: every block has a door of its own on the street', () => {
  const { sim, idOf } = blocks();
  const street = sim.floor.dungeon.rooms[idOf(STRIP)];
  for (const { roomId } of sim.game.turf.blocks) {
    const door = streetDoor(sim, roomId);
    assert.ok(sim.floor.dungeon.corridors[door.corridorId].rooms.includes(street.id), sim.floor.dungeon.rooms[roomId].name);
  }
});

test('beating a leader breaks the gang, and it never raids; its other block is still its own', () => {
  const { sim, blockOf, count, take, awaitRaid } = blocks();
  take('Chop Row');
  assert.equal(sim.game.turf.gangs.warranties.broken, true);
  assert.equal(count('gangBroken'), 1);
  assert.equal(blockOf('The Underpass').holder, 'gang');
  take('Karaoke Alley', 'The Arcade');
  assert.equal(awaitRaid(), null, 'nobody is left to raid');
});

for (const [order, names] of [['leaders first', [...LEADERS, 'The Wash']], ['lieutenants first', [...OUTPOSTS, 'Chop Row']]]) {
  test(`${needed} blocks at once unseal the tower for good, ${order}`, () => {
    const { sim, count, take } = blocks();
    take(...names.slice(0, needed - 1));
    assert.equal(exitDoor(sim).locked, true);
    assert.equal(sim.game.turf.unsealed, false);
    if (sim.game.turf.raid) sim.game.turf.raid.left = 1e6;
    take(names[needed - 1]);
    const held = sim.game.turf.blocks.filter(({ holder }) => holder === 'contestants').length;
    assert.equal(held, needed);
    assert.deepEqual([sim.game.turf.unsealed, exitDoor(sim).locked, count('towerUnsealed')], [true, false, 1]);
    assert.ok(exitDoor(sim).collider, 'unsealed, and still shut');
  });
}

test('the key of another floor does not open the tower', () => {
  const { sim, inStreet } = blocks();
  inStreet();
  const door = exitDoor(sim);
  const refused = [];
  sim.game.events.on('doorLocked', (event) => refused.push(event));
  local(sim).body.setPosition(door.x, door.z + 1, Math.PI);
  local(sim).intent.interactPressed = true;
  sim.game.step();
  assert.equal(refused.length, 1);
  assert.ok(door.collider);
});

test('a gang left standing raids a held block, and says so; it is on hold until somebody walks in', () => {
  const { sim, idOf, blockOf, count, take, awaitRaid } = blocks();
  take('The Underpass');
  assert.ok(sim.game.turf.clock > first - 2 && sim.game.turf.clock <= first, 'not at once');
  const before = sim.game.turf.clock;
  stepFor(sim, 2);
  assert.ok(Math.abs(before - sim.game.turf.clock - 2) < 0.05, 'the clock runs in seconds');
  const raid = awaitRaid();
  assert.ok(raid.left > answer - 1, 'with all the notice there is');
  assert.equal(raid.roomId, idOf('The Underpass'));
  assert.equal(count('raidCalled'), 1);
  assert.equal(sim.rooms.byId(raid.roomId).state, 'hold');
  assert.deepEqual(kindsIn(sim, raid.roomId), [...GANGS[raid.gang].raid].sort());
  assert.ok(monstersIn(sim, raid.roomId).every(({ held }) => held));
  assert.equal(blockOf('The Underpass').holder, 'contestants', 'it is disputed, not lost');
  assert.equal(sim.floor.interactables.stations.find((station) => station.roomId === raid.roomId).closed, true);
  assert.equal(sim.game.turf.gangs[raid.gang].raids, raids - 1);
});

test('a raid that is beaten leaves the block held, and gives no second leader\'s prize', () => {
  const { sim, blockOf, heard, count, take, awaitRaid } = blocks();
  take('The Underpass');
  const given = heard.filter(({ name }) => name === 'gearGained' || name === 'parcelGranted').length;
  const { roomId } = awaitRaid();
  clearRoom(sim, roomId, streetDoor(sim, roomId));
  assert.equal(count('raidWon'), 1);
  assert.equal(count('blockTaken'), 1);
  assert.equal(sim.game.turf.raid, null);
  assert.equal(blockOf('The Underpass').holder, 'contestants');
  assert.equal(heard.filter(({ name }) => name === 'gearGained' || name === 'parcelGranted').length, given);
});

test('a raid nobody answers gives the block back, with a crew and without whoever was beaten there', () => {
  const { sim, idOf, blockOf, count, take, awaitRaid, ignoreRaid } = blocks();
  take('The Underpass');
  const { gang } = awaitRaid();
  ignoreRaid();
  const roomId = idOf('The Underpass');
  assert.equal(count('blockLost'), 1);
  assert.deepEqual([blockOf('The Underpass').holder, blockOf('The Underpass').gang], ['gang', gang]);
  assert.equal(sim.rooms.byId(roomId).state, 'unseen');
  assert.deepEqual(kindsIn(sim, roomId), [...GANGS[gang].holdouts].sort());
  assert.ok(sim.floor.interactables.doors.filter((door) => door.roomId === roomId).every(({ collider }) => collider));
  take('The Underpass');
  assert.equal(blockOf('The Underpass').holder, 'contestants', 'and it can be taken again');
  assert.equal(count('blockTaken'), 2);
});

test('the tower stays unsealed when a block is lost', () => {
  const { sim, take, awaitRaid, ignoreRaid } = blocks();
  take(...OUTPOSTS, 'Chop Row');
  assert.equal(sim.game.turf.unsealed, true);
  awaitRaid();
  ignoreRaid();
  assert.ok(sim.game.turf.blocks.filter(({ holder }) => holder === 'contestants').length < needed);
  assert.deepEqual([sim.game.turf.unsealed, exitDoor(sim).locked], [true, false]);
});

test('no time runs out, and no raid is called, while anybody is in a fight', () => {
  const { sim, idOf, take, awaitRaid } = blocks();
  take('The Underpass');
  const raid = awaitRaid();
  enterRoom(sim, idOf('The Wash'), streetDoor(sim, idOf('The Wash')));
  const { left } = sim.game.turf.raid;
  const { body } = local(sim);
  sim.onBeforeStep(() => { body.hp = body.maxHp; });
  stepFor(sim, 5);
  assert.equal(sim.rooms.byId(idOf('The Wash')).state, 'live');
  assert.equal(sim.game.turf.raid.left, left);
  assert.equal(sim.game.turf.raid.roomId, raid.roomId);
});

test('a raid is never called on a block somebody is standing in, nor on one that is not held', () => {
  const { sim, idOf, take, awaitRaid } = blocks();
  take('The Underpass');
  const { cx, cz } = sim.floor.dungeon.rooms[idOf('The Underpass')];
  local(sim).body.setPosition(cx, cz + 1, 0);
  assert.equal(awaitRaid(), null);
  const { length } = sim.game.turf.blocks.filter(({ holder }) => holder === 'gang');
  assert.equal(length, 5);
});

test('every raid can be answered in time, from anywhere, at a walk, twice over', () => {
  const { sim, take } = blocks();
  take(...LEADERS, ...OUTPOSTS);
  sim.floor.interactables.openAllDoors();
  const { rooms } = sim.floor.dungeon;
  const { speed } = local(sim).body.constructor;
  const walk = Number.isFinite(speed) ? speed : 3.8;
  for (const from of rooms) {
    for (const { roomId } of sim.game.turf.blocks) {
      const to = streetDoor(sim, roomId);
      const start = from.kind === 'sealed' ? sim.floor.layout.plans.get(from.id).spawnSlots[0] : { x: from.cx, z: from.cz };
      const { points } = sim.floor.navGrid.findPath(start, { x: to.x, z: to.z });
      const length = points.reduce((sum, point, i) => sum + (i ? Math.hypot(point.x - points[i - 1].x, point.z - points[i - 1].z) : 0), 0);
      assert.ok(length > 0 || from.id === roomId, `${from.name} to ${rooms[roomId].name}`);
      assert.ok(length / walk < answer / 2, `${from.name} to ${rooms[roomId].name}: ${length.toFixed(0)} m`);
    }
  }
});

test('a gang raids so many times and no more', () => {
  const { sim, count, take } = blocks();
  take(...OUTPOSTS);
  for (let i = 0; i < 60 * 60 * 24 && Object.values(sim.game.turf.gangs).some(({ raids: left }) => left > 0); i += 1) {
    if (sim.game.turf.raid) { sim.game.turf.raid.left = 0; }
    if (!sim.game.turf.raid && sim.game.turf.blocks.every(({ holder }) => holder === 'gang')) take('The Wash');
    sim.game.turf.clock = Math.min(sim.game.turf.clock, 0.1);
    sim.game.step();
  }
  assert.equal(count('raidCalled'), raids * Object.keys(GANGS).length);
});

test('losing a fight against a raid loses the block, and backing out of one does not', () => {
  const { sim, blockOf, count, take, awaitRaid } = blocks();
  take('The Underpass');
  const { roomId } = awaitRaid();
  enterRoom(sim, roomId, streetDoor(sim, roomId));
  sim.rooms.backOut(roomId, sim.game.contestants);
  sim.game.step();
  assert.deepEqual([sim.rooms.byId(roomId).state, blockOf('The Underpass').holder], ['hold', 'contestants']);
  enterRoom(sim, roomId, streetDoor(sim, roomId));
  const { body } = local(sim);
  sim.combat.hurt(body, { amount: 1e7, type: 'blunt', x: 0, z: 0, bypassGuard: true, dot: true });
  stepFor(sim, 6);
  assert.equal(body.dead, false, 'up again by the cot');
  assert.equal(count('blockLost'), 1);
  assert.equal(blockOf('The Underpass').holder, 'gang');
  assert.equal(sim.game.turf.raid, null);
});

test('no door shuts on somebody: a block is not given back while they stand in its doorway', () => {
  const { sim, blockOf, take, awaitRaid } = blocks();
  take('The Underpass');
  const { roomId } = awaitRaid();
  const door = streetDoor(sim, roomId);
  local(sim).body.setPosition(door.x + 0.4, door.z, 0);
  sim.game.turf.raid.left = 0.01;
  stepFor(sim, 1);
  assert.equal(blockOf('The Underpass').holder, 'contestants');
  local(sim).body.setPosition(door.x + 5, door.z, 0);
  sim.game.step();
  assert.equal(blockOf('The Underpass').holder, 'gang');
});

test('each gang still in business sends the Kingpin one more, and he fights alone when none is', () => {
  const { sim, take } = blocks();
  const { exitRoomId } = sim.floor.dungeon;
  const all = Object.values(GANGS).map(({ bodyguard }) => bodyguard);
  assert.deepEqual(kindsIn(sim, exitRoomId), ['kingpin', ...all].sort());
  take('Chop Row');
  assert.deepEqual(kindsIn(sim, exitRoomId), ['kingpin', GANGS.change.bodyguard, GANGS.choir.bodyguard].sort());
  take('The Arcade', 'Karaoke Alley');
  assert.deepEqual(kindsIn(sim, exitRoomId), ['kingpin']);
});

test('beating the Kingpin ends the war, and the stairs open', () => {
  const { sim, count, take, awaitRaid } = blocks();
  take(...OUTPOSTS, 'Chop Row');
  clearRoom(sim, sim.floor.dungeon.exitRoomId);
  assert.equal(count('warOver'), 1);
  local(sim).body.setPosition(sim.floor.layout.start.x, sim.floor.layout.start.z, 0);
  stepFor(sim, 0.5);
  assert.equal(sim.floor.interactables.stairs.ready, true);
  assert.equal(awaitRaid(), null);
});

/** Have a certain gang be the one that raids next, as a seed might. */
const onlyRaiders = (sim, gang) => {
  for (const [id, entry] of Object.entries(sim.game.turf.gangs)) if (id !== gang) entry.raids = 0;
};
/** What a block nobody disputes is like. */
const isQuiet = (sim, roomId) => {
  const stall = sim.floor.interactables.stations.find((station) => station.roomId === roomId);
  return sim.rooms.byId(roomId).state === 'cleared' && monstersIn(sim, roomId).length === 0 && !stall.closed
    && sim.floor.interactables.doors.every((door) => door.roomId !== roomId || (!door.collider && !sim.rooms.curtains.has(door.id)));
};

test('there is one raid at a time, and the next is called only when it is over', () => {
  const { sim, count, take, awaitRaid } = blocks();
  take(...OUTPOSTS);
  const raid = awaitRaid();
  sim.game.turf.clock = 0;
  stepFor(sim, 1);
  assert.equal(count('raidCalled'), 1);
  assert.equal(sim.game.turf.raid, raid);
});

test('breaking a gang calls off the raid it is on, and the block is held as before', () => {
  const { sim, heard, blockOf, count, take, awaitRaid } = blocks();
  take('The Underpass');
  onlyRaiders(sim, 'warranties');
  const { roomId } = awaitRaid();
  assert.equal(isQuiet(sim, roomId), false);
  take('Chop Row');
  assert.equal(sim.game.turf.raid, null);
  assert.deepEqual([count('raidWon'), count('blockTaken'), count('blockLost')], [1, 2, 0]);
  assert.equal(heard.find(({ name }) => name === 'raidWon').roomId, roomId);
  assert.equal(blockOf('The Underpass').holder, 'contestants');
  assert.ok(isQuiet(sim, roomId), 'nobody is left in it');
});

test('a raid that is on goes on when another gang is broken, and its block counts as held until it is lost', () => {
  const { sim, idOf, count, take, awaitRaid } = blocks();
  take(...OUTPOSTS);
  onlyRaiders(sim, 'choir');
  const { roomId, gang } = awaitRaid();
  assert.deepEqual([roomId, gang], [idOf('The Antenna Farm'), 'choir']);
  take('Chop Row');
  assert.equal(sim.game.turf.raid.roomId, roomId);
  assert.equal(count('raidWon'), 0);
  assert.equal(sim.game.turf.unsealed, true, 'the fourth');
});

test('beating the Kingpin while a raid is on ends it, and leaves no raiders behind', () => {
  const { sim, blockOf, count, take, awaitRaid } = blocks();
  take(...OUTPOSTS, 'Chop Row');
  const { roomId } = awaitRaid();
  clearRoom(sim, sim.floor.dungeon.exitRoomId);
  assert.deepEqual([sim.game.turf.over, sim.game.turf.raid], [true, null]);
  assert.ok(isQuiet(sim, roomId));
  assert.ok(blockOf('Chop Row').holder === 'contestants' && count('blockTaken') === 4 && count('blockLost') === 0);
});

test('a block is not lost while one of two is standing in it, though nothing goes live round them', () => {
  const { sim, blockOf, take, awaitRaid } = blocks();
  take('The Underpass');
  const { roomId } = awaitRaid();
  const { cx, cz } = sim.floor.dungeon.rooms[roomId];
  const second = joinAt(sim, 'c2', cx, cz);
  sim.game.turf.raid.left = 0;
  sim.turf.update(1 / 60); // As at the end of a step in which the other's fight ended.
  assert.equal(blockOf('The Underpass').holder, 'contestants');
  second.body.setPosition(sim.floor.layout.start.x, sim.floor.layout.start.z, 0);
  sim.turf.update(1 / 60);
  assert.equal(blockOf('The Underpass').holder, 'gang');
});

test('a death somewhere else loses no block, and the raid is still to be answered', () => {
  const { sim, idOf, blockOf, count, take, awaitRaid } = blocks();
  take('The Underpass');
  const raid = awaitRaid();
  enterRoom(sim, idOf('The Wash'), streetDoor(sim, idOf('The Wash')));
  const { left } = raid;
  const { body } = local(sim);
  sim.combat.hurt(body, { amount: 1e7, type: 'blunt', x: 0, z: 0, bypassGuard: true, dot: true });
  stepFor(sim, 6);
  assert.equal(body.dead, false);
  assert.deepEqual([count('blockLost'), blockOf('The Underpass').holder, blockOf('The Wash').holder], [0, 'contestants', 'gang']);
  assert.ok(sim.game.turf.raid.left > left - 6 && sim.game.turf.raid.left > answer / 2);
});

test('the crate of a disputed block is sealed until the raid is beaten', () => {
  const { sim, take, awaitRaid } = blocks();
  take('The Underpass');
  const { roomId } = awaitRaid();
  const crate = sim.floor.interactables.chests.find((chest) => chest.roomId === roomId);
  assert.deepEqual([crate.opened, crate.sealed], [false, true]);
  clearRoom(sim, roomId, streetDoor(sim, roomId));
  assert.equal(crate.sealed, false);
});

test('the war is plain data in the state, and the same from the same seed', () => {
  const play = () => {
    const war = blocks();
    war.take('The Wash', 'The Antenna Farm');
    war.awaitRaid();
    return war.sim;
  };
  const [one, two] = [play(), play()];
  assert.deepEqual(structuredClone(one.game.turf), one.game.turf);
  assert.deepEqual(one.game.turf, two.game.turf);
  assert.equal(hashSim(one), hashSim(two));
  one.game.turf.raid.left -= 1;
  assert.notEqual(hashSim(one), hashSim(two), 'the hash covers it');
});

/** What a save keeps of the war, put on a floor as it is built, by a room's name and with no event. */
function reloaded(record) {
  const war = blocks();
  war.sim.turf.restore(JSON.parse(JSON.stringify(record)));
  return war;
}

test('the war can be saved and put back: who holds what, what is lost, the raids that are left and the tower, with no event', () => {
  const { sim, take, awaitRaid, ignoreRaid, blockOf } = blocks();
  take('Chop Row', 'The Underpass', 'The Wash');
  awaitRaid();
  ignoreRaid();
  const lost = sim.game.turf.blocks.find(({ holdouts }) => holdouts);
  const nameOf = (roomId) => sim.floor.dungeon.rooms[roomId].name;
  const record = sim.turf.record();
  assert.ok(JSON.stringify(record).length < 700, 'it is small');

  const { sim: next, heard, take: takeNext, idOf } = reloaded(record);
  assert.deepEqual(heard, []);
  assert.deepEqual(next.game.turf.blocks, sim.game.turf.blocks);
  assert.deepEqual(next.game.turf.gangs, sim.game.turf.gangs);
  assert.equal(next.game.turf.called, 1);
  assert.deepEqual(next.turf.record(), record);
  for (const { roomId, holder } of next.game.turf.blocks) {
    assert.equal(next.rooms.byId(roomId).state, holder === 'contestants' ? 'cleared' : 'unseen', nameOf(roomId));
    assert.equal(monstersIn(next, roomId).length > 0, holder === 'gang');
    assert.equal(next.floor.interactables.stations.find((station) => station.roomId === roomId).closed, holder === 'gang');
  }
  assert.deepEqual(kindsIn(next, lost.roomId), [...GANGS[lost.gang].holdouts].sort());
  assert.ok(!kindsIn(next, next.floor.dungeon.exitRoomId).includes(GANGS.warranties.bodyguard));
  assert.equal(blockOf(nameOf(lost.roomId)).holder, 'gang');
  takeNext(nameOf(lost.roomId));
  assert.ok(!heard.some(({ name }) => name === 'gearGained' || name === 'parcelGranted'), 'its prize was given before the save');
  assert.ok(idOf(nameOf(lost.roomId)) === lost.roomId);
});

test('a block that is disputed as the world is saved is held when it comes back, and that raid is spent', () => {
  const { sim, take, awaitRaid } = blocks();
  take('The Underpass');
  const { gang } = awaitRaid();
  const { sim: next, blockOf } = reloaded(sim.turf.record());
  assert.equal(blockOf('The Underpass').holder, 'contestants');
  assert.equal(next.game.turf.raid, null);
  assert.equal(next.game.turf.gangs[gang].raids, raids - 1);
  assert.ok(next.game.turf.clock > 0, 'and no raid is waiting at the door');
});

test('a tower that was unsealed is unsealed again, and what no floor has any more is left out', () => {
  const { sim, take } = blocks();
  take(...LEADERS, 'The Wash');
  const record = sim.turf.record();
  record.blocks.push({ room: 'The Old Town', gang: 'choir', holder: 'contestants', holdouts: false });
  record.gangs.nobody = { broken: true, raids: 1 };
  const { sim: next } = reloaded(record);
  assert.deepEqual([next.game.turf.unsealed, exitDoor(next).locked], [true, false]);
  assert.equal(next.game.turf.blocks.length, 6);
  assert.deepEqual(Object.keys(next.game.turf.gangs).sort(), Object.keys(GANGS).sort());
  assert.equal(createSim({ seed: 'turf', floor: 6 }).turf.record(), null);
});

test('a stall sells for less than the shop on the street, and to nobody while it is shut', () => {
  const { sim, idOf, take } = blocks();
  const contestant = local(sim);
  const { items: [itemId] } = shopStock(7, { runSeed: sim.game.runSeed, contestant });
  /** What one costs at the shop of a room, or null if it sells none. */
  const paidAt = (name) => {
    const { x, z } = sim.floor.interactables.stations.find(({ station, roomId }) => station === 'shop' && roomId === idOf(name));
    contestant.body.setPosition(x, z + 0.8, 0);
    contestant.sheet = { ...contestant.sheet, gold: 10_000 };
    contestant.intent.command = { type: 'buy', itemId };
    sim.game.step();
    return contestant.sheet.gold === 10_000 ? null : 10_000 - contestant.sheet.gold;
  };
  assert.equal(paidAt('The Wash'), null);
  take('The Wash');
  const [street, stall] = [paidAt('The Noodle Bar'), paidAt('The Wash')];
  assert.ok(Math.abs(stall - street * (1 - TURF_TUNING.off)) <= 1, `${stall} against ${street}`);
});

test('the bot takes the blocks in the order it is given, a disputed one first, and then goes for the tower', () => {
  const { sim, idOf, take, awaitRaid } = blocks({ ai: true });
  sim.ai.blockOrder = ['The Wash', 'Karaoke Alley'];
  /** What it makes for from the middle of the street. It is off in between, while the test walks its contestant about. */
  const next = () => {
    sim.game.mode = 'attract';
    sim.ai.resetPlan();
    for (let i = 0; i < 3; i += 1) sim.game.step();
    sim.game.mode = 'player';
    return [sim.ai.goalReason, sim.ai.target?.id];
  };
  assert.deepEqual(next(), ['block', idOf('The Wash')]);
  take('The Wash', 'The Underpass');
  assert.deepEqual(next(), ['block', idOf('Karaoke Alley')]);
  const { roomId } = awaitRaid();
  assert.deepEqual(next(), ['raid', roomId]);
  sim.ai.blockOrder = null;
  clearRoom(sim, roomId, streetDoor(sim, roomId));
  take('Chop Row', 'The Arcade');
  sim.game.turf.raid = null;
  for (const chest of sim.floor.interactables.chests) chest.opened = true;
  sim.pickups.clear();
  assert.deepEqual([next()[0], sim.game.turf.unsealed], ['stairs', true]);
});

test('a start at the boss has beaten the leaders and holds enough', () => {
  const sim = createSim({ seed: 'turf', floor: 7, startAt: 'boss' });
  assert.deepEqual([sim.game.turf.unsealed, exitDoor(sim).locked, sim.game.hasKey], [true, false, false]);
  assert.deepEqual(kindsIn(sim, sim.floor.dungeon.exitRoomId), ['kingpin']);
  assert.ok(createSim({ seed: 'turf', floor: 7, startAt: 'keeper' }));
});

test('a block two are fighting for is taken once, for both', () => {
  const { sim, idOf, count } = blocks();
  const roomId = idOf('The Wash');
  enterRoom(sim, roomId, streetDoor(sim, roomId));
  const { body } = local(sim);
  joinAt(sim, 'c2', body.x, body.z);
  killMonsters(sim, roomId);
  settle(sim);
  settle(sim);
  assert.equal(count('blockTaken'), 1);
});

test('its floor follows the sixth', () => {
  assert.equal(FLOORS[7].name, 'The Blocks');
});

test('the war is the show: a floor with gangs has no segment and no riders, whatever the run', () => {
  for (const seed of ['one', 'two', 'three', 'four']) {
    const { rooms } = createSim({ seed, floor: 7 }).floor.dungeon;
    assert.equal(segmentsOf(seed)[7], undefined);
    assert.equal(ridersOf(seed, 7, rooms).size, 0);
  }
});

// ---- The guards of a leader ----------------------------------------------------

/** The blocks that cost each leader a guard: the other one of his gang, and the one next door by the alley. */
const NEAR = {
  'Chop Row': ['The Underpass', 'The Antenna Farm'],
  'The Arcade': ['The Wash', 'The Antenna Farm'],
  'Karaoke Alley': ['The Antenna Farm', 'The Wash'],
};

/** Walk in on a leader, and lose. */
function loseTo(sim, roomId) {
  const { body } = local(sim);
  enterRoom(sim, roomId, streetDoor(sim, roomId));
  sim.combat.hurt(body, { amount: 9e6, type: 'blunt', x: body.x, z: body.z });
  stepFor(sim, 6);
  assert.equal(sim.game.gameState, 'playing');
}

test('a leader has one guard fewer for each block held that is his gang\'s or next door, and is never sent home himself', () => {
  for (const [home, near] of Object.entries(NEAR)) {
    const { sim, idOf, take, heard } = blocks();
    const [leader, ...guards] = sim.floor.dungeon.rooms[idOf(home)].monsters;
    assert.equal(guards.length, near.length, `${home} is left with nobody if both are held`);
    assert.deepEqual(kindsIn(sim, idOf(home)), [leader, ...guards].sort());
    take(near[0]);
    assert.deepEqual(kindsIn(sim, idOf(home)), [leader, guards[0]].sort(), `${home}, with ${near[0]} held`);
    take(near[1]);
    assert.deepEqual(kindsIn(sim, idOf(home)), [leader], `${home}, with both held`);
    assert.deepEqual(heard.filter(({ name, roomId }) => name === 'guardLeft' && roomId === idOf(home)).map(({ left }) => left), [1, 0]);
  }
});

test('the other blocks take nobody from him, and one that is lost gives the guard back', () => {
  const { sim, idOf, take, awaitRaid, ignoreRaid, count } = blocks();
  take('The Wash');
  assert.deepEqual(['Chop Row', 'The Arcade', 'Karaoke Alley'].map((name) => monstersIn(sim, idOf(name)).length), [3, 2, 2]);
  awaitRaid();
  assert.equal(monstersIn(sim, idOf('The Arcade')).length, 2, 'it is held for as long as it is disputed');
  ignoreRaid();
  assert.equal(monstersIn(sim, idOf('The Arcade')).length, 3);
  assert.equal(count('guardLeft'), 2, 'one of the Arcade\'s and one of Karaoke Alley\'s');
});

test('a leader who has won has the guards he had, and fewer once a block is taken from him', () => {
  const { sim, idOf, take } = blocks();
  loseTo(sim, idOf('Chop Row'));
  assert.equal(monstersIn(sim, idOf('Chop Row')).length, 3);
  take('The Underpass');
  assert.equal(monstersIn(sim, idOf('Chop Row')).length, 2);
});

test('whoever has lost twice to a leader is sent to a block that costs him a guard, for as long as there is one', () => {
  const { sim, idOf, take } = blocks({ contestant: { name: 'Bot', race: 'human', look: { body: 0, color: 0 }, level: 40, cls: 'bouncer' } });
  const advice = () => {
    local(sim).sheet = { ...local(sim).sheet, unspent: 0, parcels: [], offers: [] }; // Nothing else to see to.
    return objectiveOf(objectiveFacts(sim));
  };
  for (const losses of [1, 2]) {
    assert.notEqual(advice().id, 'guards');
    loseTo(sim, idOf('Chop Row'));
    assert.equal(sim.game.hardship.falls[idOf('Chop Row')], losses);
  }
  const { id, text, target } = advice();
  assert.equal(id, 'guards');
  assert.match(text, /^Take the (Underpass|Antenna Farm)\. It costs Factory Reset a guard$/);
  assert.ok(text.length <= 60);
  const doors = sim.floor.interactables.doors.filter(({ roomId }) => NEAR['Chop Row'].map(idOf).includes(roomId));
  assert.ok(doors.some(({ x, z }) => x === target.x && z === target.z));
  take('The Underpass');
  assert.match(advice().text, /the Antenna Farm/);
  take('The Antenna Farm');
  assert.notEqual(advice().id, 'guards', 'he has nobody left to lose');
});

test('whoever has lost twice to the Kingpin is sent to a leader whose gang still guards him', () => {
  const { sim, idOf, take } = blocks({ contestant: { name: 'Bot', race: 'human', look: { body: 0, color: 0 }, level: 40, cls: 'bouncer' } });
  const { exitRoomId } = sim.floor.dungeon;
  const goal = () => {
    local(sim).sheet = { ...local(sim).sheet, unspent: 0, parcels: [], offers: [] };
    return objectiveOf(objectiveFacts(sim));
  };
  take(...OUTPOSTS, 'Chop Row');
  assert.deepEqual([goal().id, goal().text], ['enter', 'The tower is unsealed. 2 gangs still guard it']);
  for (let i = 0; i < 2; i += 1) {
    assert.notEqual(goal().id, 'guards');
    loseTo(sim, exitRoomId);
  }
  assert.match(goal().text, /^Take (the Arcade|Karaoke Alley)\. It costs the Kingpin a guard$/);
  take('The Arcade');
  assert.match(goal().text, /Karaoke Alley/);
  take('Karaoke Alley');
  assert.equal(monstersIn(sim, exitRoomId).length, 1);
  assert.notEqual(goal().id, 'guards');
  assert.ok(idOf('The Arcade'));
});

test('the bot takes the same advice, unless it was given an order', () => {
  const { sim, idOf } = blocks({ ai: 'firstTimer' });
  sim.game.mode = 'attract';
  sim.game.hardship.falls[idOf('Chop Row')] = 2;
  const { body } = local(sim);
  const { cx, cz } = sim.floor.dungeon.rooms[idOf(STRIP)];
  body.setPosition(cx + 3, cz + 14, 0); // By Chop Row, which is the nearest.
  const fought = [];
  sim.game.events.on('roomLive', ({ roomId }) => fought.push(roomId));
  for (let i = 0; i < 60 * 40 && fought.length === 0; i += 1) sim.game.step();
  assert.ok(NEAR['Chop Row'].map(idOf).includes(fought[0]), String(fought[0]));
});

// ---- The Hardship Clause, on a floor at war -------------------------------------

test('a fall is counted in a block, to a raid on it too, and on from there once it is lost', () => {
  const { sim, idOf, take, awaitRaid, blockOf } = blocks();
  const { hardship: { falls } } = sim.game;
  const room = idOf('The Wash');
  loseTo(sim, room);
  assert.equal(falls[room], 1);
  take('The Wash');
  assert.equal(falls[room], undefined, 'it is over when the block is taken');
  awaitRaid();
  loseTo(sim, room);
  assert.deepEqual([falls[room], blockOf('The Wash').holder, blockOf('The Wash').holdouts], [1, 'gang', true]);
  loseTo(sim, room);
  loseTo(sim, room);
  assert.equal(falls[room], HARDSHIP.after);
  assert.equal(isFirstEased(sim.game, room), true, 'so the next try is eased');
  take('The Wash');
  assert.equal(falls[room], undefined);
});

test('a raid that nobody came to is nobody\'s fall', () => {
  const { sim, idOf, take, awaitRaid, ignoreRaid, blockOf } = blocks();
  take('The Wash');
  sim.game.hardship.drunk.c1 = 1;
  awaitRaid();
  ignoreRaid();
  assert.equal(blockOf('The Wash').holder, 'gang');
  assert.equal(sim.game.hardship.falls[idOf('The Wash')], undefined);
  assert.deepEqual(sim.game.hardship.drunk, { c1: 1 }, 'and nobody has woken');
});

// ---- What the review of it found --------------------------------------------------

test('a boss who falls before his guards is no trouble to the objective, however long they stand', () => {
  for (const name of [...LEADERS, 'The Penthouse']) {
    const { sim, idOf } = blocks();
    const id = idOf(name);
    if (name === 'The Penthouse') sim.turf.restore({ ...sim.turf.record(), unsealed: true });
    sim.game.hardship.falls[id] = TURF_TUNING.advised;
    assert.ok(objectiveFacts(sim).turf.advice?.blocks.length > 0, `${name}: there is something to take first`);
    const { body } = local(sim);
    sim.onBeforeStep(() => Object.assign(body, { hp: body.maxHp, hurtInvuln: 5 }));
    enterRoom(sim, id);
    assert.equal(objectiveFacts(sim).turf.advice, null, `${name}: not in the middle of the fight`);
    const boss = monstersIn(sim, id).find((monster) => monster.boss);
    sim.combat.hurt(boss, { amount: 99999, type: 'blunt', x: boss.x, z: boss.z, bypassGuard: true });
    for (let second = 0; second < 12; second += 1) {
      stepFor(sim, 1);
      assert.ok(objectiveOf(objectiveFacts(sim)).text, `${name}, ${second} s after`);
    }
    assert.equal(sim.floor.enemies.enemies.has(boss.id), false, 'he is gone');
    assert.equal(sim.rooms.byId(id).state, 'live', 'and a guard is not');
    killMonsters(sim, id);
    stepFor(sim, 1);
    assert.deepEqual([objectiveFacts(sim).turf.advice, adviceOn(sim.game, sim.floor.dungeon.exitRoomId)], [null, null], `${name}: nor once he is beaten`);
  }
});

test('whoever was in the last room is the boss of the floor, whichever leader falls after him', () => {
  const { sim, take } = blocks();
  const beaten = () => sim.game.beaten.filter(({ floor }) => floor === 7).map(({ name }) => name);
  take('Chop Row', ...OUTPOSTS);
  assert.deepEqual(beaten(), ['Factory Reset']);
  take('The Penthouse');
  assert.deepEqual(beaten(), ['The Kingpin']);
  take('Karaoke Alley');
  assert.deepEqual(beaten(), ['The Kingpin']);
});

test('what was lobbed at raiders who are called off goes back to whoever lobbed it', () => {
  for (const [how, last] of [['their leader is beaten', null], ['the boss is beaten', 'The Penthouse']]) {
    const { sim, take, awaitRaid } = blocks({ contestant: { name: 'Bot', race: 'human', look: { body: 0, color: 0 }, level: 40, items: { warding_chalk: 1 } } });
    take(...OUTPOSTS, ...(last ? ['The Arcade'] : []));
    const { roomId, gang } = awaitRaid();
    const { cx, cz } = sim.floor.dungeon.rooms[roomId];
    const spot = { itemId: 'warding_chalk', roomId, x: cx, z: cz };
    const had = local(sim).sheet.items.warding_chalk ?? 0;
    sim.placed.place({ ...spot, ownerId: local(sim).id });
    sim.placed.place({ ...spot, x: cx + 2, ownerId: 'somebody who has left' });
    const leader = sim.floor.dungeon.rooms.find((room) => room.role === 'home' && room.gang === gang).name;
    take(last ?? leader);
    assert.equal(sim.game.turf.raid, null, how);
    assert.equal(local(sim).sheet.items.warding_chalk ?? 0, had + 1, how);
    assert.deepEqual(sim.placed.inRoom(roomId), [], how);
  }
});
