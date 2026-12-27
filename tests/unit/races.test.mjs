import test from 'node:test';
import assert from 'node:assert/strict';

import { RACE_IDS, RACES, raceById, startingStats } from '../../src/game/races.js';
import { createStats } from '../../src/game/stats.js';

test('the races have the main game\'s stat changes', () => {
  assert.deepEqual(RACE_IDS, [
    'human', 'mallrat', 'gargoyle', 'mothfolk', 'bog_goblin', 'animatronic', 'trenchcoat_bees', 'stock_model',
    'closet_skeleton', 'potted_dryad', 'off_brand_mascot', 'overdue_ghost',
  ]);
  assert.deepEqual(startingStats('stock_model'), { brawn: 4, reflex: 6, grit: 5, smarts: 5, charm: 9 });
  assert.deepEqual(startingStats('human'), { brawn: 6, reflex: 6, grit: 6, smarts: 6, charm: 6 });
  assert.deepEqual(startingStats('mallrat'), { brawn: 5, reflex: 8, grit: 4, smarts: 5, charm: 7 });
  assert.deepEqual(startingStats('gargoyle'), { brawn: 7, reflex: 3, grit: 9, smarts: 5, charm: 5 });
  assert.deepEqual(startingStats('mothfolk'), { brawn: 5, reflex: 7, grit: 4, smarts: 8, charm: 5 });
  assert.deepEqual(startingStats('bog_goblin'), { brawn: 6, reflex: 5, grit: 7, smarts: 7, charm: 4 });
  assert.deepEqual(startingStats(null), createStats());
});

test('each perk carries its numbers', () => {
  assert.equal(RACES.human.perk.xpMult, 1.1);
  assert.equal(RACES.mallrat.perk.priceMult, 0.85);
  assert.deepEqual([RACES.gargoyle.perk.resist, RACES.gargoyle.perk.immune], [['blunt'], ['bleeding']]);
  assert.deepEqual([RACES.mothfolk.perk.weak, RACES.mothfolk.perk.dodgeDiscount], [['fire'], 2]);
  assert.equal(RACES.gargoyle.perk.dodgeDiscount, -3, 'a dodge costs it more');
  assert.deepEqual([RACES.bog_goblin.perk.resist, RACES.bog_goblin.perk.immune], [['toxic'], ['poisoned']]);
});

test('a perk field that a race does not use is its default', () => {
  const { id, name, text, drawback, ...numbers } = RACES.human.perk;
  assert.deepEqual(numbers, {
    resist: [], weak: [], immune: [], dodgeDiscount: 0, xpMult: 1.1, priceMult: 1.15,
  });
});

test('every race but the human has its two tones', () => {
  assert.deepEqual(RACE_IDS.slice(0, 5).map((id) => RACES[id].tones), [
    null,
    { main: '#eaa6a6', shade: '#a85c68' },
    { main: '#a2acb8', shade: '#66707e' },
    { main: '#fff0d0', shade: '#a07848' },
    { main: '#5ac86e', shade: '#35914c' },
  ]);
});

test('the seven later races have a skin of their own as well', () => {
  for (const id of RACE_IDS.slice(5)) {
    for (const part of ['main', 'shade', 'skin']) assert.match(RACES[id].tones[part], /^#[0-9a-f]{6}$/, `${id} ${part}`);
  }
});

test('a race that is not one of the twelve is no race', () => {
  for (const id of ['elf', 'roadside_possum', '__proto__', 'constructor', 'toString', '', null, 3, ['human']]) {
    assert.equal(raceById(id), null);
  }
  assert.equal(raceById('gargoyle'), RACES.gargoyle);
});

test('the race records cannot be changed', () => {
  assert.equal(Object.isFrozen(RACES.gargoyle.perk.resist), true);
});

test('every name a player sees fits in 26 characters', () => {
  for (const { name, perk } of Object.values(RACES)) assert.ok(name.length <= 26 && perk.name.length <= 26);
});
