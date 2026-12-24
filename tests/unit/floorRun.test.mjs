// The bot plays the floors below the office. In a file of its own, as it is slow.

import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../../src/game/sim.js';
import { local } from './helpers.mjs';

for (const floor of [2, 3]) {
  test(`a contestant with a weapon, and Health to spare, gets from the entrance of Floor ${floor} to the stairs`, () => {
    const sim = createSim({
      seed: `floor-run-${floor}`, floor, ai: true, contestant: { name: 'Bot', race: 'human', look: { body: 1, color: 2 }, level: 4 + floor * 4, gear: ['spear_shortened'] },
    });
    sim.game.mode = 'attract';
    const { body } = local(sim);
    // Not a bigger maximum: that is the sheet's, and the first coin picked up would put it back.
    sim.onBeforeStep(() => { body.hp = body.maxHp; });
    const { dungeon } = sim.floor;
    const cleared = new Set();
    let arrived = false;
    sim.game.events.on('roomCleared', ({ roomId }) => cleared.add(roomId));
    sim.game.events.on('stairsReached', () => { arrived = true; });
    for (let step = 0; step < 60 * 700 && !arrived; step += 1) sim.game.step();
    const names = [...cleared].map((id) => dungeon.rooms[id].name).join(', ');
    assert.ok(arrived, `it stopped at ${body.x.toFixed(1)}, ${body.z.toFixed(1)}, after ${names}`);
    assert.ok(cleared.has(dungeon.keyRoomId) && cleared.has(dungeon.exitRoomId), names);
  });
}
