// Two contestants through each visit to Lesser Haven, in two sims that are handed the same Intents, as two
// pages are. In a file of its own, as it is slow; lockstep.test.mjs has the network between them.

import test from 'node:test';
import assert from 'node:assert/strict';

import { AIController } from '../../src/game/ai.js';
import { createSim } from '../../src/game/sim.js';
import { sharedState } from '../../src/net/digest.js';

const LIMIT = 60 * 900;
const whoAt = (level) => [0, 1].map((i) => ({
  name: ['Ana', 'Ben'][i], race: 'human', look: { body: i, color: 2 + i }, level, gear: ['spear_shortened'],
}));

/** The bot at one contestant's keyboard. What it keeps for itself is no part of the state. */
function botFor(sim, seat) {
  const contestant = sim.game.contestants[seat];
  const game = Object.create(sim.game, { local: { value: () => contestant } });
  game.mode = 'attract';
  const ai = new AIController({
    game, getFloor: () => sim.floor, pickups: sim.pickups, collision: sim.collision, fields: sim.fields, enabled: () => true, seed: 100 + seat,
  });
  return () => {
    game.goal = 'idle';
    ai.update(1 / 60, sim.game.time);
  };
}

for (const [number, level] of [[3, 16], [6, 28]]) test(`floor ${number}: two get from the town to the stairs, and both pages have one game all the way`, () => {
  const sims = [0, 1].map((seat) => createSim({ seed: 'haven-two', floor: number, contestants: whoAt(level), local: seat }));
  const bots = sims.map((sim, seat) => botFor(sim, seat));
  const [{ game, rooms, floor }] = sims;
  const heard = { cleared: [], arrived: false };
  game.events.on('roomCleared', ({ roomId }) => heard.cleared.push(floor.dungeon.rooms[roomId].name));
  game.events.on('stairsReached', () => { heard.arrived = true; });
  // Health to spare, in both alike: this is about the ground and not about the bots.
  for (const sim of sims) sim.onBeforeStep(() => { for (const { body } of sim.game.contestants) if (body.alive) body.hp = body.maxHp; });
  for (let tick = 0; tick < LIMIT && !heard.arrived; tick += 1) {
    bots.forEach((bot) => bot());
    // Each page reads its own keys, and hears of the other's.
    sims.forEach((sim, seat) => Object.assign(sims[1 - seat].game.contestants[seat].intent, structuredClone(sim.game.contestants[seat].intent)));
    for (const sim of sims) sim.game.step();
    if (tick % 60 === 0) assert.equal(sharedState(sims[1]).hash, sharedState(sims[0]).hash, `apart by tick ${tick}`);
  }
  const at = game.contestants.map(({ body }) => `${body.x.toFixed(1)}, ${body.z.toFixed(1)}`).join(' and ');
  assert.ok(heard.arrived, `they stopped at ${at}, after ${heard.cleared.join(', ')}`);
  assert.equal(sharedState(sims[1]).hash, sharedState(sims[0]).hash);
  for (const id of [floor.dungeon.keyRoomId, floor.dungeon.exitRoomId]) assert.equal(rooms.byId(id).state, 'cleared');
});
