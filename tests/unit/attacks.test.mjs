import test from 'node:test';
import assert from 'node:assert/strict';

import { BASIC_ATTACK, applyEffects, damageOf, resolveAttack } from '../../src/game/attacks.js';
import { aimPoint, clampToRange, inArc, inCircle } from '../../src/game/shapes.js';
import { applyStatus, hasStatus } from '../../src/game/statuses.js';
import { local, practiceSim, press, stepFor } from './helpers.mjs';

/** The practice room with the contestant at the origin, facing +z, and one dummy ahead. */
function setup() {
  const sim = practiceSim();
  const me = local(sim).body;
  me.setPosition(0, 0, 0);
  const spawn = (x, z, hp = 60) => sim.combat.byId(sim.combat.spawnDummy({ x, z, hp }).id);
  const monster = (kind, options) => sim.combat.byId(sim.floor.enemies.spawnEnemy(kind, options).id);
  const attack = (record, options = {}) => resolveAttack(me.ctx, {
    source: me, record, origin: { x: me.x, z: me.z }, facing: me.facing, ...options,
  });
  return { sim, me, dummy: spawn(0, 1.2), spawn, monster, attack };
}

/** A record with only what a test cares about. */
function recordOf(shape, effects, fields = {}) {
  return {
    id: 'test', name: 'Test', pays: null, cost: 0, cooldown: 0, windup: 0, active: 0, recovery: 0, rooted: false,
    shape, effects, hits: 'foes', heavy: false, hitPause: 0, shake: 0, ...fields,
  };
}

const ARC = { kind: 'arc', range: 1.5, arcHalf: Math.PI / 3 };
const blunt = (base, fields = {}) => ({ kind: 'damage', type: 'blunt', base, ...fields });

/** Swing until the combo has gone round once, with the dummy 1.2 m ahead for each swing. */
function swingThrice(sim) {
  const me = local(sim).body;
  const dummy = sim.combat.combatants().find(({ kind }) => kind === 'dummy');
  for (let i = 0; i < 3; i += 1) {
    dummy.x = me.x + Math.sin(me.facing) * 1.2;
    dummy.z = me.z + Math.cos(me.facing) * 1.2;
    dummy.vx = 0;
    dummy.vz = 0;
    press(sim, 'attackPressed');
    sim.game.step();
    assert.equal(me.attack?.step, i);
    for (let tick = 0; tick < 120 && me.attack; tick += 1) sim.game.step();
    assert.equal(me.attack, null);
  }
}

test('a basic attack is 10, 10, then 20 sharp at Brawn 5, and scales with Brawn', () => {
  const { sim, me, dummy } = setup();
  const hits = [];
  sim.game.events.on('hit', (h) => hits.push(h.damage));
  swingThrice(sim);
  assert.deepEqual(hits, [10, 10, 20]);
  me.stats.brawn = 10; hits.length = 0; dummy.hp = dummy.maxHp = 600;
  swingThrice(sim);
  assert.deepEqual(hits, [18, 18, 36]);
});

test('the basic attack tells of itself as a swing, with its step and weight', () => {
  const { sim, me, dummy, attack } = setup();
  const seen = [];
  for (const type of ['swingHit', 'swingMiss', 'hit']) {
    sim.game.events.on(type, (payload) => seen.push({ type, payload }));
  }
  attack(BASIC_ATTACK[2], { comboStep: 2 });
  attack(BASIC_ATTACK[0], { comboStep: 0, facing: Math.PI });
  const swing = { sourceId: 'c1', side: 'contestant', x: 0, z: 0 };
  assert.deepEqual(seen.map(({ type }) => type), ['hit', 'swingHit', 'swingMiss']);
  const [{ payload: hit }] = seen;
  assert.deepEqual([hit.targetId, hit.type, hit.comboStep, hit.heavy], [dummy.id, 'sharp', 2, true]);
  assert.deepEqual(seen[1].payload, { hits: 1, blocked: 0, ...swing, facing: 0, comboStep: 2, heavy: true });
  assert.deepEqual(seen[2].payload, { ...swing, facing: Math.PI, comboStep: 0, heavy: false });
  assert.equal(me.hp, me.maxHp);
});

test('an arc hits what is inside it and nothing behind', () => {
  const { dummy, spawn, attack } = setup();
  const behind = spawn(0, -1.2);
  const far = spawn(0, 3);
  const results = attack(recordOf(ARC, [blunt(10)]));
  assert.deepEqual(results.map(({ targetId }) => targetId), [dummy.id]);
  assert.deepEqual([dummy.hp, behind.hp, far.hp], [50, 60, 60]);
});

test("a cone reaches as an arc does, without a swing's events", () => {
  const { sim, dummy, spawn, attack } = setup();
  spawn(1.2, 0);
  const swings = [];
  for (const type of ['swingHit', 'swingMiss']) sim.game.events.on(type, () => swings.push(type));
  const results = attack(recordOf({ kind: 'cone', range: 4.5, arcHalf: Math.PI * 0.22 }, [blunt(10)]));
  assert.deepEqual(results.map(({ targetId }) => targetId), [dummy.id]);
  assert.deepEqual(swings, []);
});

test("hits: 'all' reaches the source; 'foes' does not; 'self' reaches only the source", () => {
  const expected = { foes: ['dummy-1'], all: ['c1', 'dummy-1'], self: ['c1'] };
  for (const [hits, ids] of Object.entries(expected)) {
    const { attack } = setup();
    const results = attack(recordOf({ kind: 'circle', radius: 2, range: 0 }, [blunt(10)], { hits }));
    assert.deepEqual(results.map(({ targetId }) => targetId), ids, hits);
  }
});

test("a monster's foes are the contestants", () => {
  const { me, dummy, monster, attack } = setup();
  const rat = monster('rat', { x: 1, z: 0 });
  const record = recordOf({ kind: 'circle', radius: 3, range: 0 }, [blunt(10, { stat: 'brawn', scale: 9 })]);
  const results = attack(record, { source: rat, origin: rat });
  assert.deepEqual(results.map(({ targetId, damage }) => [targetId, damage]), [['c1', 10]]);
  assert.deepEqual([me.hp, dummy.hp], [54, 60]);
});

test('a circle lands on the aim point it is given, or at its range ahead with no aim', () => {
  const circle = recordOf({ kind: 'circle', radius: 0.5, range: 3 }, [blunt(10)]);
  const { dummy, spawn, attack } = setup();
  const side = spawn(3, 0);
  const ahead = spawn(0, 3);
  attack(circle, { aim: { x: 0, z: 1 } });
  assert.deepEqual([dummy.hp, side.hp, ahead.hp], [50, 60, 60]);
  attack(circle, { aim: { x: 5, z: 0 } });
  assert.deepEqual([dummy.hp, side.hp, ahead.hp], [50, 60, 60], 'an aim is not held to the range again');
  attack(circle);
  assert.deepEqual([dummy.hp, side.hp, ahead.hp], [50, 60, 50]);
});

test('a circle pushes away from its centre', () => {
  const { dummy, attack } = setup();
  attack(recordOf({ kind: 'circle', radius: 1, range: 3 }, [blunt(10), { kind: 'knockback', force: 4 }]), {
    aim: { x: 0, z: 2 },
  });
  assert.ok(Math.abs(dummy.vz + 4) < 1e-9, `pushed at ${dummy.vz}`);
});

test('a self record reaches its source, and an unknown shape or effect is refused', () => {
  const { me, attack } = setup();
  me.hp = 40;
  const heal = (amount) => recordOf({ kind: 'self' }, [
    { kind: 'heal', amount, seconds: 0 }, { kind: 'status', id: 'hyped', seconds: 8 },
  ], { hits: 'self' });
  assert.deepEqual(attack(heal(10)), [{ damage: 0 }]);
  assert.deepEqual([me.hp, me.statuses.hyped.time, me.statuses.hyped.sourceId], [50, 8, 'c1']);
  attack(heal(99));
  assert.equal(me.hp, me.maxHp);
  assert.throws(() => attack(recordOf({ kind: 'spiral' }, [])), TypeError);
  assert.throws(() => attack(recordOf(ARC, [{ kind: 'applause' }])), TypeError);
});

test('a blocked hit applies no status', () => {
  const { me, dummy, monster, attack } = setup();
  const skeleton = monster('skeleton', { x: 0, z: 1.2, facing: Math.PI });
  const [onDummy, onSkeleton] = attack(recordOf(ARC, [
    { kind: 'damage', type: 'sharp', base: 10 },
    { kind: 'status', id: 'bleeding', seconds: 5 },
  ]));
  assert.deepEqual([onDummy.blocked, onSkeleton.blocked], [false, true]);
  assert.deepEqual([hasStatus(dummy, 'bleeding'), hasStatus(skeleton, 'bleeding')], [true, false]);
  assert.deepEqual([dummy.statuses.bleeding.time, dummy.statuses.bleeding.sourceId], [5, me.id]);
});

test('a hit that does not land applies nothing', () => {
  const { me, monster, attack } = setup();
  const rat = monster('rat', { x: 0, z: 1 });
  me.hurtInvuln = 1;
  const record = recordOf(ARC, [blunt(10), { kind: 'status', id: 'bleeding', seconds: 5 }]);
  assert.deepEqual(attack(record, { source: rat, origin: rat, facing: Math.PI }), []);
  assert.equal(hasStatus(me, 'bleeding'), false);
});

test('fire on a Soaked target sets nothing alight', () => {
  const { dummy, spawn, attack } = setup();
  const dry = spawn(0.3, 1.2);
  applyStatus(dummy, 'soaked', 9);
  attack(recordOf(ARC, [
    { kind: 'damage', type: 'fire', base: 10 },
    { kind: 'status', id: 'burning', seconds: 4 },
    { kind: 'status', id: 'demoralized', seconds: 4 },
  ]));
  assert.deepEqual(Object.keys(dummy.statuses), ['demoralized']);
  assert.deepEqual(Object.keys(dry.statuses), ['burning', 'demoralized']);
});

test('damage from behind is multiplied', () => {
  const damageAt = (facing) => {
    const { me, monster } = setup();
    const rat = monster('rat', { x: 0, z: 1, facing, hp: 100 });
    return applyEffects(me.ctx, {
      source: me, target: rat, record: recordOf(ARC, [blunt(10, { behind: 1.5 })]), from: me,
    }).damage;
  };
  const degrees = Math.PI / 180;
  assert.equal(damageAt(0), 15);
  assert.equal(damageAt(Math.PI), 10);
  assert.deepEqual([damageAt(59 * degrees), damageAt(-59 * degrees)], [15, 15]);
  assert.deepEqual([damageAt(61 * degrees), damageAt(-61 * degrees)], [10, 10]);

  const { attack } = setup();
  assert.equal(attack(recordOf(ARC, [blunt(10, { behind: 1.5 })]))[0].damage, 10, 'a dummy faces nowhere');
});

test('an interrupt cancels a monster wind-up', () => {
  const swingWithin = (interrupted) => {
    const { sim, me, monster, attack } = setup();
    const skeleton = monster('skeleton', { x: 0, z: 1.2, facing: Math.PI, attackCooldown: 0 });
    for (let i = 0; i < 60 && skeleton.state !== 'windup'; i += 1) sim.game.step();
    stepFor(sim, 0.3);
    assert.equal(skeleton.state, 'windup');
    if (interrupted) {
      attack(recordOf({ kind: 'circle', radius: 3, range: 0 }, [{ kind: 'interrupt' }]));
      assert.deepEqual([skeleton.state, skeleton.telegraph], ['idle', 0]);
      assert.ok(skeleton.attackCooldown >= 1);
    }
    stepFor(sim, 1);
    const early = me.hp;
    stepFor(sim, 1);
    return [early, me.hp];
  };
  assert.equal(swingWithin(false)[0], 52);
  assert.deepEqual(swingWithin(true), [64, 52]);
});

test("an interrupt drops a boss's attack, and leaves a monster that is not winding up alone", () => {
  const { sim, monster, attack } = setup();
  const boss = monster('bone-colossus', { x: 0, z: 1.8, facing: Math.PI, attackCooldown: 0 });
  const interrupt = recordOf({ kind: 'circle', radius: 3, range: 0 }, [{ kind: 'interrupt' }]);
  attack(interrupt);
  assert.equal(boss.attackCooldown, 0);
  for (let i = 0; i < 60 && boss.state !== 'windup'; i += 1) sim.game.step();
  assert.ok(boss.attack);
  attack(interrupt);
  assert.deepEqual([boss.state, boss.attack, boss.telegraphRadius], ['idle', null, 0]);
  assert.doesNotThrow(() => stepFor(sim, 0.5));
});

test('damageOf adds the stat of the source, if it has one', () => {
  const effect = { kind: 'damage', type: 'sharp', base: 4, stat: 'brawn', scale: 3.2 };
  assert.equal(damageOf(effect, { stats: { brawn: 5 } }), 20);
  assert.equal(damageOf(effect, {}), 4);
  assert.equal(damageOf(effect, null), 4);
  assert.equal(damageOf({ kind: 'damage', type: 'sharp', base: 7 }, { stats: { brawn: 5 } }), 7);
});

test('the shapes measure from the edge of the target', () => {
  const origin = { x: 1, z: 1 };
  const at = (x, z) => ({ x, z, radius: 0.5 });
  assert.equal(inCircle(origin, 2, at(1, 3.4)), true);
  assert.equal(inCircle(origin, 2, at(1, 3.6)), false);
  assert.equal(inArc(origin, 0, 2, 0.1, at(1, 3.4)), true);
  assert.equal(inArc(origin, 0, 2, 0.1, at(1, 3.6)), false);
  assert.equal(inArc(origin, 0, 2, 0.1, at(2, 2)), false);
  assert.equal(inArc(origin, Math.PI / 4, 2, 0.1, at(2, 2)), true);
  assert.equal(inArc(origin, Math.PI, 2, 0.1, at(1, 1)), true, 'on the same spot');
});

test('an aim point is held to the range, and falls ahead with no aim', () => {
  const origin = { x: 1, z: 1 };
  assert.deepEqual(clampToRange(origin, { x: 2, z: 1 }, 3), { x: 2, z: 1 });
  assert.deepEqual(clampToRange(origin, { x: 11, z: 1 }, 3), { x: 4, z: 1 });
  assert.deepEqual(clampToRange(origin, { x: 11, z: 1 }, 0), { x: 1, z: 1 });
  assert.deepEqual(clampToRange(origin, { x: 1, z: 1 }, 3), { x: 1, z: 1 });
  assert.deepEqual(aimPoint(origin, 0, { hasAim: true, aimX: 1, aimZ: -9 }, 3), { x: 1, z: -2 });
  assert.deepEqual(aimPoint(origin, 0, { hasAim: false, aimX: 0, aimZ: 0 }, 3), { x: 1, z: 4 });
  assert.deepEqual(aimPoint(origin, 0, null, 3), { x: 1, z: 4 });
});
