import test from 'node:test';
import assert from 'node:assert/strict';

import { RACE_IDS, RACES, raceById, startingStats } from '../../src/game/races.js';
import { createStats } from '../../src/game/stats.js';

test('the five races have the main game\'s stat changes', () => {
  assert.deepEqual(RACE_IDS, ['human', 'mallrat', 'gargoyle', 'mothfolk', 'bog_goblin']);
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
  assert.deepEqual([RACES.bog_goblin.perk.resist, RACES.bog_goblin.perk.immune], [['toxic'], ['poisoned']]);
  assert.deepEqual(RACE_IDS.filter((id) => RACES[id].perk.pending), ['human', 'mallrat', 'bog_goblin']);
});

test('a perk field that a race does not use is its default', () => {
  const { id, name, text, ...numbers } = RACES.human.perk;
  assert.deepEqual(numbers, {
    resist: [], weak: [], immune: [], dodgeDiscount: 0, xpMult: 1.1, priceMult: 1, pending: true,
  });
});

test('every race but the human has its two tones', () => {
  assert.deepEqual(RACE_IDS.map((id) => RACES[id].tones), [
    null,
    { main: '#eaa6a6', shade: '#a85c68' },
    { main: '#a2acb8', shade: '#66707e' },
    { main: '#fff0d0', shade: '#a07848' },
    { main: '#5ac86e', shade: '#35914c' },
  ]);
});

test('a race that is not one of the five is no race', () => {
  for (const id of ['elf', '__proto__', 'constructor', 'toString', '', null, 3, ['human']]) {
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
