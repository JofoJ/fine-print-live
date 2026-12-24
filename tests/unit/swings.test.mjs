import test from 'node:test';
import assert from 'node:assert/strict';
import { BASIC_ATTACK } from '../../src/game/attacks.js';
import { GEAR } from '../../src/game/content/index.js';
import { ATTACK_ID, derive } from '../../src/game/derive.js';
import { newSheet, sheetAtLevel } from '../../src/game/sheet.js';
import { BARE_SWINGS, SWING_POWERS, swingsFor } from '../../src/game/swings.js';

const swingsOfKind = (kind) => swingsFor({ kind, type: 'blunt', stat: 'brawn', power: 1 });
const TIMES = ['windup', 'active', 'recovery'];
const force = (record) => record.effects.find(({ kind }) => kind === 'knockback').force;
const near = (actual, expected, label) => assert.ok(
  Math.abs(actual - expected) < 1e-9, `${label}: ${actual}, not ${expected}`,
);
const frozenThrough = (value) => value === null || typeof value !== 'object'
  || (Object.isFrozen(value) && Object.values(value).every(frozenThrough));

test('a blade is today\'s swing', () => {
  const blade = swingsOfKind('blade');
  assert.equal(blade.length, BASIC_ATTACK.length);
  for (const [step, today] of BASIC_ATTACK.entries()) {
    for (const key of [...TIMES, 'shape', 'heavy', 'hitPause', 'shake']) {
      assert.deepEqual(blade[step][key], today[key], `${key}, step ${step}`);
    }
    assert.equal(force(blade[step]), force(today), `knockback, step ${step}`);
  }
  assert.deepEqual(blade.map((record) => record.lunge), [0.32, 0.32, 0.48]);
});

test('a swing is an attack record', () => {
  const [, , third] = swingsFor({ weapon: 'stun_baton', kind: 'blade', type: 'shock', stat: 'smarts', power: 1.25 });
  assert.deepEqual(third, {
    id: ATTACK_ID,
    swing: 'blade',
    step: 2,
    pays: null,
    cost: 0,
    cooldown: 0,
    windup: 0.11,
    active: 0.14,
    recovery: 0.28,
    rooted: true,
    shape: { kind: 'arc', range: 1.75, arcHalf: Math.PI * 0.5 },
    effects: [
      { kind: 'damage', type: 'shock', power: 1.5, stat: 'smarts' },
      { kind: 'knockback', force: 4.4 },
    ],
    hits: 'foes',
    heavy: true,
    hitPause: 0.09,
    shake: 0.38,
    lunge: 0.48,
  });
  assert.deepEqual(SWING_POWERS, [0.6, 0.6, 1.2]);
  assert.deepEqual(swingsOfKind('heavy').map((record) => record.effects[0].power), SWING_POWERS);
});

test('the other kinds, against the blade', () => {
  const blade = swingsOfKind('blade');
  const rows = {
    fists: { time: 0.9, range: [1.25, 1.25, 1.25], arc: 1, knockback: 0.7, lunge: 1 },
    heavy: { time: 1.4, range: [1.65, 1.65, 1.85], arc: 1.25, knockback: 1.6, lunge: 1 },
    spear: { time: 1.1, range: [2.2, 2.2, 2.4], arc: 0.45, knockback: 1, lunge: 1 },
    ranged: { time: 1.1, knockback: 0.5, lunge: 0 },
  };
  for (const [kind, row] of Object.entries(rows)) {
    const swings = swingsOfKind(kind);
    for (const step of [0, 1, 2]) {
      const [record, base, label] = [swings[step], blade[step], `${kind}, step ${step}`];
      for (const key of TIMES) assert.equal(record[key], Number((base[key] * row.time).toFixed(4)), `${key}, ${label}`);
      if (row.range) {
        assert.equal(record.shape.kind, 'arc', label);
        assert.equal(record.shape.range, row.range[step], label);
        near(record.shape.arcHalf, base.shape.arcHalf * row.arc, `arcHalf, ${label}`);
      } else {
        assert.deepEqual(record.shape, { kind: 'projectile', range: 7, speed: 14, radius: 0.2, burst: 0 }, label);
      }
      near(force(record), force(base) * row.knockback, `knockback, ${label}`);
      near(record.lunge, base.lunge * row.lunge, `lunge, ${label}`);
      for (const key of ['heavy', 'hitPause', 'shake']) assert.equal(record[key], base[key], `${key}, ${label}`);
    }
    assert.deepEqual(swings.map((record) => record.heavy), [false, false, true], kind);
  }
});

test('swings are frozen data, one set for each attack', () => {
  const attack = { weapon: 'stun_baton', kind: 'blade', type: 'shock', stat: 'smarts', power: 1.25 };
  const swings = swingsFor(attack);
  assert.ok(frozenThrough(swings));
  assert.deepEqual(structuredClone(swings), swings);
  assert.equal(swingsFor({ ...attack }), swings);
  assert.equal(swingsFor({ ...attack, weapon: null }), swings);
  for (const change of [{ kind: 'spear' }, { type: 'fire' }, { stat: 'brawn' }, { power: 1.4 }]) {
    assert.notEqual(swingsFor({ ...attack, ...change }), swings, JSON.stringify(change));
  }
  assert.equal(swingsFor(derive(newSheet()).attack), BARE_SWINGS);
  for (const kind of ['whip', 'toString', undefined]) {
    assert.throws(() => swingsFor({ ...attack, kind }), TypeError);
  }
});

test('the numbers keep the spec\'s balance', () => {
  const duration = (swings) => swings.reduce((sum, record) => sum + TIMES.reduce((total, key) => total + record[key], 0), 0);
  const bladeTime = duration(swingsOfKind('blade'));
  /** Damage over a combo for each unit of time a blade's takes, for a guest at level 1. */
  const rate = (gear, fisticuffs = 1) => {
    const sheet = sheetAtLevel({ gear, fisticuffs });
    const { stats, attack, mods } = derive(sheet);
    const blended = duration(swingsFor(attack)) / bladeTime;
    return ((6 + 2 * stats[attack.stat] + sheet.level) * attack.power * mods.potency[ATTACK_ID]) / blended;
  };
  const about = (actual, expected, label) => assert.ok(
    Math.abs(actual / expected - 1) <= 0.05, `${label}: ${actual} against ${expected}`,
  );
  about(rate(['brass_knuckles']), rate(['dull_dagger']), 'knuckles and the dagger');
  about(rate(['preheated_gauntlets']), rate(['stun_baton']), 'gauntlets and the baton');
  about(rate([], 10), rate(['warm_sword']), 'trained bare hands and the sword');

  const others = Object.values(GEAR)
    .filter((gear) => gear.kind === 'weapon' && gear.attack.kind !== 'fists')
    .map((gear) => rate([gear.id]));
  assert.equal(others.length, 13);
  const lead = rate(['preheated_gauntlets'], 10) / Math.max(...others);
  assert.ok(lead >= 1.2 && lead <= 1.4, `trained gauntlets lead by ${lead}`);
});
