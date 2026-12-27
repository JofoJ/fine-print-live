// How hard a blow lands: the pause, the shake, the push of the last one, and the numbers.

import test from 'node:test';
import assert from 'node:assert/strict';

import { EventBus } from '../../src/core/events.js';
import { PAUSE_LIMIT, impactOf } from '../../src/game/impact.js';
import { createSim } from '../../src/game/sim.js';
import { comfort } from '../../src/render/comfort.js';
import { CameraShake } from '../../src/render/shake.js';
import { CombatNumbers, dotsOf } from '../../src/render/hud/combatNumbers.js';

const blow = (fields) => impactOf({ hitPause: 0, shake: 0, share: 0.1, ...fields });

test('a blow lands harder the more it did', () => {
  const ladder = [
    blow({}), blow({ share: 0.3 }), blow({ share: 0.6 }), blow({ share: 0.6, crit: true }), blow({ killed: true, crit: true }),
    blow({ killed: true, overkill: true }), blow({ killed: true, boss: true }),
  ];
  for (let i = 1; i < ladder.length; i += 1) {
    assert.ok(ladder[i].hitPause >= ladder[i - 1].hitPause && ladder[i].shake > ladder[i - 1].shake, `${i}: ${JSON.stringify(ladder)}`);
  }
  assert.deepEqual(ladder[0], { hitPause: 0, shake: 0 }, 'a scratch is a scratch');
  assert.ok(ladder.at(-1).hitPause <= PAUSE_LIMIT);
});

test('what a record asks for is the least it gets', () => {
  assert.deepEqual(blow({ hitPause: 0.05, shake: 0.2 }), { hitPause: 0.05, shake: 0.2 });
  const meteor = blow({ hitPause: 0.16, shake: 1, killed: true });
  assert.deepEqual([meteor.hitPause, meteor.shake], [0.16, 1]);
});

/** The room for practice, with one dummy an arm's length off. */
function ring(contestants = 1, hp = 60) {
  const sim = createSim({ seed: 'impact', fixture: true, contestants: Array(contestants).fill(null) });
  sim.combat.clearDummies();
  const { body } = sim.game.contestants[0];
  const { id } = sim.combat.spawnDummy({ x: body.x, z: body.z + 1.2, hp });
  const strike = (fields) => sim.combat.hurt(sim.combat.targets.get(id), { type: 'blunt', source: body, x: body.x, z: body.z, knockback: 2.3, ...fields });
  return { sim, strike, dummy: sim.combat.targets.get(id) };
}

test('the killing blow throws its target further, and an overkill further still', () => {
  const push = (amount) => {
    const { strike, dummy } = ring();
    strike({ amount });
    return dummy.vz;
  };
  const [hit, kill, overkill] = [push(10), push(61), push(600)];
  assert.ok(Math.abs(hit - 2.3) < 1e-9);
  assert.ok(kill > hit * 2 && overkill > kill * 1.4, [hit, kill, overkill].join());
});

test('a body thrown at a wall stops at it', () => {
  const { sim, strike, dummy } = ring();
  const { collision } = sim.combat;
  while (dummy.z < 60 && collision.isFree(dummy.x, dummy.z + 0.25, dummy.radius)) dummy.z += 0.25;
  assert.ok(dummy.z < 60, 'there is a wall that way');
  const before = dummy.z;
  strike({ amount: 600 });
  for (let i = 0; i < 90; i += 1) sim.game.step();
  assert.equal(dummy.alive, false);
  assert.ok(dummy.z >= before - 1e-6 && dummy.z - before < 0.3, `${before} to ${dummy.z}`);
  assert.ok(collision.isFree(dummy.x, dummy.z, dummy.radius - 0.02), 'in the open');
});

test('a kill stops the clock longer than a hit, a status that kills does not, and nothing does for two', () => {
  const pause = (count, fields) => {
    const { sim, strike } = ring(count);
    strike(fields);
    return sim.game.hitPause;
  };
  assert.ok(pause(1, { amount: 100, hitPause: 0.05 }) > 0.05);
  assert.equal(pause(1, { amount: 1, hitPause: 0.05 }), 0.05);
  assert.equal(pause(1, { amount: 100, dot: true }), 0);
  assert.equal(pause(2, { amount: 100, hitPause: 0.05 }), 0);
});

test('blows that come thick and fast stop the clock once, unless one lands harder', () => {
  const { sim, strike } = ring(1, 6000);
  const { game } = sim;
  /** The pause a blow starts, waited out, and then so many seconds. */
  const paused = (fields, wait) => {
    strike({ amount: 1, ...fields });
    const seconds = game.hitPause;
    while (game.hitPause > 0) game.step();
    for (let i = 0; i < Math.round(wait * 60); i += 1) game.step();
    return seconds;
  };
  const cuts = [0.05, 0.05, 0.05, 0.05].map((hitPause) => paused({ hitPause }, 0.05));
  assert.deepEqual(cuts.slice(0, 3), [0.05, 0, 0]);
  paused({ hitPause: 0.05 }, 0.3);
  assert.equal(paused({ hitPause: 0.05 }, 0.05), 0.05, 'the next swing has its own');
  assert.ok(paused({ amount: 9000, hitPause: 0.05 }, 0) >= 0.09, 'and a kill always lands');
});

test('the ticks of what stands on the floor do not stop the clock', () => {
  const { sim, strike } = ring();
  strike({ amount: 40, crit: true, soft: true });
  assert.equal(sim.game.hitPause, 0);
});

test('the camera shakes at what the one it follows gives and takes, and settles', (t) => {
  t.after(() => { comfort.shake = 1; });
  const events = new EventBus();
  const shake = new CameraShake({ events, isLocal: (id) => id === 'c1' });
  const width = () => { let most = 0; for (let i = 0; i < 60; i += 1) { const { x, y } = shake.offset(i / 61); most = Math.max(most, Math.hypot(x, y)); } return most; };
  events.emit('hit', { sourceId: 'c2', shake: 1 });
  events.emit('contestantHit', { id: 'c2', shake: 1 });
  assert.equal(width(), 0, 'not at a partner’s');
  events.emit('hit', { sourceId: 'c1', shake: 0.2 });
  const small = width();
  events.emit('hit', { sourceId: 'c1', shake: 0.9 });
  events.emit('hit', { sourceId: 'c1', shake: 0.1 });
  const big = width();
  // The view is 11.2 metres high, so on a screen of 720 lines a metre is 64 of them.
  assert.ok(small * 64 > 0.7 && small * 64 < 4, `${small * 64} lines`);
  assert.ok(big * 64 > 5 && big * 64 < 18, `${big * 64} lines`);
  shake.update(1);
  assert.equal(width(), 0);
  // How much of it there is, is the player's to say, and at once.
  events.emit('hit', { sourceId: 'c1', shake: 0.9 });
  const full = width();
  comfort.shake = 0.5;
  assert.ok(Math.abs(width() - full / 2) < 1e-9);
  comfort.shake = 0;
  assert.deepEqual(shake.offset(0.3), { x: 0, y: 0 }, 'some people ask for no motion');
});

test('each hit throws up its number: bigger for a big one, and gone in a moment', () => {
  const events = new EventBus();
  const game = { events, time: 0, localId: 'c1', contestants: [] };
  const numbers = new CombatNumbers({ game, project: () => ({ x: 0, y: 0 }) });
  const at = { x: 1, z: 2 };
  const hit = (fields) => events.emit('hit', { side: 'contestant', sourceId: 'c1', targetId: 'm1', damage: 5, type: 'blunt', ...at, ...fields });
  hit({ damage: 1, dot: true });
  hit({});
  hit({ damage: 9, heavy: true });
  hit({ damage: 90, killed: true, overkill: true });
  hit({ damage: 24, heavy: true, crit: true });
  events.emit('contestantHit', { id: 'c1', damage: 7, ...at });
  game.time = 0.3;
  assert.deepEqual(numbers.readout().map(({ text }) => text), ['1', '5', '9', '90', '24!', '-7']);
  assert.deepEqual(numbers.readout().map(({ size }) => size), ['small', 'plain', 'big', 'big', 'large', 'plain']);
  const settled = ['small', 'plain', 'big', 'large'].map((size) => dotsOf(size, 0.3, 3));
  assert.deepEqual(settled, [...new Set(settled)].sort((a, b) => a - b), 'each larger than the one before');
  for (const size of ['plain', 'big', 'large']) assert.ok(dotsOf(size, 0, 3) > dotsOf(size, 0.3, 3), `${size} pops`);
  game.time = 2;
  assert.deepEqual(numbers.readout(), []);
  hit({ sourceId: 'c2' });
  hit({});
  const [partners, mine] = numbers.shown;
  assert.ok(partners.solid < mine.solid, 'a partner’s are fainter');
  events.emit('floorChanged', {});
  assert.deepEqual(numbers.readout(), []);
});
