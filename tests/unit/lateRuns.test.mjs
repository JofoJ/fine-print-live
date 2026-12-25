// Two contestants through The Blocks and through Backstage, on two pages. In a file of its own, as it is slow.

import test from 'node:test';
import assert from 'node:assert/strict';
import { playTwoPages } from './twoPages.mjs';

const pairAt = (level) => [0, 1].map((i) => ({
  name: ['Ana', 'Ben'][i], race: 'human', look: { body: i, color: 2 + i }, level, gear: ['spear_shortened'],
}));

test('two win the turf war of Floor 7, and both pages have one war all the way', () => {
  const { sims, cleared } = playTwoPages({ seed: 'blocks-two', floor: 7, who: pairAt(50), limit: 60 * 1500 });
  assert.equal(cleared.at(-1), 'The Penthouse');
  assert.deepEqual(sims[1].turf.record(), sims[0].turf.record());
  assert.equal(sims[0].game.turf.over, true);
});

test('two get through Backstage, and what turns there stands the same on both pages', () => {
  const { sims: [one, other] } = playTwoPages({ seed: 'backstage-two', floor: 8, who: pairAt(50), limit: 60 * 1500 });
  assert.equal(one.rooms.byId(one.floor.dungeon.exitRoomId).state, 'cleared');
  assert.ok(one.game.revolves.length > 0);
  assert.deepEqual(other.game.revolves, one.game.revolves);
});
