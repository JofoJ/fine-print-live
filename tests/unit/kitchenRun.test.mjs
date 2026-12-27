// The bot plays The Giant's Kitchen from its start to its stairs, alone and as two on two pages, with its own monsters
// in it: nobody is stuck, both bosses are beaten, and the pie gets up once. In a file of its own, as it is slow.

import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../../src/game/sim.js';
import { hashSim } from '../../src/game/stateHash.js';
import { REEL_BUILDS, reelContestant } from '../../src/shell/reelBuilds.js';
import { heard } from './cookHelpers.mjs';
import { local } from './helpers.mjs';
import { playTwoPages } from './twoPages.mjs';

const ready = (build) => reelContestant({ ...REEL_BUILDS.find(({ id }) => id === build), level: 59 });

/** Shorter fights, but for the last one. */
function prepare(sim) {
  for (const enemy of sim.floor.enemies.enemies.values()) enemy.hp *= enemy.boss ? 0.8 : 0.4;
}

function played(most) {
  const sim = createSim({ seed: 'kitchen-run', floor: 14, ai: true, contestant: ready('one_take') });
  prepare(sim);
  sim.game.mode = 'attract';
  const { body } = local(sim);
  sim.onBeforeStep(() => { body.hp = body.maxHp; });
  const told = heard(sim, 'pieceOff', 'pieceCleared', 'piecesBack', 'secondHelping', 'kill');
  let arrived = false;
  sim.game.events.on('stairsReached', () => { arrived = true; });
  for (let step = 0; step < 60 * most && !arrived; step += 1) sim.game.step();
  return { sim, body, arrived, count: (name, kind) => told.filter((event) => event.name === name && (!kind || event.kind === kind)).length };
}

test('the bot gets to the stairs, and clears up after the pie on the way', () => {
  const { sim, body, arrived, count } = played(1200);
  assert.ok(arrived, `it stopped at ${body.x.toFixed(1)}, ${body.z.toFixed(1)}, for ${sim.ai.goalReason}`);
  assert.deepEqual([count('kill', 'resident_mouse'), count('secondHelping'), count('kill', 'second_helping')], [1, 1, 1]);
  assert.ok(count('pieceCleared') >= 3, `${count('pieceCleared')} of ${count('pieceOff')} cleared`);
});

test('it is the same twice', () => {
  const [one, two] = [0, 1].map(() => hashSim(played(60).sim));
  assert.equal(one, two);
});

test('two get to the stairs, and both pages have one game all the way', () => {
  const { sims: [{ rooms, floor: { dungeon } }] } = playTwoPages({ seed: 'kitchen-two', floor: 14, who: [ready('one_take'), ready('forecast')], limit: 60 * 1200, prepare });
  for (const id of [dungeon.keyRoomId, dungeon.exitRoomId]) assert.equal(rooms.byId(id).state, 'cleared');
});
