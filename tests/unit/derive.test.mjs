import test from 'node:test';
import assert from 'node:assert/strict';
import { deepFreeze } from '../../src/core/freeze.js';
import { derive, ownStats, skillLevelOf } from '../../src/game/derive.js';
import { newSheet } from '../../src/game/sheet.js';

const stats = (brawn, reflex, grit, smarts, charm) => ({ brawn, reflex, grit, smarts, charm });
const maximums = ({ maxHp, maxMp, maxStamina }) => [maxHp, maxMp, maxStamina];
const electrician = (level) => ({ ...newSheet('human'), cls: 'electrician', level });
/** The sheet with this gear owned and worn, written straight in. */
const wearing = (sheet, equipped) => ({
  ...sheet,
  gear: Object.fromEntries(Object.values(equipped).map((id) => [id, 1])),
  equipped,
});

test('stats and maximums by race, class and level', () => {
  const rows = [
    [newSheet(), stats(5, 5, 5, 5, 5), [64, 32, 32]],
    [newSheet('human'), stats(6, 6, 6, 6, 6), [70, 36, 36]],
    [newSheet('mallrat'), stats(5, 8, 4, 5, 7), [58, 32, 28]],
    [newSheet('gargoyle'), stats(7, 3, 9, 5, 5), [88, 32, 48]],
    [newSheet('mothfolk'), stats(5, 7, 4, 8, 5), [58, 44, 28]],
    [newSheet('bog_goblin'), stats(6, 5, 7, 7, 4), [76, 40, 40]],
    [electrician(1), stats(6, 7, 6, 8, 6), [70, 44, 36]],
    [electrician(15), stats(6, 7, 6, 8, 6), [126, 72, 64]],
    [electrician(16), stats(6, 7, 6, 8, 6), [130, 74, 66]],
    [electrician(22), stats(6, 7, 6, 8, 6), [154, 86, 78]],
  ];
  for (const [sheet, expected, bars] of rows) {
    const label = `${sheet.race} ${sheet.cls} ${sheet.level}`;
    assert.deepEqual(derive(sheet).stats, expected, label);
    assert.deepEqual(ownStats(sheet), expected, label);
    assert.deepEqual(maximums(derive(sheet)), bars, label);
  }
});

test('everything a guest has', () => {
  assert.deepEqual(derive(newSheet()), {
    stats: stats(5, 5, 5, 5, 5),
    maxHp: 64,
    maxMp: 32,
    maxStamina: 32,
    weak: [],
    resist: [],
    immune: [],
    dodgeDiscount: 0,
    xpMult: 1,
    priceMult: 1,
    viewsMult: 1,
    goldMult: 1,
    itemMult: 1,
    mods: {
      dealt: {},
      spreadMult: 1,
      healMult: 1,
      dotMult: 1,
      comboMult: 1,
      aoeMult: 1,
      potency: { attack: 1, stapler: 1, walk_it_off: 1 },
    },
    attack: { type: 'blunt', melee: true },
    perks: [],
    known: ['stapler', 'walk_it_off'],
    skillLevels: { attack: 1, stapler: 1, walk_it_off: 1 },
    slots: 4,
  });
});

test('the Electrician is promoted at 16', () => {
  const before = derive(electrician(15));
  assert.deepEqual(before.perks, ['read_the_terms', 'live_wire']);
  assert.deepEqual(before.mods.dealt, { shock: 1.2 });
  assert.equal(before.mods.spreadMult, 1);
  const after = derive(electrician(16));
  assert.deepEqual(after.perks, ['read_the_terms', 'live_wire', 'up_to_code']);
  assert.equal(after.mods.spreadMult, 2);
});

test('the starter perks', () => {
  assert.equal(derive(newSheet('human')).xpMult, 1.1);
  assert.equal(derive(newSheet('mallrat')).priceMult, 0.85);
  const gargoyle = derive(newSheet('gargoyle'));
  assert.deepEqual([gargoyle.resist, gargoyle.immune], [['blunt'], ['bleeding']]);
  const mothfolk = derive(newSheet('mothfolk'));
  assert.deepEqual([mothfolk.dodgeDiscount, mothfolk.weak], [2, ['fire']]);
  const goblin = derive(newSheet('bog_goblin'));
  assert.deepEqual([goblin.resist, goblin.immune], [['toxic'], ['poisoned']]);
});

test('each Floor 1 trinket changes only what it says', () => {
  const sheet = newSheet('human');
  const base = derive(sheet);
  const six = stats(6, 6, 6, 6, 6);
  const smarter = { stats: { ...six, smarts: 7 }, maxMp: 40 };
  const perk = (id) => ({ perks: ['read_the_terms', id] });
  const raised = (skillId, level, potency) => ({
    skillLevels: { ...base.skillLevels, [skillId]: level },
    mods: { ...base.mods, potency: { ...base.mods.potency, [skillId]: potency } },
  });
  const rows = {
    ring_strength: { stats: { ...six, brawn: 8 } },
    wizard_bookmark: { stats: { ...six, smarts: 8 }, maxMp: 44 },
    two_tailed_coin: { stats: { ...six, reflex: 8 } },
    support_rock: { stats: { ...six, grit: 7 }, maxHp: 86, maxStamina: 40 },
    vip_wristband: { stats: { ...six, charm: 8 } },
    spare_battery: { maxHp: 85, maxMp: 42, maxStamina: 42 },
    spare_lung: { stats: { ...six, brawn: 7 }, maxStamina: 48 },
    ember_charm: smarter,
    static_keychain: smarter,
    whetstone_pendant: { stats: { ...six, brawn: 7 }, ...raised('stapler', 2, 1.05) },
    medic_badge: { ...smarter, ...raised('walk_it_off', 3, 1.1) },
    dragonscale_fob: { stats: { ...six, grit: 7 }, maxHp: 76, maxStamina: 40, resist: ['sharp'], ...perk('scaled') },
    left_earbud: { ...smarter, immune: ['demoralized'], ...perk('tuned_out') },
    laminated_clover: { stats: { ...six, charm: 7 }, dodgeDiscount: 1.25, ...perk('lucky') },
    ring_everything: { stats: stats(7, 7, 7, 7, 7), maxHp: 76, maxMp: 40, maxStamina: 40 },
  };
  for (const [id, changes] of Object.entries(rows)) {
    assert.deepEqual(derive(wearing(sheet, { trinket1: id })), { ...base, ...changes }, id);
  }
});

test('all together', () => {
  const worn = derive(wearing(electrician(16), {
    weapon: 'tide_staff', trinket1: 'static_keychain', trinket2: 'spare_battery',
  }));
  assert.deepEqual(worn.stats, stats(6, 7, 7, 9, 6));
  assert.deepEqual(maximums(worn), [151, 84, 76]);
  assert.deepEqual(worn.known, ['stapler', 'walk_it_off', 'damp_smite']);
  assert.equal(worn.skillLevels.damp_smite, 1);
});

test('gear does not count towards own stats', () => {
  assert.equal(ownStats(wearing(newSheet('human'), { trinket1: 'ring_strength' })).brawn, 6);
});

test('a stat is never below 1', () => {
  const sheet = { ...newSheet(), stats: stats(5, 5, -3, 5, 5) };
  assert.equal(ownStats(sheet).grit, 1);
  assert.equal(derive(sheet).stats.grit, 1);
});

test('a perk is counted once', () => {
  const worn = derive(wearing(newSheet(), { head: 'holo_crown', body: 'sponsor_plate' }));
  assert.deepEqual(worn.perks, ['showboat']);
  assert.equal(worn.viewsMult, 1.25);
});

test('a worn weapon sets the attack, and type levels follow it', () => {
  const worn = derive(wearing(newSheet(), { weapon: 'dull_dagger', trinket1: 'whetstone_pendant' }));
  assert.deepEqual(worn.attack, { type: 'sharp', melee: true });
  assert.equal(worn.skillLevels.attack, 2);
  assert.equal(worn.skillLevels.stapler, 2);
  assert.equal(worn.skillLevels.walk_it_off, 1);
});

test('skill levels stop at 10', () => {
  const sheet = wearing({ ...newSheet(), skills: { stapler: 9999 } }, { trinket1: 'whetstone_pendant' });
  assert.equal(derive(sheet).skillLevels.stapler, 10);
  assert.equal(derive(sheet).mods.potency.stapler, 1.45);
});

test('skillLevelOf', () => {
  assert.deepEqual([0, 3, 4, 15, 16, 36, 323, 324, 9999].map(skillLevelOf), [1, 1, 2, 2, 3, 4, 9, 10, 10]);
});

test('derive is pure', () => {
  const sheet = deepFreeze(wearing(electrician(16), { weapon: 'tide_staff', trinket1: 'medic_badge' }));
  const before = JSON.stringify(sheet);
  assert.deepEqual(derive(sheet), derive(sheet));
  assert.equal(JSON.stringify(sheet), before);
});
