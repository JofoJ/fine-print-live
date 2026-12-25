// Two contestants through each visit to Lesser Haven, on two pages. In a file of its own, as it is
// slow; lockstep.test.mjs has the network between them.

import test from 'node:test';
import assert from 'node:assert/strict';
import { pairAt, playTwoPages } from './twoPages.mjs';

for (const [number, level] of [[3, 16], [6, 28]]) test(`floor ${number}: two get from the town to the stairs, and both pages have one game all the way`, () => {
  const { sims: [{ rooms, floor: { dungeon } }] } = playTwoPages({ seed: 'haven-two', floor: number, who: pairAt(level), limit: 60 * 900 });
  for (const id of [dungeon.keyRoomId, dungeon.exitRoomId]) assert.equal(rooms.byId(id).state, 'cleared');
});
