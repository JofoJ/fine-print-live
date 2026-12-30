// A contestant that starts part of the way in: its sheet passes the checks any sheet does,
// and it may start at a boss's door, with the way there open and nobody paid for it.

import test from 'node:test';
import assert from 'node:assert/strict';

import { derive } from '../../src/game/derive.js';
import { laidOver, readySheet } from '../../src/game/readyMade.js';
import { sheetAtLevel, usesForLevel } from '../../src/game/sheet.js';
import { createSim } from '../../src/game/sim.js';
import { FLOORS } from '../../src/world/floors/index.js';
import { local, press, stepFor } from './helpers.mjs';

const look = { body: 0, color: 0 };
const SPARK = { race: 'human', cls: 'electrician', level: 14 };
const base = () => sheetAtLevel(SPARK);

test('points, slots, items and the belt go on the sheet as if they had been chosen', () => {
  const sheet = readySheet(base(), {
    points: { smarts: 14, reflex: 4 },
    loadout: ['forked_lightning', null, 'bolt_from_the_blue', 'static_cling'],
    items: { healing_potion: 3, pocket_storm: 2 },
    belt: { restorative: 'healing_potion', gadget: 'pocket_storm' },
    trained: 3,
    gold: 80,
  });
  const before = base();
  assert.equal(sheet.stats.smarts, before.stats.smarts + 14);
  assert.equal(sheet.unspent, before.unspent - 18);
  assert.deepEqual(sheet.loadout, ['forked_lightning', null, 'bolt_from_the_blue', 'static_cling']);
  assert.deepEqual(sheet.items, { healing_potion: 3, pocket_storm: 2 });
  assert.deepEqual(sheet.belt, { restorative: 'healing_potion', gadget: 'pocket_storm' });
  assert.equal(sheet.skills.forked_lightning, usesForLevel(3));
  assert.equal(sheet.gold, 80);
  assert.equal(derive(sheet).skillLevels.forked_lightning, 3);
});

test('with nothing asked for, the sheet is the one it was given', () => {
  assert.deepEqual(readySheet(base(), {}), base());
});

test('what no contestant could have is refused', () => {
  for (const [what, fields] of Object.entries({
    'more points than the level gives': { points: { smarts: 99 } },
    'a stat there is not': { points: { luck: 1 } },
    'a skill it does not know': { loadout: ['small_supernova', null, null, null] },
    'an item there is not': { items: { sword_of_everything: 1 } },
    'more of an item than can be carried': { items: { healing_potion: 40 } },
    'a gadget where the restorative goes': { belt: { restorative: 'pocket_storm', gadget: null } },
    'gold owed': { gold: -5 },
    'a field it does not know': { hp: 900 },
  })) assert.throws(() => readySheet(base(), fields), TypeError, what);
});

const reel = (floor, startAt, sheet = {}) => createSim({
  seed: 'reel', floor, startAt, contestant: { name: 'Pip', look, ...SPARK, sheet },
});
/** There is a way on foot from where the contestant stands to where one wakes, past every door that is shut. */
function walksBack(sim) {
  const STEP = 0.5;
  const { body } = local(sim);
  const home = local(reel(sim.game.floorNumber, 'entrance')).body;
  const reached = new Set(['0,0']);
  for (const key of reached) {
    const [i, j] = key.split(',').map(Number);
    if (Math.hypot(body.x + i * STEP - home.x, body.z + j * STEP - home.z) < 1) return;
    for (const [ni, nj] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) {
      if (sim.collision.isFree(body.x + ni * STEP, body.z + nj * STEP, 0.3)) reached.add(`${ni},${nj}`);
    }
  }
  assert.fail(`shut in: ${reached.size} spots can be reached, and the entrance is none of them`);
}
const isBossRoom = (dungeon, id) => id === dungeon.exitRoomId;

for (const floor of Object.keys(FLOORS).map(Number)) {
  test(`on Floor ${floor} the boss's door is at hand, the way back is open and nobody has been paid`, () => {
    const paid = [];
    const sim = reel(floor, 'boss');
    for (const type of ['roomCleared', 'roomPaid', 'levelUp', 'parcelGranted']) sim.game.events.on(type, () => paid.push(type));
    const { dungeon, interactables, enemies } = sim.floor;
    const { body, sheet } = local(sim);
    assert.equal(sim.game.hasKey, dungeon.keyRoomId !== null);
    assert.equal(sheet.xp, 0);

    const door = interactables.doorInReach(body);
    // One on open ground has an edge and no door, and is walked into.
    const edge = interactables.doors.find((each) => each.edge && each.roomId === dungeon.exitRoomId);
    if (edge) assert.ok(interactables.doors.some((each) => isBossRoom(dungeon, each.roomId) && Math.hypot(each.x - body.x, each.z - body.z) < 2), 'its edge is at hand');
    else {
      assert.ok(door, 'a door is in reach');
      assert.ok(isBossRoom(dungeon, door.roomId));
    }
    const cleared = sim.rooms.rooms.filter(({ state }) => state === 'cleared').map(({ id }) => id);
    for (const { roomId } of enemies.enemies.values()) assert.ok(!cleared.includes(roomId), 'nobody left on the way');
    // Every room on the way can be walked through, back to where a contestant wakes.
    // A safe room on the way is open too, and so is a street, though nothing there is ever cleared.
    const open = [...cleared, ...sim.rooms.rooms.filter(({ kind, seen }) => kind !== 'sealed' && seen).map(({ id }) => id)];
    const joined = new Set([dungeon.startRoomId]);
    for (const id of open.flatMap(() => open)) {
      if (dungeon.rooms[id].connections.some((other) => joined.has(other))) joined.add(id);
    }
    assert.ok(cleared.every((id) => joined.has(id)));
    assert.ok(dungeon.rooms[dungeon.exitRoomId].connections.some((id) => joined.has(id)));
    for (const other of interactables.doors) if (open.includes(other.roomId)) assert.equal(other.collider, null);
    walksBack(sim);

    if (edge) {
      const { intent } = local(sim);
      Object.assign(intent, { moveX: Math.sin(body.facing), moveZ: Math.cos(body.facing) });
      stepFor(sim, 0.5);
      Object.assign(intent, { moveX: 0, moveZ: 0 });
      assert.equal(sim.rooms.roomAt(body)?.id, dungeon.exitRoomId);
    } else press(sim, 'interactPressed');
    stepFor(sim, 0.5);
    assert.equal(sim.rooms.byId(dungeon.exitRoomId).state, edge ? 'live' : 'hold');
    assert.deepEqual(paid, []);
  });
}

for (const floor of Object.keys(FLOORS).map(Number)) {
  test(`on Floor ${floor} the way back from the keeper's door is open`, () => walksBack(reel(floor, 'keeper')));
}

test('the door of the keeper of the key has no key given for what is past it', () => {
  const sim = reel(1, 'keeper');
  const { dungeon, interactables } = sim.floor;
  assert.equal(sim.game.hasKey, false);
  assert.equal(interactables.doorInReach(local(sim).body).roomId, dungeon.keyRoomId);
});

test('it starts at the entrance unless asked, and nowhere else can be asked for', () => {
  const plain = createSim({ seed: 'reel', floor: 1 });
  const asked = createSim({ seed: 'reel', floor: 1, startAt: 'entrance' });
  assert.equal(local(plain).body.x, local(asked).body.x);
  assert.throws(() => createSim({ seed: 'reel', floor: 1, startAt: 'the_moon' }), TypeError);
});

test('the floor after it begins at its entrance, and a run begun again is back at the door', () => {
  const sim = reel(2, 'boss');
  const { x, z } = local(sim).body;
  const downTo = (nextFloor) => {
    Object.assign(sim.game, { gameState: 'results', nextFloor });
    press(sim, 'interactPressed');
    stepFor(sim, 0.05);
    assert.equal(sim.game.gameState, 'playing');
  };
  downTo(3);
  assert.equal(sim.rooms.roomAt(local(sim).body).id, sim.floor.dungeon.startRoomId);
  assert.equal(sim.game.hasKey, false);
  downTo(null);
  assert.equal(sim.game.floorNumber, 2);
  assert.deepEqual([local(sim).body.x, local(sim).body.z], [x, z]);
  assert.equal(sim.game.hasKey, true);
});

test('a sheet laid over another keeps all five stats, and refuses one there is not', () => {
  const laid = laidOver(base(), { gold: 9, stats: { grit: 90 } });
  assert.deepEqual([laid.gold, laid.stats.grit, laid.stats.smarts], [9, 90, base().stats.smarts]);
  assert.throws(() => laidOver(base(), { stats: { wits: 20 } }), TypeError);
  assert.throws(() => laidOver(base(), { stats: { smarts: undefined } }), TypeError);
});

test('whoever arrives on the last floor has bars that are numbers, signed or not', () => {
  const last = Math.max(...Object.keys(FLOORS).map(Number));
  for (const cls of [null, 'electrician']) {
    const sim = createSim({ seed: 'bars', floor: last - 1, contestant: { name: 'Bot', race: 'human', look, level: 33, cls } });
    sim.goToFloor(last);
    const { body, derived } = local(sim);
    for (const key of ['hp', 'maxHp', 'mp', 'maxMp', 'stamina', 'maxStamina']) assert.ok(Number.isFinite(body[key]) && body[key] > 0, `${key} is ${body[key]}`);
    assert.ok([derived.maxHp, derived.maxMp, derived.maxStamina].every(Number.isFinite));
  }
});
