// Two contestants through a floor, in two sims that are handed the same Intents, as two pages are.

import assert from 'node:assert/strict';
import { AIController } from '../../src/game/ai.js';
import { createSim } from '../../src/game/sim.js';
import { sharedState } from '../../src/net/digest.js';

/** Ana and Ben, both of a level. */
export const pairAt = (level) => [0, 1].map((i) => ({
  name: ['Ana', 'Ben'][i], race: 'human', look: { body: i, color: 2 + i }, level, gear: ['spear_shortened'],
}));

/** The bot at one contestant's keyboard. What it keeps for itself is no part of the state. */
function botFor(sim, seat, { person = null, noticeWay = 'weigh' }) {
  const contestant = sim.game.contestants[seat];
  const game = Object.create(sim.game, { local: { value: () => contestant } });
  game.mode = 'attract';
  const ai = new AIController({
    game, getFloor: () => sim.floor, pickups: sim.pickups, collision: sim.collision, fields: sim.fields, enabled: () => true, seed: 100 + seat, person,
  });
  ai.noticeWay = noticeWay;
  return () => {
    game.goal = 'idle';
    ai.update(1 / 60, sim.game.time);
  };
}

/**
 * Play a floor with a bot at each page, `who` being the two of them, until they stand on the stairs or
 * `limit` ticks are over. `bots` is how each of them plays: as which `person`, and its `noticeWay`. `prepare(sim)` is done to both pages before the first tick. The pages must have one game all the way. Gives { sims, cleared }, by name.
 */
export function playTwoPages({ seed, floor: number, who, limit, prepare = () => {}, bots: ways = [{}, {}] }) {
  const sims = [0, 1].map((seat) => createSim({ seed, floor: number, contestants: who, local: seat }));
  sims.forEach(prepare);
  const bots = sims.map((sim, seat) => botFor(sim, seat, ways[seat]));
  const [{ game, floor }] = sims;
  const cleared = [];
  let arrived = false;
  game.events.on('roomCleared', ({ roomId }) => cleared.push(floor.dungeon.rooms[roomId].name));
  game.events.on('stairsReached', () => { arrived = true; });
  // Health to spare, in both alike: this is about the ground and not about the bots.
  for (const sim of sims) sim.onBeforeStep(() => { for (const { body } of sim.game.contestants) if (body.alive) body.hp = body.maxHp; });
  for (let tick = 0; tick < limit && !arrived; tick += 1) {
    bots.forEach((bot) => bot());
    // Each page reads its own keys, and hears of the other's.
    sims.forEach((sim, seat) => Object.assign(sims[1 - seat].game.contestants[seat].intent, structuredClone(sim.game.contestants[seat].intent)));
    for (const sim of sims) sim.game.step();
    if (tick % 60 === 0) assert.equal(sharedState(sims[1]).hash, sharedState(sims[0]).hash, `apart by tick ${tick}`);
  }
  const at = game.contestants.map(({ body }) => `${body.x.toFixed(1)}, ${body.z.toFixed(1)}`).join(' and ');
  assert.ok(arrived, `they stopped at ${at}, after ${cleared.join(', ')}`);
  assert.equal(sharedState(sims[1]).hash, sharedState(sims[0]).hash);
  return { sims, cleared };
}
