import test from 'node:test';
import assert from 'node:assert/strict';

import { EventBus } from '../../src/core/events.js';
import { ContestantBody } from '../../src/game/contestantBody.js';
import { createContestant } from '../../src/game/contestants.js';
import { PickupSystem } from '../../src/game/pickups.js';
import { CollisionWorld } from '../../src/world/collision.js';

function makeSystem() {
  const events = new EventBus();
  const body = new ContestantBody({ id: 'c1', collision: new CollisionWorld() });
  const contestant = createContestant({ id: 'c1', body });
  const pickups = new PickupSystem({ events, ctx: { events }, seed: 'unit-pickups' });
  return { events, contestant, body, pickups };
}

function advance({ pickups, contestant, body }, seconds, position) {
  Object.assign(body, position);
  const contestants = [contestant];
  const steps = Math.round(seconds * 60);
  for (let i = 0; i < steps; i += 1) pickups.update(1 / 60, i / 60, contestants);
}

test('coins scatter, settle, magnetize to a nearby contestant, and add gold', () => {
  const system = makeSystem();
  const { events, contestant, pickups } = system;
  const collected = [];
  events.on('coinCollected', (payload) => collected.push(payload));
  const spawned = pickups.spawnCoins(2, 0, 5, { value: 2 });
  assert.equal(spawned.length, 5);
  assert.equal(pickups.coins.length, 5);

  // Contestant far away: coins land and stay on the floor.
  advance(system, 2, { x: -8, z: -8 });
  assert.equal(pickups.coins.length, 5);
  assert.equal(contestant.sheet.gold, 0);
  for (const coin of pickups.coins) {
    assert.ok(coin.y <= 0.121);
    assert.ok(Math.abs(coin.vx) + Math.abs(coin.vz) < 3);
  }

  // Contestant walks close: coins are pulled in and collected.
  advance(system, 2, { x: 2, z: 0 });
  assert.equal(pickups.coins.length, 0);
  assert.equal(collected.length, 5);
  assert.equal(contestant.sheet.gold, 10);
  assert.equal(pickups.coinsCollected, 5);
  assert.equal(pickups.goldCollected, 10);
});

test('there is a most of coins, and past it no gold is lost', () => {
  const { pickups } = makeSystem();
  assert.equal(pickups.spawnCoins(0, 0, 80).length, 48);
  assert.equal(pickups.coins.length, 48);
  assert.equal(pickups.coins.reduce((sum, { value }) => sum + value, 0), 80);
});

test('coins and items wait for as long as it takes', () => {
  const system = makeSystem();
  system.pickups.spawnCoins(0, 0, 2);
  system.pickups.spawnItem(0, 0, 'panacea');
  advance(system, 90, { x: 9, z: 9 });
  assert.deepEqual([system.pickups.coinCount, system.pickups.itemCount], [2, 1]);
});

test('items magnetize into the pack, and past three of one into the locker', () => {
  const system = makeSystem();
  const { events, contestant, pickups } = system;
  const seen = [];
  for (const type of ['itemPicked', 'itemStowed']) events.on(type, ({ id, itemId, to }) => seen.push([type, id, itemId, to]));
  for (const x of [1.1, 1.2, 1.3, 1.4]) pickups.spawnItem(x, 0, 'panacea');
  advance(system, 2, { x: 0, z: 0 });
  assert.equal(pickups.itemCount, 0);
  assert.deepEqual([contestant.sheet.items.panacea, contestant.sheet.locker], [3, { panacea: 1 }]);
  const picked = ['itemPicked', 'c1', 'panacea', 'pack'];
  assert.deepEqual(seen, [picked, picked, picked, ['itemPicked', 'c1', 'panacea', 'locker'], ['itemStowed', 'c1', 'panacea', undefined]]);
  assert.throws(() => pickups.spawnItem(0, 0, 'no_such_item'), TypeError);
});

test('clear() empties pickups without touching collected counters', () => {
  const { pickups } = makeSystem();
  pickups.spawnCoins(0, 0, 3);
  pickups.spawnItem(1, 0, 'panacea');
  pickups.clear();
  assert.deepEqual([pickups.getInfo().coinCount, pickups.getInfo().itemCount], [0, 0]);
});
