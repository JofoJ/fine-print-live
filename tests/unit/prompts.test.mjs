// Which key somebody new is told of, and when.

import test from 'node:test';
import assert from 'node:assert/strict';

import { addUse, grantXp, newSheet } from '../../src/game/sheet.js';
import { sheetToGoIn } from '../../src/game/worldSave.js';
import { isNew, promptFor } from '../../src/shell/prompts.js';

const quiet = { live: false, atCurtain: false, health: 1, hasFood: true };
const fight = { ...quiet, live: true };

test('outside a fight: walk, swing, dodge, and the Curtain as soon as there is one', () => {
  const done = new Set();
  for (const id of ['move', 'hit', 'dodge']) {
    assert.equal(promptFor(done, quiet), id);
    assert.equal(promptFor(done, { ...quiet, atCurtain: true }), 'curtain');
    done.add(id);
  }
  assert.equal(promptFor(done, quiet), null);
});

test('in a fight: swing, then a skill, and food before either once hurt', () => {
  const done = new Set(['move']);
  assert.equal(promptFor(done, fight), 'hit');
  done.add('hit');
  assert.equal(promptFor(done, fight), 'skill');
  assert.equal(promptFor(done, { ...fight, health: 0.4 }), 'belt');
  assert.equal(promptFor(done, { ...fight, health: 0.4, hasFood: false }), 'skill');
  done.add('skill');
  assert.equal(promptFor(done, fight), null, 'dodging can wait for a quiet moment');
});

test('nothing is said twice', () => {
  const all = new Set(['move', 'hit', 'dodge', 'curtain', 'skill', 'belt']);
  for (const now of [quiet, fight, { ...quiet, atCurtain: true }, { ...fight, health: 0.1 }]) assert.equal(promptFor(all, now), null);
});

test('once a blow has been seen coming, dodging out of the red comes before all else', () => {
  const done = new Set(['move']);
  assert.equal(promptFor(done, { ...fight, warned: true }), 'red');
  assert.equal(promptFor(done, { ...fight, warned: true, health: 0.3 }), 'red');
  assert.equal(promptFor(done, { ...quiet, warned: true }), 'hit', 'and waits for the next fight');
  done.add('red');
  assert.equal(promptFor(done, { ...fight, warned: true }), 'hit');
});

test('who is new goes by what they have done, not by the level a world gave them', () => {
  const start = newSheet('human');
  assert.equal(isNew(start), true);
  assert.equal(isNew(sheetToGoIn(null, 'human', 9)), true);
  assert.equal(isNew({ ...start, gold: 12 }), true, 'gold is only walking');
  assert.equal(isNew(grantXp(start, 1).sheet), false);
  const [skill] = Object.keys(start.skills);
  assert.equal(isNew(addUse(start, skill)), false);
});
