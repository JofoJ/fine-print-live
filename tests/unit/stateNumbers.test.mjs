// No number in the state of a sim is NaN. One would hash as null, spoil a save, and show in the bars.

import test from 'node:test';
import assert from 'node:assert/strict';
import { changeSheet } from '../../src/game/contestants.js';
import { createSim } from '../../src/game/sim.js';
import { snapshotSim } from '../../src/game/stateHash.js';
import { FLOORS } from '../../src/world/floors/index.js';
import { enterRoom, killMonsters, local, ordinaryRooms, stepFor } from './helpers.mjs';

/** Where in a value there is a NaN, as paths. */
function nansIn(value, path = 'state', seen = new Set()) {
  if (Number.isNaN(value)) return [path];
  if (value === null || typeof value !== 'object' || seen.has(value)) return [];
  seen.add(value);
  const entries = value instanceof Map || Array.isArray(value) || ArrayBuffer.isView(value) ? [...value.entries()]
    : value instanceof Set ? [...value].entries() : Object.entries(value);
  return [...entries].flatMap(([key, each]) => nansIn(each, `${path}.${key}`, seen));
}

/** The whole of it: what is hashed, and each contestant's sheet, body and what follows from them. */
const nansOf = (sim) => [
  ...nansIn(snapshotSim(sim)),
  ...sim.game.contestants.flatMap(({ sheet, derived, body: { hp, maxHp, mp, maxMp, stamina, maxStamina, x, z } }) => (
    nansIn({ sheet, derived, body: { hp, maxHp, mp, maxMp, stamina, maxStamina, x, z } }, 'contestant'))),
];

// From somebody who left rooms alone on the way down to somebody who cleared them all.
for (const level of [26, 28, 30, 33]) {
  test(`whoever comes from Floor 6 to Floor 7 at level ${level} has no NaN, with a class or without, there or in a fight`, () => {
    for (const cls of [null, 'bouncer', 'electrician', 'forklift_operator']) {
      const sim = createSim({ seed: 'numbers', floor: 6, contestant: { name: 'Bot', race: 'human', look: { body: 0, color: 0 }, level, cls } });
      sim.goToFloor(7);
      assert.deepEqual(nansOf(sim), [], `${cls} on entering`);
      stepFor(sim, 1);
      const { body } = local(sim);
      sim.onBeforeStep(() => { body.hp = body.maxHp; }); // It only stands there, and the dead clear nothing.
      const { id } = sim.floor.dungeon.rooms.find(({ name }) => name === 'The Wash');
      enterRoom(sim, id);
      stepFor(sim, 3);
      assert.deepEqual(nansOf(sim), [], `${cls} in a fight`);
      for (let i = 0; i < 5 && sim.rooms.byId(id).state !== 'cleared'; i += 1) {
        killMonsters(sim, id);
        stepFor(sim, 0.2);
      }
      assert.equal(sim.rooms.byId(id).state, 'cleared');
      assert.deepEqual(nansOf(sim), [], `${cls} with a block`);
    }
  });
}

test('no way down from one floor to the next brings a NaN, there or in a fight', () => {
  for (let floor = 2; FLOORS[floor]; floor += 1) {
    const sim = createSim({ seed: 'numbers', floor: floor - 1, contestant: { name: 'Bot', race: 'human', look: { body: 0, color: 0 }, level: 4 * floor } });
    sim.goToFloor(floor);
    assert.deepEqual(nansOf(sim), [], `Floor ${floor} on entering`);
    const { body } = local(sim);
    sim.onBeforeStep(() => { body.hp = body.maxHp; });
    const [room] = [...ordinaryRooms(sim), ...sim.floor.dungeon.rooms.filter(({ role }) => role === 'home')];
    enterRoom(sim, room.id);
    stepFor(sim, 3);
    assert.deepEqual(nansOf(sim), [], `Floor ${floor}, ${room.name}`);
  }
});

test('a NaN is found, wherever it is', () => {
  const sim = createSim({ seed: 'numbers', floor: 7 });
  const me = local(sim);
  const { smarts, ...stats } = me.sheet.stats;
  changeSheet(me.body.ctx, me, { ...me.sheet, stats });
  assert.ok(nansOf(sim).length > 0);
});
