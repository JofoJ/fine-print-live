// Going down from one floor to the next, and what the last one ends in.

import { FLOORS } from '../../src/world/floors/index.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { hashSim } from '../../src/game/stateHash.js';
import { changeSheet } from '../../src/game/contestants.js';
import { createSim } from '../../src/game/sim.js';
import { killMonsters, local, press, stepFor } from './helpers.mjs';

const NUMBERS = Object.keys(FLOORS).map(Number);
const LAST = NUMBERS.at(-1);

const WHO = {
  name: 'Sparks', race: 'human', look: { body: 1, color: 2 }, cls: 'electrician', level: 9, gear: ['static_keychain'],
};
const simOn = (floor, more = {}) => createSim({ seed: 'descent', floor, contestant: WHO, ...more });

/** Clear the last room and stand on the stairs until the floor ends. */
function finishFloor(sim) {
  const { exitRoomId } = sim.floor.dungeon;
  const { stairs } = sim.floor.interactables;
  const { body } = local(sim);
  const door = sim.floor.interactables.doors.find(({ roomId }) => roomId === exitRoomId);
  sim.floor.interactables.openAllDoors();
  body.setPosition(stairs.x + 1.6, stairs.z, 0);
  sim.game.step();
  for (let i = 0; i < 5 && sim.rooms.byId(exitRoomId).state !== 'cleared'; i += 1) {
    killMonsters(sim, exitRoomId);
    sim.game.step();
  }
  assert.equal(sim.rooms.byId(exitRoomId).state, 'cleared', `door ${door.state}`);
  sim.game.step();
  body.setPosition(stairs.x, stairs.z, 0);
  stepFor(sim, 0.6);
  assert.equal(sim.game.gameState, 'results');
}

function pressInteract(sim) {
  press(sim, 'interactPressed');
  sim.game.step();
}

test('a sim starts on the floor it is asked for, and on none that is not there', () => {
  assert.equal(createSim({ seed: 'x', floor: 2 }).floor.dungeon.theme.id, 'lido_deck');
  assert.equal(createSim({ seed: 'x', floor: 3 }).game.state().floorNumber, 3);
  assert.equal(createSim({ seed: 'x', map: 'office' }).game.floorNumber, 1);
  for (const floor of [0, LAST + 1, 'two', '__proto__']) assert.throws(() => createSim({ seed: 'x', floor }), /No such floor/);
  assert.throws(() => simOn(1).goToFloor(LAST + 1), /No floor \d/);
  assert.throws(() => createSim({ seed: 'x' }).goToFloor(2), /No floor 2/);
});

test('the stairs show the card, and Interact there goes down with everything carried and the bars full', () => {
  const sim = simOn(1);
  const me = local(sim);
  const events = [];
  for (const type of ['floorCleared', 'floorChanged']) sim.game.events.on(type, (event) => events.push([type, event.floor]));
  finishFloor(sim);
  assert.equal(sim.game.state().nextFloor, 2);
  changeSheet(me.body.ctx, me, { ...me.sheet, gold: 41, subscribers: 120 });
  me.body.hp = 3;
  me.body.mp = 0;
  me.body.statuses.slowed = { time: 5 };
  me.cooldowns.static_cling = 9;
  const { sheet } = me;
  const { slain } = sim.game;
  stepFor(sim, 1);
  assert.equal(sim.game.floorNumber, 1, 'it waits to be told');

  pressInteract(sim);
  assert.equal(sim.game.floorNumber, 2);
  assert.equal(sim.game.gameState, 'playing');
  assert.equal(sim.game.nextFloor, null);
  assert.equal(sim.floor.dungeon.theme.id, 'lido_deck');
  assert.equal(sim.rooms.roomAt(me.body).id, sim.floor.dungeon.startRoomId);
  assert.equal(me.sheet, sheet);
  assert.deepEqual([me.sheet.gold, me.sheet.subscribers, sim.game.slain], [41, 120, slain]);
  assert.deepEqual([me.body.hp, me.body.mp, me.body.stamina], [me.body.maxHp, me.body.maxMp, me.body.maxStamina]);
  assert.deepEqual([me.body.statuses, me.cooldowns, sim.game.hasKey], [{}, {}, false]);
  assert.deepEqual(events, [['floorCleared', 1], ['floorChanged', 2]]);
});

test('the last floor ends the run, and Interact begins it again as it began', () => {
  const sim = simOn(LAST);
  const me = local(sim);
  const first = me.sheet;
  finishFloor(sim);
  assert.equal(sim.game.state().nextFloor, null);
  me.sheet = { ...me.sheet, level: 12, gold: 7, subscribers: 300 };
  pressInteract(sim);
  assert.deepEqual([sim.game.floorNumber, sim.game.gameState, me.sheet.gold], [LAST, 'playing', 0]);
  assert.deepEqual(me.sheet, first);
});

test('a run that began on Floor 1 and ends on the last begins again on Floor 1', () => {
  const sim = simOn(1);
  for (const floor of NUMBERS.slice(1)) {
    finishFloor(sim);
    pressInteract(sim);
    assert.equal(sim.game.floorNumber, floor);
  }
  finishFloor(sim);
  pressInteract(sim);
  assert.equal(sim.game.floorNumber, 1);
});

test('dying leaves the contestant on the same floor', () => {
  const sim = simOn(2);
  const { body } = local(sim);
  sim.combat.hurt(body, { amount: 9999, type: 'blunt', x: body.x, z: body.z });
  stepFor(sim, 6);
  assert.deepEqual([sim.game.floorNumber, sim.game.gameState, body.dead], [2, 'playing', false]);
});

test('a floor is the same whether it is walked down to or started on, and differs with the seed', () => {
  const posts = (sim) => [...sim.floor.enemies.enemies.values()].map(({ kind, x, z }) => [kind, x, z]);
  const walked = simOn(1);
  walked.goToFloor(2);
  assert.deepEqual(posts(walked), posts(simOn(2)));
  assert.equal(walked.game.floorSeed, simOn(2).game.floorSeed);
  assert.notDeepEqual(posts(simOn(2)), posts(simOn(2, { seed: 'other' })));
});

test('a descent through every floor plays the same twice', () => {
  const run = () => {
    const sim = simOn(1, { ai: true });
    sim.game.mode = 'attract';
    const hashes = [];
    for (const floor of NUMBERS) {
      if (floor > 1) sim.goToFloor(floor);
      for (let second = 0; second < 12; second += 1) {
        stepFor(sim, 1);
        hashes.push(hashSim(sim));
      }
    }
    return hashes;
  };
  const first = run();
  assert.equal(new Set(first).size, first.length);
  assert.deepEqual(run(), first);
});
