import test from 'node:test';
import assert from 'node:assert/strict';
import { changeSheet } from '../../src/game/contestants.js';
import { GEAR, ITEMS, PARCELS } from '../../src/game/content/index.js';
import { SPONSORS } from '../../src/game/content/live/sponsors.js';
import { MAX_PARCELS, PARCEL_TIERS, grantParcel, prizeOf, rollParcel } from '../../src/game/parcels.js';
import { createSim } from '../../src/game/sim.js';
import { hashSim } from '../../src/game/stateHash.js';
import { clearRoom, joinAt, local, standAtStation } from './helpers.mjs';

const officeSim = (seed = 'mail') => createSim({ seed, map: 'office' });
const listen = (sim, type) => {
  const heard = [];
  sim.game.events.on(type, (payload) => heard.push(payload));
  return heard;
};
const ask = (sim, command) => {
  local(sim).intent.command = command;
  sim.game.step();
};
const roll = (tier, n, over = {}) => rollParcel(
  { id: `p${n}`, tier, from: 'rated' }, { runSeed: 'rolls', contestantId: 'c1', floor: 2, ...over },
);
const many = (tier, over) => Array.from({ length: 200 }, (_, n) => roll(tier, n, over));
const gearIn = (contents) => contents.filter(({ kind }) => kind === 'gear').map(({ gearId }) => GEAR[gearId]);

test('every tier holds its gold, its count of different live items, and gear it may hold', () => {
  for (const tier of PARCEL_TIERS) {
    const { gold, rolls } = PARCELS[tier];
    for (const contents of many(tier)) {
      assert.equal(contents[0].kind, 'gold');
      assert.ok(contents[0].amount >= gold[0] && contents[0].amount <= gold[1], tier);
      const items = contents.filter(({ kind }) => kind === 'item').map(({ itemId }) => itemId);
      assert.equal(items.length, rolls);
      assert.equal(new Set(items).size, rolls);
      for (const id of items) assert.ok(ITEMS[id].live, id);
      const gear = contents.findIndex(({ kind }) => kind === 'gear');
      assert.ok(gear === -1 || gear === contents.length - 1, 'gear is shown last');
      for (const { live, floor } of gearIn(contents)) assert.ok(live && floor <= 2);
    }
  }
});

test('a better tier is worth more', () => {
  const worth = { common: 1, uncommon: 3, rare: 9, epic: 27 };
  const value = (tier) => many(tier).reduce((sum, contents) => (
    sum + contents[0].amount / 20 + gearIn(contents).reduce((all, { rarity }) => all + worth[rarity], 0)), 0);
  const values = PARCEL_TIERS.map(value);
  assert.deepEqual(values, [...values].sort((a, b) => a - b));
});

test('Floor 1 sends trinkets only, and gear the contestant has none of comes first', () => {
  for (const contents of many('express', { floor: 1 })) {
    assert.deepEqual(gearIn(contents).map(({ kind, floor }) => [kind, floor]), [['trinket', 1]]);
  }
  const owned = Object.fromEntries(Object.values(GEAR).filter(({ id }) => id !== 'spare_lung').map(({ id }) => [id, 1]));
  for (const contents of many('notarized', { owned })) assert.equal(gearIn(contents)[0].id, 'spare_lung');
  assert.ok(gearIn(roll('express', 1, { owned: { ...owned, spare_lung: 1 } })).length, 'with one of each, a second');
});

test('a roll is the run, the contestant and the Parcel, and nothing else', () => {
  assert.deepEqual(roll('express', 3), roll('express', 3));
  assert.notDeepEqual(roll('express', 3), roll('express', 4));
  assert.notDeepEqual(roll('express', 3), roll('express', 3, { contestantId: 'c2' }));
});

test("a sponsor's Parcel has something off its shelf", () => {
  for (const { id, shelf } of Object.values(SPONSORS)) {
    const contents = rollParcel({ id: 'p1', tier: 'priority', from: id }, { runSeed: 's', contestantId: 'c1', floor: 1 });
    assert.ok(shelf.some((gift) => gift.every((entry) => contents.some((each) => (
      each.kind === entry.kind && each.itemId === entry.itemId && each.gearId === entry.gearId)))), id);
  }
});

test('30 are held at most, and one refused is told of', () => {
  const sim = officeSim();
  const me = local(sim);
  const refused = listen(sim, 'parcelRefused');
  for (let i = 0; i < MAX_PARCELS; i += 1) assert.equal(grantParcel(me.body.ctx, me, 'standard', 'rated'), `p${i + 1}`);
  assert.equal(grantParcel(me.body.ctx, me, 'express', 'boss'), null);
  assert.equal(me.sheet.parcels.length, 30);
  assert.deepEqual(refused, [{ id: 'c1', tier: 'express', from: 'boss' }]);
  assert.throws(() => grantParcel(me.body.ctx, me, 'golden', 'boss'), TypeError);
});

test('a Parcel opens once, at a mail slot, and what it held is the contestant\'s', () => {
  const sim = officeSim();
  const me = local(sim);
  const opened = listen(sim, 'parcelOpened');
  const rejected = listen(sim, 'commandRejected');
  const parcelId = grantParcel(me.body.ctx, me, 'express', 'boss');
  standAtStation(sim, 'mail', 3);
  ask(sim, { type: 'openParcel', parcelId });
  assert.equal(rejected.at(-1).reason, 'away');
  standAtStation(sim, 'mail');
  const before = me.sheet;
  ask(sim, { type: 'openParcel', parcelId });
  const [{ contents, ...rest }] = opened;
  assert.deepEqual(rest, { id: 'c1', parcelId, tier: 'express', from: 'boss' });
  assert.deepEqual(me.sheet.parcels, []);
  assert.equal(me.sheet.gold, before.gold + contents[0].amount);
  const count = ({ items, locker }) => [items, locker].flatMap(Object.values).reduce((a, b) => a + b, 0);
  const items = contents.filter(({ kind }) => kind === 'item');
  assert.equal(count(me.sheet), count(before) + items.length);
  for (const { to } of items) assert.match(to, /^(pack|locker)$/);
  const { gearId, rarity } = contents.at(-1);
  assert.deepEqual([me.sheet.gear[gearId], GEAR[gearId].rarity], [1, rarity]);
  ask(sim, { type: 'openParcel', parcelId });
  assert.equal(rejected.at(-1).reason, 'none');
});

test('Bulk Mail puts one more item in', () => {
  assert.equal(roll('standard', 1, { extraItems: 1 }).filter(({ kind }) => kind === 'item').length, 3);
});

test('the mini-boss, the boss and the rated rooms pay one each, to everyone standing', () => {
  const sim = officeSim();
  const other = joinAt(sim, 'c2', 3, 3);
  const paid = {};
  sim.game.events.on('roomCleared', ({ roomId }) => { paid[sim.floor.dungeon.rooms[roomId].name] = me.sheet.parcels.at(-1); });
  const me = local(sim);
  for (const room of sim.floor.dungeon.rooms) {
    const { tier } = prizeOf(room) ?? {};
    const expected = {
      Suggestions: 'priority', 'Conference Room B': 'priority', 'Records, Sub-Level': 'certified',
      'The Performance Review': 'priority', 'The Corner Office': 'express',
    }[room.name];
    assert.equal(tier, expected, room.name);
  }
  clearRoom(sim, sim.floor.dungeon.rooms.find(({ name }) => name === 'Suggestions').id);
  for (const { sheet } of [me, other]) assert.deepEqual(sheet.parcels, [{ id: 'p1', tier: 'priority', from: 'rated' }]);
  clearRoom(sim, sim.floor.dungeon.rooms.find(({ name }) => name === 'Cubicle Farm, Row A').id);
  assert.equal(me.sheet.parcels.length, 1);
});

test('Parcels are in the hash', () => {
  const sim = officeSim();
  const before = hashSim(sim);
  const me = local(sim);
  changeSheet(me.body.ctx, me, { ...me.sheet, parcels: [{ id: 'p1', tier: 'standard', from: 'rated' }] });
  assert.notEqual(hashSim(sim), before);
});
