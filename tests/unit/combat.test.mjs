import test from 'node:test';
import assert from 'node:assert/strict';

import { EventBus } from '../../src/core/events.js';
import { resolveAttack } from '../../src/game/attacks.js';
import { CombatSystem } from '../../src/game/combat.js';
import { derive } from '../../src/game/derive.js';
import { newSheet } from '../../src/game/sheet.js';
import { STATUS_IDS } from '../../src/game/statuses.js';
import {
  DODGE,
  ContestantBody,
} from '../../src/game/contestantBody.js';
import { STATUS_COLORS, combatLabels } from '../../src/render/combatView.js';
import { CollisionWorld } from '../../src/world/collision.js';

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
  const ctx = { game, combat, events, collision, fields: null };
  const body = new ContestantBody({ id: 'c1', collision, ctx, events, x: 0, z: 0, facing: 0 });
  return { events, game, collision, combat, body };
}

/** Hurt the harness's contestant from a point, as a monster's swing does. */
function hurt({ combat, body }, amount, x, z) {
  return combat.hurt(body, { amount, type: 'blunt', x, z, knockback: 2.6, hitPause: 0.06, shake: 0.24 });
}

/** Mimics the fixed Game loop: hit-pause freezes contestant/combat simulation. */
function stepHarness(harness, intent = {}, steps = 1) {
  const dt = 1 / 60;
  for (let i = 0; i < steps; i += 1) {
    if (harness.game.hitPause > 0) {
      harness.game.hitPause = Math.max(0, harness.game.hitPause - dt);
      continue;
    }
    harness.body.update(dt, i / 60, intent);
    harness.combat.update(dt, i / 60);
  }
}

test('resolveAttack: arc hits, damage, knockback, hit-pause, flash, kill, and events', () => {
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
  const ctx = { game, combat, events, collision, fields: null };
  const swing = ({ z = 0, facing = 0, comboStep, range, arcHalf, damage, force, ...rest }) => resolveAttack(ctx, {
    source: null,
    origin: { x: 0, z },
    facing,
    comboStep,
    record: {
      shape: { kind: 'arc', range, arcHalf },
      effects: [{ kind: 'damage', type: 'sharp', amount: damage }, { kind: 'knockback', force }],
      hits: 'foes',
      heavy: false,
      hitPause: 0,
      shake: 0,
      ...rest,
    },
  });
  const dummy = combat.spawnDummy({ x: 0, z: 1.2, hp: 3 });
  assert.equal(dummy.hp, 3);
  assert.equal(dummy.alive, true);

  const hits = swing({
    range: 1.5, arcHalf: Math.PI / 3, damage: 1, force: 3, hitPause: 0.05, shake: 0.2, comboStep: 0,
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
  const misses = swing({
    facing: Math.PI, range: 1.5, arcHalf: Math.PI / 3, damage: 1, force: 3, hitPause: 0.05, shake: 0.2, comboStep: 1,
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
  const lethal = swing({
    z: target.z - 0.8, range: 1.5, arcHalf: Math.PI / 2, damage: 5, force: 4, hitPause: 0.08, shake: 0.3, comboStep: 2, heavy: true,
  });
  assert.equal(lethal.length, 1);
  assert.equal(lethal[0].killed, true);
  assert.equal(target.alive, false);
  assert.equal(target.hp, 0);
  assert.equal(seen.filter((entry) => entry.type === 'kill').length, 1);
  assert.equal(swing({
    z: target.z - 0.8, range: 2, arcHalf: Math.PI, damage: 1, force: 1, comboStep: 0,
  }).length, 0);
  assert.equal(combat.getInfo().killCount, 1);
});

test('ContestantBody: three-hit combo chains, damages a dummy, and pauses on hit', () => {
  const harness = makeHarness();
  const dummy = harness.combat.spawnDummy({ x: 0, z: 1.05, hp: 40 });
  const hits = [];
  const kills = [];
  harness.events.on('hit', (hit) => hits.push(hit));
  harness.events.on('kill', (kill) => kills.push(kill));

  // Start the first swing.
  stepHarness(harness, { attackPressed: true }, 1);
  assert.ok(harness.body.attack);
  assert.equal(harness.body.attack.step, 0);
  assert.equal(harness.body.action, 'attack');
  assert.equal(harness.body.pose.action, 'attack');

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
  assert.equal(hits[0].damage, 10);
  assert.equal(harness.combat.targets.get(dummy.id).hp, 30);

  // Let the swing finish; the combo window stays open for a short beat.
  for (let i = 0; i < 60 && harness.body.attack; i += 1) stepHarness(harness, {}, 1);
  assert.equal(harness.body.attack, null);
  assert.ok(harness.body.comboResetTimer > 0);
  assert.equal(harness.body.comboStep, 0);

  // Second press starts step 1, then a buffered press during recovery chains step 2.
  stepHarness(harness, { attackPressed: true }, 1);
  assert.equal(harness.body.attack.step, 1);
  stepHarness(harness, {}, 10);
  stepHarness(harness, { attackPressed: true }, 1);
  assert.equal(harness.body.attack.queued, true);
  for (let i = 0; i < 120 && hits.length < 2; i += 1) stepHarness(harness, {}, 1);
  assert.equal(hits.length, 2);
  assert.equal(hits[1].comboStep, 1);
  for (let i = 0; i < 80 && harness.body.attack?.step !== 2; i += 1) stepHarness(harness, {}, 1);
  assert.equal(harness.body.attack.step, 2);
  assert.equal(harness.body.pose.attackIndex, 2);

  // Heavy finisher deals 20, kills the 40 Health dummy, and emits kill.
  for (let i = 0; i < 120 && kills.length === 0; i += 1) stepHarness(harness, {}, 1);
  assert.equal(hits.length, 3);
  assert.equal(hits[2].comboStep, 2);
  assert.equal(hits[2].heavy, true);
  assert.equal(hits[2].damage, 20);
  assert.equal(hits[2].killed, true);
  assert.equal(kills.length, 1);
  assert.equal(kills[0].by, 'c1');
  assert.equal(harness.combat.targets.get(dummy.id).alive, false);
  assert.ok(harness.body.z > 0, 'attacks lunge the contestant forward (+Z)');
});

test('ContestantBody: dodge rolls with i-frames, a cooldown, and ends in a short recovery', () => {
  const harness = makeHarness();
  const body = harness.body;
  const dt = 1 / 60;

  // Hold movement right and dodge: the roll goes right and tumbles the pose.
  body.update(dt, 0, { dodgePressed: true, moveX: 1, moveZ: 0 });
  assert.ok(body.dodge);
  assert.equal(body.action, 'dodge');
  assert.equal(body.pose.action, 'roll');
  assert.equal(body.isInvulnerable(), false);

  let sawInvulnerable = false;
  let blockedDamage = false;
  for (let i = 0; i < 10; i += 1) {
    body.update(dt, i * dt, { moveX: 1, moveZ: 0 });
    if (body.isInvulnerable()) {
      sawInvulnerable = true;
      blockedDamage = hurt(harness, 16, body.x - 1, body.z) === null;
    }
  }
  assert.equal(sawInvulnerable, true);
  assert.equal(blockedDamage, true);
  assert.equal(body.hp, 64);
  assert.ok(body.x > 0.6, `dodge did not travel: ${body.x}`);

  for (let i = 0; i < 16; i += 1) body.update(dt, 0.2 + i * dt, {});
  assert.equal(body.dodge, null);
  assert.equal(body.action, 'idle');
  assert.ok(body.dodgeCooldown > 0);
  assert.equal(body.isInvulnerable(), false);

  // A dodge cannot start again during the cooldown.
  const before = body.x;
  body.update(dt, 0.8, { dodgePressed: true, moveX: 1, moveZ: 0 });
  assert.equal(body.dodge, null);
  assert.ok(Math.abs(body.x - before) < 0.08);

  // Dodge travels roughly speed * duration * 0.825.
  const expected = DODGE.speed * DODGE.duration * (1 - 0.35 / 2);
  assert.ok(Math.abs(body.x - expected) < 0.35, `dodge distance ${body.x} vs ${expected}`);
});

test('ContestantBody: damage flinches, knocks back, grants invulnerability, and kills at zero', () => {
  const harness = makeHarness();
  const body = harness.body;
  const hits = [];
  const deaths = [];
  harness.events.on('contestantHit', (hit) => hits.push(hit));
  harness.events.on('contestantDied', (death) => deaths.push(death));

  // Attack first; being hit cancels the attack.
  stepHarness(harness, { attackPressed: true }, 1);
  assert.ok(body.attack);
  const applied = hurt(harness, 16, -1, 0);
  assert.equal(applied.damage, 16);
  assert.equal(body.hp, 48);
  assert.equal(body.attack, null);
  assert.equal(body.action, 'flinch');
  assert.equal(body.isInvulnerable(), true);
  assert.ok(body.vx > 0, 'knocked away from the source');
  assert.ok(harness.game.hitPause > 0);
  assert.equal(hits.length, 1);
  assert.equal(hits[0].id, 'c1');

  // Subsequent hits during invulnerability are ignored.
  assert.equal(hurt(harness, 16, -1, 0), null);
  assert.equal(body.hp, 48);

  // Flinch animates once the short hit-pause clears, then returns to idle.
  stepHarness(harness, {}, 5);
  assert.equal(body.pose.action, 'flinch');
  for (let i = 0; i < 60; i += 1) stepHarness(harness, {}, 1);
  assert.equal(body.isInvulnerable(), false);
  assert.equal(body.action, 'idle');

  // Three more damage events (spaced past invulnerability) kill the contestant.
  hurt(harness, 16, -1, 0);
  for (let i = 0; i < 60; i += 1) stepHarness(harness, {}, 1);
  hurt(harness, 16, -1, 0);
  for (let i = 0; i < 60; i += 1) stepHarness(harness, {}, 1);
  const lethal = hurt(harness, 16, -1, 0);
  assert.equal(lethal.killed, true);
  assert.equal(body.hp, 0);
  assert.equal(body.dead, true);
  assert.equal(body.action, 'dead');
  assert.deepEqual(deaths.map(({ id }) => id), ['c1']);
  assert.equal(hurt(harness, 16, -1, 0), null);
});

test('ContestantBody: torch sweep fires once per swing and dodge, with radius scaling by torch tier', () => {
  const harness = makeHarness();
  const sweeps = [];
  harness.body.onTorchSweep = (payload) => sweeps.push(payload);
  assert.equal(harness.body.getTorchRecoilRadius(), 1.55);
  assert.equal(harness.body.setTorchTier(2), 2.25);

  stepHarness(harness, { attackPressed: true }, 1);
  for (let i = 0; i < 40 && sweeps.length === 0; i += 1) stepHarness(harness, {}, 1);
  assert.equal(sweeps.length, 1);
  assert.equal(sweeps[0].source, 'sword');
  assert.equal(sweeps[0].step, 0);
  assert.ok(Math.abs(sweeps[0].radius - 2.25) < 1e-9);
  for (let i = 0; i < 80; i += 1) stepHarness(harness, {}, 1);
  assert.equal(sweeps.length, 1, 'one sweep per swing');

  harness.body.setPosition(0, 0, 0);
  harness.body.update(1 / 60, 2, { dodgePressed: true, moveX: 1, moveZ: 0 });
  assert.equal(sweeps.length, 2);
  assert.equal(sweeps[1].source, 'dodge');
  assert.ok(Math.abs(sweeps[1].radius - 2.25 * 0.92) < 1e-9);
  assert.equal(harness.body.getInfo().torchTier, 2);
  assert.equal(harness.body.getInfo().torchRecoilRadius, 2.25);
});

test('a dummy immune to Poisoned never takes it, by hand or from Infected', () => {
  const { combat } = makeHarness();
  const dummy = combat.byId(combat.spawnDummy({ x: 0, z: 2, immune: ['poisoned'] }).id);
  assert.equal(combat.applyStatus(dummy, 'poisoned', 5), false);
  combat.applyStatus(dummy, 'bleeding', 5);
  assert.equal(combat.hurt(dummy, { amount: 4, type: 'toxic', x: 0, z: 0 }).combo, 'infected');
  assert.deepEqual(Object.keys(dummy.statuses), ['bleeding']);
});

test('a status from a contestant wakes a monster, whatever stands in for its source', () => {
  const { combat } = makeHarness();
  const dummy = combat.byId(combat.spawnDummy({ x: 0, z: 2 }).id);
  let woken = 0;
  dummy.onProvoked = () => { woken += 1; };
  combat.applyStatus(dummy, 'taunted', 5, { source: { id: 'trap', side: null } });
  assert.equal(woken, 0);
  combat.applyStatus(dummy, 'flagged', 5, { source: { id: 'c9', side: 'contestant' } });
  assert.equal(woken, 1);
  assert.equal(dummy.statuses.flagged.sourceId, 'c9');
});

test('the label over a target shows each of the eleven statuses in its color', () => {
  const { combat } = makeHarness();
  const dummy = combat.byId(combat.spawnDummy({ x: 0, z: 2 }).id);
  dummy.statuses = Object.fromEntries(STATUS_IDS.map((id) => [id, { time: 1 }]));
  const [{ lines }] = combatLabels({ combatants: () => [dummy] });
  assert.deepEqual(lines, STATUS_IDS.map((id) => ({ text: id.toUpperCase(), color: STATUS_COLORS[id] })));
  assert.ok(STATUS_IDS.every((id) => /^#[0-9a-f]{6}$/.test(STATUS_COLORS[id])));
  assert.deepEqual(
    [STATUS_COLORS.taunted, STATUS_COLORS.flagged, STATUS_COLORS.stuffed],
    ['#ff9a6a', '#ff5fa8', '#c9b48a'],
  );
});

test('a contestant keeps its own copy of the lists, and pays for a dodge less the discount', () => {
  const lists = { weak: ['fire'], resist: ['blunt'], immune: ['bleeding'] };
  const body = new ContestantBody({ id: 'c1', collision: makeWorld() });
  body.applyDerived({ ...derive(newSheet()), ...lists, dodgeDiscount: 2 }, 1);
  for (const [name, list] of Object.entries(lists)) {
    assert.deepEqual(body[name], list);
    assert.notEqual(body[name], list);
  }
  body.spend('stamina', body.stamina - 8); // enough at the discount, short of the full price
  assert.equal(body.canRollWithin(0), true);
  body.update(1 / 60, 0, { dodgePressed: true });
  assert.equal(body.action, 'dodge');
  assert.equal(body.stamina, 0);
});

test('an exact half rounds up, however floating point leaves it', () => {
  const combat = new CombatSystem({});
  const dummy = combat.byId(combat.spawnDummy({ hp: 100 }).id);
  combat.applyStatus(dummy, 'shielded', 9);
  assert.equal(combat.hurt(dummy, { amount: 45, type: 'blunt', x: 0, z: 1 }).damage, 32, '45 x 0.7');
});

test('the label over a Slowed target says so, under no other line but above its statuses', () => {
  const { combat } = makeHarness();
  const dummy = combat.byId(combat.spawnDummy({ x: 0, z: 2, name: 'PLAIN' }).id);
  combat.applyStatus(dummy, 'soaked', 5);
  dummy.slowed = 2;
  const [{ lines }] = combatLabels(combat);
  // Lines run from the bottom up: the name, the status, then the Slow.
  assert.deepEqual(lines.map(({ text }) => text), ['PLAIN', 'SOAKED', 'SLOWED']);
  assert.equal(lines.at(-1).color, '#9fb4c8');

  dummy.slowed = 0;
  assert.deepEqual(combatLabels(combat)[0].lines.map(({ text }) => text), ['PLAIN', 'SOAKED']);
});

test('a Slowed monster with no status is labelled', () => {
  const monster = { kind: 'skeleton', side: 'monster', x: 1, z: 2, statuses: {}, slowed: 0.5 };
  assert.deepEqual(combatLabels({ combatants: () => [monster] }), [
    { x: 1, y: 1.7, z: 2, lines: [{ text: 'SLOWED', color: '#9fb4c8' }] },
  ]);
});
