// Haste takes time off cooldowns; Slow holds anyone's feet, and a monster's wind-ups.

import test from 'node:test';
import assert from 'node:assert/strict';

import { LIVE_MONSTERS } from '../../src/game/content/live/monsters.js';
import { hasten, paceOf, slow, tickPace } from '../../src/game/pace.js';
import { hashSim } from '../../src/game/stateHash.js';
import { NavGrid } from '../../src/world/navigation.js';
import { local, openRoom, practiceSim, press, stepFor } from './helpers.mjs';

/** The open room with one monster `z` ahead of the contestant, already facing it. */
function setup(kind, z) {
  const sim = practiceSim();
  openRoom(sim);
  const navGrid = new NavGrid({ bounds: sim.collision.bounds, collision: sim.collision });
  navGrid.buildFromCollision();
  sim.floor.enemies.navGrid = navGrid;
  const { id } = sim.floor.enemies.spawnEnemy(kind, { x: 0, z, facing: Math.PI, hp: 600, attackCooldown: 0 });
  return { sim, monster: sim.combat.byId(id) };
}

/** Steps a monster spends in `state`, the first time it is in it. */
function stepsIn(sim, monster, state) {
  for (let i = 0; i < 300 && monster.state !== state; i += 1) sim.game.step();
  assert.equal(monster.state, state);
  let steps = 0;
  for (; monster.state === state; sim.game.step()) steps += 1;
  return steps;
}

test('hasten takes its seconds off every cooldown, down to none', () => {
  const contestant = { cooldowns: { a: 4, b: 1 } };
  hasten(contestant, 2.5);
  assert.deepEqual(contestant.cooldowns, { a: 1.5, b: 0 });
});

test('a Slow lasts as long as the longer one, and runs out', () => {
  const target = { slowed: 0 };
  assert.equal(paceOf(target), 1);
  slow(target, 2);
  slow(target, 1);
  assert.deepEqual([target.slowed, paceOf(target)], [2, 0.6]);
  for (let i = 0; i < 120; i += 1) tickPace(target, 1 / 60);
  assert.deepEqual([target.slowed, paceOf(target)], [0, 1]);
});

test('a contestant is Slowed as a monster is, for as long as the game counts, and walks at 60%', () => {
  const walked = (slowed) => {
    const sim = practiceSim();
    openRoom(sim);
    const me = local(sim);
    if (slowed) slow(me.body, 2);
    me.intent.moveX = 1;
    stepFor(sim, 1);
    return { x: me.body.x, left: me.body.slowed };
  };
  const free = walked(false);
  const held = walked(true);
  assert.equal(free.left, 0);
  assert.ok(Math.abs(held.left - 1) < 1e-6, `counted down to ${held.left}`);
  assert.ok(Math.abs(held.x / free.x - 0.6) < 0.05, `${held.x} of ${free.x}`);
});

test('a Slowed contestant rolls as far as ever', () => {
  const rolled = (slowed) => {
    const sim = practiceSim();
    openRoom(sim);
    const me = local(sim);
    if (slowed) slow(me.body, 9);
    press(sim, 'dodgePressed');
    sim.game.step();
    while (me.body.dodge) sim.game.step();
    return Math.hypot(me.body.x, me.body.z);
  };
  assert.ok(rolled(false) > 1);
  assert.equal(rolled(true), rolled(false));
});

test('a new floor, and what takes statuses off, leave nobody Slowed', () => {
  for (const restart of [(sim) => sim.loadFloor(), (sim) => sim.combat.clearStatuses(local(sim).body)]) {
    const sim = practiceSim();
    slow(local(sim).body, 9);
    restart(sim);
    assert.equal(local(sim).body.slowed, 0);
  }
});

test('a Slowed skeleton covers 60% of the ground', () => {
  const walked = (slowed) => {
    const { sim, monster } = setup('skeleton', 6);
    if (slowed) slow(monster, 9);
    stepFor(sim, 1);
    return 6 - monster.z;
  };
  const free = walked(false);
  assert.ok(Math.abs(free - 1.65) < 0.05, `${free}`);
  assert.ok(Math.abs(walked(true) - 0.6 * free) < 0.01);
});

/** The open room with a monster awake, and nobody near enough for it to do anything but walk. */
function walker(kind, attackCooldown) {
  const { sim, monster } = setup(kind, 10);
  Object.assign(monster, { aggro: true, attackCooldown, folded: false, queued: null });
  return { sim, monster };
}

/** The metres a monster walks in a second, with `before` run ahead of every step. */
function ground(sim, monster, before = () => {}) {
  let walked = 0;
  for (let i = 0; i < 60; i += 1) {
    before();
    const { x, z } = monster;
    sim.game.step();
    walked += Math.hypot(monster.x - x, monster.z - z);
  }
  return walked;
}

const WALKERS = Object.values(LIVE_MONSTERS).filter(({ speed }) => speed > 0);

test('every office monster that walks, walks at 60% of its pace when Slowed', () => {
  assert.ok(WALKERS.length >= 10);
  for (const { id } of WALKERS) {
    const walked = (slowed) => {
      const { sim, monster } = walker(id, 99);
      if (slowed) slow(monster, 9);
      return ground(sim, monster);
    };
    const free = walked(false);
    assert.ok(free > 0.5, `${id} walked ${free}`);
    assert.ok(Math.abs(walked(true) / free - 0.6) < 0.01, `${id}: ${walked(true)} of ${free}`);
  }
});

test('one on its way to help an ally goes at 60% of that pace too', () => {
  const helpers = WALKERS.filter(({ moves }) => moves.some(({ shape }) => shape.kind === 'aid'));
  assert.ok(helpers.length >= 3);
  for (const { id, moves } of helpers) {
    const { only = 'intern' } = moves.find(({ shape }) => shape.kind === 'aid').shape;
    const walked = (slowed) => {
      const { sim, monster } = walker(id, 0);
      const spawned = sim.floor.enemies.spawnEnemy(only, { x: -10, z: -8, hp: 600, attackCooldown: 99 });
      const ally = sim.combat.byId(spawned.id);
      if (slowed) slow(monster, 9);
      const far = ground(sim, monster, () => Object.assign(ally, { x: -10, z: -8, hp: 100 }));
      assert.equal(monster.state, 'chase', `${id} is not on its way`);
      return far;
    };
    const free = walked(false);
    assert.ok(free > 1, `${id} walked ${free}`);
    assert.ok(Math.abs(walked(true) / free - 0.6) < 0.01, `${id} to an ally: ${walked(true)} of ${free}`);
  }
});

for (const [kind, z] of [['skeleton', 1.1], ['rat', 2], ['slime', 0.8], ['bone-colossus', 1.8]]) {
  test(`a Slowed ${kind} takes 1/0.6 as long to wind up`, () => {
    const steps = (slowed) => {
      const { sim, monster } = setup(kind, z);
      if (slowed) slow(monster, 30);
      return stepsIn(sim, monster, 'windup');
    };
    const free = steps(false);
    // A step either way: sixtieths do not add up exactly to a wind-up.
    assert.ok(Math.abs(steps(true) - free / 0.6) <= 2, `${steps(true)} against ${free}`);
  });
}

test('a Slowed skeleton swings and recovers in its usual time', () => {
  for (const state of ['swing', 'recover']) {
    const steps = (slowed) => {
      const { sim, monster } = setup('skeleton', 1.1);
      if (slowed) slow(monster, 30);
      return stepsIn(sim, monster, state);
    };
    assert.equal(steps(true), steps(false), state);
  }
});

test('a Slow outlasts a cleanse, ends with death, counts only in play and is part of the state', () => {
  const { sim, monster } = setup('skeleton', 6);
  const before = hashSim(sim);
  slow(monster, 2);
  assert.notEqual(hashSim(sim), before);
  sim.combat.cleanse(monster);
  assert.equal(monster.slowed, 2);
  sim.game.gameState = 'results';
  stepFor(sim, 1);
  assert.equal(monster.slowed, 2);
  sim.combat.hurt(monster, { amount: 9999, type: 'blunt', x: 0, z: 0, bypassGuard: true });
  assert.equal(monster.slowed, 0);
});
