import test from 'node:test';
import assert from 'node:assert/strict';

import { EventBus } from '../../src/core/events.js';
import { CombatSystem } from '../../src/game/combat.js';
import {
  COMBO_STEPS,
  DODGE,
  HeroController,
} from '../../src/game/heroController.js';
import { CollisionWorld } from '../../src/world/collision.js';

function fakeRig() {
  return {
    group: {
      position: {
        x: 0,
        y: 0,
        z: 0,
        set(x, y, z) {
          this.x = x;
          this.y = y;
          this.z = z;
        },
      },
      rotation: { y: 0 },
    },
    lastAnim: null,
    update(_dt, _time, anim) {
      this.lastAnim = anim;
    },
  };
}

function makeWorld() {
  return new CollisionWorld({ bounds: { minX: -12, maxX: 12, minZ: -12, maxZ: 12 } });
}

function makeHarness() {
  const events = new EventBus();
  const game = {
    hitPause: 0,
    triggerHitPause(seconds) {
      this.hitPause = Math.max(this.hitPause, seconds);
      return this.hitPause;
    },
  };
  const collision = makeWorld();
  const combat = new CombatSystem({ events, game, collision });
  const controller = new HeroController({ rig: fakeRig(), collision, combat, events, x: 0, z: 0, facing: 0 });
  return { events, game, collision, combat, controller };
}

/** Mimics the fixed Game loop: hit-pause freezes hero/combat simulation. */
function stepHarness(harness, intent = {}, steps = 1) {
  const dt = 1 / 60;
  for (let i = 0; i < steps; i += 1) {
    if (harness.game.hitPause > 0) {
      harness.game.hitPause = Math.max(0, harness.game.hitPause - dt);
      continue;
    }
    harness.controller.update(dt, i / 60, intent);
    harness.combat.update(dt, i / 60);
  }
}

test('CombatSystem: arc hits, damage, knockback, hit-pause, flash, kill, and events', () => {
  const events = new EventBus();
  const seen = [];
  for (const type of ['hit', 'kill', 'swingHit', 'swingMiss']) {
    events.on(type, (payload) => seen.push({ type, payload }));
  }
  const game = {
    hitPause: 0,
    triggerHitPause(seconds) {
      this.hitPause = Math.max(this.hitPause, seconds);
    },
  };
  const collision = makeWorld();
  const combat = new CombatSystem({ events, game, collision });
  const dummy = combat.spawnDummy({ x: 0, z: 1.2, hp: 3 });
  assert.equal(dummy.hp, 3);
  assert.equal(dummy.alive, true);

  const hits = combat.applySwing({
    x: 0, z: 0, facing: 0, range: 1.5, arcHalf: Math.PI / 3,
    damage: 1, knockback: 3, hitPause: 0.05, shake: 0.2, comboStep: 0,
  });
  assert.equal(hits.length, 1);
  assert.equal(hits[0].damage, 1);
  assert.equal(hits[0].killed, false);
  const target = combat.targets.get(dummy.id);
  assert.equal(target.hp, 2);
  assert.equal(target.hitFlash, 1);
  assert.ok(target.stagger > 0);
  assert.ok(Math.abs(target.vz - 3) < 1e-9);
  assert.ok(Math.abs(target.vx) < 1e-9);
  assert.ok(Math.abs(game.hitPause - 0.05) < 1e-9);
  assert.ok(Math.abs(combat.shake - 0.2) < 1e-9);
  assert.equal(seen.filter((entry) => entry.type === 'hit').length, 1);
  assert.equal(seen.filter((entry) => entry.type === 'swingHit').length, 1);

  // Swinging the other way misses.
  const misses = combat.applySwing({
    x: 0, z: 0, facing: Math.PI, range: 1.5, arcHalf: Math.PI / 3,
    damage: 1, knockback: 3, hitPause: 0.05, shake: 0.2, comboStep: 1,
  });
  assert.equal(misses.length, 0);
  assert.equal(seen.filter((entry) => entry.type === 'swingMiss').length, 1);

  // Knockback integrates and decays; flash fades; collision bounds hold.
  const startZ = target.z;
  for (let i = 0; i < 30; i += 1) combat.update(1 / 60, i / 60);
  assert.ok(target.z > startZ + 0.2);
  assert.ok(Math.abs(target.vz) < 3);
  assert.ok(target.hitFlash < 1);
  for (let i = 0; i < 300; i += 1) combat.update(1 / 60, i / 60);
  assert.ok(target.z <= 12 - target.radius + 1e-6);
  assert.equal(target.vx, 0);
  assert.equal(target.vz, 0);

  // Lethal hit emits kill and removes the target from living checks.
  const lethal = combat.applySwing({
    x: 0, z: target.z - 0.8, facing: 0, range: 1.5, arcHalf: Math.PI / 2,
    damage: 5, knockback: 4, hitPause: 0.08, shake: 0.3, comboStep: 2, heavy: true,
  });
  assert.equal(lethal.length, 1);
  assert.equal(lethal[0].killed, true);
  assert.equal(target.alive, false);
  assert.equal(target.hp, 0);
  assert.equal(seen.filter((entry) => entry.type === 'kill').length, 1);
  assert.equal(combat.applySwing({
    x: 0, z: target.z - 0.8, facing: 0, range: 2, arcHalf: Math.PI,
    damage: 1, knockback: 1, comboStep: 0,
  }).length, 0);
  assert.equal(combat.getInfo().killCount, 1);
});

test('HeroController: three-hit combo chains, damages a dummy, and pauses on hit', () => {
  const harness = makeHarness();
  const dummy = harness.combat.spawnDummy({ x: 0, z: 1.05, hp: 4 });
  const hits = [];
  const kills = [];
  harness.events.on('hit', (hit) => hits.push(hit));
  harness.events.on('kill', (kill) => kills.push(kill));

  // Start the first swing.
  stepHarness(harness, { attackPressed: true }, 1);
  assert.ok(harness.controller.attack);
  assert.equal(harness.controller.attack.step, 0);
  assert.equal(harness.controller.action, 'attack');
  assert.equal(harness.controller.rig.lastAnim.action, 'attack');

  // Advance through the active frames; the hit pauses the loop briefly.
  let sawPause = false;
  for (let i = 0; i < 20; i += 1) {
    stepHarness(harness, {}, 1);
    if (harness.game.hitPause > 0) sawPause = true;
    if (hits.length > 0) break;
  }
  assert.equal(sawPause, true);
  assert.equal(hits.length, 1);
  assert.equal(hits[0].comboStep, 0);
  assert.equal(hits[0].damage, COMBO_STEPS[0].damage);
  assert.equal(harness.combat.targets.get(dummy.id).hp, 3);

  // Let the swing finish; the combo window stays open for a short beat.
  for (let i = 0; i < 60 && harness.controller.attack; i += 1) stepHarness(harness, {}, 1);
  assert.equal(harness.controller.attack, null);
  assert.ok(harness.controller.comboResetTimer > 0);
  assert.equal(harness.controller.comboStep, 0);

  // Second press starts step 1, then a buffered press during recovery chains step 2.
  stepHarness(harness, { attackPressed: true }, 1);
  assert.equal(harness.controller.attack.step, 1);
  stepHarness(harness, {}, 10);
  stepHarness(harness, { attackPressed: true }, 1);
  assert.equal(harness.controller.attack.queued, true);
  for (let i = 0; i < 120 && hits.length < 2; i += 1) stepHarness(harness, {}, 1);
  assert.equal(hits.length, 2);
  assert.equal(hits[1].comboStep, 1);
  for (let i = 0; i < 80 && harness.controller.attack?.step !== 2; i += 1) stepHarness(harness, {}, 1);
  assert.equal(harness.controller.attack.step, 2);
  assert.equal(harness.controller.rig.lastAnim.attackIndex, 2);

  // Heavy finisher deals 2, kills the 4 HP dummy, and emits kill.
  for (let i = 0; i < 120 && kills.length === 0; i += 1) stepHarness(harness, {}, 1);
  assert.equal(hits.length, 3);
  assert.equal(hits[2].comboStep, 2);
  assert.equal(hits[2].heavy, true);
  assert.equal(hits[2].damage, 2);
  assert.equal(hits[2].killed, true);
  assert.equal(kills.length, 1);
  assert.equal(kills[0].by, 'hero');
  assert.equal(harness.combat.targets.get(dummy.id).alive, false);
  assert.ok(harness.controller.z > 0, 'attacks lunge the hero forward (+Z)');
});

test('HeroController: dodge rolls with i-frames, a cooldown, and ends in a short recovery', () => {
  const harness = makeHarness();
  const controller = harness.controller;
  const dt = 1 / 60;

  // Hold movement right and dodge: the roll goes right and tumbles the rig.
  controller.update(dt, 0, { dodgePressed: true, moveX: 1, moveZ: 0 });
  assert.ok(controller.dodge);
  assert.equal(controller.action, 'dodge');
  assert.equal(controller.rig.lastAnim.action, 'roll');
  assert.equal(controller.isInvulnerable(), false);

  let sawInvulnerable = false;
  let blockedDamage = false;
  for (let i = 0; i < 10; i += 1) {
    controller.update(dt, i * dt, { moveX: 1, moveZ: 0 });
    if (controller.isInvulnerable()) {
      sawInvulnerable = true;
      blockedDamage = controller.takeDamage(1, controller.x - 1, controller.z) === false;
    }
  }
  assert.equal(sawInvulnerable, true);
  assert.equal(blockedDamage, true);
  assert.equal(controller.hp, 4);
  assert.ok(controller.x > 0.6, `dodge did not travel: ${controller.x}`);

  for (let i = 0; i < 16; i += 1) controller.update(dt, 0.2 + i * dt, {});
  assert.equal(controller.dodge, null);
  assert.equal(controller.action, 'idle');
  assert.ok(controller.dodgeCooldown > 0);
  assert.equal(controller.isInvulnerable(), false);

  // A dodge cannot start again during the cooldown.
  const before = controller.x;
  controller.update(dt, 0.8, { dodgePressed: true, moveX: 1, moveZ: 0 });
  assert.equal(controller.dodge, null);
  assert.ok(Math.abs(controller.x - before) < 0.08);

  // Dodge travels roughly speed * duration * 0.825.
  const expected = DODGE.speed * DODGE.duration * (1 - 0.35 / 2);
  assert.ok(Math.abs(controller.x - expected) < 0.35, `dodge distance ${controller.x} vs ${expected}`);
});

test('HeroController: damage flinches, knocks back, grants invulnerability, and kills at zero', () => {
  const harness = makeHarness();
  const controller = harness.controller;
  const hits = [];
  const deaths = [];
  harness.events.on('heroHit', (hit) => hits.push(hit));
  harness.events.on('heroDied', (death) => deaths.push(death));

  // Attack first; being hit cancels the attack.
  stepHarness(harness, { attackPressed: true }, 1);
  assert.ok(controller.attack);
  const applied = controller.takeDamage(1, -1, 0);
  assert.equal(applied, true);
  assert.equal(controller.hp, 3);
  assert.equal(controller.attack, null);
  assert.equal(controller.action, 'flinch');
  assert.equal(controller.isInvulnerable(), true);
  assert.ok(controller.vx > 0, 'knocked away from the source');
  assert.ok(harness.game.hitPause > 0);
  assert.equal(hits.length, 1);

  // Subsequent hits during invulnerability are ignored.
  assert.equal(controller.takeDamage(1, -1, 0), false);
  assert.equal(controller.hp, 3);

  // Flinch animates once the short hit-pause clears, then returns to idle.
  stepHarness(harness, {}, 5);
  assert.equal(controller.rig.lastAnim.action, 'flinch');
  for (let i = 0; i < 60; i += 1) stepHarness(harness, {}, 1);
  assert.equal(controller.isInvulnerable(), false);
  assert.equal(controller.action, 'idle');

  // Three more damage events (spaced past invulnerability) kill the hero.
  controller.takeDamage(1, -1, 0);
  for (let i = 0; i < 60; i += 1) stepHarness(harness, {}, 1);
  controller.takeDamage(1, -1, 0);
  for (let i = 0; i < 60; i += 1) stepHarness(harness, {}, 1);
  const lethal = controller.takeDamage(1, -1, 0);
  assert.equal(lethal, true);
  assert.equal(controller.hp, 0);
  assert.equal(controller.dead, true);
  assert.equal(controller.action, 'dead');
  assert.equal(deaths.length, 1);
  assert.equal(controller.takeDamage(1, -1, 0), false);
});

test('HeroController: torch sweep fires once per swing and dodge, with radius scaling by torch tier', () => {
  const harness = makeHarness();
  const sweeps = [];
  harness.controller.onTorchSweep = (payload) => sweeps.push(payload);
  assert.equal(harness.controller.getTorchRecoilRadius(), 1.55);
  assert.equal(harness.controller.setTorchTier(2), 2.25);

  stepHarness(harness, { attackPressed: true }, 1);
  for (let i = 0; i < 40 && sweeps.length === 0; i += 1) stepHarness(harness, {}, 1);
  assert.equal(sweeps.length, 1);
  assert.equal(sweeps[0].source, 'sword');
  assert.equal(sweeps[0].step, 0);
  assert.ok(Math.abs(sweeps[0].radius - 2.25) < 1e-9);
  for (let i = 0; i < 80; i += 1) stepHarness(harness, {}, 1);
  assert.equal(sweeps.length, 1, 'one sweep per swing');

  harness.controller.setPosition(0, 0, 0);
  harness.controller.update(1 / 60, 2, { dodgePressed: true, moveX: 1, moveZ: 0 });
  assert.equal(sweeps.length, 2);
  assert.equal(sweeps[1].source, 'dodge');
  assert.ok(Math.abs(sweeps[1].radius - 2.25 * 0.92) < 1e-9);
  assert.equal(harness.controller.getInfo().torchTier, 2);
  assert.equal(harness.controller.getInfo().torchRecoilRadius, 2.25);
});
