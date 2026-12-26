// The bot fights the two bosses of Holding Over, in the last room of Floor 9 for want of their own, with its own Health and
// three potions: with one class, with two, and as two contestants. In a file of its own, as it is slow.

import test from 'node:test';
import assert from 'node:assert/strict';
import { AIController } from '../../src/game/ai.js';
import { changeSheet } from '../../src/game/contestants.js';
import { LIVE_MONSTERS } from '../../src/game/content/live/monsters.js';
import { HALF, heldShare } from '../../src/game/possession.js';
import { createSim } from '../../src/game/sim.js';
import { REEL_BUILDS, reelContestant } from '../../src/shell/reelBuilds.js';
import { enterRoom } from './helpers.mjs';

const LEVEL = 51;
const MOST = 260;

/** A build of the reel, as `one_take`, or with a second class, as `forecast:roadie`. */
function contestantOf(spec, i) {
  const [build, second = null] = spec.split(':');
  const contestant = { ...reelContestant({ ...REEL_BUILDS.find(({ id }) => id === build), level: LEVEL }), name: ['Ana', 'Ben'][i] };
  if (second === null) return contestant;
  const { loadout, spare, ...sheet } = contestant.sheet; // The bars it would have been given.
  return { ...contestant, second, sheet };
}

function fight(kind, builds, seed) {
  const sim = createSim({ seed, floor: 9, contestants: builds.map(contestantOf), local: 0 });
  sim.game.hasKey = true;
  const { contestants: all } = sim.game;
  const { dungeon, enemies } = sim.floor;
  const roomId = dungeon.exitRoomId;
  const { x, z } = [...enemies.enemies.values()].find((each) => each.roomId === roomId && each.boss);
  enemies.removeRoom(roomId);
  const boss = enemies.enemies.get(enemies.spawnEnemy(kind, { x, z, roomId, attackCooldown: 1 }).id);
  boss.held = true;
  for (const contestant of all) {
    const { sheet, body } = contestant;
    changeSheet(body.ctx, contestant, { ...sheet, items: { healing_potion: 3 }, belt: { restorative: 'healing_potion', gadget: null } });
    body.hp = body.maxHp;
  }
  enterRoom(sim, roomId);
  for (const { body } of all.slice(1)) body.setPosition(all[0].body.x + 0.8, all[0].body.z, 0);
  const bots = all.map((contestant, i) => {
    const game = Object.create(sim.game, { local: { value: () => contestant } });
    game.mode = 'attract';
    const ai = new AIController({ game, getFloor: () => sim.floor, pickups: sim.pickups, collision: sim.collision, fields: sim.fields, enabled: () => true, seed: 100 + i });
    return () => {
      game.goal = 'idle';
      ai.update(1 / 60, sim.game.time);
    };
  });
  let taken = 0;
  sim.game.events.on('lotTaken', () => { taken += 1; });
  let seconds = 0;
  while (seconds < MOST && boss.alive && all.some(({ body }) => body.alive)) {
    for (const bot of bots) bot();
    sim.game.step();
    seconds += 1 / 60;
    assert.ok(heldShare(boss.lots) <= HALF + 1e-9);
  }
  return { boss, seconds, taken };
}

const LEAST = { second_in_possession: 15, the_receiver: 35 };

for (const kind of Object.keys(LEAST)) {
  for (const builds of [['one_take'], ['forecast'], ['forecast:roadie'], ['one_take', 'forecast']]) {
    test(`${LIVE_MONSTERS[kind].name} falls to ${builds.join(' and ')}`, () => {
      for (const seed of ['b1', 'b2']) {
        const { boss, seconds, taken } = fight(kind, builds, seed);
        assert.ok(!boss.alive, `${seed}: after ${seconds.toFixed(0)} s it has ${boss.hp} of ${boss.maxHp}`);
        assert.ok(seconds > LEAST[kind], `${seed}: it was over in ${seconds.toFixed(0)} s`);
        if (kind === 'the_receiver') assert.ok(taken > 0, `${seed}: it never took a lot`);
      }
    });
  }
}
