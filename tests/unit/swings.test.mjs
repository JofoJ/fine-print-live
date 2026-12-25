import test from 'node:test';
import assert from 'node:assert/strict';
import { GEAR } from '../../src/game/content/index.js';
import { EARLY_WEAPONS } from '../../src/game/content/live/earlyArms.js';
import { ATTACK_ID, derive } from '../../src/game/derive.js';
import { newSheet, pointsEarned, sheetAtLevel } from '../../src/game/sheet.js';
import { ATTACK_MP_PER_SECOND, BARE_SWINGS, KINDS, SWING_POWERS, rateOf, swingsFor } from '../../src/game/swings.js';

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

test('a flail is slow to start, and then hits all round', () => {
  const [flail, blade] = [swingsOfKind('flail'), swingsOfKind('blade')];
  for (const step of [0, 1, 2]) {
    assert.equal(flail[step].shape.arcHalf, Math.PI, `step ${step}`);
    assert.ok(flail[step].windup > blade[step].windup * 2, `step ${step}: ${flail[step].windup}`);
  }
  assert.equal(flail[2].shape.range, 2);
});

test('twin blades are quick, close, and land twice a swing', () => {
  const [twin, fists] = [swingsOfKind('twin'), swingsOfKind('fists')];
  for (const step of [0, 1, 2]) {
    assert.equal(twin[step].taps, 2);
    assert.ok(twin[step].tapGap < twin[step].active + twin[step].recovery, 'both land before the swing is over');
    near(twin[step].effects[0].power, SWING_POWERS[step] / 2, `power, step ${step}`);
    assert.ok(TIMES.every((key) => twin[step][key] < fists[step][key]), `step ${step}`);
  }
  assert.ok(twin[0].shape.range < fists[0].shape.range);
  // A perk that lands every swing twice makes each of the two worth more: there is no third and fourth.
  const tapped = swingsFor({ kind: 'twin', type: 'sharp', stat: 'reflex', power: 1, tap: 0.6 });
  assert.equal(tapped[0].taps, 2);
  near(tapped[0].effects[0].power * tapped[0].taps, SWING_POWERS[0] * 0.6 * 2, 'power with the perk');
});

test('what is thrown comes back, and the third time it is bigger', () => {
  const thrown = swingsOfKind('thrown');
  assert.deepEqual(thrown.map(({ shape: { kind, returns } }) => [kind, returns]), Array(3).fill(['projectile', true]));
  assert.ok(thrown[2].shape.radius > thrown[0].shape.radius && thrown[2].shape.range > thrown[0].shape.range);
  assert.ok(thrown.every(({ lunge }) => lunge === 0));
});

test('a lash is the longest there is and thin, and its third swing pulls', () => {
  const lash = swingsOfKind('lash');
  assert.ok(lash[0].shape.range > swingsOfKind('spear')[2].shape.range);
  assert.ok(lash[0].shape.arcHalf < Math.PI / 6);
  assert.deepEqual(lash.map(({ effects }) => effects[1].kind), ['knockback', 'knockback', 'pull']);
});

test('a hammer that quakes sends a ring out of its third hit, for its own type and stat', () => {
  const quake = swingsFor({ kind: 'quake', type: 'shock', stat: 'brawn', power: 2 });
  assert.deepEqual(quake.map((swing) => Boolean(swing.quake)), [false, false, true]);
  const ring = quake[2].quake;
  assert.equal(ring.shape.kind, 'wave');
  assert.ok(ring.shape.radius > quake[2].shape.range);
  const { type, stat, power } = ring.effects.find(({ kind }) => kind === 'damage');
  assert.deepEqual([type, stat], ['shock', 'brawn']);
  assert.ok(power > 0 && power < quake[2].effects[0].power, `${power}`);
});

test('a scatter throws several short shots at once, and more of them the third time', () => {
  const scatter = swingsOfKind('scatter');
  assert.deepEqual(scatter.map(({ shape }) => shape.count), [3, 3, 5]);
  assert.ok(scatter[0].shape.range < swingsOfKind('ranged')[0].shape.range / 1.8);
});

test('every kind of weapon gives back the same MP a second', () => {
  assert.equal(Object.keys(KINDS).length, 11);
  for (const kind of Object.keys(KINDS)) {
    const swings = swingsOfKind(kind);
    const seconds = swings.reduce((sum, swing) => sum + swing.windup + swing.active + swing.recovery, 0);
    const mp = swings.reduce((sum, swing) => sum
      + swing.effects.find((effect) => effect.kind === 'restore').mp * swing.taps * (swing.shape.count ?? 1), 0);
    assert.ok(Math.abs(mp / seconds - ATTACK_MP_PER_SECOND) < 2e-3, `${kind}: ${mp / seconds}`);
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
  /** What a combo deals to one foe a second, with `spent` points in the stat it is built for. */
  const rate = ({ level, spent }, gearId, fisticuffs = 1) => {
    const made = sheetAtLevel({ level, gear: gearId ? [gearId] : [], fisticuffs });
    const stat = gearId ? GEAR[gearId].attack.stat : 'brawn';
    const sheet = { ...made, stats: { ...made.stats, [stat]: made.stats[stat] + spent } };
    const { stats, attack, mods } = derive(sheet);
    return (6 + 2 * stats[attack.stat] + level) * rateOf(attack) * mods.potency[ATTACK_ID];
  };
  const between = (ratio, low, high, label) => assert.ok(ratio >= low && ratio <= high, `${label}: ${ratio}`);

  const others = Object.values(GEAR)
    .filter((gear) => gear.kind === 'weapon' && gear.attack.kind !== 'fists')
    .map((gear) => gear.id);
  assert.ok(others.length >= 32);
  // Nobody has a sword of Floor 6 at level 10, so the later ones are held against the levels of their own floor.
  const upTo = (floor) => others.filter((id) => GEAR[id].floor <= floor);
  const early = (rarity) => upTo(2).filter((id) => GEAR[id].rarity === rarity);

  // A weapon's flat stats matter less as a contestant grows and a multiplier does not, so level 1 alone proves little.
  const builds = [1, 4, 7, 10].flatMap((level) => [0, 1 / 3, 1]
    .map((share) => ({ level, spent: Math.round(pointsEarned(level) * share) })));
  for (const build of builds) {
    const label = `level ${build.level}, ${build.spent} points spent`;
    between(rate(build, 'brass_knuckles') / rate(build, 'dull_dagger'), 0.95, 1.1, `${label}, knuckles to the dagger`);
    between(rate(build, 'preheated_gauntlets') / rate(build, 'stun_baton'), 0.95, 1.1, `${label}, gauntlets to the baton`);
    between(rate(build, null, 10) / rate(build, 'warm_sword'), 0.8, 1.1, `${label}, trained bare hands to the sword`);
    const best = Math.max(...upTo(3).map((id) => rate(build, id)));
    between(rate(build, 'preheated_gauntlets', 10) / best, 1.1, 1.34, `${label}, trained gauntlets to the best weapon of three floors`);
    // Nothing that Live adds early is better than the best of the main game's as rare, or far under the worst.
    for (const rarity of ['common', 'uncommon', 'rare']) {
      const [added, copied] = [true, false].map((own) => early(rarity).filter((id) => Object.hasOwn(EARLY_WEAPONS, id) === own)
        .map((id) => rate(build, id)));
      between(Math.max(...added) / Math.max(...copied), 0.8, 1.05, `${label}, the best ${rarity} weapon added`);
      between(Math.min(...added) / Math.min(...copied), 0.85, 1.4, `${label}, the worst ${rarity} weapon added`);
    }
  }

  // Each further floor has a weapon that is worth changing to, and none is more than a tenth better than hands trained all the way.
  // On Floor 7 it is an eighth, for somebody with no point spent: Floor 6's best is so near the tenth that both rules leave no room.
  for (const [floor, level] of [[4, 14], [4, 18], [5, 18], [5, 22], [6, 22], [6, 27], [7, 27], [7, 31]]) {
    for (const share of [0, 1 / 3, 1]) {
      const build = { level, spent: Math.round(pointsEarned(level) * share) };
      const label = `Floor ${floor}, level ${level}, ${build.spent} points spent`;
      const [best, before] = [floor, floor - 1].map((each) => Math.max(...upTo(each).map((id) => rate(build, id))));
      between(best / before, 1.04, 1.2, `${label}, its best weapon to the floor before's`);
      between(rate(build, 'preheated_gauntlets', 10) / best, floor === 7 ? 0.88 : 0.9, 1.34, `${label}, trained gauntlets to its best weapon`);
    }
  }
});
