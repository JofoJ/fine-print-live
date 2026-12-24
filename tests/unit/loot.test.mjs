import test from 'node:test';
import assert from 'node:assert/strict';

import { EventBus } from '../../src/core/events.js';
import { ContestantBody } from '../../src/game/contestantBody.js';
import { createContestant } from '../../src/game/contestants.js';
import { ITEMS } from '../../src/game/content/index.js';
import { LootSystem } from '../../src/game/loot.js';
import { PickupSystem } from '../../src/game/pickups.js';
import { CollisionWorld } from '../../src/world/collision.js';

function makeHarness(seed = 'loot-unit') {
  const events = new EventBus();
  const body = new ContestantBody({ id: 'c1', collision: new CollisionWorld() });
  const contestant = createContestant({ id: 'c1', body });
  const pickups = new PickupSystem({ events, ctx: { events }, seed: `${seed}-pickups` });
  const loot = new LootSystem({ events, pickups, seed });
  return { events, contestant, body, pickups, loot };
}

function advance({ pickups, contestant, body }, seconds, position) {
  Object.assign(body, position);
  const contestants = [contestant];
  for (let i = 0; i < Math.round(seconds * 60); i += 1) pickups.update(1 / 60, i / 60, contestants);
}

const goldOn = ({ coins }) => coins.reduce((sum, { value }) => sum + value, 0);

test('a crate that names nothing holds 9-14 gold, two for the belt and one to place, the same for a seed', () => {
  const h = makeHarness('chest');
  const looted = [];
  h.events.on('chestLooted', (payload) => looted.push(payload));
  h.events.emit('chestOpened', { chestId: 3, roomId: 1, x: 2, z: 2 });
  const [{ gold, items }] = looted;
  assert.ok(gold >= 9 && gold <= 14 && goldOn(h.pickups) === gold, String(gold));
  assert.deepEqual(items.map((id) => ITEMS[id].use === 'placed'), [false, false, true]);
  assert.ok(items.every((id) => ITEMS[id].live));
  assert.deepEqual(h.pickups.items.map(({ itemId }) => itemId), items);

  advance(h, 2.5, { x: 2, z: 2 });
  assert.equal(h.contestant.sheet.gold, gold);
  assert.deepEqual([h.pickups.coinCount, h.pickups.itemCount], [0, 0]);
  for (const id of items) assert.ok(h.contestant.sheet.items[id] >= 1, id);

  const again = makeHarness('chest');
  again.events.emit('chestOpened', { chestId: 3, roomId: 1, x: 2, z: 2 });
  assert.deepEqual(again.pickups.items.map(({ itemId }) => itemId), items);
});

test('a crate that names its loot holds exactly that', () => {
  const h = makeHarness('named');
  h.events.emit('chestOpened', { chestId: 0, roomId: 0, x: 0, z: 0, loot: { gold: 60, items: { panacea: 2, warding_chalk: 1 } } });
  assert.equal(goldOn(h.pickups), 60);
  assert.deepEqual(h.pickups.items.map(({ itemId }) => itemId), ['panacea', 'panacea', 'warding_chalk']);
});

test('outside a room a kill pays there and then, but for a dummy and what is sent in', () => {
  const h = makeHarness('kills');
  for (const kill of [{ kind: 'dummy' }, { kind: 'intern', unpaid: true }]) h.events.emit('kill', { x: 0, z: 0, ...kill });
  assert.deepEqual([h.pickups.coinCount, h.pickups.itemCount], [0, 0]);
  for (let i = 0; i < 100; i += 1) h.events.emit('kill', { kind: 'intern', x: 0, z: 0 });
  assert.ok(goldOn(h.pickups) >= 100, 'more coins than there are places for lose no gold');
  assert.ok(h.pickups.coinCount <= h.pickups.coinCapacity);
  assert.ok(h.pickups.itemCount > 5 && h.pickups.itemCount < 100, String(h.pickups.itemCount));
});

test('what is stolen is the thief\'s', () => {
  const h = makeHarness('thief');
  h.events.emit('stolen', { id: 'c1', targetId: 5, gold: 7, x: 0, z: 0 });
  assert.equal(goldOn(h.pickups), 7);
  assert.ok(h.pickups.coins.every(({ ownerId }) => ownerId === 'c1'));
});
