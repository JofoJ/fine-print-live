// The bot on a floor with long ways round: it gets where it is going, though the walk takes longer than its watchdog waits.

import test from 'node:test';
import assert from 'node:assert/strict';
import { clearRoom, local } from './helpers.mjs';
import { createSim } from '../../src/game/sim.js';

test('with the key in hand and one room never opened, the bot goes round to the boss and does not turn back for it', () => {
  const sim = createSim({ seed: 'way', floor: 3, ai: true });
  const { dungeon } = sim.floor;
  const named = (name) => dungeon.rooms.find((room) => room.name === name);
  const [from, unseen] = [named('The Midway'), named('The Livestock Barn')];
  const { body } = local(sim);
  sim.onBeforeStep(() => { body.hp = body.maxHp; });
  sim.game.mode = 'player'; // Not the bot's yet.
  for (const { id, monsters } of dungeon.rooms) {
    if (id === unseen.id || id === dungeon.exitRoomId) continue;
    if (monsters.length > 0) clearRoom(sim, id);
    sim.ai.visitedRooms.add(id);
  }
  sim.pickups.clear(); // Nothing to pick up on the way, which would have been progress of a kind.
  sim.game.hasKey = true;
  for (const door of sim.floor.interactables.doors) door.locked = false; // It has been to the boss and fell there.
  sim.game.beats.chest = 0;
  body.setPosition(from.cx, from.cz, 0);
  sim.game.mode = 'attract';
  let time = 0;
  for (; time < 90 && sim.rooms.byId(dungeon.exitRoomId).state === 'unseen'; time += 1 / 60) sim.game.step();
  assert.notEqual(sim.rooms.byId(dungeon.exitRoomId).state, 'unseen', `after ${time.toFixed(0)} s it was at ${body.x.toFixed(1)}, ${body.z.toFixed(1)}, for ${sim.ai.goalKey}`);
  assert.equal(sim.rooms.byId(unseen.id).state, 'unseen');
});
