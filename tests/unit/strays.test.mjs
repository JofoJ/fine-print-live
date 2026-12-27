// A live room is barred until its last monster is dead. No monster leaves its own ground in play, on
// any floor, and one that is off it all the same is put back.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AIController } from '../../src/game/ai.js';
import { createSim } from '../../src/game/sim.js';
import { STRAY_SECONDS, isItsGround } from '../../src/game/strays.js';
import { FLOORS } from '../../src/world/floors/index.js';
import { enterRoom, local, monstersIn, openPermits } from './helpers.mjs';
import { pairAt } from './twoPages.mjs';

const SECONDS_A_ROOM = 8;
const RIVER = Object.freeze({ x: 115, z: 63 }); // Off the south of The Far Bank.

const floorOf = (floor, seed) => createSim({ seed, floor, contestants: pairAt(38).slice(0, 1) });
const isHome = (sim, monster) => isItsGround({ rooms: sim.rooms, collision: sim.collision }, monster, monster);

/** The Far Bank, live, with one monster left in it and nobody hurt. */
function farBank() {
  const sim = floorOf(9, 'strays');
  const { id } = sim.floor.dungeon.rooms.find(({ name }) => name === 'The Far Bank');
  enterRoom(sim, id);
  const [monster, ...others] = monstersIn(sim, id);
  for (const other of others) other.alive = false;
  local(sim).body.hurtInvuln = 1e6;
  const put = [];
  sim.game.events.on('slipped', (event) => { if (event.enemyId === monster.id) put.push(event); });
  sim.game.step();
  assert.equal(sim.rooms.byId(id).state, 'live');
  return { sim, id, monster, put };
}

/** Hold a monster at a point for so long. */
function holdAt(sim, monster, { x, z }, seconds) {
  for (let i = 0; i < Math.round(seconds * 60); i += 1) {
    Object.assign(monster, { x, z });
    sim.game.step();
  }
}

test('one that is out over the river is put back where it last stood', () => {
  const { sim, monster, put } = farBank();
  const { x, z } = monster.footing;
  holdAt(sim, monster, RIVER, STRAY_SECONDS - 0.1);
  assert.equal(put.length, 0);
  assert.equal(isHome(sim, monster), false);
  holdAt(sim, monster, RIVER, 0.2);
  assert.equal(put.length, 1);
  assert.deepEqual([put[0].x, put[0].z], [x, z]);
  assert.ok(isItsGround({ rooms: sim.rooms, collision: sim.collision }, monster, put[0]));
});

test('one that comes back by itself is left alone, and its time starts again', () => {
  const { sim, monster, put } = farBank();
  const home = { ...monster.footing };
  for (let i = 0; i < 3; i += 1) {
    holdAt(sim, monster, RIVER, STRAY_SECONDS - 1);
    holdAt(sim, monster, home, 0.1);
    assert.equal(monster.strayed, 0);
  }
  assert.equal(put.length, 0);
});

test('one that was never on its own ground goes to a post of its room', () => {
  const { sim, monster, put } = farBank();
  monster.footing = null;
  holdAt(sim, monster, RIVER, STRAY_SECONDS + 0.1);
  assert.equal(put.length, 1);
  assert.ok(isItsGround({ rooms: sim.rooms, collision: sim.collision }, monster, put[0]));
});

test('a monster of a room that is not live is not looked at', () => {
  const sim = floorOf(9, 'strays');
  const { id } = sim.floor.dungeon.rooms.find(({ name }) => name === 'The Far Bank');
  const [monster] = monstersIn(sim, id);
  holdAt(sim, monster, RIVER, STRAY_SECONDS + 0.5);
  assert.deepEqual([monster.x, monster.z, monster.strayed], [RIVER.x, RIVER.z, 0]);
});

/** Fight in every sealed room of a floor in turn, as the bot does. Nobody dies, and no monster until its room's time is up. */
function fightAll(sim, check) {
  const { game, rooms } = sim;
  const { body } = local(sim);
  const bots = Object.create(game, { local: { value: () => local(sim) } });
  bots.mode = 'attract';
  const bot = new AIController({
    game: bots, getFloor: () => sim.floor, pickups: sim.pickups, collision: sim.collision, fields: sim.fields, enabled: () => true, seed: 100,
  });
  openPermits(sim);
  let played = 0;
  for (const room of rooms.rooms.filter(({ kind }) => kind === 'sealed')) {
    const { name } = sim.floor.dungeon.rooms[room.id];
    enterRoom(sim, room.id);
    for (let tick = 0; tick < SECONDS_A_ROOM * 60 && room.state === 'live'; tick += 1) {
      body.hp = body.maxHp;
      bots.goal = 'idle';
      bot.update(1 / 60, game.time);
      game.step();
      for (const monster of monstersIn(sim, room.id)) {
        monster.hp = Math.max(monster.hp, monster.maxHp / 2);
        check(monster, `${name}, ${monster.kind}, tick ${game.tick}`);
      }
    }
    played += 1;
    sim.floor.enemies.removeRoom(room.id);
    game.step();
  }
  return played;
}

for (const floor of Object.keys(FLOORS).map(Number)) {
  test(`floor ${floor}: no monster is off its own ground for a tick`, () => {
    const sim = floorOf(floor, `strays ${floor}`);
    const played = fightAll(sim, (monster, where) => assert.ok(isHome(sim, monster), where));
    assert.equal(played, sim.floor.dungeon.rooms.filter(({ kind }) => kind === 'sealed').length);
  });
}
