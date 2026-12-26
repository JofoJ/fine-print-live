// The bot plays a floor that has lamps from its start to its stairs, alone and as two, with every hall of it grown over
// from the first step: nobody is stuck by it, and the lamps are used. In a file of its own, as it is slow. The floor is
// Low Orbit given lamps (growthHelpers.mjs).

import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../../src/game/sim.js';
import { hashSim } from '../../src/game/stateHash.js';
import { REEL_BUILDS, reelContestant } from '../../src/shell/reelBuilds.js';
import { local } from './helpers.mjs';
import { heard, replant } from './growthHelpers.mjs';
import { playTwoPages } from './twoPages.mjs';

const ready = (build) => reelContestant({ ...REEL_BUILDS.find(({ id }) => id === build), level: 48 });

/** Lamps, short fights, some of its monsters plants, and every hall grown over already. */
function prepare(sim) {
  sim.growth.kinds = { freeze_dried_dinner: { plant: true }, slack_tether: { plant: true } };
  if (sim.ai) sim.ai.plantKinds = Object.keys(sim.growth.kinds);
  replant(sim);
  for (const hall of sim.game.growth.halls) hall.left = 0;
  for (const enemy of sim.floor.enemies.enemies.values()) enemy.hp *= 0.35;
}

function played(most, way = 'use') {
  const sim = createSim({ seed: 'growth-run', floor: 11, ai: true, contestant: ready('one_take') });
  prepare(sim);
  sim.game.mode = 'attract';
  sim.ai.lampWay = way;
  const { body, id } = local(sim);
  sim.onBeforeStep(() => { body.hp = body.maxHp; });
  const lit = heard(sim, 'lampLit');
  let arrived = false;
  sim.game.events.on('stairsReached', () => { arrived = true; });
  for (let step = 0; step < 60 * most && !arrived; step += 1) sim.game.step();
  return { sim, body, arrived, lit: lit.filter(({ by }) => by === id).length };
}

for (const way of ['use', 'never']) {
  test(`the bot gets to the stairs through halls that have grown over (lamps: ${way})`, () => {
    const { sim, body, arrived, lit } = played(900, way);
    assert.ok(arrived, `it stopped at ${body.x.toFixed(1)}, ${body.z.toFixed(1)}, for ${sim.ai.goalReason}`);
    assert.equal(lit > 0, way === 'use', `${lit} lit`);
  });
}

test('it is the same twice', () => {
  const [one, two] = [0, 1].map(() => hashSim(played(60).sim));
  assert.equal(one, two);
});

test('two get to the stairs, and both pages have one game all the way', () => {
  const { sims: [{ rooms, floor: { dungeon } }] } = playTwoPages({ seed: 'growth-two', floor: 11, who: [ready('one_take'), ready('supernova')], limit: 60 * 900, prepare });
  for (const id of [dungeon.keyRoomId, dungeon.exitRoomId]) assert.equal(rooms.byId(id).state, 'cleared');
});
