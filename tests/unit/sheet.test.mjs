import test from 'node:test';
import assert from 'node:assert/strict';
import { deepFreeze } from '../../src/core/freeze.js';
import { CLASSES, SKILLS, liveRecord } from '../../src/game/content/index.js';
import { derive, ownStats, skillLevelOf } from '../../src/game/derive.js';
import {
  GEAR_SLOTS, MAX_LEVEL, addGear, addUse, allocateStats, equip, grantXp, learnEarned, newSheet, pointsEarned, setLoadout,
  sheetAtLevel, teachSkill, usesForLevel, xpToNext,
} from '../../src/game/sheet.js';
import { readSheet } from '../../src/game/worldSave.js';

// Every sheet handed to a function is frozen, so changing one would throw.
const fresh = (race) => deepFreeze(newSheet(race));
/** The ids among these that Live can run today: more of them as more skills go live. */
const live = (...ids) => ids.filter((id) => liveRecord(SKILLS, id));

test('a new sheet', () => {
  assert.deepEqual(newSheet(), {
    level: 1,
    xp: 0,
    race: null,
    cls: null,
    second: null,
    stats: { brawn: 5, reflex: 5, grit: 5, smarts: 5, charm: 5 },
    unspent: 0,
    skills: { stapler: 0, walk_it_off: 0 },
    loadout: ['stapler', 'walk_it_off', null, null],
    spare: [null, null, null, null],
    bar: 0,
    items: { stale_bagel: 2, smelling_salts: 1, stasis_plate: 1 },
    locker: {},
    belt: { restorative: 'stale_bagel', gadget: null },
    gold: 0,
    banked: 0,
    parcels: [],
    gear: {},
    equipped: {},
    subscribers: 0,
    subscriberPerks: [],
    sponsors: [],
    offers: [],
    offersDrawn: 0,
    interest: {},
    dropped: [],
    parcelsGiven: 0,
    achievements: [],
    counters: {},
    seen: [],
    companions: {},
    racked: false,
    talks: {},
    talksOn: 0,
    favours: {},
  });
});

test('a new contestant knows what their starting stats teach', () => {
  const rows = [
    [null, []], ['human', []], ['mallrat', ['cheap_shot']], ['gargoyle', ['shield_bash']],
    ['mothfolk', ['hot_coffee']], ['bog_goblin', []],
  ];
  for (const [race, extra] of rows) {
    assert.deepEqual(Object.keys(newSheet(race).skills), ['stapler', 'walk_it_off', ...extra], `${race}`);
  }
});

test('an unknown race is refused', () => {
  for (const id of ['elf', 'constructor', '__proto__', ['human']]) {
    assert.throws(() => newSheet(id), TypeError, `${id}`);
    assert.throws(() => sheetAtLevel({ race: id }), TypeError, `${id}`);
  }
});

test('an array is not an id', () => {
  assert.throws(() => sheetAtLevel({ cls: ['electrician'] }), TypeError);
  const sheet = deepFreeze(addGear(newSheet('human'), 'ring_strength'));
  assert.equal(equip(sheet, 'trinket1', ['ring_strength']), null);
  assert.equal(addGear(sheet, ['ring_strength']), sheet);
  assert.equal(addUse(sheet, ['stapler']), sheet);
  assert.deepEqual(teachSkill(sheet, ['localized_weather']), { sheet, learned: [] });
  assert.deepEqual(sheetAtLevel({ gear: [['ring_strength']] }), newSheet());
});

test('levels and their points', () => {
  assert.deepEqual([1, 2, 7].map(xpToNext), [30, 60, 210]);
  assert.deepEqual([1, 2, 7].map(pointsEarned), [0, 3, 18]);
});

test('XP carries on over several levels', () => {
  const { sheet, levelsGained, learned } = grantXp(fresh('human'), 658);
  assert.equal(sheet.level, 7);
  assert.equal(sheet.xp, 28);
  assert.equal(levelsGained, 6);
  assert.equal(sheet.unspent, 18);
  const expected = ['make_a_scene', ...live('cpr_probably')];
  assert.deepEqual(learned, expected);
  // The skill for the downed takes no slot by itself.
  assert.deepEqual(sheet.loadout, ['stapler', 'walk_it_off', 'make_a_scene', null]);
  assert.equal(sheet.skills.make_a_scene, 0);
});

test('no XP gives a level above the highest, and it goes on counting', () => {
  const total = Array.from({ length: MAX_LEVEL - 1 }, (_, i) => xpToNext(i + 1)).reduce((sum, need) => sum + need);
  const first = grantXp(fresh('human'), total + 10 * xpToNext(MAX_LEVEL));
  assert.deepEqual([first.sheet.level, first.levelsGained, first.sheet.xp], [MAX_LEVEL, MAX_LEVEL - 1, 10 * xpToNext(MAX_LEVEL)]);
  assert.equal(first.sheet.unspent, pointsEarned(MAX_LEVEL));
  const second = grantXp(deepFreeze(first.sheet), 5);
  assert.deepEqual([second.sheet.level, second.levelsGained, second.sheet.xp], [MAX_LEVEL, 0, first.sheet.xp + 5]);
  assert.deepEqual(readSheet(second.sheet, 'human'), second.sheet);
});

test('XP is floored, and nothing comes of none', () => {
  assert.equal(grantXp(fresh('human'), 29.9).sheet.xp, 29);
  assert.equal(grantXp(fresh('human'), 30).sheet.level, 2);
  const sheet = fresh('human');
  for (const amount of [0, -5, 0.5, NaN, Infinity, 1e300, 2 ** 53]) {
    assert.deepEqual(grantXp(sheet, amount), { sheet: newSheet('human'), levelsGained: 0, learned: [] }, `${amount}`);
  }
});

test('spending points', () => {
  const sheet = deepFreeze({ ...newSheet('human'), unspent: 3 });
  const result = allocateStats(sheet, { brawn: 2 });
  assert.equal(result.sheet.stats.brawn, 7);
  assert.equal(ownStats(result.sheet).brawn, 8);
  assert.equal(result.sheet.unspent, 1);
  assert.deepEqual(result.learned, live('gravity_assist'));
});

test('a stat teaches a skill', () => {
  const sheet = deepFreeze({ ...newSheet('human'), unspent: 6 });
  const { sheet: next, learned } = allocateStats(sheet, { brawn: 6 });
  const expected = [...live('gravity_assist'), 'filing_cabinet'];
  assert.deepEqual(learned, expected);
  assert.deepEqual(next.loadout, ['stapler', 'walk_it_off', ...expected, null, null].slice(0, 4));
});

test('points that may not be spent', () => {
  const sheet = deepFreeze({ ...newSheet('human'), unspent: 3 });
  const refused = [
    { brawn: 1.5 }, { brawn: -1 }, { brawn: 2, grit: -1 }, { luck: 1 }, {}, { brawn: 0 }, { brawn: 4 },
    { brawn: 2, grit: 2 }, { brawn: '1' }, null,
  ];
  for (const points of refused) assert.equal(allocateStats(sheet, points), null, JSON.stringify(points));
});

test('a stat from gear does not teach', () => {
  const worn = equip(addGear(fresh('human'), 'ring_strength'), 'trinket1', 'ring_strength');
  assert.equal(derive(worn).stats.brawn, 8);
  assert.deepEqual(learnEarned(deepFreeze(worn)), { sheet: worn, learned: [] });
  // Reflex 8 teaches a skill that is live today.
  const quick = equip(addGear(fresh('human'), 'two_tailed_coin'), 'trinket1', 'two_tailed_coin');
  assert.equal(derive(quick).stats.reflex, 8);
  assert.deepEqual(learnEarned(deepFreeze(quick)), { sheet: quick, learned: [] });
});

test('a video teaches one live skill, once', () => {
  const taught = teachSkill(fresh('human'), 'localized_weather');
  assert.deepEqual(taught.learned, ['localized_weather']);
  assert.equal(taught.sheet.skills.localized_weather, 0);
  assert.deepEqual(taught.sheet.loadout, ['stapler', 'walk_it_off', 'localized_weather', null]);
  assert.deepEqual(teachSkill(deepFreeze(taught.sheet), 'localized_weather').learned, []);
  for (const id of ['damp_smite', 'constructor', 'nothing'].filter((id) => !liveRecord(SKILLS, id))) {
    assert.deepEqual(teachSkill(fresh('human'), id), { sheet: newSheet('human'), learned: [] }, id);
  }
});

test('a skill learned with every slot full is only known', () => {
  const full = deepFreeze({ ...newSheet(), skills: { a: 0, b: 0, c: 0, d: 0 }, loadout: ['a', 'b', 'c', 'd'], spare: ['e', 'f', 'g', 'h'] });
  const { sheet } = teachSkill(full, 'phase_step');
  assert.equal(sheet.skills.phase_step, 0);
  assert.deepEqual([sheet.loadout, sheet.spare], [full.loadout, full.spare]);
});

test('use grows only a skill that was learned', () => {
  const sheet = fresh('human');
  assert.equal(addUse(sheet, 'stapler').skills.stapler, 1);
  for (const id of ['localized_weather', 'constructor']) assert.equal(addUse(sheet, id), sheet, id);
});

test('the attack counts its uses though no sheet starts with it', () => {
  let sheet = fresh('human');
  sheet = deepFreeze(addUse(sheet, 'attack'));
  assert.equal(sheet.skills.attack, 1);
  for (let use = 2; use <= 4; use += 1) sheet = deepFreeze(addUse(sheet, 'attack'));
  assert.equal(derive(sheet).skillLevels.attack, 2);
});

test('the attack cannot be slotted', () => {
  const sheet = fresh('human');
  const slots = ['attack', null, null, null];
  assert.equal(setLoadout(sheet, slots), null, 'before a use');
  assert.equal(setLoadout(deepFreeze(addUse(sheet, 'attack')), slots), null, 'after a use');
});

test('the uses each level takes', () => {
  assert.deepEqual([1, 2, 4, 5, 10].map(usesForLevel), [0, 4, 36, 64, 324]);
  for (let level = 1; level <= 10; level += 1) assert.equal(skillLevelOf(usesForLevel(level)), level);
});

test('a sheet at a level of Fisticuffs', () => {
  const sheet = sheetAtLevel({ fisticuffs: 10 });
  assert.equal(sheet.skills.attack, 324);
  assert.equal(derive(sheet).skillLevels.attack, 10);
  assert.deepEqual(sheet.loadout, ['stapler', 'walk_it_off', null, null]);
  assert.equal(Object.hasOwn(sheetAtLevel({}).skills, 'attack'), false);
});

test('Fisticuffs keeps its uses while a sword is in hand', () => {
  const trained = deepFreeze(addGear(sheetAtLevel({ fisticuffs: 4 }), 'dull_dagger'));
  const armed = deepFreeze(equip(trained, 'weapon', 'dull_dagger'));
  assert.equal(derive(armed).skillLevels.attack, 1);
  const bare = equip(armed, 'weapon', null);
  assert.equal(bare.skills.attack, 36);
  assert.equal(derive(bare).skillLevels.attack, 4);
});

test('the loadout', () => {
  const sheet = fresh('human');
  assert.deepEqual(setLoadout(sheet, [null, 'walk_it_off', null, 'stapler']).loadout,
    [null, 'walk_it_off', null, 'stapler']);
  const refused = [
    ['stapler', 'stapler', null, null], ['stapler', null, null, null, null], ['stapler', null, null],
    ['phase_step', null, null, null], ['constructor', null, null, null], [['stapler'], null, null, null],
    [undefined, null, null, null], new Array(4), null, undefined, 'abcd', { length: 4 },
  ];
  for (const slots of refused) assert.equal(setLoadout(sheet, slots), null, JSON.stringify(slots));
});

test('adding gear counts what is owned', () => {
  const sheet = fresh('human');
  assert.deepEqual(addGear(deepFreeze(addGear(sheet, 'ring_strength')), 'ring_strength').gear, { ring_strength: 2 });
  assert.equal(addGear(sheet, 'constructor'), sheet);
});

test('wearing gear', () => {
  assert.deepEqual(GEAR_SLOTS, ['weapon', 'head', 'body', 'feet', 'trinket1', 'trinket2']);
  const sheet = deepFreeze(addGear(addGear(newSheet('human'), 'ring_strength'), 'tide_staff'));
  const worn = equip(sheet, 'trinket2', 'ring_strength');
  assert.deepEqual(worn.equipped, { trinket2: 'ring_strength' });
  assert.deepEqual(worn.gear, sheet.gear);
  assert.deepEqual(equip(deepFreeze(worn), 'trinket2', null).equipped, {});
  // Already worn there is no second copy of it.
  assert.deepEqual(equip(worn, 'trinket2', 'ring_strength').equipped, { trinket2: 'ring_strength' });
  assert.equal(equip(worn, 'trinket1', 'ring_strength'), null, 'one copy in both trinket slots');
  assert.deepEqual(equip(deepFreeze(addGear(worn, 'ring_strength')), 'trinket1', 'ring_strength').equipped,
    { trinket1: 'ring_strength', trinket2: 'ring_strength' });
  assert.equal(equip(sheet, 'trinket1', 'vip_wristband'), null, 'not owned');
  assert.equal(equip(sheet, 'head', 'ring_strength'), null, 'wrong slot');
  assert.equal(equip(sheet, 'pocket', 'ring_strength'), null, 'no such slot');
  assert.equal(equip(sheet, 'pocket', null), null, 'no such slot to empty');
  assert.equal(equip(sheet, 'trinket1', 'constructor'), null);
  if (!liveRecord(SKILLS, 'damp_smite')) assert.equal(equip(sheet, 'weapon', 'tide_staff'), null, 'not live');
});

test('a slot empties when nothing gives its skill any more', () => {
  const owned = addGear(addGear(newSheet('human'), 'rain_whistle'), 'ring_strength');
  const worn = equip(deepFreeze(owned), 'trinket1', 'rain_whistle');
  const slotted = deepFreeze(setLoadout(deepFreeze(worn), ['localized_weather', 'stapler', null, null]));
  for (const gearId of [null, 'ring_strength']) {
    assert.deepEqual(equip(slotted, 'trinket1', gearId).loadout, [null, 'stapler', null, null], `${gearId}`);
  }
  // One that was also learned stays.
  const taught = teachSkill(slotted, 'localized_weather').sheet;
  assert.deepEqual(taught.loadout, ['localized_weather', 'stapler', null, null]);
  assert.deepEqual(equip(deepFreeze(taught), 'trinket1', null).loadout, ['localized_weather', 'stapler', null, null]);
  // The tide staff is written straight in: it is not live yet.
  const staff = deepFreeze({
    ...newSheet('human'), gear: { tide_staff: 1 }, equipped: { weapon: 'tide_staff' },
    loadout: ['stapler', 'damp_smite', null, null],
  });
  assert.deepEqual(equip(staff, 'weapon', null).loadout, ['stapler', null, null, null]);
});

test('a sheet at a level', () => {
  const sheet = sheetAtLevel({ race: 'human', level: 7 });
  assert.equal(sheet.level, 7);
  assert.equal(sheet.xp, 0);
  assert.equal(sheet.unspent, 18);
  const expected = ['stapler', 'walk_it_off', 'make_a_scene', ...live('cpr_probably')];
  assert.deepEqual(Object.keys(sheet.skills), expected);
  assert.deepEqual(sheet.loadout, ['stapler', 'walk_it_off', 'make_a_scene', null]);
  assert.deepEqual(sheetAtLevel({}), newSheet());
});

test('a class puts its skills first', () => {
  const sheet = sheetAtLevel({ race: 'mallrat', cls: 'electrician', level: 23 });
  const general = ['stapler', 'walk_it_off', 'make_a_scene', ...live('cpr_probably', 'pep_talk'), 'cheap_shot'];
  const own = live(...CLASSES.electrician.skills);
  assert.equal(sheet.cls, 'electrician');
  assert.deepEqual(Object.keys(sheet.skills), [...general, ...own]);
  assert.deepEqual(sheet.loadout, [...own, ...general].slice(0, 4));
  assert.throws(() => sheetAtLevel({ cls: 'constructor' }), TypeError);
});

test('a sheet at a level wears what fits', () => {
  const sheet = sheetAtLevel({
    gear: ['ring_strength', 'ring_strength', 'vip_wristband', 'dull_dagger', 'starter_club', 'rental_helm', 'map_scrap'],
  });
  assert.deepEqual(sheet.equipped, {
    trinket1: 'ring_strength', trinket2: 'ring_strength', weapon: 'dull_dagger', head: 'rental_helm',
  });
  assert.deepEqual(sheet.gear, {
    ring_strength: 2, vip_wristband: 1, dull_dagger: 1, starter_club: 1, rental_helm: 1, map_scrap: 1,
  });
});

test('gear that is not live stays unworn, though a slot is free for it', () => {
  const sheet = sheetAtLevel({ gear: ['map_scrap', 'ring_strength'] });
  assert.deepEqual(sheet.equipped, { trinket1: 'ring_strength' });
  assert.deepEqual(sheet.gear, { map_scrap: 1, ring_strength: 1 });
});

test('a sheet survives JSON', () => {
  const sheet = sheetAtLevel({ race: 'gargoyle', cls: 'electrician', level: 16, gear: ['rain_whistle'] });
  assert.deepEqual(JSON.parse(JSON.stringify(sheet)), sheet);
});
