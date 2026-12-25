// What the show gives whoever keeps falling in one room.

import test from 'node:test';
import assert from 'node:assert/strict';

import { changeSheet } from '../../src/game/contestants.js';
import { HARDSHIP, healsOf, isFirstEased, worthAfter } from '../../src/game/hardship.js';
import { hashSim, snapshotSim } from '../../src/game/stateHash.js';
import { newWorld, saveOf } from '../../src/game/worldSave.js';
import {
  MEMBERS, enterRoom, killMonsters, local, monstersIn, ordinaryRooms, pressTogether, reloaded, send, standAtStation, stepFor, worldAtSign, worldSim,
} from './helpers.mjs';

const BAGEL = 'stale_bagel';
const change = (sim, fields, who = local(sim)) => changeSheet(who.body.ctx, who, { ...who.sheet, ...fields });
const bare = (sim) => sim.game.contestants.forEach((who) => change(sim, { items: {}, locker: {}, belt: { restorative: null, gadget: null } }, who));

function game(members = 1) {
  const sim = worldSim({ members: MEMBERS.slice(0, members) });
  sim.floor.traps.enabled = false;
  bare(sim);
  return sim;
}

/** Everybody goes down in this room, so many times, and wakes. */
function fallIn(sim, roomId, times = 1) {
  for (let i = 0; i < times; i += 1) {
    if (sim.rooms.byId(roomId).state !== 'live') enterRoom(sim, roomId);
    for (const { body } of sim.game.contestants) {
      body.hurtInvuln = 0;
      sim.combat.hurt(body, { amount: 9999, type: 'blunt', x: body.x, z: body.z });
    }
    stepFor(sim, 4.2);
    assert.equal(sim.game.gameState, 'playing');
  }
}

/** The room one is in, won. */
function win(sim, roomId) {
  killMonsters(sim, roomId);
  stepFor(sim, 0.1);
  assert.equal(sim.rooms.byId(roomId).state, 'cleared');
}

/** What a monster's hit of 30 takes off this contestant. */
function hit(sim, roomId, { body } = local(sim), more = {}) {
  const [source] = monstersIn(sim, roomId);
  Object.assign(body, { hp: body.maxHp, hurtInvuln: 0 });
  return sim.combat.hurt(body, { source, amount: 30, type: 'blunt', x: source.x, z: source.z, ...more }).damage;
}

test('three tries are as ever; after that a hit is worth less and less, to half and no lower', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 40].map(worthAfter), [1, 1, 1, 0.8, 0.6, 0.5, 0.5, 0.5]);
  const sim = game();
  const [{ id }] = ordinaryRooms(sim);
  const dealt = [];
  for (let fall = 0; fall < 8; fall += 1) {
    enterRoom(sim, id);
    dealt.push(hit(sim, id));
    fallIn(sim, id);
  }
  const [full] = dealt;
  assert.ok(full >= 20);
  assert.deepEqual(dealt, [1, 1, 1, 0.8, 0.6, 0.5, 0.5, 0.5].map((worth) => Math.round(full * worth)));
});

test('up to two falls nobody is given anything', () => {
  const sim = game();
  const [{ id }] = ordinaryRooms(sim);
  fallIn(sim, id, 2);
  assert.deepEqual(local(sim).sheet.items, {});
  assert.deepEqual(sim.game.hardship.falls, { [id]: 2 });
});

test('it is the room\'s own, and over when the room is cleared', () => {
  const sim = game();
  const [first, second] = ordinaryRooms(sim).map(({ id }) => id);
  fallIn(sim, first, 3);
  fallIn(sim, second);
  assert.deepEqual(sim.game.hardship.falls, { [first]: 3, [second]: 1 });
  enterRoom(sim, second);
  const full = hit(sim, second);
  win(sim, second);
  assert.deepEqual(sim.game.hardship.falls, { [first]: 3 });
  enterRoom(sim, first);
  assert.equal(hit(sim, first), Math.round(full * 0.8));
  win(sim, first);
  assert.deepEqual(sim.game.hardship.falls, {});
});

test('open ground counts its tries as a room does, for whoever fights there, and a way out of it is none', () => {
  const sim = worldSim({ world: { ...newWorld('7'), floor: 3 }, members: MEMBERS.slice(0, 2) });
  bare(sim);
  const { id } = sim.floor.dungeon.rooms.find(({ name }) => name === 'Food Row');
  assert.ok(sim.rooms.open.has(id));
  const [, partner] = sim.game.contestants;
  /** Both on it: the first walks on, and the partner is brought in. */
  const goIn = () => {
    enterRoom(sim, id);
    stepFor(sim, 5.2);
    assert.equal(sim.rooms.fightOf(partner.body)?.id, id);
  };
  const dealt = [];
  for (let fall = 0; fall < 6; fall += 1) {
    goIn();
    dealt.push(hit(sim, id, partner));
    fallIn(sim, id);
    assert.deepEqual(sim.game.hardship.falls, { [id]: fall + 1 });
  }
  const [full] = dealt;
  assert.deepEqual(dealt, [1, 1, 1, 0.8, 0.6, 0.5].map((worth) => Math.round(full * worth)));
  for (const { sheet } of sim.game.contestants) assert.equal(healsOf(sheet), 2);
  goIn();
  sim.rooms.backOut(id, sim.game.contestants);
  assert.deepEqual(sim.game.hardship.falls, { [id]: 6 });
  goIn();
  win(sim, id);
  assert.deepEqual(sim.game.hardship.falls, {});
});

test('burning, traps and what a contestant deals stay as they are', () => {
  const sim = game();
  const [{ id }] = ordinaryRooms(sim);
  const all = () => {
    enterRoom(sim, id);
    const [monster] = monstersIn(sim, id);
    const { body } = local(sim);
    const dealt = sim.combat.hurt(monster, { source: body, amount: 5, type: 'blunt', x: body.x, z: body.z, flat: true });
    const trap = (body.hp = body.maxHp, sim.combat.hurt(body, { amount: 20, type: 'sharp', x: body.x + 1, z: body.z }).damage);
    return [hit(sim, id, local(sim), { dot: true }), trap, dealt.crit ? null : dealt.damage];
  };
  const before = all();
  fallIn(sim, id, 5);
  assert.deepEqual(all(), before);
});

test('an encore in a cleared room is never eased', () => {
  const sim = worldAtSign('wager');
  change(sim, { gold: 200 });
  pressTogether(sim);
  const { roomId } = sim.game.segment;
  for (let i = 0; i < 900 && monstersIn(sim, roomId).length === 0; i += 1) sim.game.step();
  const full = hit(sim, roomId);
  sim.game.hardship.falls[roomId] = 5; // which nothing in the game can bring about
  assert.equal(hit(sim, roomId), full);
});

test('after the third fall one wakes with two heals, on the belt, and used ones are made good', () => {
  const sim = game();
  const me = local(sim);
  const [{ id }] = ordinaryRooms(sim);
  fallIn(sim, id, 3);
  assert.deepEqual([me.sheet.items, me.sheet.belt.restorative], [{ [BAGEL]: 2 }, BAGEL]);
  me.body.hp = 1;
  me.intent.restorativePressed = true;
  stepFor(sim, 3);
  assert.equal(me.sheet.items[BAGEL], 1, 'one is eaten');
  fallIn(sim, id);
  assert.equal(me.sheet.items[BAGEL], 2);
});

test('a fall never pays: what was sold or put away is not given again', () => {
  const sim = game();
  const me = local(sim);
  const [{ id }] = ordinaryRooms(sim);
  fallIn(sim, id, 3);
  standAtStation(sim, 'shop');
  for (let i = 0; i < 2; i += 1) assert.equal(send(sim, { type: 'sell', kind: 'item', id: BAGEL }).event, 'commandDone');
  assert.equal(healsOf(me.sheet), 0);
  fallIn(sim, id, 3);
  assert.equal(healsOf(me.sheet), 0);

  const other = game();
  change(other, { locker: { panacea: 1, [BAGEL]: 1 } });
  fallIn(other, id, 4);
  assert.deepEqual(local(other).sheet.items, {}, 'two heals in the locker are two heals');
});

test('two contestants are treated alike, and both screens agree', () => {
  const play = (seat) => {
    const sim = worldSim({ members: MEMBERS.slice(0, 2), local: seat });
    sim.floor.traps.enabled = false;
    bare(sim);
    return sim;
  };
  const sims = [play(0), play(1)];
  for (const sim of sims) {
    const [{ id }] = ordinaryRooms(sim);
    const [ana, dov] = sim.game.contestants;
    // The first alone goes down: the fight is not over, and nothing is counted.
    const door = sim.floor.interactables.doors.find(({ roomId }) => roomId === id);
    const fall = () => {
      const { x, z } = sim.floor.dungeon.rooms[id];
      sim.game.events.emit('doorOpened', { doorId: door.id, roomId: id, x: door.x, z: door.z });
      for (const { body } of [ana, dov]) body.setPosition(x + 1, z + 1);
      stepFor(sim, 0.2);
      const falls = { ...sim.game.hardship.falls };
      sim.combat.hurt(ana.body, { amount: 9999, type: 'blunt', x: 0, z: 0 });
      stepFor(sim, 0.1);
      assert.deepEqual(sim.game.hardship.falls, falls);
      sim.combat.hurt(dov.body, { amount: 9999, type: 'blunt', x: 0, z: 0 });
      stepFor(sim, 4.2);
      assert.equal(sim.game.hardship.falls[id], (falls[id] ?? 0) + 1);
    };
    for (let i = 0; i < 3; i += 1) fall();
    assert.deepEqual([ana, dov].map(({ sheet }) => sheet.items), [{ [BAGEL]: 2 }, { [BAGEL]: 2 }]);
  }
  assert.deepEqual(snapshotSim(sims[0]).game.hardship, snapshotSim(sims[1]).game.hardship);
  assert.deepEqual(sims[0].game.contestants.map(({ sheet }) => sheet), sims[1].game.contestants.map(({ sheet }) => sheet));
});

test('it is in the hash, and not in a save: one made half way opens as ever, with the heals', () => {
  const sim = game();
  const [{ id }] = ordinaryRooms(sim);
  fallIn(sim, id, 3);
  const before = hashSim(sim);
  sim.game.hardship.falls[id] = 4;
  assert.notEqual(hashSim(sim), before);
  assert.doesNotMatch(JSON.stringify(saveOf(sim)), /hardship|falls|drunk/);
  const again = reloaded(sim);
  assert.deepEqual(again.game.hardship, { falls: {}, drunk: {} });
  assert.equal(local(again).sheet.items[BAGEL], 2);
  assert.deepEqual(saveOf(again), saveOf(sim));
});

test('it is told once a room, as the fourth try starts', () => {
  const sim = game();
  const [{ id }] = ordinaryRooms(sim);
  const told = [];
  sim.game.events.on('roomLive', ({ roomId }) => told.push(isFirstEased(sim.game, roomId)));
  fallIn(sim, id, 6);
  assert.deepEqual(told, [false, false, false, true, false, false]);
  assert.equal(HARDSHIP.after, 3);
});
