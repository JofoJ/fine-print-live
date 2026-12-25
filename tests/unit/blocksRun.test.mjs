// The bot plays The Blocks from the street to the Kingpin, taking them in two orders. In a file
// of its own, as it is slow.

import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../../src/game/sim.js';
import { hashSim } from '../../src/game/stateHash.js';
import { local } from './helpers.mjs';

const LEADERS_FIRST = ['Chop Row', 'The Arcade', 'Karaoke Alley', 'The Wash', 'The Underpass', 'The Antenna Farm'];
const LEADERS_LAST = ['The Underpass', 'The Wash', 'The Antenna Farm', 'Karaoke Alley', 'The Arcade', 'Chop Row'];

function played(order, { most }) {
  const sim = createSim({
    seed: 'blocks-run', floor: 7, ai: true,
    contestant: { name: 'Bot', race: 'human', look: { body: 1, color: 2 }, level: 34, cls: 'bouncer', gear: ['swung_shield', 'ogre_helm', 'mirror_plate', 'iron_greaves', 'ring_strength', 'borrowed_heart'] },
  });
  sim.game.mode = 'attract';
  sim.ai.blockOrder = order;
  const { body } = local(sim);
  sim.onBeforeStep(() => { body.hp = body.maxHp; }); // Health to spare: this is about the way, not the fights.
  const { dungeon } = sim.floor;
  const [taken, told] = [[], []];
  sim.game.events.on('blockTaken', ({ roomId }) => taken.push(dungeon.rooms[roomId].name));
  for (const type of ['towerUnsealed', 'warOver', 'stairsReached']) sim.game.events.on(type, () => told.push(type));
  for (let step = 0; step < 60 * most && !told.includes('stairsReached'); step += 1) sim.game.step();
  return { sim, taken, told, body };
}

for (const [name, order] of [['leaders first', LEADERS_FIRST], ['leaders last', LEADERS_LAST]]) {
  test(`the bot takes every block, ${name}, beats the Kingpin and leaves`, () => {
    const { taken, told, body, sim } = played(order, { most: 1200 });
    assert.deepEqual([...new Set(taken)], order, `it stopped at ${body.x.toFixed(1)}, ${body.z.toFixed(1)}, for ${sim.ai.goalReason}`);
    assert.deepEqual(told, ['towerUnsealed', 'warOver', 'stairsReached']);
  });
}

test('a war is the same twice', () => {
  const [one, two] = [0, 1].map(() => hashSim(played(LEADERS_LAST, { most: 90 }).sim));
  assert.equal(one, two);
});
