// What Clause says over what: the strip has room for one line.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { givesWay } from '../../src/shell/clauseStrip.js';

test('a line gives way to one that matters as much or more, and to no other', () => {
  assert.equal(givesWay('roomLive', 'combo'), false);
  assert.equal(givesWay('roomLive', 'bossLive'), true);
  assert.equal(givesWay('segmentOffered', 'rested'), true);
});

test('whoever is put on the cart is told of the cart, and not only that they stood up', () => {
  // Both are said on one tick, the cart first: neighbours.js, and then the show's.
  assert.equal(givesWay('neighbour.cart', 'stoodUp'), false);
  assert.equal(givesWay('neighbour.cart', 'contestantDied'), true);
});
