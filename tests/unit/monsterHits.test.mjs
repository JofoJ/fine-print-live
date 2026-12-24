// What a hit from a contestant does to a monster besides damage: which a guard stops, and that it wakes.

import test from 'node:test';
import assert from 'node:assert/strict';

import { resolveAttack } from '../../src/game/attacks.js';
import { SKILLS } from '../../src/game/skills.js';
import { hasStatus } from '../../src/game/statuses.js';
import { BARE_SWINGS } from '../../src/game/swings.js';
import { NavGrid } from '../../src/world/navigation.js';
import { local, openRoom, practiceSim, press, stepFor, withLoadout } from './helpers.mjs';

/** The open room, a monster `z` ahead that faces the contestant and will not attack, and its events. */
function setup(z, { kind = 'skeleton', hp = 600, facing = Math.PI } = {}) {
  const sim = practiceSim();
  openRoom(sim);
  // The monsters still have the practice room's grid, which is smaller and has crates in it.
  const navGrid = new NavGrid({ bounds: sim.collision.bounds, collision: sim.collision });
  navGrid.buildFromCollision();
  sim.floor.enemies.navGrid = navGrid;
  const { body, intent } = local(sim);
  const spawn = (type, options) => sim.combat.byId(sim.floor.enemies.spawnEnemy(type, options).id);
  const monster = spawn(kind, { x: 0, z, facing, hp, attackCooldown: 99 });
  const seen = [];
  for (const type of ['blocked', 'guardBroken', 'hit', 'enemyAggro']) {
    sim.game.events.on(type, () => seen.push(type));
  }
  /** Cast a skill the way the contestant faces, at the monster, and step until it has been hit, blocked or not. */
  const cast = (id) => {
    withLoadout(sim, [id, null, null, null]);
    intent.hasAim = false;
    body.facing = Math.atan2(monster.x - body.x, monster.z - body.z);
    press(sim, 'skillPressed', 0);
    for (let i = 0; i < 180; i += 1) {
      const { guarding } = monster;
      sim.game.step();
      if (seen.includes('hit') || seen.includes('blocked')) return { guarding };
    }
    return assert.fail(`${id} never landed`);
  };
  const swing = (step) => resolveAttack(body.ctx, {
    source: body, record: BARE_SWINGS[step], origin: { x: body.x, z: body.z }, facing: 0, comboStep: step,
  });
  return { sim, body, monster, seen, spawn, cast, swing };
}

// ---- The guard -----------------------------------------------------------------

for (const [id, z, status] of [
  ['hot_coffee', 5, 'burning'],
  ['extension_cord', 5, 'stunned'],
  ['strongly_worded', 4, 'demoralized'],
  ['tectonic_stomp', 2.5, null],
  ['filing_cabinet', 8.5, null], // It lands at its full range, where the skeleton will have walked to.
]) {
  test(`${SKILLS[id].name} goes past a skeleton's guard`, () => {
    const { monster, seen, cast } = setup(z);
    assert.equal(cast(id).guarding, true, 'its guard was down already');
    assert.equal(seen.includes('blocked'), false);
    assert.ok(monster.hp < 600);
    if (status) assert.equal(hasStatus(monster, status), true);
  });
}

// It deals no damage, so there is no hit to hear: it is the status that gets past.
test('Make a Scene goes past a skeleton\'s guard', () => {
  const { sim, monster, seen } = setup(2.5);
  const me = local(sim);
  withLoadout(sim, ['make_a_scene', null, null, null]);
  press(sim, 'skillPressed', 0);
  stepFor(sim, 0.3);
  assert.deepEqual([seen.includes('blocked'), hasStatus(monster, 'taunted')], [false, true]);
  assert.equal(monster.statuses.taunted.sourceId, me.id);
});

for (const id of ['stapler', 'cleave_allegedly', 'cheap_shot']) {
  test(`${SKILLS[id].name} is stopped by a skeleton's guard, and its statuses with it`, () => {
    const { sim, monster, seen, cast } = setup(1.7);
    const landed = [];
    for (const type of ['hastened', 'effectsLanded']) sim.game.events.on(type, () => landed.push(type));
    cast(id);
    assert.deepEqual([seen.includes('blocked'), seen.includes('hit'), monster.hp], [true, false, 600]);
    assert.deepEqual([monster.statuses, landed], [{}, []], 'a blocked hit sets nothing off');
  });
}

test('a skeleton blocks the first two swings from the front, and the third breaks its guard', () => {
  for (const [step, damage, broken] of [[0, 0, false], [1, 0, false], [2, 20, true]]) {
    const { monster, swing } = setup(1.2);
    const [result] = swing(step);
    assert.deepEqual([result.blocked, result.guardBroken, 600 - monster.hp], [!broken, broken, damage]);
  }
  const { swing } = setup(1.2, { facing: 0 });
  assert.equal(swing(0)[0].blocked, false, 'from behind');
});

test('Shield Bash, No Shield breaks a guard', () => {
  const { monster, seen, cast } = setup(1.7);
  cast('shield_bash');
  assert.deepEqual(seen.filter((type) => type !== 'enemyAggro'), ['guardBroken', 'hit']);
  assert.ok(monster.hp < 600 && monster.guardBrokenTimer > 0 && hasStatus(monster, 'stunned'));
});

test('a Conducted jump goes past a guard', () => {
  const { sim, body, monster } = setup(4);
  const rat = sim.combat.byId(sim.floor.enemies.spawnEnemy('rat', { x: 0, z: 2.5, hp: 600 }).id);
  for (const target of [rat, monster]) sim.combat.applyStatus(target, 'soaked', 9);
  sim.combat.hurt(rat, { amount: 20, type: 'shock', source: body, x: 0, z: 0 });
  assert.equal(monster.hp, 585);
});

// ---- Waking --------------------------------------------------------------------

for (const kind of ['skeleton', 'rat']) {
  test(`a ${kind} hit from outside its notice comes for the contestant`, () => {
    const { sim, monster, seen, cast } = setup(8.5, { kind });
    stepFor(sim, 0.5);
    assert.deepEqual([monster.aggro, monster.state, monster.z], [false, 'idle', 8.5]);
    cast('hot_coffee');
    assert.equal(monster.aggro, true);
    assert.deepEqual(seen, ['hit', 'enemyAggro']);
    // Past the stagger and the push of the hit.
    stepFor(sim, 0.4);
    const { z } = monster;
    assert.ok(z > monster.detectionRadius, `already at ${z}`);
    stepFor(sim, 0.5);
    assert.ok(monster.z < z - 0.3, `went from ${z} to ${monster.z}`);
    assert.equal(seen.filter((type) => type === 'enemyAggro').length, 1);
  });
}

test('a status alone wakes a monster, and only the one it lands on', () => {
  const { sim, monster, seen, spawn } = setup(8.5);
  const other = spawn('skeleton', { x: 8, z: 8.5 });
  withLoadout(sim, ['localized_weather', null, null, null]);
  Object.assign(local(sim).intent, { hasAim: true, aimX: 0, aimZ: 8.5 });
  press(sim, 'skillPressed', 0);
  stepFor(sim, 1);
  assert.ok(hasStatus(monster, 'soaked'));
  assert.deepEqual([monster.hp, monster.aggro, other.aggro], [600, true, false]);
  assert.deepEqual(seen, ['enemyAggro']);
  assert.ok(monster.z < 8.2, `still at ${monster.z}`);
});

test('what no contestant did wakes nothing, and nor does a killing blow', () => {
  const { sim, body, monster } = setup(8.5);
  const { combat } = sim;
  combat.hurt(monster, { amount: 10, type: 'blunt', x: 0, z: 0, bypassGuard: true });
  combat.applyStatus(monster, 'soaked', 5);
  combat.applyStatus(monster, 'bleeding', 5, { sourceId: monster.id });
  assert.equal(monster.aggro, false);
  combat.hurt(monster, { amount: 9999, type: 'blunt', source: body, x: 0, z: 0, bypassGuard: true });
  assert.deepEqual([monster.alive, monster.aggro], [false, false]);
});
