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

test('coin and potion capacity caps are enforced', () => {
  const { pickups, body } = makeSystem();
  const coins = pickups.spawnCoins(0, 0, 80);
  assert.equal(coins.length, 48);
  assert.equal(pickups.coins.length, 48);

  for (let i = 0; i < 20; i += 1) pickups.spawnPotion(3 + i, 0);
  assert.equal(pickups.potions.length, 12);
  assert.equal(body.potions, 0);
});

test('potions magnetize, fill up to the carry cap, and leave extras on the floor', () => {
  const system = makeSystem();
  const { events, body, pickups } = system;
  const collected = [];
  events.on('potionCollected', (payload) => collected.push(payload));

  pickups.spawnPotion(1.2, 0);
  pickups.spawnPotion(1.3, 0.2);
  pickups.spawnPotion(1.1, -0.2);
  pickups.spawnPotion(1.4, 0.1);
  assert.equal(pickups.potions.length, 4);

  advance(system, 2, { x: 0, z: 0 });
  assert.equal(body.potions, 3);
  assert.equal(collected.length, 3);
  assert.equal(pickups.potions.length, 1);
  assert.equal(body.potions, 3);

  // After drinking (potions drop below the cap) the last one can be collected.
  body.potions = 2;
  advance(system, 1.5, { x: 0, z: 0 });
  assert.equal(body.potions, 3);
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
