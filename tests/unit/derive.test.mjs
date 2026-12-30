import test from 'node:test';
import assert from 'node:assert/strict';
import { deepFreeze } from '../../src/core/freeze.js';
import { GEAR, RACES } from '../../src/game/content/index.js';
import { ATTACK_ID, attackName, derive, ownStats, skillLevelOf } from '../../src/game/derive.js';
import { NO_MODS } from '../../src/game/power.js';
import { newSheet } from '../../src/game/sheet.js';
import { rateOf, swingsFor } from '../../src/game/swings.js';

const BARE_HANDS = { weapon: null, kind: 'fists', type: 'blunt', stat: 'brawn', power: 1 };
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
    [newSheet('mallrat'), stats(5, 8, 4, 5, 7), [49, 32, 28]],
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

/** The mods that perks turn on, each as nothing has them. */
const {
  dealt, spreadMult, healMult, dotMult, comboMult, aoeMult, potency, ...QUIET
} = NO_MODS;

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
    itemSave: 0,
    startGauge: 0,
    killCooldown: 0,
    killHeal: 0,
    pickpocket: 0,
    startStatus: null,
    killStatus: null,
    roomStand: 0,
    regen: 0,
    dodgeHaunt: 0,
    wearsHide: false,
    bareTaken: 1,
    staminaMult: 1,
    parcelItems: 0,
    steady: false,
    odd: {},
    triggers: [],
    burstType: null,
    burstLeaves: null,
    shellMult: 1,
    encoreRate: 1,
    interestRate: 0,
    killGold: 0,
    encore: { act: 'wave', type: 'blunt', power: 2 },
    previewRooms: false,
    rollMult: 1,
    startEncore: 0,
    redraws: 0,
    stands: [],
    full: null,
    gatePay: 0,
    waiver: false,
    favorMult: 1,
    bossDealt: 1,
    tenth: false,
    brinkViews: 1,
    mods: {
      dealt: {},
      spreadMult: 1,
      healMult: 1,
      dotMult: 1,
      comboMult: 1,
      aoeMult: 1,
      ...QUIET,
      potency: { attack: 1, stapler: 1, walk_it_off: 1 },
    },
    attack: BARE_HANDS,
    perks: [],
    known: ['stapler', 'walk_it_off'],
    skillLevels: { attack: 1, stapler: 1, walk_it_off: 1 },
    slots: 4,
  });
});

test('the Electrician is promoted at 18', () => {
  const before = derive(electrician(17));
  assert.deepEqual(before.perks, ['read_the_terms', 'live_wire']);
  assert.deepEqual(before.mods.dealt, { shock: 1.2 });
  assert.equal(before.mods.spreadMult, 1);
  const after = derive(electrician(18));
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

test('the attack in hand, and its level', () => {
  const held = (weapon, kind, type, stat, power) => ({ weapon, kind, type, stat, power });
  const guest = newSheet();
  const trained = (uses) => ({ ...guest, skills: { ...guest.skills, attack: uses } });
  const dagger = { ...held('dull_dagger', 'blade', 'sharp', 'brawn', 1.02), pace: 0.85 };
  const rows = [
    ['bare hands', guest, BARE_HANDS, 1, 1],
    ['bare hands, trained', trained(36), BARE_HANDS, 4, 1.15],
    ['knuckles', wearing(trained(324), { weapon: 'brass_knuckles' }),
      held('brass_knuckles', 'fists', 'blunt', 'brawn', 1.15), 10, 1.45],
    ['a dagger takes no uses', wearing(trained(324), { weapon: 'dull_dagger' }), dagger, 1, 1],
    ['a dagger and a pendant', wearing(guest, { weapon: 'dull_dagger', trinket1: 'whetstone_pendant' }), dagger, 2, 1.05],
    ['gauntlets and a charm', wearing(guest, { weapon: 'preheated_gauntlets', trinket1: 'ember_charm' }),
      held('preheated_gauntlets', 'fists', 'fire', 'brawn', 1.25), 2, 1.05],
    ['a baton', wearing(guest, { weapon: 'stun_baton' }),
      held('stun_baton', 'blade', 'shock', 'smarts', 1.25), 1, 1],
    ['a baton in strong hands', wearing({ ...guest, stats: stats(9, 5, 5, 5, 5) }, { weapon: 'stun_baton' }),
      held('stun_baton', 'blade', 'shock', 'brawn', 1.25), 1, 1],
  ];
  for (const [label, sheet, attack, level, potency] of rows) {
    const derived = derive(sheet);
    assert.deepEqual(derived.attack, attack, label);
    assert.equal(derived.skillLevels[ATTACK_ID], level, label);
    assert.equal(derived.mods.potency[ATTACK_ID], potency, label);
  }
});

test('type levels from gear reach the skills of that type', () => {
  const worn = derive(wearing(newSheet(), { weapon: 'dull_dagger', trinket1: 'whetstone_pendant' }));
  assert.equal(worn.skillLevels.stapler, 2);
  assert.equal(worn.skillLevels.walk_it_off, 1);
});

test('the attack is never a skill to slot', () => {
  const sheet = newSheet();
  const derived = derive({ ...sheet, skills: { ...sheet.skills, attack: 36 } });
  assert.deepEqual(derived.known, ['stapler', 'walk_it_off']);
});

test("the attack's name", () => {
  const rows = [[{}, 'Fisticuffs'], [{ weapon: 'brass_knuckles' }, 'Fisticuffs'], [{ weapon: 'dull_dagger' }, 'Dagger, Pre-Dulled']];
  for (const [equipped, name] of rows) assert.equal(attackName(derive(wearing(newSheet(), equipped)).attack), name);
});

test('every weapon does more than untrained fists, by the combo or by the second', () => {
  const starters = Object.values(RACES).filter((race) => race.starter).map((race) => race.id);
  assert.equal(starters.length, 12);
  const weapons = Object.values(GEAR).filter((gear) => gear.kind === 'weapon').map((gear) => gear.id);
  assert.equal(weapons.length, 48);
  /** What a combo deals to one foe at level 1 with no perks or statuses, and what it deals a second. */
  const worth = (sheet) => {
    const { stats: counted, attack, mods } = derive(sheet);
    const second = (6 + 2 * counted[attack.stat] + sheet.level) * rateOf(attack) * mods.potency.attack;
    const seconds = swingsFor(attack).reduce((sum, { windup, active, recovery }) => sum + windup + active + recovery, 0);
    return { second, combo: second * seconds };
  };
  for (const race of [null, ...starters]) {
    for (const name of Object.keys(newSheet().stats)) {
      for (const points of [0, 12]) {
        const sheet = newSheet(race);
        sheet.stats[name] += points;
        const bare = worth(sheet);
        for (const id of weapons) {
          const armed = worth(wearing(sheet, { weapon: id }));
          assert.ok(armed.combo > bare.combo || armed.second > bare.second, `${id}, ${race}, ${points} in ${name}`);
        }
      }
    }
  }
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
