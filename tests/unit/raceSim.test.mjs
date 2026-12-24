import test from 'node:test';
import assert from 'node:assert/strict';

import { createStats } from '../../src/game/stats.js';
import { local, practiceSim, press, stepFor } from './helpers.mjs';

const LOOK = { body: 1, color: 2 };
const sim = (race, extra = {}) => practiceSim({ contestant: { name: 'Marlow', race, look: LOOK }, ...extra });

test('a race sets the stats and the bars that follow from them', () => {
  const { body } = local(sim('gargoyle'));
  assert.deepEqual(body.stats, { brawn: 7, reflex: 3, grit: 9, smarts: 5, charm: 5 });
  assert.equal(body.maxHp, 30 + 6 * 9 + 4);
  assert.equal(body.hp, body.maxHp);
});

test('Load-Bearing resists blunt and cannot bleed', () => {
  const s = sim('gargoyle');
  const { body } = local(s);
  assert.deepEqual([body.resist, body.immune], [['blunt'], ['bleeding']]);
  assert.equal(s.combat.applyStatus(body, 'bleeding', 5), false);
});

test('Swamp Gut resists toxic and cannot be poisoned', () => {
  const s = sim('bog_goblin');
  const { body } = local(s);
  assert.deepEqual([body.resist, body.immune], [['toxic'], ['poisoned']]);
  assert.equal(s.combat.applyStatus(body, 'poisoned', 5), false);
});

test('Drawn to the Light is weak to fire and dodges for 2 less', () => {
  const s = sim('mothfolk');
  const { body } = local(s);
  assert.deepEqual(body.weak, ['fire']);
  const before = body.stamina;
  press(s, 'dodgePressed');
  stepFor(s, 1 / 60);
  assert.equal(before - body.stamina, 7); // reflex 7: 9, less 2
});

test('a race\'s stats teach its skill at creation', () => {
  const loadout = (race) => local(sim(race)).loadout;
  assert.deepEqual(loadout('mothfolk'), ['pointy-end', 'walk-it-off', 'budget-fireball', null]);
  assert.deepEqual(loadout('mallrat'), ['pointy-end', 'walk-it-off', 'cheap-shot', null]);
  assert.deepEqual(loadout('gargoyle'), ['pointy-end', 'walk-it-off', 'shield-bash-no-shield', null]);
  assert.deepEqual(loadout('human'), ['pointy-end', 'walk-it-off', null, null]);
  assert.deepEqual(loadout('bog_goblin'), ['pointy-end', 'walk-it-off', null, null]);
  assert.deepEqual(local(sim('mothfolk')).known, ['pointy-end', 'walk-it-off', 'budget-fireball']);
});

test('the name, race and full look are on the entry and in the state', () => {
  const s = practiceSim({ contestant: { name: '  Marlow  ', race: 'mothfolk', look: LOOK } });
  const full = { body: 1, skin: 0, hair: 0, hairColor: 0, hat: 0, top: 0, color: 2, legs: 0, extra: 0, accent: 0 };
  assert.deepEqual([local(s).name, local(s).race, local(s).look], ['Marlow', 'mothfolk', full]);
  const [shown] = s.game.state().contestants;
  assert.deepEqual([shown.name, shown.race, shown.look], ['Marlow', 'mothfolk', full]);
});

test('a guest has a name and a look and no race', () => {
  const me = local(practiceSim({ contestant: { name: 'Contestant', race: null, look: LOOK } }));
  assert.deepEqual([me.race, me.body.stats, me.body.immune], [null, createStats(), []]);
});

test('with no contestant nothing changes', () => {
  const me = local(practiceSim());
  assert.deepEqual([me.name, me.race, me.look], [null, null, null]);
  assert.deepEqual(me.body.stats, createStats());
  assert.deepEqual(me.loadout, ['pointy-end', 'walk-it-off', null, null]);
  assert.deepEqual([me.body.weak, me.body.resist, me.body.immune, me.body.dodgeDiscount], [[], [], [], 0]);
});

test('a contestant that fails a check is refused', () => {
  const make = (contestant) => () => practiceSim({ contestant });
  const refused = (message) => ({ name: 'TypeError', message });
  assert.throws(make({ name: '', race: 'human', look: LOOK }), refused(/Contestant name/));
  assert.throws(make({ name: 'Ok', race: 'elf', look: LOOK }), refused(/Pick a race/));
  assert.throws(make({ name: 'Ok', race: 'human', look: { body: 9, color: 0 } }), refused(/valid look/));
});
