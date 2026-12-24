// Nothing leaves a live room while it is fought in: random play over a fixed set of seeds.

import test from 'node:test';
import assert from 'node:assert/strict';

import { RNG } from '../../src/core/rng.js';
import { SKILLS } from '../../src/game/skills.js';
import { enterRoom, floorSim, local, monstersIn, press, withLoadout } from './helpers.mjs';

const SECONDS_A_ROOM = 20;

/**
 * Fight in every sealed room of a floor at random: run at doors, monsters or nowhere much,
 * and swing, roll and cast on the way. Health never runs out. `check(room, monsters)` is
 * called after every step of a live room.
 */
function playAtRandom(sim, seed, check) {
  const rng = new RNG(`play-${seed}`);
  const { body, intent } = local(sim);
  for (const room of sim.rooms.rooms.filter(({ kind }) => kind === 'sealed')) {
    withLoadout(sim, rng.shuffle(Object.keys(SKILLS)).slice(0, 4));
    enterRoom(sim, room.id);
    const doors = sim.floor.interactables.doors.filter(({ roomId }) => roomId === room.id);
    let goal = null;
    let ticksLeft = 0;
    for (let tick = 0; tick < SECONDS_A_ROOM * 60 && room.state === 'live'; tick += 1) {
      if (ticksLeft === 0) {
        const roll = rng.next();
        const near = { x: body.x + rng.float(-5, 5), z: body.z + rng.float(-5, 5) };
        goal = (roll < 0.35 && rng.pick(doors)) || (roll < 0.8 && rng.pick(monstersIn(sim, room.id))) || near;
        ticksLeft = rng.int(10, 70);
      }
      ticksLeft -= 1;
      const gap = Math.hypot(goal.x - body.x, goal.z - body.z) || 1;
      Object.assign(intent, { moveX: (goal.x - body.x) / gap, moveZ: (goal.z - body.z) / gap });
      if (rng.chance(0.03)) press(sim, 'attackPressed');
      if (rng.chance(0.02)) press(sim, 'dodgePressed');
      if (rng.chance(0.03)) press(sim, 'skillPressed', rng.int(0, 3));
      body.refreshBars({ fill: true });
      sim.game.step();
      if (room.state === 'live') check(room, monstersIn(sim, room.id));
    }
    sim.floor.enemies.removeRoom(room.id);
    sim.game.step();
  }
}

test('in a live room every monster and contestant stays in it, whatever is done', () => {
  const seen = { dodge: 0, skillCast: 0, slimeSplit: 0 };
  for (const seed of ['f127', 'f117', 'f34', 'f50']) {
    const sim = floorSim({ seed });
    for (const name of Object.keys(seen)) sim.game.events.on(name, () => { seen[name] += 1; });
    const { body } = local(sim);
    playAtRandom(sim, seed, (room, monsters) => {
      const where = `${seed}, room ${room.id}, tick ${sim.game.tick}`;
      assert.equal(sim.rooms.roomAt(body)?.id, room.id, `the contestant left: ${where}`);
      for (const monster of monsters) {
        assert.equal(sim.rooms.roomAt(monster)?.id, room.id, `${monster.id} left: ${where}`);
      }
    });
  }
  for (const [name, count] of Object.entries(seen)) assert.ok(count > 10, `${count} of ${name}`);
});
