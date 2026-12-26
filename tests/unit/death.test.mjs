import { FLOORS } from '../../src/world/floors/index.js';
import test from 'node:test';
import assert from 'node:assert/strict';

import { changeSheet } from '../../src/game/contestants.js';
import { hashSim } from '../../src/game/stateHash.js';
import { clearRoom, enterRoom, floorSim, joinAt, killMonsters, local, monstersIn, stepFor } from './helpers.mjs';

const kill = (sim, { body }) => sim.combat.hurt(body, { amount: 9999, type: 'blunt', x: body.x + 1, z: body.z });
const fights = (sim) => sim.floor.dungeon.rooms
  .filter(({ id, kind }) => kind === 'sealed' && id !== sim.floor.dungeon.exitRoomId).map(({ id }) => id);
/** A floor without traps, whose contestant nothing kills by chance. */
function deathSim() {
  const sim = floorSim();
  sim.floor.traps.enabled = false;
  return sim;
}

test('a death wakes you in the start room, with what you had but the gold you carried', () => {
  const sim = deathSim();
  const me = local(sim);
  const [first, second] = fights(sim);
  clearRoom(sim, first);
  stepFor(sim, 0.1);
  changeSheet(me.body.ctx, me, { ...me.sheet, gold: 40, banked: 25, parcels: [{ rank: 'bronze' }], locker: { panacea: 2 } });
  me.cooldowns.stapler = 9;
  enterRoom(sim, second);
  const count = monstersIn(sim, second).length;
  sim.combat.applyStatus(me.body, 'poisoned', 60);
  const { gold, ...kept } = me.sheet;
  const lying = sim.pickups.coins.length;
  const seen = [];
  for (const type of ['contestantsWoke', 'runStarted', 'floorChanged']) sim.game.events.on(type, (payload) => seen.push([type, payload]));

  kill(sim, me);
  const card = sim.game.state().deathCard;
  assert.deepEqual([card.goldLost, card.roomId, card.total], [gold, second, 4]);
  assert.equal(sim.game.deaths, 1);
  me.intent.attackPressed = true;
  stepFor(sim, 4.1);

  assert.deepEqual([sim.game.gameState, sim.game.deathCard], ['playing', null]);
  assert.deepEqual(seen, [['contestantsWoke', { rooms: { c1: sim.floor.dungeon.startRoomId } }]]);
  const { start } = sim.floor.layout;
  assert.ok(Math.hypot(me.body.x - start.x, me.body.z - start.z) < 0.01);
  assert.deepEqual([me.body.hp, me.body.mp, me.body.stamina], [me.body.maxHp, me.body.maxMp, me.body.maxStamina]);
  assert.deepEqual([me.body.statuses, me.cooldowns, me.cast, me.body.dead], [{}, {}, null, false]);
  assert.notEqual(me.body.action, 'attack', 'a press on the card is dropped');
  const { subscribers } = me.sheet;
  assert.ok(subscribers >= kept.subscribers, 'an audience is never lost');
  assert.deepEqual(me.sheet, { ...kept, subscribers, gold: 0, parcels: [] });

  assert.equal(sim.rooms.byId(first).state, 'cleared');
  assert.ok(sim.pickups.coins.length >= lying, 'what lay on the floor still does');
  const room = sim.rooms.byId(second);
  assert.deepEqual([room.state, room.seen, room.barred, room.entryDoorId, room.pay.xp], ['unseen', false, false, null, 0]);
  const back = monstersIn(sim, second);
  assert.equal(back.length, count);
  assert.ok(back.every(({ held, hp, maxHp }) => held && hp === maxHp));
  for (const door of sim.floor.interactables.doors.filter(({ roomId }) => roomId === second)) {
    assert.deepEqual([Boolean(door.collider), door.barred, sim.rooms.curtains.has(door.id)], [true, false, false]);
  }
  clearRoom(sim, second); // It can be fought and won after all.
});

const cotOf = (sim, roomId) => sim.floor.layout.plans.get(roomId).stations.find(({ kind }) => kind === 'cot');
/** Stand a contestant where one wakes by the cot of this room, and press Interact. */
function restIn(sim, roomId, { body, intent } = local(sim)) {
  const { wake } = cotOf(sim, roomId);
  body.setPosition(wake.x, wake.z);
  intent.interactPressed = true;
  sim.game.step();
}
/** Everyone goes down, and the card runs out. */
function dieAndWake(sim) {
  for (const contestant of sim.game.contestants) kill(sim, contestant);
  assert.equal(sim.game.gameState, 'deathCard');
  stepFor(sim, 4.1);
  assert.equal(sim.game.gameState, 'playing');
}
const metresFrom = ({ body }, { wake }) => Math.hypot(body.x - wake.x, body.z - wake.z);

for (const options of [{ map: 'generated' }, ...Object.keys(FLOORS).map((floor) => ({ floor: Number(floor) }))]) {
  test(`you wake by the last cot you used, on ${options.floor ? `Floor ${options.floor}` : 'a generated floor'}`, () => {
    const sim = floorSim(options);
    sim.floor.traps.enabled = false;
    const me = local(sim);
    const { startRoomId, safeRoomId } = sim.floor.dungeon;
    const woke = [];
    sim.game.events.on('contestantsWoke', ({ rooms }) => woke.push(rooms.c1));
    for (const roomId of [safeRoomId, startRoomId]) {
      restIn(sim, roomId);
      for (let deaths = 0; deaths < 2; deaths += 1) { // It is still that cot the second time.
        enterRoom(sim, fights(sim)[0]);
        dieAndWake(sim);
        assert.ok(metresFrom(me, cotOf(sim, roomId)) < 0.01);
        assert.equal(sim.rooms.roomAt(me.body).id, roomId);
      }
    }
    assert.deepEqual(woke, [safeRoomId, safeRoomId, startRoomId, startRoomId]);
  });
}

test('a safe room whose cot you did not use is not where you wake', () => {
  const sim = deathSim();
  const me = local(sim);
  const { startRoomId, safeRoomId } = sim.floor.dungeon;
  const { wake } = cotOf(sim, safeRoomId);
  me.body.setPosition(wake.x, wake.z);
  stepFor(sim, 0.2);
  dieAndWake(sim);
  assert.ok(metresFrom(me, cotOf(sim, startRoomId)) < 0.01);
});

test('each contestant wakes by the cot they used themselves', () => {
  const sim = deathSim();
  const me = local(sim);
  const other = joinAt(sim, 'c2', me.body.x, me.body.z);
  const { startRoomId, safeRoomId } = sim.floor.dungeon;
  const wokeIn = () => sim.game.contestants.map(({ body }) => sim.rooms.roomAt(body)?.id);
  restIn(sim, safeRoomId, other);
  dieAndWake(sim);
  assert.deepEqual(wokeIn(), [startRoomId, safeRoomId]);
  restIn(sim, safeRoomId, me);
  dieAndWake(sim);
  assert.deepEqual(wokeIn(), [safeRoomId, safeRoomId]);
  assert.ok(Math.hypot(me.body.x - other.body.x, me.body.z - other.body.z) > 1, 'side by side');
});

test('a cot used on one floor, or in one run, is not where you wake in the next', () => {
  const sim = floorSim({ floor: 1 });
  const me = local(sim);
  const wakesAtTheStart = () => {
    sim.floor.traps.enabled = false;
    dieAndWake(sim);
    assert.ok(metresFrom(me, cotOf(sim, sim.floor.dungeon.startRoomId)) < 0.01);
  };
  restIn(sim, sim.floor.dungeon.safeRoomId);
  sim.goToFloor(2);
  wakesAtTheStart();
  restIn(sim, sim.floor.dungeon.safeRoomId);
  sim.restartFloor();
  wakesAtTheStart();
});

test('dying loses the pay of the room, so that two tries pay as one', () => {
  const sim = deathSim();
  const me = local(sim);
  const [roomId] = fights(sim);
  enterRoom(sim, roomId);
  const monster = monstersIn(sim, roomId)[0];
  sim.combat.hurt(monster, { amount: 9999, type: 'blunt', x: monster.x, z: monster.z, bypassGuard: true });
  assert.ok(sim.rooms.byId(roomId).pay.xp > 0);
  kill(sim, me);
  stepFor(sim, 4.1);
  assert.deepEqual([me.sheet.level, me.sheet.xp, sim.pickups.coins.length], [1, 0, 0]);
});

test('one who falls while another stands gets up once the room is cleared, and nobody wakes', () => {
  const sim = deathSim();
  const me = local(sim);
  const { x, z } = me.body;
  const other = joinAt(sim, 'c2', x, z);
  const [roomId] = fights(sim);
  enterRoom(sim, roomId);
  stepFor(sim, 0.1);
  other.body.setPosition(me.body.x, me.body.z);
  sim.game.step();
  assert.equal(sim.rooms.byId(roomId).barred, true, 'both are in');
  for (const monster of monstersIn(sim, roomId)) sim.combat.applyStatus(monster, 'stunned', 60);
  kill(sim, other);
  stepFor(sim, 3);
  assert.deepEqual([sim.game.gameState, other.body.dead, sim.rooms.byId(roomId).state], ['playing', true, 'live']);
  for (let i = 0; i < 5; i += 1) { killMonsters(sim, roomId); sim.game.step(); }
  assert.equal(sim.rooms.byId(roomId).state, 'cleared');
  stepFor(sim, 1.6);
  assert.equal(other.body.dead, false);
  assert.ok(other.body.hp > 0 && other.body.hp < other.body.maxHp);
  assert.equal(sim.game.deaths, 0);
});

test('with everyone down there is one card, and everyone wakes', () => {
  const sim = deathSim();
  const me = local(sim);
  const other = joinAt(sim, 'c2', me.body.x, me.body.z);
  for (const [who, gold] of [[me, 5], [other, 9]]) changeSheet(me.body.ctx, who, { ...who.sheet, gold });
  kill(sim, me);
  kill(sim, other);
  assert.deepEqual(sim.game.deathCard.lost, { c1: 5, c2: 9 });
  stepFor(sim, 4.1);
  assert.deepEqual(sim.game.contestants.map(({ body, sheet }) => [body.dead, sheet.gold]), [[false, 0], [false, 0]]);
});

test('a death and a waking are the same twice', () => {
  const play = () => {
    const sim = deathSim();
    const [roomId] = fights(sim);
    enterRoom(sim, roomId);
    kill(sim, local(sim));
    stepFor(sim, 5);
    clearRoom(sim, roomId);
    return hashSim(sim);
  };
  assert.equal(play(), play());
});

/** What game.removeContestant does, where two play. */
function leave(sim, { id, name }) {
  sim.game.contestants.splice(sim.game.contestants.findIndex((contestant) => contestant.id === id), 1);
  sim.game.events.emit('contestantLeft', { id, name });
}

test('when the last one standing leaves, whoever is down gets the card and wakes', () => {
  const sim = deathSim();
  const me = local(sim);
  const other = joinAt(sim, 'c2', me.body.x, me.body.z);
  const [roomId] = fights(sim);
  enterRoom(sim, roomId);
  kill(sim, me);
  assert.equal(sim.game.gameState, 'playing');
  leave(sim, other);
  assert.equal(sim.game.gameState, 'deathCard');
  assert.equal(sim.game.deathCard.roomId, roomId);
  stepFor(sim, 4.1);
  assert.deepEqual([me.body.alive, sim.game.gameState, sim.rooms.byId(roomId).state], [true, 'playing', 'unseen']);
});

test('one who leaves while somebody stands brings up no card, and anyone may take their coins', () => {
  const sim = deathSim();
  const me = local(sim);
  const other = joinAt(sim, 'c2', me.body.x, me.body.z);
  sim.pickups.spawnCoins(me.body.x, me.body.z, 3, { value: 2, ownerId: 'c2' });
  other.body.setPosition(me.body.x + 40, me.body.z);
  stepFor(sim, 1.5);
  assert.equal(me.sheet.gold, 0);
  leave(sim, other);
  stepFor(sim, 1.5);
  assert.deepEqual([sim.game.gameState, me.sheet.gold], ['playing', 6]);
});
