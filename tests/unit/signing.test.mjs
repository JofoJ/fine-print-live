import test from 'node:test';
import assert from 'node:assert/strict';

import { slotsWith } from '../../src/shell/panels/loadoutWith.js';

test('new skills take the empty slots, and then the last ones', () => {
  assert.deepEqual(slotsWith(['a', 'b', null, null], ['x', 'y']), ['a', 'b', 'x', 'y']);
  assert.deepEqual(slotsWith(['a', 'b', 'c', 'd'], ['x', 'y']), ['a', 'b', 'x', 'y']);
  assert.deepEqual(slotsWith(['a', null, 'c', 'd'], ['x', 'y']), ['a', 'x', 'c', 'y']);
  assert.deepEqual(slotsWith(['a', 'b', 'c', null], ['x', 'y']), ['a', 'b', 'y', 'x']);
});

test('a skill already in a slot stays where it is', () => {
  assert.deepEqual(slotsWith(['x', 'b', 'c', 'd'], ['x', 'y']), ['x', 'b', 'c', 'y']);
  assert.deepEqual(slotsWith(['a', 'b', 'c', 'x'], ['x', 'y']), ['a', 'b', 'y', 'x']);
});
