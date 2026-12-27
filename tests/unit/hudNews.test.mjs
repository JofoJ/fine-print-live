// What the HUD says of a refused skill and of a hit, and Clause's verdict: read back from
// a canvas that draws nothing.

import test from 'node:test';
import assert from 'node:assert/strict';

import { Hud } from '../../src/render/hud.js';
import { listenForNews } from '../../src/shell/notify.js';
import { verdict } from '../../src/shell/resultsCard.js';
import { local, practiceSim } from './helpers.mjs';

function hudFor(sim) {
  const canvas = { width: 1280, height: 720, getContext: () => ({}) };
  return new Hud({ canvas, game: sim.game, isHidden: () => false, project: () => ({ x: 0.5, y: 0.5 }) });
}

test('a skill that cannot be used says why on its slot, for a moment', () => {
  const sim = practiceSim();
  const hud = hudFor(sim);
  const { id, sheet } = local(sim);
  const refused = () => hud.getInfo().skills.map(({ refused: why }) => why);
  const fail = (event) => sim.game.events.emit('skillFailed', { id, slot: 1, skillId: sheet.loadout[1], ...event });

  assert.deepEqual(refused(), [null, null, null, null]);
  fail({ reason: 'cost' });
  assert.equal(refused()[1], 'NO MANA');
  fail({ reason: 'not_live' });
  assert.deepEqual(refused(), [null, 'NOT LIVE', null, null]);
  assert.ok(hud.getInfo().visibleText.includes('NOT LIVE'));
  sim.game.time += 1;
  assert.deepEqual(refused(), [null, null, null, null]);

  fail({ reason: 'busy' });
  fail({ id: 'somebody else', reason: 'cost' });
  assert.deepEqual(refused(), [null, null, null, null]);
});

test('a critical and a combo are the large numbers, and a tick is a small one', () => {
  const sim = practiceSim();
  const hud = hudFor(sim);
  const hit = (event) => sim.game.events.emit('hit', { x: 1, z: 1, damage: 7, type: 'sharp', dot: false, crit: false, combo: null, ...event });
  hit({});
  hit({ damage: 30, crit: true });
  hit({ damage: 22, combo: 'steamed' });
  hit({ damage: 2, dot: true });
  hit({ damage: 0 });
  assert.deepEqual(hud.getInfo().numbers, [
    { text: '7', size: 'plain' }, { text: '30!', size: 'large' }, { text: '22', size: 'large' }, { text: '2', size: 'small' },
  ]);
  sim.game.time += 2;
  assert.deepEqual(hud.getInfo().numbers, []);
});

test('the verdict names the contestant, and changes with the following', () => {
  const said = [0, 100, 1000].map((subscribers) => verdict('Marlow', subscribers));
  assert.equal(new Set(said).size, 3);
  for (const line of said) assert.match(line, /Marlow/);
});

test('gear that is found is told with what it does; gear just chosen or bought is not told twice', () => {
  const sim = practiceSim();
  const { id } = local(sim);
  const told = [];
  listenForNews({ game: sim.game, notices: { push: (notice) => told.push(notice), drop() {} }, isMe: (event) => event.id === id });
  const gain = (event) => sim.game.events.emit('gearGained', { id, gearId: 'warm_sword', worn: false, slot: null, from: 'crate', ...event });
  gain({});
  gain({ worn: true, slot: 'weapon' });
  gain({ from: 'choice' });
  gain({ from: 'shop' });
  gain({ id: 'somebody else' });
  assert.equal(told.length, 2);
  assert.equal(told[0].title, 'Sword, Still Warm');
  assert.match(told[0].text, /fire.*\+3 Brawn.*Tab/);
  assert.match(told[1].text, /have it on/);
});

test('a skill just learned says which key it is on, or how to put it on one', () => {
  const sim = practiceSim();
  const told = [];
  listenForNews({ game: sim.game, notices: { push: ({ text }) => told.push(text) }, isMe: ({ id }) => id === local(sim).id });
  const { id, sheet } = local(sim);
  local(sim).sheet = { ...sheet, loadout: ['stapler', null, 'shield_bash', null] };
  for (const skillId of ['shield_bash', 'second_wind']) sim.game.events.emit('skillLearned', { id, skillId });
  assert.deepEqual(told, ['It is on key 3.', 'Tab, then 1, 2, 3 or 4, puts it on a key.']);
});

test('a skill that a hit broke off says so on its slot; one that had gone off does not', () => {
  const sim = practiceSim();
  const hud = hudFor(sim);
  const { id, sheet } = local(sim);
  const refused = () => hud.getInfo().skills.map(({ refused: why }) => why);
  const skillId = sheet.loadout[1];
  sim.game.events.emit('skillCancelled', { id, skillId, phase: 'recovery' });
  sim.game.events.emit('skillCancelled', { id: 'somebody else', skillId, phase: 'windup' });
  assert.equal(refused()[1], null);
  sim.game.events.emit('skillCancelled', { id, skillId, phase: 'windup' });
  assert.equal(refused()[1], 'BROKEN OFF');
});
