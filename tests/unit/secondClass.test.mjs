// A second class beside the first: what it gives and what it does not, for every pair there is.
// No fights here: they are in countersign.test.mjs.

import test from 'node:test';
import assert from 'node:assert/strict';

import { isOpenTo } from '../../src/game/careers.js';
import { CLASSES, PERKS, SKILLS } from '../../src/game/content/index.js';
import { derive, ownStats, skillLevelOf } from '../../src/game/derive.js';
import { powerOf } from '../../src/game/power.js';
import { RACE_IDS } from '../../src/game/races.js';
import {
  layByContract, learnEarned, newSheet, secondSkills, sheetAtLevel, teachSecond,
} from '../../src/game/sheet.js';
import { STAT_NAMES } from '../../src/game/stats.js';
import { readSheet } from '../../src/game/worldSave.js';

const LIVE = Object.values(CLASSES).filter(({ live }) => live).map(({ id }) => id);
const PAIRS = LIVE.flatMap((cls) => LIVE.filter((second) => second !== cls).map((second) => ({ cls, second })));

/** Every number anywhere in a value. */
const numbersIn = (value) => (typeof value === 'number' ? [value]
  : value && typeof value === 'object' ? Object.values(value).flatMap(numbersIn) : []);

test('all 552 pairs: sixteen skills, each once, a bar for each class, and nothing that is not a number', () => {
  assert.equal(PAIRS.length, 552);
  for (const { cls, second } of PAIRS) {
    const name = `${cls} and ${second}`;
    const sheet = sheetAtLevel({ cls, second, level: 55 });
    const derived = derive(sheet);
    const theirs = [...CLASSES[cls].skills, ...CLASSES[second].skills];
    assert.equal(new Set(theirs).size, 16, name);
    assert.deepEqual(theirs.filter((id) => !derived.known.includes(id)), [], name);
    assert.ok(sheet.loadout.every((id) => SKILLS[id].cls === cls), `${name}: ${sheet.loadout}`);
    assert.ok(sheet.spare.every((id) => SKILLS[id].cls === second), `${name}: ${sheet.spare}`);
    assert.equal(new Set([...sheet.loadout, ...sheet.spare]).size, 8, name);
    assert.ok(numbersIn(derived).every(Number.isFinite), name);
    for (const id of CLASSES[second].skills) assert.equal(skillLevelOf(sheet.skills[id]), 5, `${name}: ${id}`);
  }
});

test('every pair a race may sign for is read back from a save as it was', () => {
  let signed = 0;
  for (const { cls, second } of PAIRS) {
    const race = RACE_IDS.find((id) => isOpenTo(id, cls) && isOpenTo(id, second));
    if (!race) continue;
    signed += 1;
    const sheet = sheetAtLevel({ race, cls, second, level: 72 });
    assert.deepEqual(readSheet(JSON.parse(JSON.stringify(sheet)), race), sheet, `${cls} and ${second}`);
  }
  assert.equal(signed, 496);
});

test('it gives its signing bonus and its perk, no promotion, and no change to maximum Health', () => {
  for (const { cls, second } of PAIRS) {
    const name = `${cls} and ${second}`;
    const [one, two] = [sheetAtLevel({ cls, level: 55 }), sheetAtLevel({ cls, second, level: 55 })];
    const [before, after] = [ownStats(one), ownStats(two)];
    for (const stat of STAT_NAMES) assert.equal(after[stat] - before[stat], CLASSES[second].stats[stat] ?? 0, name);
    const { perks, maxHp } = derive(two);
    assert.ok(perks.includes(CLASSES[cls].perk) && perks.includes(CLASSES[cls].promotion) && perks.includes(CLASSES[second].perk), name);
    assert.ok(!perks.includes(CLASSES[second].promotion), name);
    // The same stats with the first contract alone have the same Health.
    assert.equal(maxHp, derive({ ...one, stats: Object.fromEntries(STAT_NAMES.map((stat) => [stat, one.stats[stat] + (CLASSES[second].stats[stat] ?? 0)])) }).maxHp, name);
  }
  assert.ok(LIVE.some((cls) => (PERKS[CLASSES[cls].perk].hpMult ?? 1) !== 1), 'no perk changes Health, so this showed nothing');
});

test('its skills go by the best stat of the first class where that beats their own, and the first class\'s by their own', () => {
  const at = (stats) => {
    const sheet = sheetAtLevel({ cls: 'bouncer', second: 'electrician', level: 55 });
    const { stats: all, mods } = derive({ ...sheet, stats: { ...sheet.stats, ...stats } });
    const source = { stats: all, level: 55, mods };
    const worth = (id) => {
      const effect = SKILLS[id].effects.find(({ kind }) => kind === 'damage');
      return Math.round(powerOf(effect, source, id) / effect.power / mods.potency[id]);
    };
    return { all, lightning: worth('forked_lightning'), shove: worth('stonewall') };
  };
  const strong = at({ brawn: 90, smarts: 5 });
  assert.equal(strong.lightning, 6 + 2 * strong.all.brawn + 55);
  const clever = at({ brawn: 5, grit: 5, smarts: 90 });
  assert.equal(clever.lightning, 6 + 2 * clever.all.smarts + 55);
  assert.equal(clever.shove, 6 + 2 * clever.all[SKILLS.stonewall.effects[0].stat] + 55);
});

test('what makes skills from outside the class stronger leaves both contracts alone', () => {
  const { mods } = derive(sheetAtLevel({ cls: 'temp', second: 'electrician', level: 55 }));
  assert.equal(mods.potency.forked_lightning, 1.2);
  assert.equal(mods.potency.stapler, 1.25);
});

test('it teaches by the floor, and whoever comes late gets all that is due', () => {
  const counts = [11, 12, 13, 14, 15, 16, 17, 18, 30].map((floor) => secondSkills('courier', floor).length);
  assert.deepEqual(counts, [0, 2, 3, 4, 6, 7, 8, 8, 8]);
  const signed = { ...sheetAtLevel({ cls: 'bouncer', level: 40 }), second: 'courier' };
  let slow = signed;
  for (const floor of [12, 13, 14, 15, 16, 17, 18]) ({ sheet: slow } = teachSecond(slow, floor));
  const late = teachSecond(signed, 17);
  assert.deepEqual(slow.skills, late.sheet.skills);
  assert.equal(late.learned.length, 8);
  assert.deepEqual(teachSecond(late.sheet, 18), { sheet: late.sheet, learned: [] });
  assert.deepEqual(teachSecond(newSheet('human'), 18).learned, []);
  // Levels teach nothing of it.
  assert.deepEqual(learnEarned({ ...signed, level: 99 }).learned.filter((id) => SKILLS[id].cls === 'courier'), []);
});

test('a save from before there was a second class opens with none, and one that cannot be is dropped', () => {
  const sheet = sheetAtLevel({ race: 'human', cls: 'bouncer', second: 'courier', level: 30 });
  const { second, ...older } = JSON.parse(JSON.stringify(sheet));
  assert.equal(readSheet(older, 'human').second, null);
  for (const wrong of ['bouncer', 'dog_walker', 'constructor', 'rodeo_clown']) {
    assert.equal(readSheet({ ...sheet, second: wrong }, 'human').second, null, wrong);
  }
  assert.equal(readSheet({ ...sheet, second: 7 }, 'human'), null);
  assert.equal(readSheet({ ...sheet, cls: null }, 'human').second, null);
});

test('laid out by contract, what is on the keys already stays on them', () => {
  const sheet = sheetAtLevel({ cls: 'courier', second: 'bouncer', level: 40 });
  const [, , third, fourth] = CLASSES.courier.skills;
  const mixed = { ...sheet, loadout: [third, 'stapler', CLASSES.bouncer.skills[4], null], spare: [fourth, null, null, null] };
  const laid = layByContract(mixed);
  assert.ok(laid.loadout.includes(third) && laid.loadout.includes(fourth) && laid.spare.includes(CLASSES.bouncer.skills[4]));
  assert.ok([...laid.loadout, ...laid.spare].every((id) => id && id !== 'stapler'));
});
