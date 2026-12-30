import test from 'node:test';
import assert from 'node:assert/strict';

import { changeSheet } from '../../src/game/contestants.js';
import { enterRoom, floorSim, joinAt, local, stepFor } from './helpers.mjs';

function setup(itemId = 'smelling_salts', count = 2) {
  const sim = floorSim();
  sim.floor.traps.enabled = false;
  const me = local(sim);
  changeSheet(me.body.ctx, me, { ...me.sheet, items: { [itemId]: count }, belt: { ...me.sheet.belt, restorative: itemId } });
  const seen = [];
  for (const type of ['reviveUsed', 'contestantDied']) sim.game.events.on(type, ({ id }) => seen.push([type, id]));
  const fell = (body = me.body, more = {}) => { body.hurtInvuln = 0; sim.combat.hurt(body, { amount: 9999, type: 'blunt', x: 0, z: 0, ...more }); };
  const { dungeon } = sim.floor;
  const sealed = dungeon.rooms.filter(({ id, kind }) => kind === 'sealed' && id !== dungeon.exitRoomId).map(({ id }) => id);
  return { sim, me, seen, fell, sealed };
}

test('a revive on the belt goes off as its holder would fall, once a live room', () => {
  const { sim, me, seen, fell, sealed } = setup();
  enterRoom(sim, sealed[0]);
  sim.combat.applyStatus(me.body, 'poisoned', 9);
  sim.combat.applyStatus(me.body, 'soaked', 9);
  fell();
  assert.deepEqual([me.body.hp, me.body.alive, me.sheet.items], [Math.round(me.body.maxHp * 0.3), true, { smelling_salts: 1 }]);
  assert.deepEqual([Boolean(me.body.statuses.poisoned), Boolean(me.body.statuses.soaked)], [false, true]);
  assert.ok(me.body.hurtInvuln >= 1);
  assert.deepEqual(seen, [['reviveUsed', 'c1']]);
  fell();
  assert.equal(me.body.alive, false, 'the second time in one room is the last');
  assert.deepEqual(me.sheet.items, { smelling_salts: 1 });
  assert.deepEqual(seen.at(-1), ['contestantDied', 'c1']);
});

test('a room begun again, after waking, may be survived again', () => {
  const { sim, me, fell, sealed } = setup('phoenix_feather', 2);
  enterRoom(sim, sealed[0]);
  fell();
  assert.equal(me.body.hp, Math.round(me.body.maxHp * 0.7));
  fell();
  stepFor(sim, 4.2);
  assert.ok(me.body.alive);
  enterRoom(sim, sealed[0]);
  fell();
  assert.deepEqual([me.body.alive, me.sheet.items], [true, {}]);
});

test('a last tick of poison is survived too, and only the holder is saved', () => {
  const { sim, me, fell, sealed } = setup();
  const friend = joinAt(sim, 'c2', me.body.x, me.body.z);
  enterRoom(sim, sealed[0]);
  fell(me.body, { type: 'toxic', dot: true });
  assert.ok(me.body.alive);
  changeSheet(friend.body.ctx, friend, { ...friend.sheet, items: {} });
  fell(friend.body);
  assert.equal(friend.body.alive, false);
});

test('a revive in the pack and not on the belt does nothing by itself', () => {
  const { sim, me, fell, sealed } = setup();
  changeSheet(me.body.ctx, me, { ...me.sheet, belt: { ...me.sheet.belt, restorative: null } });
  enterRoom(sim, sealed[0]);
  fell();
  assert.equal(me.body.alive, false);
});
