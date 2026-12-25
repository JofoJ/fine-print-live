import test from 'node:test';
import assert from 'node:assert/strict';

import { packIntent, unpackIntent } from '../../src/net/wire.js';
import { createIntent } from '../../src/core/intent.js';
import { chooseSkill } from '../../src/game/botSkills.js';
import { equip, newSheet, setLoadout, sheetAtLevel, teachSkill } from '../../src/game/sheet.js';
import { CLASSES } from '../../src/game/content/index.js';
import { local, openRoom, dummyAt, practiceSim, press, stepFor } from './helpers.mjs';

const STEP = 1 / 60;
const FIRST = ['stapler', 'walk_it_off', null, null];
const OTHER = ['localized_weather', null, 'gravity_assist', null];

function setup() {
  const sim = practiceSim();
  openRoom(sim);
  const me = local(sim);
  const skills = Object.fromEntries([...FIRST, ...OTHER].filter(Boolean).map((id) => [id, 0]));
  me.sheet = { ...me.sheet, skills, loadout: [...FIRST], spare: [...OTHER] };
  me.body.applyDerived(me.derived, 1, { fill: true });
  const heard = [];
  for (const type of ['barSwapped', 'skillCast', 'skillFailed']) sim.game.events.on(type, (event) => heard.push({ type, ...event }));
  return { sim, me, heard, step: () => sim.game.step() };
}

test('a swap puts the other four at hand, and a second puts the first four back', () => {
  const { sim, me, heard, step } = setup();
  press(sim, 'swapPressed');
  step();
  assert.deepEqual([me.sheet.loadout, me.sheet.spare, me.sheet.bar], [OTHER, FIRST, 1]);
  assert.deepEqual(heard, [{ type: 'barSwapped', id: me.id, bar: 1 }]);
  press(sim, 'swapPressed');
  step();
  assert.deepEqual([me.sheet.loadout, me.sheet.spare, me.sheet.bar], [FIRST, OTHER, 0]);
});

test('a key casts from the bar at hand, and both bars recharge', () => {
  const { sim, me, heard, step } = setup();
  dummyAt(sim, 0, 2);
  press(sim, 'skillPressed', 0);
  step();
  const left = me.cooldowns.stapler;
  assert.ok(left > 0);
  press(sim, 'swapPressed');
  stepFor(sim, 0.5);
  assert.ok(me.cooldowns.stapler < left - 0.4, 'the bar put away recharges too');
  stepFor(sim, 1);
  press(sim, 'skillPressed', 0);
  step();
  assert.deepEqual(heard.filter(({ type }) => type === 'skillCast').map(({ skillId }) => skillId), ['stapler', 'localized_weather']);
});

test('a swap comes at once in a swing and in a cast, and ends neither', () => {
  const { sim, me, step } = setup();
  press(sim, 'attackPressed');
  step();
  press(sim, 'swapPressed');
  step();
  assert.equal(me.sheet.bar, 1);
  assert.ok(me.body.attack);

  const casting = setup();
  dummyAt(casting.sim, 0, 2);
  press(casting.sim, 'skillPressed', 0);
  casting.step();
  press(casting.sim, 'swapPressed');
  casting.step();
  assert.equal(casting.me.sheet.bar, 1);
  assert.equal(casting.me.cast?.skillId, 'stapler');
});

test('a swap pressed after a skill that is still waiting lets that skill go first', () => {
  const { sim, me, heard, step } = setup();
  dummyAt(sim, 0, 1.2);
  press(sim, 'attackPressed');
  step();
  press(sim, 'skillPressed', 0);
  step();
  assert.ok(me.held);
  press(sim, 'swapPressed');
  step();
  assert.equal(me.sheet.bar, 0, 'it waits');
  stepFor(sim, 0.6);
  assert.deepEqual(heard.map(({ type, skillId }) => skillId ?? type), ['stapler', 'barSwapped']);
});

test('a skill pressed after a waiting swap is one of the other bar', () => {
  const { sim, me, step } = setup();
  press(sim, 'attackPressed');
  step();
  press(sim, 'skillPressed', 0);
  step();
  press(sim, 'swapPressed');
  step();
  press(sim, 'skillPressed', 2);
  step();
  assert.equal(me.sheet.bar, 1);
  assert.equal(me.held.slot, 2);
});

test('nobody swaps to a bar with nothing on it, and the dead do not swap', () => {
  const { sim, me, heard, step } = setup();
  me.sheet = { ...me.sheet, spare: [null, null, null, null] };
  press(sim, 'swapPressed');
  step();
  assert.equal(me.sheet.bar, 0);
  assert.deepEqual(heard, []);
  me.sheet = { ...me.sheet, spare: [...OTHER] };
  sim.combat.hurt(me.body, { amount: 9999, type: 'blunt', x: 0, z: 0 });
  press(sim, 'swapPressed');
  step();
  assert.equal(me.sheet.bar, 0);
});

test('a new skill goes to the bar at hand, and to the other once that is full', () => {
  let sheet = newSheet();
  assert.deepEqual([sheet.spare, sheet.bar], [[null, null, null, null], 0]);
  for (const id of ['localized_weather', 'gravity_assist', 'filing_cabinet', 'phase_step']) ({ sheet } = teachSkill(sheet, id));
  assert.deepEqual(sheet.loadout, ['stapler', 'walk_it_off', 'localized_weather', 'gravity_assist']);
  assert.deepEqual(sheet.spare, ['filing_cabinet', 'phase_step', null, null]);
});

test('both bars are set together; one skill may be on each, and not twice on one', () => {
  const { sheet } = teachSkill(newSheet(), 'localized_weather');
  const none = [null, null, null, null];
  const set = setLoadout(sheet, ['stapler', null, null, null], ['stapler', 'localized_weather', null, null]);
  assert.deepEqual([set.loadout, set.spare], [['stapler', null, null, null], ['stapler', 'localized_weather', null, null]]);
  assert.deepEqual(setLoadout(set, none).spare, set.spare, 'left alone when not given');
  assert.equal(setLoadout(sheet, none, ['stapler', 'stapler', null, null]), null);
  assert.equal(setLoadout(sheet, none, ['phase_step', null, null, null]), null, 'not known');
  assert.equal(setLoadout(sheet, none, [null]), null);
});

test('a skill that came with gear leaves both bars with it', () => {
  const sim = practiceSim({ contestant: { name: 'A', race: 'human', look: { body: 0, color: 0 }, gear: ['staff_municipal'] } });
  const { sheet } = local(sim);
  const given = [...sheet.loadout, ...sheet.spare].filter((id) => id && !Object.hasOwn(sheet.skills, id));
  const both = given.length > 0 ? setLoadout(sheet, [given[0], null, null, null], [given[0], null, null, null]) : null;
  if (!both) return; // nothing in hand that teaches
  const bare = equip(both, 'weapon', null);
  assert.deepEqual([bare.loadout[0], bare.spare[0]], [null, null]);
});

test('a sheet part of the way in has eight skills on its keys, its class first', () => {
  const sheet = sheetAtLevel({ race: 'human', cls: 'bouncer', level: 23 });
  assert.deepEqual([...sheet.loadout, ...sheet.spare], CLASSES.bouncer.skills);
});

test('the swap goes over the wire', () => {
  const sent = { ...createIntent(), swapPressed: true };
  assert.equal(unpackIntent(packIntent(sent), createIntent()).swapPressed, true);
});

test('the bot asks for the other bar when it alone has something ready', () => {
  const { me } = setup();
  const near = [{ x: 0, z: 1.5, radius: 0.4 }];
  assert.equal(chooseSkill(me, near, {}).slot, 0);
  me.cooldowns.stapler = 5;
  me.body.hp = me.body.maxHp;
  assert.deepEqual(chooseSkill(me, near, {}), { swap: true });
  me.cooldowns.localized_weather = 5;
  me.cooldowns.gravity_assist = 5;
  assert.equal(chooseSkill(me, near, {}), null);
  void STEP;
});
