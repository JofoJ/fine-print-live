import test from 'node:test';
import assert from 'node:assert/strict';

import { EventBus } from '../../src/core/events.js';
import { PickupSystem } from '../../src/game/pickups.js';

function makeSystem() {
  const events = new EventBus();
  const game = { gold: 0, hero: { potions: 0 } };
  const pickups = new PickupSystem({ events, game, seed: 'unit-pickups' });
  return { events, game, pickups };
}

function advance(pickups, seconds, hero) {
  const steps = Math.round(seconds * 60);
  for (let i = 0; i < steps; i += 1) pickups.update(1 / 60, i / 60, hero);
}

test('coins scatter, settle, magnetize to a nearby hero, and add gold', () => {
  const { events, game, pickups } = makeSystem();
  const collected = [];
  events.on('coinCollected', (payload) => collected.push(payload));
  const spawned = pickups.spawnCoins(2, 0, 5, { value: 2 });
  assert.equal(spawned.length, 5);
  assert.equal(pickups.coins.length, 5);

  // Hero far away: coins land and stay on the floor.
  advance(pickups, 2, { x: -8, z: -8 });
  assert.equal(pickups.coins.length, 5);
  assert.equal(game.gold, 0);
  for (const coin of pickups.coins) {
    assert.ok(coin.y <= 0.121);
    assert.ok(Math.abs(coin.vx) + Math.abs(coin.vz) < 3);
  }

  // Hero walks close: coins are pulled in and collected.
  advance(pickups, 2, { x: 2, z: 0 });
  assert.equal(pickups.coins.length, 0);
  assert.equal(collected.length, 5);
  assert.equal(game.gold, 10);
  assert.equal(pickups.coinsCollected, 5);
  assert.equal(pickups.goldCollected, 10);
});

test('coin and potion capacity caps are enforced', () => {
  const { pickups, game } = makeSystem();
  const coins = pickups.spawnCoins(0, 0, 80);
  assert.equal(coins.length, 48);
  assert.equal(pickups.coins.length, 48);

  for (let i = 0; i < 20; i += 1) pickups.spawnPotion(3 + i, 0);
  assert.equal(pickups.potions.length, 12);
  assert.equal(game.hero.potions, 0);
});

test('potions magnetize, fill up to the carry cap, and leave extras on the floor', () => {
  const { events, game, pickups } = makeSystem();
  const collected = [];
  events.on('potionCollected', (payload) => collected.push(payload));

  pickups.spawnPotion(1.2, 0);
  pickups.spawnPotion(1.3, 0.2);
  pickups.spawnPotion(1.1, -0.2);
  pickups.spawnPotion(1.4, 0.1);
  assert.equal(pickups.potions.length, 4);

  advance(pickups, 2, { x: 0, z: 0 });
  assert.equal(game.hero.potions, 3);
  assert.equal(collected.length, 3);
  assert.equal(pickups.potions.length, 1);
  assert.equal(game.hero.potions, 3);

  // After drinking (potions drop below the cap) the last one can be collected.
  game.hero.potions = 2;
  advance(pickups, 1.5, { x: 0, z: 0 });
  assert.equal(game.hero.potions, 3);
  assert.equal(pickups.potions.length, 0);
  assert.equal(collected.length, 4);
});

test('clear() empties pickups without touching collected counters', () => {
  const { pickups } = makeSystem();
  pickups.spawnCoins(0, 0, 3);
  pickups.spawnPotion(1, 0);
  pickups.clear();
  assert.equal(pickups.coins.length, 0);
  assert.equal(pickups.potions.length, 0);
  assert.equal(pickups.getInfo().coinCount, 0);
  assert.equal(pickups.getInfo().potionCount, 0);
});
