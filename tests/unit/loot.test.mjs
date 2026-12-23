import test from 'node:test';
import assert from 'node:assert/strict';

import { EventBus } from '../../src/core/events.js';
import { LootSystem } from '../../src/game/loot.js';
import { PickupSystem } from '../../src/game/pickups.js';

function makeHarness(seed = 'loot-unit') {
  const events = new EventBus();
  const game = { gold: 0 };
  const body = { x: 0, z: 0, potions: 0, dead: false };
  const pickups = new PickupSystem({ events, game, seed: `${seed}-pickups` });
  const loot = new LootSystem({ events, pickups, seed });
  return { events, game, body, pickups, loot };
}

function advance({ pickups, body }, seconds, position) {
  Object.assign(body, position);
  const contestants = [{ id: 'c1', body }];
  for (let i = 0; i < Math.round(seconds * 60); i += 1) pickups.update(1 / 60, i / 60, contestants);
}

test('a chest bursts 9-14 coins and one potion, all collectible by a nearby contestant', () => {
  const h = makeHarness('chest');
  h.events.emit('chestOpened', { chestId: 3, roomId: 1, x: 2, z: 2 });
  assert.ok(h.pickups.coinCount >= 9 && h.pickups.coinCount <= 14);
  assert.equal(h.pickups.potionCount, 1);
  assert.equal(h.loot.eventCounts.chestsLooted, 1);
  assert.equal(h.loot.eventCounts.chestCoins, h.pickups.coinCount);
  assert.equal(h.loot.eventCounts.potionsDropped, 1);

  advance(h, 2.5, { x: 2, z: 2 });
  assert.ok(h.game.gold >= 9 && h.game.gold <= 14);
  assert.equal(h.pickups.coinCount, 0);
  assert.equal(h.body.potions, 1);
  assert.equal(h.pickups.potionCount, 0);

  // Same seed gives the same chest payload.
  const again = makeHarness('chest');
  again.events.emit('chestOpened', { chestId: 3, roomId: 1, x: 2, z: 2 });
  assert.equal(again.pickups.coinCount, h.loot.eventCounts.chestCoins);
});

test('potion drop table: bosses always drop, regular kills sometimes, dummies never', () => {
  const h = makeHarness('kills');
  h.events.emit('kill', { kind: 'dummy', x: 0, z: 0 });
  assert.equal(h.pickups.potionCount, 0);
  assert.equal(h.loot.eventCounts.potionsDropped, 0);

  h.events.emit('kill', { kind: 'bone-colossus', x: 0, z: 0 });
  assert.equal(h.pickups.potionCount, 1);
  assert.equal(h.loot.eventCounts.potionsDropped, 1);
  assert.equal(h.loot.lastDrop.source, 'kill');

  h.pickups.clear();
  for (let i = 0; i < 200; i += 1) {
    h.events.emit('kill', { kind: 'skeleton', x: 0, z: 0 });
    if (h.pickups.potionCount >= h.pickups.potionCapacity) h.pickups.clear();
  }
  assert.ok(h.loot.eventCounts.killsWithPotion > 5, 'skeletons should occasionally drop potions');
  assert.ok(h.loot.eventCounts.killsWithPotion < 200, 'not every skeleton drops a potion');

  h.pickups.clear();
  for (let i = 0; i < 100; i += 1) {
    h.events.emit('kill', { kind: 'rat', x: 0, z: 0 });
    if (h.pickups.potionCount >= h.pickups.potionCapacity) h.pickups.clear();
  }
  assert.ok(h.loot.eventCounts.potionsDropped > 0);
});
