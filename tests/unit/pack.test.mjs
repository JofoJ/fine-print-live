import test from 'node:test';
import assert from 'node:assert/strict';

import { deepFreeze } from '../../src/core/freeze.js';
import { COMMANDS } from '../../src/game/commands.js';
import { ITEMS } from '../../src/game/content/index.js';
import { addItem, changeGold, spendItem, stowItem, takeItem } from '../../src/game/pack.js';
import { stationNear } from '../../src/game/safeRooms.js';
import { newSheet } from '../../src/game/sheet.js';
import {
  enterRoom, floorSim, inwardOf, joinAt, local, press, send, standAtStation, stationOf,
} from './helpers.mjs';

const empty = () => deepFreeze({ ...newSheet(), items: {}, locker: {} });

test('the pack holds three of an item, and the rest go to the locker', () => {
  let sheet = empty();
  const went = [];
  for (let i = 0; i < 4; i += 1) {
    const added = addItem(sheet, 'stale_bagel');
    went.push(added.to);
    sheet = deepFreeze(added.sheet);
  }
  assert.deepEqual(went, ['pack', 'pack', 'pack', 'locker']);
  assert.deepEqual([sheet.items, sheet.locker], [{ stale_bagel: 3 }, { stale_bagel: 1 }]);
  assert.equal(takeItem(sheet, 'stale_bagel'), null, 'the pack is full');
  const stowed = deepFreeze(stowItem(sheet, 'stale_bagel'));
  assert.deepEqual([stowed.items, stowed.locker], [{ stale_bagel: 2 }, { stale_bagel: 2 }]);
  const taken = takeItem(stowed, 'stale_bagel');
  assert.deepEqual([taken.items, taken.locker], [{ stale_bagel: 3 }, { stale_bagel: 1 }]);
});

test('a count that reaches 0 is gone, and nothing goes below it', () => {
  const one = deepFreeze(addItem(empty(), 'panacea').sheet);
  const none = spendItem(one, 'panacea');
  assert.deepEqual(none.items, {});
  assert.deepEqual([spendItem(none, 'panacea'), stowItem(none, 'panacea'), takeItem(none, 'panacea')], [null, null, null]);
  assert.deepEqual([addItem(one, 'no_such_thing'), addItem(one, '__proto__'), spendItem(one, 'toString')], [null, null, null]);
  assert.deepEqual([changeGold(empty(), -1), changeGold(empty(), 0.5), changeGold(empty(), 3).gold], [null, null, 3]);
});

test('every live item says where it goes', () => {
  const live = Object.values(ITEMS).filter((item) => item.live);
  const count = (use) => live.filter((item) => item.use === use).length;
  assert.deepEqual(['restorative', 'gadget', 'placed', 'video'].map(count), [23, 17, 8, 2]);
  for (const { id, name, text } of live) {
    assert.ok(name.length <= 26, id);
    assert.doesNotMatch(text, /\b(turns?|gauge|row)\b/i, id);
  }
});

test('a command is answered once: done, or refused with a reason', () => {
  const sim = floorSim();
  assert.ok(Object.values(COMMANDS).every((run) => typeof run === 'function'));
  assert.deepEqual(send(sim, { type: 'setBelt', restorative: 'panacea', gadget: 'throwing_knife' }),
    { event: 'commandDone', id: 'c1', type: 'setBelt' }, 'of things it holds none of');
  assert.deepEqual(local(sim).sheet.belt, { restorative: 'panacea', gadget: 'throwing_knife' });
  for (const belt of [{ restorative: 'throwing_knife', gadget: null }, { restorative: null, gadget: 'stasis_plate' },
    { restorative: 'no_such', gadget: null }, {}]) {
    assert.deepEqual(send(sim, { type: 'setBelt', ...belt }),
      { event: 'commandRejected', id: 'c1', type: 'setBelt', reason: 'wrong_slot' });
  }
  assert.equal(send(sim, { type: 'noSuch' }), undefined);
  assert.equal(send(sim, { type: 'toString' }), undefined);
});

test('nothing is prepared in a live room, from the very step it goes live', () => {
  const sim = floorSim();
  const { id } = sim.floor.dungeon.rooms.find(({ kind }) => kind === 'sealed');
  const commands = [
    { type: 'setLoadout', slots: [null, null, null, null] },
    { type: 'setBelt', restorative: null, gadget: null },
    { type: 'equip', slot: 'weapon', gearId: null },
  ];
  const before = structuredClone(local(sim).sheet);
  const refused = [];
  sim.game.events.on('commandRejected', ({ reason }) => refused.push([sim.rooms.byId(id).state, reason]));
  sim.game.events.on('roomLive', () => { local(sim).intent.command = commands[0]; });
  enterRoom(sim, id);
  assert.deepEqual(refused, [['live', 'live']]);
  for (const command of commands) assert.equal(send(sim, command).reason, 'live');
  assert.deepEqual(local(sim).sheet, before);
});

test('one pressed into a shut doorway of a live room is still in the fight', () => {
  const sim = floorSim();
  const { id } = sim.floor.dungeon.rooms.find(({ kind }) => kind === 'sealed');
  const door = enterRoom(sim, id);
  const { body } = local(sim);
  const inward = inwardOf(sim, door);
  body.moveTo(door.x + inward.x * 0.45, door.z + inward.z * 0.45);
  assert.equal(sim.rooms.isLive(body), true);
  body.moveTo(door.x - inward.x * 0.45, door.z - inward.z * 0.45);
  assert.equal(sim.rooms.isLive(body), false, 'outside it');
});

test('Interact at a station says so, for each who pressed, and a cot fills the bars', () => {
  const sim = floorSim();
  const { body } = local(sim);
  const seen = [];
  for (const type of ['stationUsed', 'rested']) sim.game.events.on(type, (event) => seen.push({ type, ...event }));
  standAtStation(sim, 'cot');
  const other = joinAt(sim, 'c2', body.x, body.z);
  Object.assign(body, { hp: 1, mp: 1, stamina: 1 });
  local(sim).cooldowns.stapler = 5;
  press(sim, 'interactPressed');
  other.intent.interactPressed = true;
  sim.game.step();
  const roomId = sim.floor.dungeon.startRoomId;
  const byId = (id) => seen.filter((event) => event.id === id).map(({ type, station }) => [type, station]).sort();
  for (const id of ['c1', 'c2']) assert.deepEqual(byId(id), [['rested', undefined], ['stationUsed', 'cot']]);
  assert.equal(seen.find(({ type }) => type === 'stationUsed').roomId, roomId);
  assert.deepEqual([body.hp, body.mp, body.stamina], [body.maxHp, body.maxMp, body.maxStamina]);
  assert.ok(local(sim).cooldowns.stapler > 4.9);
});

test('a station is near from 2 m, in its own room', () => {
  const sim = floorSim();
  const near = (kind) => stationNear(local(sim).body.ctx, local(sim), kind);
  standAtStation(sim, 'shop', 1.9);
  assert.deepEqual([near('shop'), near('mail')], [true, false]);
  standAtStation(sim, 'shop', 3);
  assert.equal(near('shop'), false);
  standAtStation(sim, 'shop', 1);
  stationOf(sim, 'shop').roomId = sim.floor.dungeon.safeRoomId;
  assert.equal(near('shop'), false, 'through a wall');
});

test('points are spent at a cot', () => {
  const sim = floorSim({ contestant: { name: 'Ada', race: null, look: { body: 1, color: 2 }, level: 2 } });
  const me = local(sim);
  const point = { type: 'spendPoints', points: { grit: 3 } };
  standAtStation(sim, 'cot', 3);
  assert.equal(send(sim, point).reason, 'away');
  standAtStation(sim, 'cot');
  const { maxHp } = me.body;
  assert.equal(send(sim, point).event, 'commandDone');
  assert.deepEqual([me.sheet.unspent, me.body.maxHp - maxHp], [0, 18]);
  assert.equal(send(sim, point).reason, 'points');
});
