import test from 'node:test';
import assert from 'node:assert/strict';
import { GEAR } from '../../src/game/content/index.js';
import { ATTACK_ID, derive } from '../../src/game/derive.js';
import { newSheet, pointsEarned, sheetAtLevel } from '../../src/game/sheet.js';
import { ATTACK_MP_PER_SECOND, BARE_SWINGS, SWING_POWERS, swingsFor } from '../../src/game/swings.js';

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
  const today = [
    { times: [0.09, 0.11, 0.17], range: 1.55, arcHalf: Math.PI * 0.38, force: 2.3, heavy: false, hitPause: 0.05, shake: 0.2 },
    { times: [0.08, 0.11, 0.19], range: 1.55, arcHalf: Math.PI * 0.42, force: 2.4, heavy: false, hitPause: 0.055, shake: 0.22 },
    { times: [0.11, 0.14, 0.28], range: 1.75, arcHalf: Math.PI * 0.5, force: 4.4, heavy: true, hitPause: 0.09, shake: 0.38 },
  ];
  assert.equal(blade.length, today.length);
  for (const [step, { times, range, arcHalf, force: knockback, ...rest }] of today.entries()) {
    assert.deepEqual(TIMES.map((key) => blade[step][key]), times, `times, step ${step}`);
    assert.deepEqual(blade[step].shape, { kind: 'arc', range, arcHalf }, `shape, step ${step}`);
    assert.equal(force(blade[step]), knockback, `knockback, step ${step}`);
    for (const [key, value] of Object.entries(rest)) assert.equal(blade[step][key], value, `${key}, step ${step}`);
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
    taps: 1,
    effects: [
      { kind: 'damage', type: 'shock', power: 1.5, stat: 'smarts' },
      { kind: 'knockback', force: 4.4 },
      { kind: 'restore', to: 'self', quiet: true, mp: Number((ATTACK_MP_PER_SECOND * 0.53).toFixed(4)) },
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
    heavy: { time: 1.4, range: [1.65, 1.65, 1.85], arc: 1.25, knockback: 1.6, lunge: 1, weight: 1.4 },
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
      assert.equal(record.heavy, base.heavy, label);
      for (const key of ['hitPause', 'shake']) near(record[key], base[key] * (row.weight ?? 1), `${key}, ${label}`);
    }
    assert.deepEqual(swings.map((record) => record.heavy), [false, false, true], kind);
  }
});

test('every kind of weapon gives back the same MP a second', () => {
  for (const kind of ['fists', 'blade', 'heavy', 'spear', 'ranged']) {
    const swings = swingsOfKind(kind);
    const seconds = swings.reduce((sum, swing) => sum + swing.windup + swing.active + swing.recovery, 0);
    const mp = swings.reduce((sum, swing) => sum + swing.effects.find((effect) => effect.kind === 'restore').mp, 0);
    assert.ok(Math.abs(mp / seconds - ATTACK_MP_PER_SECOND) < 1e-3, `${kind}: ${mp / seconds}`);
  }
});

test('swings are frozen data, one set for each attack', () => {
  const attack = { weapon: 'stun_baton', kind: 'blade', type: 'shock', stat: 'smarts', power: 1.25 };
  const swings = swingsFor(attack);
  assert.ok(frozenThrough(swings));
  assert.deepEqual(structuredClone(swings), swings);
  assert.equal(swingsFor({ ...attack }), swings);
  assert.equal(swingsFor({ ...attack, weapon: null }), swings);
  for (const change of [{ kind: 'spear' }, { type: 'fire' }, { stat: 'brawn' }, { power: 1.4 }, { pace: 0.8 }]) {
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
  /** Damage over a combo for each unit of time a blade's takes, with `spent` points in the stat it is built for. */
  const rate = ({ level, spent }, gearId, fisticuffs = 1) => {
    const made = sheetAtLevel({ level, gear: gearId ? [gearId] : [], fisticuffs });
    const stat = gearId ? GEAR[gearId].attack.stat : 'brawn';
    const sheet = { ...made, stats: { ...made.stats, [stat]: made.stats[stat] + spent } };
    const { stats, attack, mods } = derive(sheet);
    const blended = duration(swingsFor(attack)) / bladeTime;
    return ((6 + 2 * stats[attack.stat] + level) * attack.power * mods.potency[ATTACK_ID]) / blended;
  };
  const between = (ratio, low, high, label) => assert.ok(ratio >= low && ratio <= high, `${label}: ${ratio}`);

  const others = Object.values(GEAR)
    .filter((gear) => gear.kind === 'weapon' && gear.attack.kind !== 'fists')
    .map((gear) => gear.id);
  assert.equal(others.length, 19);
  // Nobody has a sword of Floor 6 at level 10, so the later ones are held against the levels of their own floor.
  const upTo = (floor) => others.filter((id) => GEAR[id].floor <= floor);

  // A weapon's flat stats matter less as a contestant grows and a multiplier does not, so level 1 alone proves little.
  const builds = [1, 4, 7, 10].flatMap((level) => [0, 1 / 3, 1]
    .map((share) => ({ level, spent: Math.round(pointsEarned(level) * share) })));
  for (const build of builds) {
    const label = `level ${build.level}, ${build.spent} points spent`;
    between(rate(build, 'brass_knuckles') / rate(build, 'dull_dagger'), 0.95, 1.1, `${label}, knuckles to the dagger`);
    between(rate(build, 'preheated_gauntlets') / rate(build, 'stun_baton'), 0.95, 1.1, `${label}, gauntlets to the baton`);
    between(rate(build, null, 10) / rate(build, 'warm_sword'), 0.8, 1.1, `${label}, trained bare hands to the sword`);
    const best = Math.max(...upTo(3).map((id) => rate(build, id)));
    between(rate(build, 'preheated_gauntlets', 10) / best, 1.1, 1.34, `${label}, trained gauntlets to the best weapon`);
  }

  // Each further floor has a weapon that is worth changing to, and none is more than a tenth better than hands trained all the way.
  for (const [floor, level] of [[4, 14], [4, 18], [5, 18], [5, 22], [6, 22], [6, 27]]) {
    for (const share of [0, 1 / 3, 1]) {
      const build = { level, spent: Math.round(pointsEarned(level) * share) };
      const label = `Floor ${floor}, level ${level}, ${build.spent} points spent`;
      const [best, before] = [floor, floor - 1].map((each) => Math.max(...upTo(each).map((id) => rate(build, id))));
      between(best / before, 1.04, 1.2, `${label}, its best weapon to the floor before's`);
      between(rate(build, 'preheated_gauntlets', 10) / best, 0.9, 1.34, `${label}, trained gauntlets to its best weapon`);
    }
  }
});
