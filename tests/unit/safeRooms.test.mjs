import test from 'node:test';
import assert from 'node:assert/strict';

import { GEAR } from '../../src/game/content/index.js';
import { changeSheet } from '../../src/game/contestants.js';
import { priceFor, sellPrice, shopStock } from '../../src/game/shop.js';
import { floorSim, local, send, standAtStation, stepFor } from './helpers.mjs';

/** A floor, its contestant with this on its sheet, and `at(kind, command)`, which sends it from that station. */
function setup(sheet = {}, options) {
  const sim = floorSim(options);
  const me = local(sim);
  const give = (more) => changeSheet(me.body.ctx, me, { ...me.sheet, ...more });
  give(sheet);
  const at = (kind, command, off = 1) => {
    standAtStation(sim, kind, off);
    return send(sim, command).reason ?? 'done';
  };
  return { sim, me, give, at };
}

test('every command is refused away from its station', () => {
  const { sim, at } = setup({ gold: 50, banked: 50, items: { panacea: 2, video_phase_step: 1 }, locker: { panacea: 1 }, unspent: 3 });
  const commands = {
    cot: [{ type: 'spendPoints', points: { grit: 1 } }],
    bank: [{ type: 'deposit', amount: 1 }, { type: 'withdraw', amount: 1 }],
    shop: [{ type: 'buy', itemId: 'stale_bagel' }, { type: 'sell', kind: 'item', id: 'panacea' }],
    locker: [{ type: 'stow', itemId: 'panacea' }, { type: 'take', itemId: 'panacea' }],
  };
  for (const [kind, list] of Object.entries(commands)) {
    for (const command of list) {
      assert.equal(at(kind, command, 2.4), 'away', command.type);
      assert.equal(at(kind, command), 'done', command.type);
    }
  }
  const { doors } = sim.floor.interactables;
  const door = doors.find(({ roomId }) => roomId === sim.floor.dungeon.startRoomId);
  const { cx, cz } = sim.floor.dungeon.rooms[door.roomId];
  const away = Math.hypot(door.x - cx, door.z - cz);
  local(sim).body.setPosition(door.x + (door.x - cx) / away, door.z + (door.z - cz) / away);
  assert.equal(send(sim, { type: 'watch', itemId: 'video_phase_step' }).reason, 'away');
});

test('the bank takes whole amounts you have, and keeps them through a death', () => {
  const { sim, me, at } = setup({ gold: 40 });
  assert.equal(at('bank', { type: 'deposit', amount: 30 }), 'done');
  assert.deepEqual([me.sheet.gold, me.sheet.banked], [10, 30]);
  for (const amount of [11, 0, -5, 1.5, '3', NaN, undefined]) assert.equal(at('bank', { type: 'deposit', amount }), 'amount', String(amount));
  assert.equal(at('bank', { type: 'withdraw', amount: 31 }), 'amount');
  sim.combat.hurt(me.body, { amount: 999, type: 'blunt', x: 0, z: 0 });
  stepFor(sim, 4.2);
  assert.deepEqual([me.sheet.gold, me.sheet.banked], [0, 30]);
  assert.equal(at('bank', { type: 'withdraw', amount: 30 }), 'done');
  assert.deepEqual([me.sheet.gold, me.sheet.banked], [30, 0]);
});

test('the shop sells for the gold you carry, and only what the floor has', () => {
  const { me, at } = setup({ gold: 10, banked: 500, items: {} });
  assert.equal(at('shop', { type: 'buy', itemId: 'stale_bagel' }), 'done');
  assert.deepEqual([me.sheet.gold, me.sheet.items], [0, { stale_bagel: 1 }]);
  assert.equal(at('shop', { type: 'buy', itemId: 'stale_bagel' }), 'gold');
  for (const wanted of [{ itemId: 'panacea' }, { gearId: 'dull_dagger' }, { itemId: '__proto__' }, {}]) {
    assert.equal(at('shop', { type: 'buy', ...wanted }), 'not_sold', JSON.stringify(wanted));
  }
  assert.deepEqual([me.sheet.gold, me.sheet.items], [0, { stale_bagel: 1 }]);
});

test('from the second floor the shop sells gear, that can be worn at once', () => {
  const { sim, me, give, at } = setup({ gold: 0, gear: {}, equipped: {} });
  sim.game.floorNumber = 2;
  const gearId = shopStock(2, { runSeed: sim.game.runSeed, contestant: me }).gear.find((id) => ['head', 'body', 'feet', 'weapon'].includes(GEAR[id].kind));
  const slot = GEAR[gearId].kind;
  give({ gold: priceFor(me, GEAR[gearId]) });
  assert.equal(at('shop', { type: 'buy', gearId }), 'done');
  assert.deepEqual([me.sheet.gold, me.sheet.gear], [0, { [gearId]: 1 }]);
  if (me.sheet.equipped[slot] !== gearId) assert.equal(at('cot', { type: 'equip', slot, gearId }), 'done');
  assert.equal(at('shop', { type: 'sell', kind: 'gear', id: gearId }), 'worn');
  assert.equal(at('cot', { type: 'equip', slot, gearId: null }), 'done');
  assert.equal(at('shop', { type: 'sell', kind: 'gear', id: gearId }), 'done');
  assert.deepEqual([me.sheet.gold, me.sheet.gear], [sellPrice(GEAR[gearId].price), {}]);
});

test('the shop buys what it can price, one at a time', () => {
  const { me, at } = setup({ gold: 0, items: { panacea: 1, throwing_knife: 1 } });
  assert.equal(at('shop', { type: 'sell', kind: 'item', id: 'panacea' }), 'done');
  assert.deepEqual([me.sheet.gold, me.sheet.items], [10, { throwing_knife: 1 }]);
  assert.equal(at('shop', { type: 'sell', kind: 'item', id: 'panacea' }), 'none');
  assert.equal(at('shop', { type: 'sell', kind: 'item', id: 'throwing_knife' }), 'no_price');
  assert.equal(at('shop', { type: 'sell', kind: 'soul', id: 'panacea' }), 'none');
});

test('a Ratfolk pays less', () => {
  const { me, at } = setup({ gold: 100 }, { contestant: { name: 'Nib', race: 'mallrat', look: { body: 0, color: 0 } } });
  assert.equal(at('shop', { type: 'buy', itemId: 'video_phase_step' }), 'done');
  assert.equal(me.sheet.gold, 0);
});

test('a video teaches its skill once', () => {
  const { me, at } = setup({ gold: 500 });
  assert.equal(at('shop', { type: 'buy', itemId: 'video_phase_step' }), 'done');
  assert.equal(at('shop', { type: 'buy', itemId: 'video_phase_step' }), 'known');
  assert.equal(at('cot', { type: 'watch', itemId: 'video_phase_step' }), 'done');
  assert.ok(me.derived.known.includes('phase_step'));
  assert.equal(me.sheet.items.video_phase_step, undefined);
  assert.equal(at('shop', { type: 'buy', itemId: 'video_phase_step' }), 'known');
  assert.equal(at('cot', { type: 'watch', itemId: 'video_phase_step' }), 'none');
  assert.equal(at('cot', { type: 'watch', itemId: 'stale_bagel' }), 'not_video');
  assert.equal(at('cot', { type: 'setLoadout', slots: ['phase_step', null, null, null] }), 'done');
});

test('the locker takes and gives one at a time, and the pack holds three', () => {
  const { me, at } = setup({ items: { panacea: 3 }, locker: { panacea: 2 } });
  assert.equal(at('locker', { type: 'take', itemId: 'panacea' }), 'pack_full');
  assert.equal(at('locker', { type: 'stow', itemId: 'panacea' }), 'done');
  assert.deepEqual([me.sheet.items, me.sheet.locker], [{ panacea: 2 }, { panacea: 3 }]);
  assert.equal(at('locker', { type: 'take', itemId: 'panacea' }), 'done');
  assert.equal(at('locker', { type: 'take', itemId: 'stale_bagel' }), 'none');
  assert.equal(at('locker', { type: 'stow', itemId: 'stale_bagel' }), 'none');
});

test('points spent at the cot count at once', () => {
  const { me, at } = setup({ unspent: 3 });
  const { maxHp } = me.body;
  assert.equal(at('cot', { type: 'spendPoints', points: { grit: 4 } }), 'points');
  assert.equal(at('cot', { type: 'spendPoints', points: { grit: 3 } }), 'done');
  assert.deepEqual([me.body.maxHp, me.sheet.unspent], [maxHp + 18, 0]);
});
