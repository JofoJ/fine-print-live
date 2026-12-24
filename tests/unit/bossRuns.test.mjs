// The bot fights each boss of Floors 2 and 3 alone, with a strong contestant and its own
// Health. In a file of its own, as it is slow.

import test from 'node:test';
import assert from 'node:assert/strict';
import { changeSheet } from '../../src/game/contestants.js';
import { LIVE_MONSTERS } from '../../src/game/content/live/monsters.js';
import { createSim } from '../../src/game/sim.js';
import { hashSim } from '../../src/game/stateHash.js';
import { local, openRoom } from './helpers.mjs';
import { openGrid } from './monsterHelpers.mjs';

function fight(kind, level, { grit = 0.7, most = 180 } = {}) {
  const sim = createSim({
    seed: `boss-${kind}`, fixture: true, sandbox: false, ai: true,
    contestant: { name: 'Bot', race: 'human', look: { body: 0, color: 0 }, level, gear: ['spear_shortened'] },
  });
  openRoom(sim);
  openGrid(sim);
  sim.game.mode = 'attract';
  const contestant = local(sim);
  const { sheet, body } = contestant;
  const more = Math.floor(sheet.unspent * grit);
  changeSheet(body.ctx, contestant, {
    ...sheet, unspent: 0, items: { healing_potion: 3 }, belt: { restorative: 'healing_potion', gadget: null }, stats: { ...sheet.stats, grit: sheet.stats.grit + more, brawn: sheet.stats.brawn + sheet.unspent - more },
  });
  body.hp = body.maxHp;
  body.setPosition(0, 6, Math.PI);
  const boss = sim.combat.byId(sim.floor.enemies.spawnEnemy(kind, { x: 0, z: 0 }).id);
  let seconds = 0;
  while (seconds < most && boss.alive && !body.dead) {
    sim.game.step();
    seconds += 1 / 60;
  }
  return { sim, boss, body, seconds };
}

for (const kind of ['mall_cop', 'combo_meal', 'ride_operator', 'ringmaster']) {
  test(`the bot beats ${LIVE_MONSTERS[kind].name} with a strong contestant`, () => {
    const { boss, body, seconds } = fight(kind, 26);
    assert.ok(!boss.alive && !body.dead, `after ${seconds.toFixed(0)} s it has ${body.hp} and the boss ${boss.hp} of ${boss.maxHp}`);
  });

  test(`a fight with ${LIVE_MONSTERS[kind].name} is the same twice`, () => {
    const [one, two] = [0, 1].map(() => {
      const { sim } = fight(kind, 14, { most: 25 });
      return hashSim(sim);
    });
    assert.equal(one, two);
  });
}
