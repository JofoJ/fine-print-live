// What a hit from a contestant does to a monster besides damage: which a guard stops, and that it wakes nothing.

import test from 'node:test';
import assert from 'node:assert/strict';

import { resolveAttack } from '../../src/game/attacks.js';
import { SKILLS } from '../../src/game/skills.js';
import { hasStatus } from '../../src/game/statuses.js';
import { BARE_SWINGS } from '../../src/game/swings.js';
import { NavGrid } from '../../src/world/navigation.js';
import {
  enterRoom, floorSim, local, monstersIn, openRoom, practiceSim, press, stepFor, withLoadout,
} from './helpers.mjs';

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
  return { sim, body, monster, seen, cast, swing };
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

test('the monsters of a live room come for the contestant from further off than their own notice', () => {
  const far = new Set();
  for (let i = 0; i < 10 && far.size < 2; i += 1) {
    const sim = floorSim({ seed: `far-${i}` });
    sim.floor.traps.enabled = false;
    const { body } = local(sim);
    const gap = ({ x, z }) => Math.hypot(x - body.x, z - body.z);
    for (const { id, kind } of sim.floor.dungeon.rooms) {
      if (kind !== 'sealed') continue;
      enterRoom(sim, id);
      const distant = monstersIn(sim, id)
        .filter((monster) => monster.kind !== 'slime' && gap(monster) > monster.detectionRadius)
        .map((monster) => ({ monster, before: gap(monster) }));
      stepFor(sim, 0.7);
      for (const { monster, before } of distant) {
        far.add(monster.kind);
        assert.ok(gap(monster) < before - 0.5, `${monster.id} went from ${before} to ${gap(monster)}`);
      }
      // On to the next room, whatever is left in this one.
      sim.floor.enemies.removeRoom(id);
      sim.game.step();
      body.refreshBars({ fill: true });
    }
  }
  assert.deepEqual([...far].sort(), ['rat', 'skeleton']);
});

for (const kind of ['skeleton', 'rat']) {
  test(`in the practice room, a ${kind} hit from outside its notice waits until it sees the contestant`, () => {
    const { sim, body, monster, seen, cast } = setup(8.5, { kind });
    cast('hot_coffee');
    sim.combat.applyStatus(monster, 'soaked', 5, { source: body });
    stepFor(sim, 1);
    assert.deepEqual([monster.aggro, hasStatus(monster, 'soaked'), seen], [false, true, ['hit']]);
    body.setPosition(0, monster.z - monster.detectionRadius + 0.1, 0);
    const { z } = monster;
    stepFor(sim, 0.5);
    assert.deepEqual([monster.aggro, seen], [true, ['hit', 'enemyAggro']]);
    assert.ok(monster.z < z - 0.3, `went from ${z} to ${monster.z}`);
  });
}
