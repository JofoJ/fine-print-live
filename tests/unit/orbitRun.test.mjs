// The bot plays Low Orbit from the Airlock to the stairs, by the western half of the rim, throwing switches as it
// goes: alone, and two of them. In a file of its own, as it is slow.

import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../../src/game/sim.js';
import { hashSim } from '../../src/game/stateHash.js';
import { REEL_BUILDS, reelContestant } from '../../src/shell/reelBuilds.js';
import { roomAtWorld } from '../../src/world/dungeon.js';
import { local } from './helpers.mjs';
import { playTwoPages } from './twoPages.mjs';

/** Somebody with the points and gear of whoever has come this far. */
const ready = (build) => reelContestant({ ...REEL_BUILDS.find(({ id }) => id === build), level: 48 });

/** Short fights: this is about the way, and what a switch does on it. How long they are is orbitBosses.test. */
function shorten({ floor: { enemies } }) {
  for (const enemy of enemies.enemies.values()) enemy.hp *= 0.35;
}

function played(seed, most) {
  const sim = createSim({ seed, floor: 11, ai: true, contestant: ready('one_take') });
  sim.game.mode = 'attract';
  const { body, id } = local(sim);
  const { dungeon } = sim.floor;
  sim.onBeforeStep(() => { body.hp = body.maxHp; }); // Health to spare.
  shorten(sim);
  const seen = { cleared: new Set(), arrived: false, thrown: 0, slams: 0, strayed: [] };
  const { events } = sim.game;
  events.on('roomCleared', ({ roomId }) => seen.cleared.add(roomId));
  events.on('stairsReached', () => { seen.arrived = true; });
  events.on('switchThrown', ({ by }) => { if (by === id) seen.thrown += 1; });
  events.on('slammed', () => { seen.slams += 1; });
  for (let step = 0; step < 60 * most && !seen.arrived; step += 1) {
    sim.game.step();
    for (const { alive, held, roomId, kind, x, z } of sim.floor.enemies.enemies.values()) {
      if (alive && !held && sim.rooms.byId(roomId).barred && roomAtWorld(dungeon, x, z)?.id !== roomId) seen.strayed.push(kind);
    }
  }
  return { sim, body, ...seen };
}

const runs = ['orbit-run', 'orbit-two'].map((seed) => {
  let run = null;
  return [seed, () => (run ??= played(seed, 900))];
});

for (const [seed, run] of runs) {
  test(`the bot gets from the Airlock to the stairs, seed ${seed}`, () => {
    const { sim, body, cleared, arrived, strayed } = run();
    const { dungeon } = sim.floor;
    const names = [...cleared].map((id) => dungeon.rooms[id].name).join(', ');
    assert.ok(arrived, `it stopped at ${body.x.toFixed(1)}, ${body.z.toFixed(1)}, for ${sim.ai.goalReason}, after ${names}`);
    assert.ok(cleared.has(dungeon.keyRoomId) && cleared.has(dungeon.exitRoomId), names);
    assert.deepEqual([...new Set(strayed)], [], 'somebody was thrown out of a room that was shut');
  });
}

test('on the way it throws switches, and things are thrown at walls', () => {
  const [one, two] = runs.map(([, run]) => run());
  assert.ok(one.thrown + two.thrown >= 2, `${one.thrown} and ${two.thrown}`);
  assert.ok(one.slams + two.slams >= 5, `${one.slams} and ${two.slams}`);
});

test('the floor is the same twice', () => {
  const [one, two] = [0, 1].map(() => hashSim(played('orbit-run', 60).sim));
  assert.equal(one, two);
});

test('two get from the Airlock to the stairs, and both pages have one game all the way', () => {
  const { sims: [{ rooms, floor: { dungeon } }] } = playTwoPages({ seed: 'orbit-two', floor: 11, who: [ready('one_take'), ready('supernova')], limit: 60 * 900, prepare: shorten });
  for (const id of [dungeon.keyRoomId, dungeon.exitRoomId]) assert.equal(rooms.byId(id).state, 'cleared');
});
