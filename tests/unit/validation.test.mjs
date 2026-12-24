import test from 'node:test';
import assert from 'node:assert/strict';

import {
  MAX_CONTESTANTS, checkContestantName, checkLook, checkPassword, checkRace, checkUsername,
} from '../../src/game/validation.js';

test('an account holds eight contestants', () => {
  assert.equal(MAX_CONTESTANTS, 8);
});

test('the checks give the main game\'s messages', () => {
  assert.equal(checkUsername('jake_1'), null);
  for (const bad of ['ab', 'a'.repeat(21), 'has space', 'é', 5, undefined]) {
    assert.equal(checkUsername(bad), 'Username must be 3–20 letters, digits or underscores.');
  }
  assert.equal(checkPassword('12345678'), null);
  for (const bad of ['1234567', 'x'.repeat(73), null]) assert.equal(checkPassword(bad), 'Password must be 8–72 characters.');
  assert.equal(checkContestantName('  Marlow 2  '), null);
  for (const bad of ['', '   ', 'x'.repeat(17), 'Mar-low', 7]) {
    assert.equal(checkContestantName(bad), 'Contestant name must be 1–16 letters, digits or spaces.');
  }
  assert.equal(checkRace('mothfolk'), null);
  assert.equal(checkRace('__proto__'), 'Pick a race.');
  assert.equal(checkLook({ body: 0, color: 0 }), null);
  assert.equal(checkLook({ body: 9, color: 0 }), 'Pick a valid look.');
});
