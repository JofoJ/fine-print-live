// The bot plays Backstage from the stage door to the Prop Master, having beaten nobody and
// having beaten everybody. In a file of its own, as it is slow.

import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../../src/game/sim.js';
import { PROPS } from '../../src/game/propKit.js';
import { hashSim } from '../../src/game/stateHash.js';
import { REEL_BUILDS, reelContestant } from '../../src/shell/reelBuilds.js';
import { local } from './helpers.mjs';

/** Every boss there is, each on a floor of its own as far as the record goes. */
const FULL = Object.freeze(Object.keys(PROPS).map((kind, i) => `f${1 + Math.floor(i / 2)}:beat:${kind}`));

function played(record, most) {
  const sim = createSim({
    seed: 'backstage-run', floor: 8, ai: true,
    contestant: { name: 'Bot', race: 'human', look: { body: 1, color: 2 }, level: 37, cls: 'bouncer', gear: ['swung_shield', 'ogre_helm', 'mirror_plate', 'iron_greaves', 'ring_strength', 'borrowed_heart'] },
  });
  sim.game.mode = 'attract';
  sim.game.record = [...record];
  const { body } = local(sim);
  // Health to spare, and short fights but for the last: this is about the way.
  sim.onBeforeStep(() => { body.hp = body.maxHp; });
  for (const enemy of sim.floor.enemies.enemies.values()) if (enemy.roomId !== sim.floor.dungeon.exitRoomId) enemy.hp *= 0.25;
  const seen = { cleared: new Set(), turned: new Set(), arrived: false };
  sim.game.events.on('roomCleared', ({ roomId }) => seen.cleared.add(roomId));
  sim.game.events.on('revolveSet', ({ revolveId }) => seen.turned.add(revolveId));
  sim.game.events.on('stairsReached', () => { seen.arrived = true; });
  for (let step = 0; step < 60 * most && !seen.arrived; step += 1) sim.game.step();
  return { sim, body, ...seen };
}

for (const [name, record] of [['nobody', []], ['everybody', FULL]]) {
  test(`the bot gets from the stage door to the stairs, having beaten ${name} before`, () => {
    const { sim, body, cleared, turned, arrived } = played(record, 900);
    const { dungeon } = sim.floor;
    const names = [...cleared].map((id) => dungeon.rooms[id].name).join(', ');
    assert.ok(arrived, `it stopped at ${body.x.toFixed(1)}, ${body.z.toFixed(1)}, for ${sim.ai.goalReason}, after ${names}`);
    assert.ok(cleared.has(dungeon.keyRoomId) && cleared.has(dungeon.exitRoomId), names);
    assert.ok(turned.has('crossover') && turned.has('last'), `only ${[...turned]} went round`);
  });
}

test('with the Health and gear of somebody who has come through seven floors, the bot gets out', () => {
  const build = REEL_BUILDS.find(({ id }) => id === 'one_take');
  const sim = createSim({ seed: 'real0', floor: 8, ai: true, contestant: reelContestant({ ...build, level: 34 }) });
  sim.game.mode = 'attract';
  sim.game.record = [...FULL];
  let [arrived, deaths] = [false, 0];
  sim.game.events.on('stairsReached', () => { arrived = true; });
  sim.game.events.on('contestantDied', () => { deaths += 1; });
  for (let step = 0; step < 60 * 900 && !arrived; step += 1) sim.game.step();
  assert.ok(arrived, `it was at ${sim.ai.goalReason}, having died ${deaths} times`);
  assert.ok(deaths <= 2, `${deaths} deaths`);
});

test('the floor is the same twice', () => {
  const [one, two] = [0, 1].map(() => hashSim(played(FULL, 60).sim));
  assert.equal(one, two);
});
