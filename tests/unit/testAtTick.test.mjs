// The changes that the browser tests ask of a page for a tick to come.

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { installTestAtTick } from '../../src/shell/duoBot.js';
import { floorSim, local } from './helpers.mjs';

test('a change that is due while a hit holds the clock is made once it goes on, and once only', () => {
  const sim = floorSim();
  installTestAtTick(sim);
  const { game } = sim;
  const gold = () => local(sim).sheet.gold;
  assert.equal(game.act('testAtTick', { tick: game.tick + 3, sheets: { c1: { gold: 33 } } }).ok, true);
  game.step();
  game.step();
  game.hitPause = 0.05;
  while (game.hitPause > 0) game.step();
  assert.notEqual(gold(), 33);
  game.step();
  assert.equal(gold(), 33);
  local(sim).sheet.gold = 5;
  game.step();
  assert.equal(gold(), 5);
});
