import test from 'node:test';
import assert from 'node:assert/strict';

import { applyEffects } from '../../src/game/effects.js';
import { NO_MODS, damageOf, gritFactor, modsOf, powerOf, settle } from '../../src/game/power.js';
import { dummyAt, local, openRoom, practiceSim } from './helpers.mjs';

const near = (actual, expected, label) => assert.ok(
  Math.abs(actual - expected) < 1e-9, `${label ?? ''}: ${actual}, not ${expected}`,
);
const SHOCK = Object.freeze({ kind: 'damage', type: 'shock', power: 1.4, stat: 'smarts' });
const RECORD = Object.freeze({ id: 'zap' });

test('a combatant with no mods has the neutral ones, which cannot be changed', () => {
  assert.deepEqual(NO_MODS, {
    dealt: {}, spreadMult: 1, healMult: 1, dotMult: 1, comboMult: 1, aoeMult: 1, potency: {}, reads: {},
    crit: 0, critMult: 1.5, perStatus: 0, opener: 1, execute: 1, swing: false, lowHpDealt: 1, momentum: 0,
    thorns: 0, reach: 1, speedMult: 1, statusSeconds: 0, dotSpread: false, killMp: 0, killHaste: 0, dodgeHaste: 0,
    dodgeShield: 0, grudge: 0, guardGauge: 0, runSure: false, partyLeech: 0, echo: 0, echoAll: false, freeCast: 0, mpRegen: 0,
    cheatDeath: false, variety: false, freeRoll: 0, pullMult: 1, firstHit: 1, thornSlow: 0, walkMult: 1, healTaken: 1, pushMult: 1,
    perFoe: 0, richDealt: 0, foreclose: 0, steam: 0, critLeaves: null, shieldHeal: 0, mpCost: 1,
  });
  assert.ok([NO_MODS, NO_MODS.dealt, NO_MODS.potency].every(Object.isFrozen));
  assert.equal(modsOf(null), NO_MODS);
  assert.equal(modsOf({}), NO_MODS);
  const mods = { ...NO_MODS, aoeMult: 2 };
  assert.equal(modsOf({ mods }), mods);
});

test('power is times 6, twice the stat and the level', () => {
  assert.equal(powerOf(SHOCK, { stats: { smarts: 8 }, level: 1 }, 'zap'), 1.4 * 23);
  assert.equal(powerOf(SHOCK, { stats: { smarts: 8 }, level: 22 }, 'zap'), 1.4 * 44);
  assert.equal(powerOf(SHOCK, {}, 'zap'), 1.4 * 7, 'no stats and no level');
  assert.equal(powerOf(SHOCK, null, 'zap'), 1.4 * 7);
  const trained = { stats: { smarts: 8 }, mods: { ...NO_MODS, potency: { zap: 1.05 } } };
  near(powerOf(SHOCK, trained, 'zap'), 1.4 * 23 * 1.05);
  assert.equal(powerOf(SHOCK, trained, 'other'), 1.4 * 23, 'potency is by skill');
});

test('damageOf counts the perks for the type, and for an area only a record with aoe', () => {
  const source = (level, mods = {}) => ({ stats: { smarts: 8 }, level, mods: { ...NO_MODS, ...mods } });
  const of = (by, record = RECORD) => damageOf(SHOCK, { source: by, record });
  near(of(source(1, { dealt: { shock: 1.2 } })), 38.64);
  near(of(source(22, { dealt: { shock: 1.2 } })), 73.92);
  near(of(source(1, { dealt: { fire: 1.2 } })), 32.2, 'another type');
  near(of(source(1, { aoeMult: 1.5 })), 32.2, 'no aoe');
  near(of(source(1, { aoeMult: 1.5 }), { id: 'zap', aoe: true }), 48.3, 'aoe');
  near(of(source(1, { potency: { zap: 1.05 } })), 33.81, 'potency');
});

test('a fixed amount is that amount, whoever deals it', () => {
  const fixed = { kind: 'damage', type: 'shock', amount: 40 };
  const source = {
    stats: { smarts: 50 }, level: 30,
    mods: { ...NO_MODS, dealt: { shock: 3 }, aoeMult: 2, potency: { zap: 2 } },
  };
  assert.equal(damageOf(fixed, { source, record: { id: 'zap', aoe: true } }), 40);
});

test('Grit takes a share of a hit', () => {
  assert.equal(gritFactor({}), 1);
  assert.equal(gritFactor({ stats: { grit: 0 } }), 1);
  assert.equal(gritFactor({ stats: { grit: 5 } }), 0.8);
  assert.equal(gritFactor({ stats: { grit: 20 } }), 0.5);
});

test('settling works a power out, keeps the other fields, and leaves a fixed amount alone', () => {
  const source = { stats: { smarts: 8 }, level: 1 };
  assert.deepEqual(settle({ ...SHOCK, behind: 1.5 }, { source, record: RECORD }), {
    kind: 'damage', type: 'shock', behind: 1.5, amount: 1.4 * 23, grit: true,
  });
  const fixed = { kind: 'damage', type: 'shock', amount: 40 };
  assert.deepEqual(settle(fixed, { source, record: RECORD }), fixed);
});

test('Grit cuts a power-based hit, settled or not, and never a fixed one', () => {
  const sim = practiceSim();
  openRoom(sim);
  const me = local(sim).body;
  const source = { ...me, stats: { smarts: 8 }, level: 1 };
  const dealt = (effect) => {
    const target = dummyAt(sim, 0, 3);
    target.stats = { grit: 20 };
    const record = { id: 'zap', effects: [effect] };
    const { damage } = applyEffects(me.ctx, { source, target, record, from: { x: 0, z: 0 } });
    sim.combat.removeTarget(target.id);
    return damage;
  };
  assert.equal(dealt(SHOCK), 16);
  assert.equal(dealt(settle(SHOCK, { source, record: RECORD })), 16);
  assert.equal(dealt({ kind: 'damage', type: 'shock', amount: 40 }), 40);
});
