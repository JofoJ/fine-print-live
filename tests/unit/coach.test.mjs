// The coach between two towns: when it runs, where it puts whoever takes it, and that it asks
// the key's room and remembers nothing.

import test from 'node:test';
import assert from 'node:assert/strict';

import { coachRuns, stopsOf } from '../../src/game/coach.js';
import { createSim } from '../../src/game/sim.js';
import { roomAtWorld } from '../../src/world/dungeon.js';
import { joinAt, local, press, stationOf } from './helpers.mjs';

function atTheStop() {
  const sim = createSim({ seed: 'coach', floor: 6 });
  const heard = [];
  for (const type of ['coachRefused', 'coachRode']) sim.game.events.on(type, (event) => heard.push({ type, ...event }));
  const { x, z } = stationOf(sim, 'coach');
  local(sim).body.setPosition(x, z + 1, 0);
  return { sim, heard, stops: stopsOf(sim.floor.dungeon) };
}
/** One press, and the tick it is read in. */
const take = (sim) => {
  press(sim, 'interactPressed');
  sim.game.step();
};
const free = (sim) => { sim.rooms.byId(sim.floor.dungeon.keyRoomId).state = 'cleared'; };

test('there is a stop in each town, and it does not run while the key is held', () => {
  const { sim, heard, stops } = atTheStop();
  assert.deepEqual(stops.map(({ roomId }) => sim.floor.dungeon.rooms[roomId].name), ['Lesser Haven', 'The Lower Town']);
  assert.equal(coachRuns(sim.rooms), false);
  const { x, z } = local(sim).body;
  take(sim);
  assert.deepEqual(heard, [{ type: 'coachRefused', id: local(sim).id }]);
  assert.deepEqual([local(sim).body.x, local(sim).body.z], [x, z]);
});

test('once it is free, a press at one stop is a step from the other, and there and back again', () => {
  const { sim, heard, stops } = atTheStop();
  free(sim);
  for (const at of [1, 0]) {
    take(sim);
    const { x, z } = local(sim).body;
    assert.equal(roomAtWorld(sim.floor.dungeon, x, z).id, stops[at].roomId);
    assert.ok(Math.hypot(x - stops[at].x, z - stops[at].z) < 1.6, 'near enough to go back at once');
  }
  assert.deepEqual(heard.map(({ type, roomId }) => [type, roomId]), [['coachRode', stops[1].roomId], ['coachRode', stops[0].roomId]]);
});

test('it takes whoever pressed, and leaves a partner where they were', () => {
  const { sim } = atTheStop();
  free(sim);
  const { x, z } = local(sim).body;
  const partner = joinAt(sim, 'partner', x + 3, z);
  take(sim);
  assert.ok(Math.hypot(partner.body.x - x - 3, partner.body.z - z) < 0.5);
  assert.ok(Math.hypot(local(sim).body.x - x, local(sim).body.z - z) > 20);
});
