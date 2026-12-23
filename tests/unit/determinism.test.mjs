import test from 'node:test';
import assert from 'node:assert/strict';

import { createSim } from '../../src/game/sim.js';
import { hashSim, snapshotSim } from '../../src/game/stateHash.js';

function drive(sim, tick) {
  const i = sim.game.local().intent;
  const a = tick * 0.013;
  i.moveX = Math.cos(a);
  i.moveZ = Math.sin(a * 1.7);
  i.attackPressed = tick % 23 === 0;
  i.dodgePressed = tick % 97 === 0;
  i.interactPressed = tick % 31 === 0;
  i.restorativePressed = tick % 211 === 0;
}

function run(seed, { ai = false } = {}) {
  const sim = createSim({ seed, ai });
  const hashes = [];
  for (let tick = 1; tick <= 3600; tick += 1) {
    if (!ai) drive(sim, tick);
    sim.game.step();
    if (tick % 300 === 0) hashes.push(hashSim(sim));
  }
  return hashes;
}

/** Name every value under `value` that JSON would lose or change. */
function notPlain(value, path = 'snapshot') {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return [];
  if (typeof value === 'number') return Number.isFinite(value) ? [] : [`${path}: ${value}`];
  if (Array.isArray(value)) return value.flatMap((entry, i) => notPlain(entry, `${path}[${i}]`));
  if (typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) {
    return Object.entries(value).flatMap(([key, entry]) => notPlain(entry, `${path}.${key}`));
  }
  return [`${path}: ${typeof value === 'object' ? value.constructor?.name : typeof value}`];
}

test('the same seed and inputs give the same state', () => {
  // The contestant lives through det-a, and dies and restarts in det-b.
  for (const seed of ['det-a', 'det-b']) assert.deepEqual(run(seed), run(seed), seed);
});

test('a different seed gives a different state', () => {
  assert.notDeepEqual(run('det-a'), run('det-b'));
});

test('the bot is deterministic too', () => {
  assert.deepEqual(run('det-a', { ai: true }), run('det-a', { ai: true }));
});

test('a snapshot is plain data', () => {
  const snap = snapshotSim(createSim({ seed: 'det-a' }));
  assert.deepEqual(JSON.parse(JSON.stringify(snap)), snap);
});

test('a snapshot stays plain data through a minute of play', () => {
  const sim = createSim({ seed: 'det-a', ai: true });
  const { x, z } = sim.floor.layout.start;
  sim.floor.enemies.spawnEnemy('bone-colossus', { x: x + 2, z });
  sim.combat.spawnDummy({ x: x - 1, z });
  for (let tick = 0; tick < 3600; tick += 1) {
    sim.game.step();
    if (tick % 60 === 0) assert.deepEqual(notPlain(snapshotSim(sim)), []);
  }
});

test('a snapshot does not change when the game moves on', () => {
  const sim = createSim({ seed: 'det-a', ai: true });
  sim.game.act('advance', { seconds: 10 });
  const snap = snapshotSim(sim);
  const before = JSON.stringify(snap);
  sim.game.act('advance', { seconds: 10 });
  assert.equal(JSON.stringify(snap), before);
  assert.notEqual(JSON.stringify(snapshotSim(sim)), before);
});

test('the hash is 8 hex characters and notices the state no system owns', () => {
  const sim = createSim({ seed: 'det-a' });
  const { floor, game, collision } = sim;
  const { intent } = game.local();
  const [chestId] = floor.chestCells.keys();
  const changes = {
    'time on the stairs': () => { floor.stairsHold += 0.1; },
    'a room to clear': () => { floor.roomsToClear.pop(); },
    'cells a chest frees': () => { floor.chestCells.delete(chestId); },
    'a nav cell': () => { floor.navGrid.setBlocked(0, 0, !floor.navGrid.isBlocked(0, 0)); },
    'a trap on the nav grid': () => { floor.navGrid.setHazard(1, 1, 5); },
    'a collider': () => { collision.colliders.pop(); },
    'an Intent': () => { intent.moveX = 0.5; },
    'the death card': () => { game.deathCard = { slain: 0, timeLeft: 4, total: 4 }; },
    'a random draw': () => { sim.loot.rng.next(); },
  };
  let last = hashSim(sim);
  assert.match(last, /^[0-9a-f]{8}$/);
  assert.equal(hashSim(sim), last);
  for (const [name, change] of Object.entries(changes)) {
    change();
    const next = hashSim(sim);
    assert.notEqual(next, last, name);
    last = next;
  }
});

test('the hash ignores what the HUD, audio and camera write', () => {
  const sim = createSim({ seed: 'det-a' });
  const before = hashSim(sim);
  sim.game.lastToast = 'Hello';
  sim.game.audioEnabled = true;
  sim.combat.shake = 0.4;
  assert.equal(hashSim(sim), before);
});
