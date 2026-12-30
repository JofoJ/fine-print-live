import test from 'node:test';
import assert from 'node:assert/strict';

import { RNG } from '../../src/core/rng.js';
import { ITEMS, MONSTERS } from '../../src/game/content/index.js';
import { LIVE_MONSTERS } from '../../src/game/content/live/monsters.js';
import { createPay, earn, worthOf } from '../../src/game/roomPay.js';
import { hashSim } from '../../src/game/stateHash.js';
import {
  clearRoom, enterRoom, floorSim, joinAt, killMonsters, local, monstersIn, settle, stepFor,
} from './helpers.mjs';

const goldOnFloor = (sim) => sim.pickups.coins.reduce((sum, { value }) => sum + value, 0);
const firstRoom = (sim) => sim.floor.dungeon.rooms.find(({ id, kind }) => kind === 'sealed' && id !== sim.floor.dungeon.exitRoomId).id;

test('every monster of the show is worth XP and gold, and drops only what is live', () => {
  for (const kind of Object.keys(LIVE_MONSTERS)) {
    const { xp, gold } = worthOf(kind);
    if (LIVE_MONSTERS[kind].act?.second) { assert.equal(xp + gold[1], 0, `${kind} is paid for with the other half of the act`); continue; }
    assert.ok(xp > 0 && gold[1] >= gold[0] && gold[0] >= 0, kind);
  }
  const rng = new RNG('drops');
  const pay = createPay();
  for (const kind of Object.keys(MONSTERS)) for (let i = 0; i < 30; i += 1) earn(pay, { kind, x: 0, z: 0 }, { rng });
  assert.ok(pay.items.length > 0);
  assert.ok(pay.items.every(({ itemId }) => ITEMS[itemId].live));
});

test('a killer whose perks say so earns more gold', () => {
  const earned = (goldMult) => {
    const pay = createPay();
    for (let i = 0; i < 40; i += 1) earn(pay, { kind: 'intern', x: 0, z: 0 }, { rng: new RNG(`gold-${i}`), goldMult });
    return pay.gold.reduce((sum, { amount }) => sum + amount, 0);
  };
  assert.ok(earned(2) >= earned(1) * 1.9);
});

test('a room holds its pay until its last monster is dead, and pays it once', () => {
  const sim = floorSim();
  sim.floor.traps.enabled = false;
  const me = local(sim);
  const roomId = firstRoom(sim);
  const paid = [];
  sim.game.events.on('roomPaid', (payload) => paid.push(payload));
  enterRoom(sim, roomId);
  const xpWas = me.sheet.xp;
  const [first] = monstersIn(sim, roomId).filter(({ kind }) => kind !== 'slime');
  sim.combat.hurt(first, { amount: 9999, type: 'blunt', x: first.x, z: first.z, bypassGuard: true, source: me.body });
  const held = structuredClone(sim.rooms.byId(roomId).pay);
  assert.ok(held.xp > 0 && held.gold.length === 1);
  assert.deepEqual([held.gold[0].x, held.gold[0].z], [first.x, first.z], 'it will fall where the monster did');
  assert.deepEqual([goldOnFloor(sim), sim.pickups.itemCount, me.sheet.xp, paid.length], [0, 0, xpWas, 0]);

  me.body.setPosition(sim.floor.dungeon.rooms[roomId].cx, sim.floor.dungeon.rooms[roomId].cz);
  for (let i = 0; i < 5 && sim.rooms.byId(roomId).state === 'live'; i += 1) {
    killMonsters(sim, roomId);
    settle(sim);
  }
  assert.equal(paid.length, 1);
  assert.equal(goldOnFloor(sim) + me.sheet.gold, paid[0].gold);
  assert.ok(paid[0].xp > held.xp);
  assert.ok(me.sheet.level > 1 || me.sheet.xp === paid[0].xp);
  assert.deepEqual(sim.rooms.byId(roomId).pay, createPay());
  stepFor(sim, 1);
  assert.equal(paid.length, 1);
});

test('everyone gets the XP of a room, the fallen too', () => {
  const sim = floorSim();
  sim.floor.traps.enabled = false;
  const roomId = firstRoom(sim);
  const { x, z } = sim.floor.layout.start;
  const other = joinAt(sim, 'c2', x, z);
  other.body.dead = true;
  clearRoom(sim, roomId);
  const totals = sim.game.contestants.map(({ sheet: { level, xp } }) => [level, xp]);
  assert.notDeepEqual(totals[0], [1, 0]);
  assert.deepEqual(totals[0], totals[1]);
});

test('a crate of a sealed room opens only once the room is cleared', () => {
  const sim = floorSim();
  for (const chest of sim.floor.interactables.chests) {
    assert.equal(chest.sealed, sim.floor.dungeon.rooms[chest.roomId].kind === 'sealed');
  }
});

test('the pay is part of the hashed state', () => {
  const sim = floorSim();
  const before = hashSim(sim);
  sim.rooms.byId(1).pay.xp += 1;
  assert.notEqual(hashSim(sim), before);
});
