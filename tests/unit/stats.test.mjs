import test from 'node:test';
import assert from 'node:assert/strict';

import { snapshotSim } from '../../src/game/stateHash.js';
import {
  STAT_NAMES, createStats, dodgeCooldown, dodgeCost, maxHealth, maxMp, maxStamina,
} from '../../src/game/stats.js';
import { local, practiceSim, press, stepFor } from './helpers.mjs';

test('a starting contestant has 64 Health, 32 MP and 32 Stamina', () => {
  const s = createStats();
  assert.deepEqual([maxHealth(s, 1), maxMp(s, 1), maxStamina(s, 1)], [64, 32, 32]);
  assert.deepEqual([maxHealth(createStats({ grit: 8 }), 3), maxMp(createStats({ smarts: 12 }), 7)], [90, 72]);
});

test('every stat starts at 5', () => {
  assert.deepEqual(Object.keys(createStats()), STAT_NAMES);
  assert.deepEqual(createStats({ charm: 9 }), { brawn: 5, reflex: 5, grit: 5, smarts: 5, charm: 9 });
});

test('Reflex makes a dodge cheaper and quicker, down to a floor', () => {
  const at = (reflex) => {
    const stats = createStats({ reflex });
    return [dodgeCost(stats), Number(dodgeCooldown(stats).toFixed(6))];
  };
  assert.deepEqual(at(5), [10, 0.55]);
  assert.deepEqual(at(9), [8, 0.47]);
  assert.deepEqual(at(40), [4, 0.3]);
});

test('a discount comes off the price of a dodge, below the floor too', () => {
  assert.equal(dodgeCost({ reflex: 5 }), 10);
  assert.equal(dodgeCost({ reflex: 7 }, 2), 7);
  assert.equal(dodgeCost({ reflex: 30 }), 4);
  assert.equal(dodgeCost({ reflex: 30 }, 2), 2);
});

test('a starting contestant can roll three times in a row, not four', () => {
  const sim = practiceSim();
  const { body } = local(sim);
  let rolls = 0;
  sim.game.events.on('dodge', () => { rolls += 1; });
  for (let i = 0; i < 3; i += 1) { press(sim, 'dodgePressed'); stepFor(sim, 0.6); }
  assert.deepEqual([rolls, body.stamina], [3, 2]);
  press(sim, 'dodgePressed'); stepFor(sim, 0.1);
  assert.equal(rolls, 3);
});

test('a dodge the bar cannot pay for does not cancel an attack', () => {
  const sim = practiceSim();
  const { body } = local(sim);
  body.spend('stamina', 30);
  press(sim, 'attackPressed');
  stepFor(sim, 0.25); // past the swing, into the recovery a dodge may cancel
  press(sim, 'dodgePressed');
  sim.game.step();
  assert.equal(body.action, 'attack');
  assert.equal(body.dodge, null);
});

test('Stamina refills after a pause, and MP does not', () => {
  const sim = practiceSim();
  const { body } = local(sim);
  body.spend('stamina', 20); body.spend('mp', 20);
  stepFor(sim, 0.7);
  assert.equal(body.stamina, 12);
  stepFor(sim, 3);
  assert.equal(body.stamina, 32);
  assert.equal(body.mp, 12);
});

test('spend refuses what the bar cannot pay', () => {
  const { body } = local(practiceSim());
  assert.equal(body.spend('mp', 33), false);
  assert.equal(body.mp, 32);
  assert.equal(body.spend('mp', 32), true);
  assert.equal(body.mp, 0);
});

test('refreshBars follows the stats and level, and fills only when asked', () => {
  const { body, stats } = local(practiceSim());
  assert.equal(stats, body.stats);
  stats.grit = 8;
  body.level = 3;
  body.refreshBars();
  assert.deepEqual([body.hp, body.maxHp, body.stamina, body.maxStamina, body.mp, body.maxMp], [64, 90, 32, 48, 32, 36]);
  body.refreshBars({ fill: true });
  assert.deepEqual([body.hp, body.stamina, body.mp], [90, 48, 36]);
  stats.grit = 5;
  body.refreshBars();
  assert.deepEqual([body.hp, body.maxHp, body.stamina], [72, 72, 36]);
});

test('a sandbox refills MP, and Health never refills by itself', () => {
  const sim = practiceSim({ sandbox: true });
  const { body } = local(sim);
  body.mp = 0;
  body.hp = 10;
  stepFor(sim, 6);
  assert.equal(body.mp, 32);
  assert.equal(body.hp, 10);
  assert.equal(practiceSim({ sandbox: undefined }).game.sandbox, true, 'the practice room is a sandbox by default');
});

test('a snapshot covers what a contestant knows, carries and is casting', () => {
  const sim = practiceSim();
  const contestant = local(sim);
  contestant.cooldowns['pointy-end'] = 1.5;
  const [snap] = snapshotSim(sim).game.contestants;
  assert.deepEqual(snap.known, ['pointy-end', 'walk-it-off']);
  assert.deepEqual(snap.loadout, ['pointy-end', 'walk-it-off', null, null]);
  assert.deepEqual(snap.cooldowns, { 'pointy-end': 1.5 });
  assert.equal(snap.cast, null);
  assert.deepEqual(snap.body.stats, contestant.stats);
});
