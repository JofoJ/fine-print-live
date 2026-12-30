// When a saved world is filed: the rules say so, on a tick.

import test from 'node:test';
import assert from 'node:assert/strict';

import { SEGMENT_TUNING } from '../../src/game/content/live/segments.js';
import { changeSheet } from '../../src/game/contestants.js';
import { derive } from '../../src/game/derive.js';
import { RACE_IDS } from '../../src/game/races.js';
import { newSheet } from '../../src/game/sheet.js';
import { createSim } from '../../src/game/sim.js';
import { hashSim, snapshotSim } from '../../src/game/stateHash.js';
import { newWorld, saveOf } from '../../src/game/worldSave.js';
import { FLOORS } from '../../src/world/floors/index.js';
import {
  MEMBERS, clearRoom, enterRoom, inwardOf, killMonsters, local, monstersIn, openDoorOf, press, pressTogether, reloaded,
  send, settle, standAtStation, stepFor, worldAtSign, worldSim,
} from './helpers.mjs';

/** The numbers of the checkpoints of a sim, from now on. */
function heard(sim) {
  const numbers = [];
  sim.game.events.on('checkpoint', ({ number }) => numbers.push(number));
  return numbers;
}

const change = (sim, fields, who = local(sim)) => changeSheet(who.body.ctx, who, { ...who.sheet, ...fields });

/** Everyone takes a blow that kills, and the step it lands on is run. */
function fell(sim) {
  for (const { body } of sim.game.contestants) sim.combat.hurt(body, { amount: 9999, type: 'blunt', x: body.x, z: body.z });
  sim.game.step();
  assert.equal(sim.game.gameState, 'deathCard');
}

/** Stand on the stairs of a floor whose boss is dead until the results are up. */
function takeStairs(sim) {
  const { stairs } = sim.floor.interactables;
  const { body } = local(sim);
  body.setPosition(stairs.x + 1.6, stairs.z, 0);
  stepFor(sim, 0.2);
  body.setPosition(stairs.x, stairs.z, 0);
  stepFor(sim, 0.8);
  assert.equal(sim.game.gameState, 'results');
}

test('a clear saves on its own tick, with the pay on the ground', () => {
  const sim = worldSim();
  const numbers = heard(sim);
  const ticks = [];
  sim.game.events.on('roomCleared', () => ticks.push(sim.game.tick));
  sim.game.events.on('checkpoint', () => ticks.push(sim.game.tick));
  clearRoom(sim, 1);
  assert.deepEqual(numbers, [1, 2]); // The first is from before the fight.
  assert.ok(ticks[0] < ticks[1]);
  assert.equal(ticks[1], ticks[2]);
  assert.equal(sim.game.saves, 2);
  assert.equal(saveOf(sim).world.saves, 2);
  assert.ok(saveOf(sim).world.gold.length > 0);
});

test('nothing is saved while a room is live', () => {
  const sim = worldSim();
  enterRoom(sim, 2);
  const numbers = heard(sim);
  for (let second = 0; second < 20; second += 1) {
    local(sim).body.hp = local(sim).body.maxHp;
    change(sim, { gold: second + 1 });
    stepFor(sim, 1);
  }
  assert.equal(sim.rooms.byId(2).state, 'live');
  assert.deepEqual(numbers, []);
  assert.equal(sim.closingSave(), null);
});

test('a save that falls due in a live room waits until it is over', () => {
  const sim = worldSim();
  enterRoom(sim, 2);
  const numbers = heard(sim);
  // Only one room is live at a time, so a moment from elsewhere is told by hand.
  sim.game.events.emit('contestantsWoke', { rooms: {} });
  stepFor(sim, 0.1);
  assert.equal(sim.rooms.byId(2).state, 'live');
  assert.deepEqual(numbers, []);
  killMonsters(sim, 2);
  stepFor(sim, 0.5);
  assert.equal(sim.rooms.byId(2).state, 'cleared');
  assert.deepEqual(numbers, [2]); // one save for both
});

test('when one of two leaves, whoever plays on saves at once, or as soon as no room is live', () => {
  const sim = worldSim({ members: MEMBERS.slice(0, 2) });
  const numbers = heard(sim);
  stepFor(sim, 5.1);
  assert.deepEqual(numbers, [1]);
  sim.game.removeContestant('c2');
  sim.game.step();
  assert.deepEqual(numbers, [1, 2]);

  const fighting = worldSim({ members: MEMBERS.slice(0, 2) });
  enterRoom(fighting, 2);
  const later = heard(fighting);
  fighting.game.removeContestant('c2');
  stepFor(fighting, 0.5);
  assert.deepEqual(later, []);
  fell(fighting);
  stepFor(fighting, 3);
  assert.deepEqual(later, [], 'nothing while the death card is up');
  stepFor(fighting, 2);
  assert.deepEqual(later, [2]);
});

/** Every save of a sim from now on, with its tick. */
function savesOf(sim) {
  const saves = [];
  sim.game.events.on('checkpoint', () => saves.push({ tick: sim.game.tick, ...saveOf(sim) }));
  return saves;
}

/** Notes the tick on which a room last went live, and the second contestant's sheet as it did. */
function atGoingLive(sim) {
  const at = { tick: null, sheet: null };
  const [, dov] = sim.game.contestants;
  sim.game.events.on('roomLive', () => Object.assign(at, { tick: sim.game.tick, sheet: dov.sheet }));
  return at;
}

const lastSheet = (saves, number) => saves.flatMap(({ members }) => members).findLast((member) => member.number === number)?.sheet;

/** The second contestant drops out of the fight that the first is in, who then wins it. */
function winWithoutDov(sim, roomId) {
  assert.equal(sim.rooms.byId(roomId).state, 'live');
  sim.game.removeContestant('c2');
  for (let i = 0; i < 5 && sim.rooms.byId(roomId).state !== 'cleared'; i += 1) {
    killMonsters(sim, roomId);
    settle(sim);
  }
  assert.equal(sim.rooms.byId(roomId).state, 'cleared');
}

test('gear chosen just before a fight is on file at once, and stays its owner’s who drops out of that fight', () => {
  const sim = worldSim({ members: MEMBERS.slice(0, 2) });
  clearRoom(sim, 1);
  stepFor(sim, 5.1);
  const saves = savesOf(sim);
  const live = atGoingLive(sim);
  const [, dov] = sim.game.contestants;
  const offer = sim.floor.interactables.offers.find(({ rack }) => !rack);
  dov.body.setPosition(offer.x, offer.z, 0);
  dov.intent.interactPressed = true;
  sim.game.step();
  assert.equal(saves.length, 1, 'the choice is a save of its own accord');
  assert.equal(saves[0].tick, sim.game.tick);
  assert.deepEqual(saves[0].world.offers[0].taken, [2]);
  assert.deepEqual(lastSheet(saves, 2), dov.sheet);
  assert.ok(Object.hasOwn(dov.sheet.gear, offer.gearId));

  enterRoom(sim, 2);
  winWithoutDov(sim, 2);
  assert.deepEqual(saves.at(-1).members.map(({ number }) => number), [1]);
  assert.deepEqual(saves.at(-1).world.offers[0].taken, [2]);
  assert.deepEqual(lastSheet(saves, 2), live.sheet);
});

test('a crate opened and its gold taken up just before a fight are on file as the room goes live', () => {
  const sim = worldSim({ members: MEMBERS.slice(0, 2) });
  stepFor(sim, 5.1);
  const saves = savesOf(sim);
  const live = atGoingLive(sim);
  const [, dov] = sim.game.contestants;
  const crate = sim.floor.interactables.chests.find(({ sealed }) => !sealed);
  dov.body.setPosition(crate.x, crate.z, 0);
  dov.intent.interactPressed = true;
  stepFor(sim, 1.5);
  assert.equal(crate.opened, true);
  assert.ok(dov.sheet.gold > 0);
  assert.deepEqual(saves, []);

  enterRoom(sim, 2);
  assert.deepEqual(saves.map(({ tick }) => tick), [live.tick]);
  assert.equal(saves[0].world.crates.length, 1);
  winWithoutDov(sim, 2);
  assert.equal(saves.at(-1).world.crates.length, 1);
  assert.deepEqual(lastSheet(saves, 2), live.sheet);
  assert.ok(lastSheet(saves, 2).gold > 0);
});

test('a room that goes live with nothing new to file makes no save', () => {
  const sim = worldSim({ members: MEMBERS.slice(0, 2) });
  stepFor(sim, 5.1);
  const numbers = heard(sim);
  enterRoom(sim, 2);
  assert.equal(sim.rooms.byId(2).state, 'live');
  assert.deepEqual(numbers, []);
});

for (const count of [1, 2]) {
  const who = count === 1 ? 'alone' : 'for two';

  test(`${who}, what was lobbed into a room is on file as it goes live, and coming back gives the fight from its start`, () => {
    const sim = worldSim({ members: MEMBERS.slice(0, count) });
    const thrower = sim.game.contestants.at(-1);
    change(sim, { items: { stasis_plate: 1 } }, thrower);
    openDoorOf(sim, 1);
    stepFor(sim, 0.5);
    const { x, z } = local(sim).body;
    thrower.body.setPosition(x, z, 0);
    const { cx, cz } = sim.floor.dungeon.rooms[1];
    const length = Math.hypot(cx - x, cz - z);
    const lob = { type: 'lob', itemId: 'stasis_plate', x: x + ((cx - x) / length) * 3, z: z + ((cz - z) / length) * 3 };
    assert.equal(send(sim, lob, thrower).event, 'commandDone');
    const saves = savesOf(sim);
    local(sim).body.setPosition(cx, cz, 0);
    sim.game.step();
    assert.equal(sim.rooms.byId(1).state, 'live');
    assert.equal(saves.length, 1);
    assert.equal(saves[0].tick, sim.game.tick);
    assert.equal(thrower.sheet.items.stasis_plate, undefined);
    assert.equal(lastSheet(saves, count).items.stasis_plate, 1);
    assert.deepEqual(saves[0].world.rooms, []);

    const again = reloaded(sim, saves[0]);
    assert.equal(again.rooms.byId(1).state, 'unseen');
    assert.ok(monstersIn(again, 1).length > 0);
    assert.equal(again.game.contestants.at(-1).sheet.items.stasis_plate, 1);
    assert.deepEqual(again.placed.items, []);
  });

  test(`${who}, a segment is on file as its room goes live, and coming back gives it from its start`, () => {
    const sim = worldAtSign('wager', { members: MEMBERS.slice(0, count) });
    const { sign } = sim.floor.interactables;
    const { name } = sim.floor.dungeon.rooms[sign.roomId];
    for (const contestant of sim.game.contestants) change(sim, { gold: 200 }, contestant);
    const saves = savesOf(sim);
    pressTogether(sim);
    assert.equal(sim.rooms.byId(sign.roomId).encore, true);
    assert.equal(saves.length, 1);
    assert.equal(saves[0].tick, sim.game.tick);
    assert.ok(saves[0].world.rooms.includes(name));
    assert.equal(saves[0].world.segment.sign.id, 'wager');
    assert.deepEqual(saves[0].members.map(({ sheet }) => sheet.gold), Array(count).fill(200));
    for (const { sheet } of sim.game.contestants) assert.ok(sheet.gold < 200);

    const again = reloaded(sim, saves[0]);
    assert.equal(again.rooms.byId(sign.roomId).state, 'cleared');
    assert.equal(again.game.segment, null);
    for (const { body } of again.game.contestants) body.setPosition(sign.x, sign.z, 0);
    pressTogether(again);
    assert.equal(again.game.segment?.id, 'wager');
    assert.deepEqual(again.game.segment.stakes, sim.game.segment.stakes);
  });
}

/** What a sim says from now on of saving and of leaving: 'checkpoint', or the id of whoever leaves. */
function wordsOf(sim) {
  const words = [];
  sim.game.events.on('checkpoint', () => words.push('checkpoint'));
  sim.game.events.on('contestantLeaving', ({ id }) => words.push(id));
  return words;
}

/** The second contestant says that they leave, and the step is run. */
function saysLeaving(sim) {
  sim.game.contestants[1].intent.leavePressed = true;
  sim.game.step();
}

test('when one of two says that they leave, the step saves first, and with no change to save too', () => {
  const sim = worldSim({ members: MEMBERS.slice(0, 2) });
  stepFor(sim, 5.1);
  const words = wordsOf(sim);
  saysLeaving(sim);
  assert.deepEqual(words, ['checkpoint', 'c2']);
  stepFor(sim, 1);
  assert.deepEqual(words, ['checkpoint', 'c2'], 'once');
});

test('in a fight or over the death card whoever says that they leave is heard, and nothing is saved', () => {
  const sim = worldSim({ members: MEMBERS.slice(0, 2) });
  enterRoom(sim, 2);
  const words = wordsOf(sim);
  saysLeaving(sim);
  assert.deepEqual(words, ['c2']);
  fell(sim);
  saysLeaving(sim);
  assert.deepEqual(words, ['c2', 'c2']);
});

test('whoever leaves is told whether their own sheet is on file as it stands', () => {
  const sim = worldSim({ members: MEMBERS.slice(0, 2) });
  const [ana, dov] = sim.game.contestants;
  const told = [];
  sim.game.events.on('contestantLeaving', ({ id, filed }) => told.push([id, filed]));
  change(sim, { gold: 22 }, dov);
  saysLeaving(sim);
  assert.deepEqual(told, [['c2', true]], 'the step has saved it');
  enterRoom(sim, 2);
  change(sim, { gold: 5 }, ana);
  saysLeaving(sim);
  assert.deepEqual(told.at(-1), ['c2', true], 'what is not on file is not theirs');
  change(sim, { gold: 77 }, dov);
  saysLeaving(sim);
  assert.deepEqual(told.at(-1), ['c2', false]);
  assert.equal(sim.rooms.byId(2).state, 'live');
  assert.equal(told.length, 3);
});

test('whoever says that they leave on the step that brings a card up is heard too', () => {
  const sim = worldSim({ members: MEMBERS.slice(0, 2) });
  const words = wordsOf(sim);
  for (const { body } of sim.game.contestants) sim.combat.hurt(body, { amount: 9999, type: 'blunt', x: body.x, z: body.z });
  saysLeaving(sim);
  assert.equal(sim.game.gameState, 'deathCard');
  assert.deepEqual(words, ['c2']);
});

test('to say that one leaves does nothing alone, or in a game that is not saved', () => {
  const alone = worldSim();
  const unsaved = createSim({ seed: '7', floor: 1, contestants: MEMBERS.slice(0, 2).map(({ name, race, look }) => ({ name, race, look })) });
  for (const sim of [alone, unsaved]) {
    stepFor(sim, 5.1);
    const words = wordsOf(sim);
    sim.game.contestants.at(-1).intent.leavePressed = true;
    sim.game.step();
    stepFor(sim, 1);
    assert.deepEqual(words, []);
  }
});

test('a change outside a fight is saved within 5 seconds, and once', () => {
  const sim = worldSim();
  const numbers = heard(sim);
  change(sim, { unspent: 1 });
  standAtStation(sim, 'cot');
  stepFor(sim, 5.1);
  const before = numbers.length;
  assert.equal(send(sim, { type: 'spendPoints', points: { grit: 1 } }).event, 'commandDone');
  stepFor(sim, 5.1);
  assert.equal(numbers.length, before + 1);
  stepFor(sim, 20);
  assert.equal(numbers.length, before + 1);
});

test('standing about saves nothing, after the first look', () => {
  const sim = worldSim();
  const numbers = heard(sim);
  stepFor(sim, 4.9);
  assert.deepEqual(numbers, []); // Building the floor is not a checkpoint.
  stepFor(sim, 0.2);
  assert.deepEqual(numbers, [1]); // The first look always differs.
  stepFor(sim, 30);
  assert.deepEqual(numbers, [1]);
});

test('an encore saves when it is over, with the pay on the ground, and not before', () => {
  const sim = worldAtSign('wager');
  change(sim, { gold: 200 });
  stepFor(sim, 5.1);
  const numbers = heard(sim);
  let over = null;
  let saved = null;
  sim.game.events.on('segmentOver', ({ won }) => { over = { won, tick: sim.game.tick }; });
  sim.game.events.on('checkpoint', () => { saved ??= { tick: sim.game.tick, ...saveOf(sim) }; });
  pressTogether(sim);
  const { roomId } = sim.game.segment;
  const { x, z } = sim.floor.dungeon.rooms[roomId];
  local(sim).body.setPosition(x + 1, z + 1, 0); // out of reach of the coins
  for (let i = 0; i < 1200 && !over; i += 1) {
    assert.deepEqual(numbers, []);
    if (sim.game.segment.phase === 'on') killMonsters(sim, roomId);
    settle(sim);
  }
  assert.equal(over?.won, true);
  assert.equal(numbers.length, 1);
  assert.equal(saved.tick, over.tick);
  const { stake, back } = SEGMENT_TUNING.wager;
  assert.equal(saved.world.gold.reduce((sum, { value }) => sum + value, 0) + saved.members[0].sheet.gold, 200 + stake[2] * (back - 1));
  assert.equal(saved.world.segment.sign, null);
  stepFor(sim, 0.5);
  assert.equal(numbers.length, 1);
});

test('waking, the results and the next floor each save', () => {
  const sim = worldSim();
  const numbers = heard(sim);
  clearRoom(sim, sim.floor.dungeon.exitRoomId);
  const n = numbers.length;
  fell(sim);
  stepFor(sim, 3);
  assert.equal(numbers.length, n, 'nothing while the death card is up');
  assert.equal(sim.closingSave(), null);
  stepFor(sim, 2);
  assert.equal(sim.game.gameState, 'playing');
  const afterWaking = numbers.at(-1);
  assert.equal(numbers.length, n + 1);
  takeStairs(sim);
  const afterResults = numbers.at(-1);
  assert.equal(saveOf(sim).world.floor, 2);
  press(sim, 'interactPressed');
  sim.game.step();
  assert.equal(sim.game.floorNumber, 2);
  const afterFloor = numbers.at(-1);
  assert.deepEqual([afterWaking, afterResults, afterFloor], [n + 1, n + 2, n + 3]);
  assert.equal(numbers.length, n + 3);
});

const LAST_FLOOR = Math.max(...Object.keys(FLOORS).map(Number));

for (const floor of [1, LAST_FLOOR]) {
  test(`floor ${floor}: results save though one is down in a room still live`, () => {
    const sim = worldSim({ world: { ...newWorld('7'), floor }, members: MEMBERS.slice(0, 2) });
    const [first, second] = sim.game.contestants;
    if (sim.game.turf) sim.turf.winForStart(); // Else the tower is sealed.
    clearRoom(sim, sim.floor.dungeon.exitRoomId);
    const room = sim.rooms.rooms.find(({ id, state }) => id > 1 && state === 'unseen').id;
    change(sim, { gold: 40 }, second);
    sim.game.localId = second.id; // The helpers move whoever is local.
    enterRoom(sim, room);
    sim.combat.hurt(second.body, { amount: 9999, type: 'blunt', x: second.body.x, z: second.body.z });
    sim.game.step();
    sim.game.localId = first.id;
    assert.equal(second.body.dead, true);
    assert.equal(sim.rooms.byId(room).state, 'live');
    const records = [];
    sim.game.events.on('checkpoint', () => records.push(saveOf(sim)));
    takeStairs(sim);
    stepFor(sim, 10);
    assert.equal(sim.rooms.byId(room).state, 'live');
    assert.equal(records.length, 1);
    for (const record of [records[0], sim.closingSave()]) {
      const finished = floor === LAST_FLOOR;
      assert.equal(record.world.finished, finished);
      assert.equal(record.world.floor, finished ? floor : floor + 1);
      assert.deepEqual(record.world.rooms, []);
      const { sheet } = record.members.find(({ number }) => number === 2);
      assert.deepEqual(sheet, second.sheet);
      assert.equal(sheet.gold, 40);
    }
  });
}

test('the last save on the way out is the next one, and changes nothing', () => {
  const sim = worldSim();
  clearRoom(sim, 1);
  const numbers = heard(sim);
  const hash = hashSim(sim);
  const closing = sim.closingSave();
  const now = saveOf(sim);
  assert.deepEqual(closing, { ...now, world: { ...now.world, saves: now.world.saves + 1 } });
  assert.equal(sim.game.saves, 2);
  assert.equal(hashSim(sim), hash);
  assert.deepEqual(numbers, []);
});

test('a revolve that goes round in a passage is no news by itself', () => {
  const sim = worldSim({ world: { ...newWorld('7'), floor: 8 } });
  stepFor(sim, 6);
  const { saves } = sim.game;
  stepFor(sim, 40);
  assert.ok(sim.game.revolves[0].at > 0);
  assert.equal(sim.game.saves, saves);
  assert.equal(saveOf(sim).world.revolves[0].at, sim.game.revolves[0].at);
});

test('what lies on a revolve goes round with it and is no news, and what is picked up from it is', () => {
  const sim = worldSim({ world: { ...newWorld('7'), floor: 8 } });
  const crossover = sim.game.revolves.find(({ id }) => id === 'crossover');
  sim.pickups.lay({
    gold: [{ x: crossover.x + 1.23, z: crossover.z + 0.57, value: 5, ownerId: null }, { x: crossover.x + crossover.radius + 1, z: crossover.z, value: 5, ownerId: null }],
    items: [{ x: crossover.x - 2.013, z: crossover.z + 1.357, itemId: 'panacea' }], // not to a round hundredth, as it falls
  });
  stepFor(sim, 6);
  const at = () => saveOf(sim).world.gold.map(({ x, z }) => `${x},${z}`)[0];
  const { saves } = sim.game;
  const first = at();
  let turns = 0;
  sim.game.events.on('revolveSet', ({ revolveId }) => { turns += revolveId === 'crossover' ? 1 : 0; });
  while (turns < 5) stepFor(sim, 1);
  assert.notEqual(at(), first); // The save has it where it is.
  assert.equal(sim.game.saves, saves, `${sim.game.saves - saves} saves in ${turns} turns`);
  sim.pickups.coins.splice(0, 1);
  stepFor(sim, 5.1);
  assert.equal(sim.game.saves, saves + 1);
});

test('a game that is not saved never says so', () => {
  const sim = createSim({ seed: '7', floor: 1 });
  const numbers = heard(sim);
  clearRoom(sim, 1);
  stepFor(sim, 12);
  assert.deepEqual(numbers, []);
  assert.equal(sim.closingSave(), null);
  assert.equal(snapshotSim(sim).checkpoints, null);
});

/** A page's play, done by the first contestant whoever the page belongs to. */
function playBy(seat) {
  const sim = worldSim({ members: MEMBERS.slice(0, 2), local: seat });
  const saves = [];
  sim.game.events.on('checkpoint', ({ number }) => saves.push({ number, tick: sim.game.tick, record: saveOf(sim) }));
  const [first] = sim.game.contestants;
  const door = sim.floor.interactables.doors.find(({ roomId }) => roomId === 1);
  const inward = inwardOf(sim, door);
  first.body.setPosition(door.x - inward.x * 0.8, door.z - inward.z * 0.8, Math.atan2(inward.x, inward.z));
  first.intent.interactPressed = true;
  sim.game.step();
  for (let i = 0; i < 120 && sim.rooms.byId(1).state !== 'live'; i += 1) {
    Object.assign(first.intent, { moveX: inward.x, moveZ: inward.z });
    sim.game.step();
  }
  Object.assign(first.intent, { moveX: 0, moveZ: 0 });
  assert.equal(sim.rooms.byId(1).state, 'live');
  for (let i = 0; i < 5 && sim.rooms.byId(1).state !== 'cleared'; i += 1) {
    killMonsters(sim, 1);
    stepFor(sim, 0.5);
  }
  assert.equal(sim.rooms.byId(1).state, 'cleared');
  stepFor(sim, 6);
  change(sim, { gold: 99 }, first);
  stepFor(sim, 6);
  fell(sim);
  stepFor(sim, 6);
  return { sim, saves };
}

test('two pages of one game save the same thing on the same ticks', () => {
  const [a, b] = [playBy(0), playBy(1)];
  assert.ok(a.saves.length >= 3);
  assert.deepEqual(a.saves, b.saves);
  assert.deepEqual(snapshotSim(a.sim).checkpoints, snapshotSim(b.sim).checkpoints);
});

test('two sims of one save count alike', () => {
  const [a, b] = [playBy(0), playBy(0)];
  assert.deepEqual(a.saves, b.saves);
  assert.equal(hashSim(a.sim), hashSim(b.sim));
});

/** `saved` goes in the record, `rebuilt` is made again from it or from the seed, `let go` starts afresh. */
const SIM = {
  game: 'saved', rooms: 'saved', pickups: 'saved', placed: 'saved', sponsors: 'saved', checkpoints: 'rebuilt', gearDrops: 'let go', // `advised`, so advice may be given again
  segments: 'saved', oddPerks: 'let go', fullHouse: 'let go', neighbours: 'let go', // which is of one fight, and nothing is saved in the middle of one
  people: 'rebuilt', shortcuts: 'rebuilt', // from which rooms are cleared, and who has heard what is on the sheets
  loot: 'rebuilt', floor: 'rebuilt', combat: 'let go', fields: 'let go', perks: 'let go', gearPowers: 'let go', ai: 'let go',
};
const SPONSORS = {
  drops: 'saved', lent: 'saved', // both in the sheet: the items, and the belt as it was
  nextDropId: 'let go', // only tells drops apart
  seen: 'let go', // the cap on favor in a room of this floor: an unfinished room is begun again
  thrown: 'let go', dropRooms: 'let go', // after coming back a sponsor may throw again on this floor: accepted
};
const SEGMENTS = {
  offered: 'saved', signed: 'saved', lien: 'saved', // with the sign, which is the floor's
  cleared: 'rebuilt', // counted from the rooms
};
/** All of a fight, or of the seconds around one: whoever comes back stands still with nothing near. */
const ODD_PERKS = {
  still: 'let go', // how long each has stood, which is a second at most
  paid: 'let go', // seconds left of a bonus that a cast bought
  rolled: 'let go', // who the roll under way has hit
  waits: 'let go', // seconds until a dodge does its trick again, or the Nick of Time does
  joined: 'let go', shares: 'let go', // monsters of a live room
  covered: 'let go', // asked anew every step
  tiny: 'let go', kept: 'let go', counted: 'let go', // seconds of being small, Health past full, and casts since the last large one: none goes with a floor
  hitLast: 'let go', met: 'let go', clapped: 'let go', // monsters of a live room: hit last, hit at all, and hit in this moment
  laps: 'let go', wheel: 'let go', // whether one has gone from the mark on the ground, and whose turn it is of four prizes
  school: 'let go', changed: 'let go', // which class the last skill was of, and seconds left of a bonus for another
  last: 'let go', swung: 'let go', // the last skill, and whether the swing under way has left its late cut
  owed: 'let go', // four seconds of a hit that was put off
  was: 'let go', // the Health of the last four seconds
};
const PEOPLE = {
  slain: 'rebuilt', // counted from the rooms
  fights: 'let go', time: 'let go', // of a favour to be done in one go, which is begun again
  came: 'let go', // nobody who comes back to a world is asked about a fall before it
};
const INTERACTABLES = {
  offers: 'saved', // but for the rack, which is laid again for each whose sheet says it is due
  sign: 'saved',
  chests: 'saved', // the opened ones
  switches: 'rebuilt', // where they stand. Which way is in the game's `gravity`.
  doors: 'rebuilt', stairs: 'rebuilt', stations: 'rebuilt', fixture: 'rebuilt',
  speakers: 'rebuilt', // whoever has gone somewhere is there
  finds: 'rebuilt', // laid again for whoever still looks for them
  reading: 'let go', eventCounts: 'let go', lastEvent: 'let go',
};
const ROOM = {
  id: 'saved', state: 'saved', // by its name, if it is cleared: any other is begun again
  seen: 'saved', // of a safe room; a cleared one has been, and any other is as if never opened
  kind: 'rebuilt', noEscape: 'rebuilt',
  clears: 'rebuilt', // whether its prizes were given is all that is asked of it: they were, if it is cleared or a block that was lost
  entryDoorId: 'let go', // where a fight sends people back to: an encore takes the first door if there is none
  entryAlong: 'let go', // and how far along it
  pay: 'let go', // paid out as the room was cleared, or not yet earned
  revived: 'let go', // a break lets a last item work once more
  barred: 'let go', gathering: 'let go', encore: 'let go', // of a live room, which is never saved
  goal: 'let go', later: 'let go', // null in the show: a room of The Season may have a goal, and more to come
};
/** Open ground may have these as well. */
const OPEN_GROUND = {
  sighted: 'let go', // who has it is known again to whoever comes near
  shut: 'rebuilt', // from which rooms are cleared
  lit: 'rebuilt', // from whose the Follow Spot is
};
const PERKS = {
  stood: 'let go', // after coming back, a perk that is good once a floor is good again: accepted
  beaten: 'let go', // nine kills at most towards Tenth Caller: accepted
  stoodHere: 'let go', // begun afresh in each room that goes live
  picked: 'let go', // pockets of this floor's monsters: those of an unfinished room are new ones
};
const each = (how, ...fields) => Object.fromEntries(fields.map((name) => [name, how]));
/** What a body has left of a fight. Between fights it is as on a new one, but for `sprout`. */
const OF_A_FIGHT = {
  waived: 'let go', surfs: 'let go', // of a room that is live, and set as the next one is
  hide: 'let go', bare: 'let go', // put off as a room is cleared, and `bare` set as the next goes live
  sprout: 'let go', // part of one point of Health, for whom full bars are waiting
  dodge: 'let go', // with who has been `passed`: a roll is over in a moment
};
const BODY = {
  ...OF_A_FIGHT,
  // What it is, and what the sheet makes of it.
  ...each('rebuilt', 'id', 'side', 'tuning', 'radius', 'maxSpeed', 'level', 'stats', 'weak', 'resist', 'immune', 'dodgeDiscount', 'steady',
    'rollMult', 'staminaMult', 'haunts', 'mods', 'swings', 'maxHp', 'maxMp', 'maxStamina'),
  // Everybody comes back on their feet at the entrance, with full bars that owe nothing.
  ...each('let go', 'x', 'z', 'facing', 'dead', 'hp', 'mp', 'stamina', 'owed', 'staminaIdle', 'regen'),
  // A step, a swing, a cast or a blow under way: seconds at most.
  ...each('let go', 'vx', 'vz', 'walkPhase', 'footsteps', 'lastFootstepAt', 'lastSpeed', 'lastMove', 'lastContacts', 'lastDt', 'action', 'turnTo',
    'attack', 'comboStep', 'comboResetTimer', 'dodgeCooldown', 'hold', 'castPose', 'hurtInvuln', 'flinchTime', 'flinchDuration'),
  // What a fight has put on it, good or bad: a break is a rest from both.
  ...each('let go', 'statuses', 'slowed', 'momentum', 'stored', 'cheated', 'vow', 'rush', 'charged', 'freeRoll', 'grudge', 'grudgeSkill'),
  torchTier: 'let go', // always 0: only a test raises it
};
const GAME = {
  seed: 'saved', floorNumber: 'saved', nextFloor: 'saved', // as `floor` and `finished`
  gameState: 'saved', // results up: the record stands at the next floor
  record: 'saved', revolves: 'saved', // but for how far round one is, which follows
  slain: 'saved', deaths: 'saved', beaten: 'saved', saves: 'saved', hasKey: 'saved', // as `key`
  time: 'saved', playedBefore: 'saved', // together, as `seconds`
  contestants: 'saved',
  version: 'rebuilt', runSeed: 'rebuilt', localId: 'rebuilt', saved: 'rebuilt', floorSeed: 'rebuilt', sandbox: 'rebuilt',
  mode: 'rebuilt', currentRoom: 'rebuilt', clearedRooms: 'rebuilt', enemiesAlive: 'rebuilt', boss: 'rebuilt',
  tick: 'let go', // this visit's clock
  rng: 'let go', // starts from the seed again
  liveBoss: 'let go', // set only in a live room, which is never saved
  segment: 'let go', // the one being played, in a live room too
  season: 'let go', // null in the show, and a run of The Season is never saved
  deathCard: 'let go', // nothing is saved while it is up
  hardship: 'let go', // how often one fell in each room: after coming back the show has forgotten, and the heals are in the sheet
  turf: 'saved', // on a floor that gangs hold
  holding: 'saved', // on a floor whose towns can be lost
  tide: 'saved', // on a floor that the sea comes into
  growth: 'saved', // which lamps of the halls are lit. The rest follows from the rooms.
  gravity: 'saved', // which way each switch was left. Who is in the air is not.
  goal: 'let go', progressAge: 'let go', controlIdleSeconds: 'let go', // the bot's and the camera's
  beats: 'let go', // firsts of this visit, for the bot and tests: no pay hangs on one
  hitPause: 'let go', lastPause: 'let go', // a held clock
  nextCastId: 'let go', // only tells casts apart
};
const TURF = {
  blocks: 'saved', gangs: 'saved', unsealed: 'saved', called: 'saved',
  over: 'rebuilt', // from the last room
  raid: 'let go', // one that is on is spent, and its block still held
  clock: 'let go', // the next raid comes as after any other
};
const HOLDING = {
  greens: 'saved', served: 'saved', due: 'saved',
  notice: 'saved', // the two it names: the time to answer it starts again
  refreshed: 'let go', // a rest: the cot is where it was
  last: 'let go', // set only in the last fight
};
const BILLING = {
  places: 'saved', van: 'saved', out: 'saved', turn: 'saved',
  on: 'let go', last: 'let go', // set only in a fight
};
const CONTESTANT = {
  id: 'saved', // as the member's number
  sheet: 'saved', cotRoomId: 'saved',
  name: 'rebuilt', look: 'rebuilt', // the member's own, given to createSim
  firstSheet: 'rebuilt', derived: 'rebuilt',
  body: 'rebuilt', // stood at the entrance with full bars
  intent: 'let go', cooldowns: 'let go', cast: 'let go', held: 'let go', downTime: 'let go',
  // The crowd and an unpaid room; the subscribers it paid are on the sheet. `kinds` and `diedIn` start
  // afresh too, so a first kill or first death may pay subscribers again: accepted.
  audience: 'let go',
  lastSkill: 'let go', echo: 'let go', // of the last cast
  encore: 'let go', file: 'let go', downedBy: 'let go', // of The Season: nothing in the show reads them
  countersign: 'let go', // the glow of the last skill: four seconds long
  swapWaiting: 'let go', // with the press it waits for: the bar at hand is the one it was
};
/** Fields a contestant has only once it has cast. */
const LATER = ['lastSkill', 'echo'];

for (const floor of Object.keys(FLOORS).map(Number)) {
  test(`floor ${floor}: every part of the state is saved, rebuilt or let go`, () => {
    const sim = worldSim({ world: { ...newWorld('7'), floor } });
    if (sim.game.turf) sim.turf.winForStart();
    clearRoom(sim, sim.floor.dungeon.exitRoomId); // Its boss may bring something of its own.
    const snapshot = snapshotSim(sim);
    const names = (table) => Object.keys(table).sort();
    assert.deepEqual(Object.keys(snapshot).sort(), names(SIM));
    assert.deepEqual(Object.keys(snapshot.sponsors).sort(), names(SPONSORS));
    assert.deepEqual(Object.keys(snapshot.gearDrops), ['advised']);
    assert.deepEqual(Object.keys(snapshot.segments).sort(), names(SEGMENTS));
    assert.deepEqual(Object.keys(snapshot.neighbours), ['fight']);
    assert.deepEqual(Object.keys(snapshot.oddPerks).sort(), names(ODD_PERKS));
    assert.deepEqual(Object.keys(snapshot.perks).sort(), names(PERKS));
    assert.deepEqual(Object.keys(snapshot.people).sort(), names(PEOPLE));
    assert.deepEqual(Object.keys(snapshot.floor.interactables).sort(), names(INTERACTABLES));
    // The Cook is let go of: she looks into a room that is being fought in, and no fight is saved. No other floor's state has her.
    assert.deepEqual(Object.keys(snapshot.game).sort(), names({ ...GAME, ...(sim.floor.dungeon.covers && { cook: 'let go' }), ...(sim.game.billing && { billing: 'saved' }) }));
    if (snapshot.game.turf) assert.deepEqual(Object.keys(snapshot.game.turf).sort(), names(TURF));
    if (snapshot.game.holding) assert.deepEqual(Object.keys(snapshot.game.holding).sort(), names(HOLDING));
    if (snapshot.game.billing) assert.deepEqual(Object.keys(snapshot.game.billing).sort(), names(BILLING));
    for (const room of snapshot.rooms.rooms) {
      assert.deepEqual(Object.keys(room).filter((name) => !(name in OPEN_GROUND)).sort(), names(ROOM));
    }
    const [contestant] = snapshot.game.contestants;
    const known = names(CONTESTANT).filter((name) => !LATER.includes(name) || name in contestant);
    assert.deepEqual(Object.keys(contestant).sort(), known);
    assert.deepEqual(Object.keys(contestant.body).sort(), names(BODY));
  });
}

test('whoever comes back between fights has nothing of the last one on them', () => {
  const race = RACE_IDS.find((id) => derive(newSheet(id)).bareTaken > 1);
  const sim = worldSim({ members: [{ ...MEMBERS[0], race, sheet: newSheet(race) }] });
  const bodyOf = ({ game }) => {
    const [{ body }] = game.snapshot().contestants;
    return Object.fromEntries(Object.keys(OF_A_FIGHT).map((name) => [name, body[name]]));
  };
  const fresh = bodyOf(sim);
  assert.deepEqual(fresh, { waived: false, surfs: false, hide: null, bare: 1, sprout: 0, dodge: null });
  enterRoom(sim, 1);
  assert.ok(local(sim).body.bare > 1);
  for (let i = 0; i < 5 && sim.rooms.byId(1).state !== 'cleared'; i += 1) {
    killMonsters(sim, 1);
    sim.game.step();
  }
  assert.equal(sim.rooms.byId(1).state, 'cleared');
  assert.deepEqual(bodyOf(sim), fresh);
  const again = reloaded(sim);
  assert.deepEqual(bodyOf(again), fresh);
  assert.equal(local(again).swapWaiting, false);
  enterRoom(again, 2);
  assert.equal(local(again).body.bare, local(again).derived.bareTaken);
});
