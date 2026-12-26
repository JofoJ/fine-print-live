// The bot fights the two bosses of Low Orbit in their own rooms, switch and all, with its own Health and three potions:
// somebody who hits from close by and somebody who does not, alone and as two. In a file of its own, as it is slow.

import test from 'node:test';
import assert from 'node:assert/strict';
import { AIController } from '../../src/game/ai.js';
import { changeSheet } from '../../src/game/contestants.js';
import { LIVE_MONSTERS } from '../../src/game/content/live/monsters.js';
import { createSim } from '../../src/game/sim.js';
import { REEL_BUILDS, reelContestant } from '../../src/shell/reelBuilds.js';
import { enterRoom } from './helpers.mjs';

const LEVEL = 48;
const MOST = 200;

function fight(kind, builds, seed) {
  const contestants = builds.map((build, i) => ({ ...reelContestant({ ...REEL_BUILDS.find(({ id }) => id === build), level: LEVEL }), name: ['Ana', 'Ben'][i] }));
  const sim = createSim({ seed, floor: 11, contestants, local: 0 });
  sim.game.hasKey = true;
  const { contestants: all } = sim.game;
  for (const contestant of all) {
    const { sheet, body } = contestant;
    changeSheet(body.ctx, contestant, { ...sheet, items: { healing_potion: 3 }, belt: { restorative: 'healing_potion', gadget: null } });
    body.hp = body.maxHp;
  }
  const boss = [...sim.floor.enemies.enemies.values()].find((each) => each.kind === kind);
  enterRoom(sim, boss.roomId);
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
  let seconds = 0;
  while (seconds < MOST && boss.alive && all.some(({ body }) => body.alive)) {
    for (const bot of bots) bot();
    sim.game.step();
    seconds += 1 / 60;
  }
  return { boss, seconds };
}

for (const kind of ['life_support', 'mission_control']) {
  for (const builds of [['one_take'], ['forecast'], ['one_take', 'forecast']]) {
    test(`${LIVE_MONSTERS[kind].name} falls to ${builds.join(' and ')}`, () => {
      for (const seed of ['b1', 'b2']) {
        const { boss, seconds } = fight(kind, builds, seed);
        assert.ok(!boss.alive, `${seed}: after ${seconds.toFixed(0)} s it has ${boss.hp} of ${boss.maxHp}`);
        assert.ok(seconds > 15, `${seed}: it was over in ${seconds.toFixed(0)} s`);
      }
    });
  }
}
