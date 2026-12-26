// The bot plays a floor that the Cook looks into from its start to its stairs, alone and as two, and she looks in on every
// kind of monster there is in the middle of whatever it does. In a file of its own, as it is slow. The floor is Low Orbit
// with things to be under in it (cookHelpers.mjs).

import test from 'node:test';
import assert from 'node:assert/strict';
import { LIVE_MONSTERS } from '../../src/game/content/live/monsters.js';
import { createSim } from '../../src/game/sim.js';
import { hashSim } from '../../src/game/stateHash.js';
import { hasStatus } from '../../src/game/statuses.js';
import { REEL_BUILDS, reelContestant } from '../../src/shell/reelBuilds.js';
import { local, openRoom, practiceSim } from './helpers.mjs';
import { heard, relay } from './cookHelpers.mjs';
import { openGrid } from './monsterHelpers.mjs';
import { playTwoPages } from './twoPages.mjs';

const ready = (build) => reelContestant({ ...REEL_BUILDS.find(({ id }) => id === build), level: 48 });

/** Short fights, some of whose monsters run for cover, and a Cook who is hardly ever out of the room. */
function prepare(sim) {
  const scuttles = (kind) => ({ ...LIVE_MONSTERS[kind], scuttles: true });
  sim.cook.kinds = { ...LIVE_MONSTERS, freeze_dried_dinner: scuttles('freeze_dried_dinner'), the_vacuum: scuttles('the_vacuum'), life_support: { ...scuttles('life_support'), boarded: 4 } };
  relay(sim);
  for (const enemy of sim.floor.enemies.enemies.values()) enemy.hp *= 0.5;
  sim.onBeforeStep(() => {
    const { fight } = sim.game.cook;
    if (fight) fight.left = Math.min(fight.left, 5);
  });
}

function played(most, way = 'hide') {
  const sim = createSim({ seed: 'cook-run', floor: 11, ai: true, contestant: ready('one_take') });
  prepare(sim);
  sim.game.mode = 'attract';
  sim.ai.cookWay = way;
  const { body, id } = local(sim);
  sim.onBeforeStep(() => { body.hp = body.maxHp; });
  const looks = heard(sim, 'cookLooks');
  sim.game.events.on('cookLooks', ({ roomId, moved }) => {
    for (const each of moved) assert.equal(sim.rooms.roomAt(each)?.id, roomId, `${each.id} is out of the room`);
  });
  let arrived = false;
  sim.game.events.on('stairsReached', () => { arrived = true; });
  for (let step = 0; step < 60 * most && !arrived; step += 1) sim.game.step();
  return { sim, body, arrived, looks: looks.length, caught: looks.filter(({ caught }) => caught.includes(id)).length };
}

for (const way of ['hide', 'never']) {
  test(`the bot gets to the stairs with the Cook in every room (${way})`, () => {
    const { sim, body, arrived, looks, caught } = played(900, way);
    assert.ok(arrived, `it stopped at ${body.x.toFixed(1)}, ${body.z.toFixed(1)}, for ${sim.ai.goalReason}`);
    assert.ok(looks > 10, `${looks} looks`);
    assert.ok(way === 'hide' ? caught < looks * 0.5 : caught > looks * 0.6, `caught ${caught} of ${looks} times`);
  });
}

test('it is the same twice', () => {
  const [one, two] = [0, 1].map(() => hashSim(played(60).sim));
  assert.equal(one, two);
});

test('two get to the stairs, and both pages have one game all the way', () => {
  const { sims: [{ rooms, floor: { dungeon } }] } = playTwoPages({ seed: 'cook-two', floor: 11, who: [ready('one_take'), ready('supernova')], limit: 60 * 900, prepare });
  for (const id of [dungeon.keyRoomId, dungeon.exitRoomId]) assert.equal(rooms.byId(id).state, 'cleared');
});

test('whatever a monster of any kind is in the middle of, she can put it back, and it goes on afterwards', () => {
  const kinds = Object.values(LIVE_MONSTERS).filter(({ boss, perennial }) => !boss && !perennial);
  for (const { id: kind, name } of kinds) {
    const sim = practiceSim({ seed: `cook-${kind}` });
    openRoom(sim);
    openGrid(sim);
    sim.cook.load({ covers: [{ id: 'cup', x: 9, z: 9, radius: 1.2 }] });
    const { body } = local(sim);
    body.setPosition(0, 5, Math.PI);
    const { id } = sim.floor.enemies.spawnEnemy(kind, { x: 0, z: -2, attackCooldown: 0.2, hp: 1e6 });
    const enemy = sim.combat.byId(id);
    sim.floor.enemies.spawnEnemy(kind, { x: 3, z: -2, attackCooldown: 0.2, hp: 1e6 });
    // Each look comes at another moment of what it does.
    let [looks, moves] = [0, 0];
    sim.game.events.on('cookLooks', () => { looks += 1; });
    sim.game.events.on('enemyWindup', () => { moves += 1; });
    for (let step = 0; step < 60 * 24; step += 1) {
      body.hp = 1e6; // One blow of the strongest would end the show, and with it the room.
      const { fight } = sim.game.cook;
      if (fight?.left > 5) fight.left = 2.3 + (looks % 7) * 0.37;
      const before = looks;
      sim.game.step();
      if (looks === before || !enemy.alive || enemy.downFor > 0) continue;
      assert.ok(hasStatus(enemy, 'stunned'), name);
      assert.deepEqual([enemy.charge, enemy.sweep, enemy.attack, enemy.telegraph, enemy.vx, enemy.vz], [null, null, null, 0, 0, 0], name);
      for (const { sourceId, path } of sim.fields.hazards) assert.ok(sourceId !== id || path !== 'well', name);
    }
    assert.ok(looks > 5 && Number.isFinite(enemy.x + enemy.z + body.x + body.z), name);
    if (LIVE_MONSTERS[kind].moves.length > 0) assert.ok(moves > 0, `${name} did nothing between one time and the next`);
  }
});
