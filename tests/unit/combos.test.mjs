import test from 'node:test';
import assert from 'node:assert/strict';

import { COMBOS, comboFor } from '../../src/game/combos.js';
import { applyStatus, hasStatus } from '../../src/game/statuses.js';
import { local, openRoom, practiceSim, stepFor } from './helpers.mjs';

/** The open room with the contestant at the origin, a 60-Health dummy 2 m away, and the combo events. */
function setup() {
  const sim = practiceSim();
  const me = local(sim).body;
  openRoom(sim);
  const spawn = (x, z, hp = 60) => sim.combat.byId(sim.combat.spawnDummy({ x, z, hp }).id);
  const dummy = spawn(0, 2);
  const combos = [];
  sim.game.events.on('combo', (payload) => combos.push(payload));
  const hit = (type, target = dummy, options = {}) => sim.combat.hurt(target, {
    amount: 20, type, source: me, x: 0, z: 0, ...options,
  });
  return { sim, me, dummy, spawn, hit, combos };
}

/** The one combo event a hit on the dummy at (0, 2) sends. */
const announced = (id, name, targetId) => [{ id, name, targetId, sourceId: 'c1', x: 0, z: 2 }];

test('the eight combos, in priority order', () => {
  assert.deepEqual(COMBOS.map(({ id }) => id), [
    'conducted', 'steamed', 'flare_up', 'reopened', 'kicked_while_down', 'piling_on', 'infected', 'overdose',
  ]);
  assert.ok(COMBOS.every(({ name }) => name.length <= 26));
  const { dummy } = setup();
  assert.equal(comboFor('shock', dummy), null);
  applyStatus(dummy, 'soaked', 9);
  assert.equal(comboFor('shock', dummy).id, 'conducted');
  assert.equal(comboFor('blunt', dummy), null);
});

test('Conducted hits half again and jumps to every other Soaked combatant within 3 m', () => {
  const { sim, me, dummy, spawn, hit, combos } = setup();
  const near = spawn(0, 4);
  const far = spawn(0, 6);
  const dry = spawn(1, 2);
  for (const target of [dummy, near, far, me]) applyStatus(target, 'soaked', 9);
  const hits = [];
  sim.game.events.on('hit', (payload) => hits.push(payload));

  const result = hit('shock');

  assert.deepEqual([result.combo, result.damage], ['conducted', 30]);
  assert.deepEqual([dummy.hp, near.hp, far.hp, dry.hp, me.hp], [30, 45, 60, 60, 64 - 15]);
  assert.ok([dummy, near, far, me].every((target) => hasStatus(target, 'soaked')));
  assert.deepEqual(combos, announced('conducted', 'Conducted', dummy.id));
  assert.deepEqual(hits.map(({ targetId, sourceId, type, combo }) => [targetId, sourceId, type, combo]), [
    [dummy.id, 'c1', 'shock', 'conducted'], [near.id, 'c1', 'shock', null],
  ]);
});

test('a Conducted jump is half of the Health the first target lost', () => {
  const { spawn, hit } = setup();
  const frail = spawn(5, 5, 10);
  const near = spawn(5, 6);
  applyStatus(frail, 'soaked', 9);
  applyStatus(near, 'soaked', 9);
  assert.equal(hit('shock', frail).damage, 10);
  assert.equal(near.hp, 55);
});

test('a kill by a Conducted jump is credited to the attacker', () => {
  const { sim, dummy, spawn, hit } = setup();
  const frail = spawn(0, 4, 5);
  applyStatus(dummy, 'soaked', 9);
  applyStatus(frail, 'soaked', 9);
  const kills = [];
  sim.game.events.on('kill', (kill) => kills.push(kill));

  hit('shock');

  assert.equal(kills.length, 1);
  assert.deepEqual(
    [kills[0].targetId, kills[0].by, kills[0].sourceId, kills[0].side],
    [frail.id, 'c1', 'c1', 'contestant'],
  );
});

test('a jump takes the attacker\'s own factor once, and can hurt the attacker', () => {
  const { me, dummy, spawn, hit } = setup();
  const near = spawn(0, 4);
  for (const target of [dummy, near, me]) applyStatus(target, 'soaked', 9);
  applyStatus(me, 'hyped', 9);
  assert.equal(hit('shock').damage, 38);
  assert.deepEqual([near.hp, me.hp], [60 - 19, 64 - 19]);
});

test('Steamed hits for less, ends Soaked and forbids Burning', () => {
  const { sim, dummy, hit, combos } = setup();
  applyStatus(dummy, 'soaked', 9);

  const result = hit('fire');
  if (!result.noBurning) sim.combat.applyStatus(dummy, 'burning', 4);

  assert.deepEqual([result.combo, result.noBurning, result.damage, dummy.hp], ['steamed', true, 15, 45]);
  assert.deepEqual(dummy.statuses, {});
  assert.deepEqual(combos, announced('steamed', 'Steamed', dummy.id));
});

test('Flare-Up hits harder and ends Poisoned', () => {
  const { dummy, hit, combos } = setup();
  applyStatus(dummy, 'poisoned', 9);
  const result = hit('fire');
  assert.deepEqual([result.combo, result.damage, dummy.hp], ['flare_up', 28, 32]);
  assert.equal('noBurning' in result, false);
  assert.equal(hasStatus(dummy, 'poisoned'), false);
  assert.deepEqual(combos, announced('flare_up', 'Flare-Up', dummy.id));
});

for (const [id, name, type, status, damage] of [
  ['reopened', 'Reopened', 'sharp', 'bleeding', 26],
  ['kicked_while_down', 'Kicked While Down', 'blunt', 'stunned', 30],
  ['piling_on', 'Piling On', 'emotional', 'demoralized', 26],
]) {
  test(`${name} hits harder and leaves ${status}`, () => {
    const { dummy, hit, combos } = setup();
    applyStatus(dummy, status, 9);
    const result = hit(type);
    assert.deepEqual([result.combo, result.damage, dummy.hp], [id, damage, 60 - damage]);
    assert.equal(hasStatus(dummy, status), true);
    assert.deepEqual(combos, announced(id, name, dummy.id));
  });
}

test('Infected adds Poisoned for 9 s', () => {
  const { dummy, hit, combos } = setup();
  applyStatus(dummy, 'bleeding', 9);
  const result = hit('toxic');
  assert.deepEqual([result.combo, result.damage, dummy.hp], ['infected', 20, 40]);
  assert.deepEqual([dummy.statuses.poisoned.time, dummy.statuses.poisoned.sourceId], [9, 'c1']);
  assert.deepEqual(combos, announced('infected', 'Infected', dummy.id));
});

test('Overdose hits a Poisoned target harder and leaves it Poisoned; Infected comes first', () => {
  const { dummy, spawn, hit, combos } = setup();
  const tough = spawn(3, 3, 600);
  applyStatus(tough, 'poisoned', 9);
  const result = hit('toxic', tough, { amount: 100 });
  assert.deepEqual([result.combo, result.damage, hasStatus(tough, 'poisoned')], ['overdose', 130, true]);
  assert.deepEqual(combos.map(({ name }) => name), ['Overdose']);
  applyStatus(dummy, 'poisoned', 9);
  applyStatus(dummy, 'bleeding', 9);
  assert.equal(hit('toxic').combo, 'infected');
});

test('the source\'s comboMult raises a combo\'s hit and not a plain one', () => {
  const { me, dummy, hit } = setup();
  me.mods = { comboMult: 1.5 };
  assert.equal(hit('blunt').damage, 20);
  applyStatus(dummy, 'stunned', 9);
  assert.equal(hit('blunt', dummy, { noCombo: true }).damage, 20);
  dummy.hp = 60;
  assert.equal(hit('blunt').damage, 45);
});

test('the source\'s spreadMult raises what Conducted passes on', () => {
  const { me, dummy, spawn, hit } = setup();
  me.mods = { spreadMult: 2 };
  const near = spawn(0, 4);
  for (const target of [dummy, near]) applyStatus(target, 'soaked', 9);
  assert.equal(hit('shock').damage, 30);
  assert.equal(near.hp, 30);
});

test('what Conducted passes on looks at nothing about whom it reaches', () => {
  const { me, dummy, spawn, hit } = setup();
  const near = spawn(0, 4);
  Object.assign(near, { weak: ['shock'], resist: [] });
  const hard = spawn(2, 2);
  hard.resist = ['shock'];
  for (const target of [dummy, near, hard]) applyStatus(target, 'soaked', 9);
  applyStatus(near, 'flagged', 9);
  applyStatus(hard, 'shielded', 9);
  applyStatus(me, 'demoralized', 9);
  me.mods = { comboMult: 2 };
  // 20 x 0.75 Demoralized x 1.5 x 2 = 45 off the struck one, and half of that, rounded, to each of the others.
  assert.equal(hit('shock').damage, 45);
  assert.deepEqual([near.hp, hard.hp], [60 - 23, 60 - 23]);
});

test('fire on a Soaked and Poisoned target is Steamed, not Flare-Up', () => {
  const { dummy, hit } = setup();
  applyStatus(dummy, 'poisoned', 9);
  applyStatus(dummy, 'soaked', 9);
  assert.equal(hit('fire').combo, 'steamed');
  assert.equal(hasStatus(dummy, 'poisoned'), true);
});

test('a combo lands on a contestant as on anything else', () => {
  const { me, hit, combos } = setup();
  applyStatus(me, 'stunned', 9);
  const result = hit('blunt', me, { source: null, x: 0, z: 1 });
  assert.deepEqual([result.combo, result.damage, me.hp], ['kicked_while_down', 30, 34]);
  assert.deepEqual(combos.map(({ targetId, sourceId }) => [targetId, sourceId]), [['c1', null]]);
});

test('no combo from a status tick, a blocked hit or a hit that asks for none', () => {
  const { sim, me, dummy, hit, combos } = setup();
  applyStatus(dummy, 'poisoned', 9);
  applyStatus(dummy, 'burning', 4);
  stepFor(sim, 1.05);
  // On 60 Health, Burning owes 1.6 a second and Poisoned 1.2: a point each.
  assert.equal(dummy.hp, 60 - 1 - 1);
  assert.equal(hasStatus(dummy, 'poisoned'), true);

  assert.deepEqual([hit('fire', dummy, { noCombo: true }).combo, dummy.hp], [null, 38]);

  const { id } = sim.floor.enemies.spawnEnemy('skeleton', { x: 0, z: 1.2, facing: Math.PI });
  const skeleton = sim.combat.byId(id);
  applyStatus(skeleton, 'bleeding', 9);
  assert.deepEqual([hit('sharp', skeleton, { source: me }).blocked, combos.length], [true, 0]);
});
