// The bot plays Undertow from the Landing to the High Tide, and gets by the water on the way: alone, and two of them.
// In a file of its own, as it is slow.

import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../../src/game/sim.js';
import { hashSim } from '../../src/game/stateHash.js';
import { shutUnder } from '../../src/game/tide.js';
import { local } from './helpers.mjs';
import { pairAt, playTwoPages } from './twoPages.mjs';

function played(seed, most) {
  const sim = createSim({
    seed, floor: 10, ai: true,
    contestant: { name: 'Bot', race: 'human', look: { body: 1, color: 2 }, level: 44, cls: 'bouncer', gear: ['swung_shield', 'ogre_helm', 'mirror_plate', 'iron_greaves', 'ring_strength', 'borrowed_heart'] },
  });
  sim.game.mode = 'attract';
  const { body, intent } = local(sim);
  const { dungeon } = sim.floor;
  // Health to spare, and short fights but for the last: this is about the way.
  sim.onBeforeStep(() => { body.hp = body.maxHp; });
  for (const enemy of sim.floor.enemies.enemies.values()) if (enemy.roomId !== dungeon.exitRoomId) enemy.hp *= 0.25;
  const seen = { cleared: new Set(), ebbed: 0, arrived: false, against: 0, seconds: 0 };
  sim.game.events.on('roomCleared', ({ roomId }) => seen.cleared.add(roomId));
  sim.game.events.on('bossEbbed', () => { seen.ebbed += 1; });
  sim.game.events.on('stairsReached', () => { seen.arrived = true; });
  for (let step = 0; step < 60 * most && !seen.arrived; step += 1) {
    sim.game.step();
    seen.seconds += 1 / 60;
    const under = shutUnder(sim.game.tide, dungeon.tidal, body);
    if (under && intent.moveX * under.flow.x + intent.moveZ * under.flow.z < 0) seen.against += 1 / 60;
  }
  return { sim, body, ...seen };
}

for (const seed of ['undertow-run', 'undertow-two']) {
  test(`the bot gets from the Landing to the stairs, seed ${seed}`, () => {
    const { sim, body, cleared, arrived, ebbed, against, seconds } = played(seed, 900);
    const { dungeon } = sim.floor;
    const names = [...cleared].map((id) => dungeon.rooms[id].name).join(', ');
    assert.ok(arrived, `it stopped at ${body.x.toFixed(1)}, ${body.z.toFixed(1)}, for ${sim.ai.goalReason}, after ${names}`);
    assert.ok(cleared.has(dungeon.keyRoomId) && cleared.has(dungeon.exitRoomId), names);
    assert.ok(ebbed >= 1, 'she never went out');
    assert.ok(against < 2, `it went against a current for ${against.toFixed(1)} s of ${seconds.toFixed(0)}`);
  });
}

test('the floor is the same twice', () => {
  const [one, two] = [0, 1].map(() => hashSim(played('undertow-run', 60).sim));
  assert.equal(one, two);
});

test('two get from the Landing to the stairs, and both pages have one game all the way', () => {
  const { sims: [{ rooms, floor: { dungeon } }] } = playTwoPages({ seed: 'undertow-two', floor: 10, who: pairAt(44), limit: 60 * 900 });
  for (const id of [dungeon.keyRoomId, dungeon.exitRoomId]) assert.equal(rooms.byId(id).state, 'cleared');
});
