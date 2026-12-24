import test from 'node:test';
import assert from 'node:assert/strict';

import { EventBus } from '../../src/core/events.js';
import { ContestantBody } from '../../src/game/contestantBody.js';
import { createContestant } from '../../src/game/contestants.js';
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

test('a chest bursts 9-14 coins and one potion, all collectible by a nearby contestant', () => {
  const h = makeHarness('chest');
  h.events.emit('chestOpened', { chestId: 3, roomId: 1, x: 2, z: 2 });
  assert.ok(h.pickups.coinCount >= 9 && h.pickups.coinCount <= 14);
  assert.equal(h.pickups.potionCount, 1);
  assert.equal(h.loot.eventCounts.chestsLooted, 1);
  assert.equal(h.loot.eventCounts.chestCoins, h.pickups.coinCount);
  assert.equal(h.loot.eventCounts.potionsDropped, 1);

  advance(h, 2.5, { x: 2, z: 2 });
  assert.ok(h.contestant.sheet.gold >= 9 && h.contestant.sheet.gold <= 14);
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

test('every kill drops coins: 8 from a boss, 2 from a slime, 4 from anything else', () => {
  const counts = {};
  for (const kind of ['bone-colossus', 'flood-warden', 'forge-tyrant', 'slime', 'skeleton', 'rat', 'dummy']) {
    const h = makeHarness(`coins-${kind}`);
    h.events.emit('kill', { kind, x: 1, z: 2 });
    counts[kind] = h.pickups.coinCount;
  }
  assert.deepEqual(counts, {
    'bone-colossus': 8, 'flood-warden': 8, 'forge-tyrant': 8, slime: 2, skeleton: 4, rat: 4, dummy: 4,
  });
});
