// Two contestants through Lesser Haven, on two pages. In a file of its own, as it is slow;
// lockstep.test.mjs has the network between them.

import test from 'node:test';
import assert from 'node:assert/strict';
import { playTwoPages } from './twoPages.mjs';

const WHO = [0, 1].map((i) => ({
  name: ['Ana', 'Ben'][i], race: 'human', look: { body: i, color: 2 + i }, level: 16, gear: ['spear_shortened'],
}));

test('two get from the town to the stairs, and both pages have one game all the way', () => {
  const { sims: [{ rooms, floor: { dungeon } }] } = playTwoPages({ seed: 'haven-two', floor: 3, who: WHO, limit: 60 * 900 });
  for (const id of [dungeon.keyRoomId, dungeon.exitRoomId]) assert.equal(rooms.byId(id).state, 'cleared');
});
