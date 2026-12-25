// The tide of Undertow in a saved world: where the water stood is where it stands again.

import test from 'node:test';
import assert from 'node:assert/strict';
import { hashSim } from '../../src/game/stateHash.js';
import { TIDE } from '../../src/game/tide.js';
import { newWorld, readSave, saveOf } from '../../src/game/worldSave.js';
import { enterRoom, killMonsters, local, reloaded, settle, stepFor, worldSim } from './helpers.mjs';

const undertow = (tide = null) => worldSim({ world: { ...newWorld('tide'), floor: 10, tide } });
const LOW = { phase: 'low', clock: TIDE.low };
const json = (value) => JSON.parse(JSON.stringify(value));
const causewayOf = ({ floor: { dungeon } }) => dungeon.tidal.find(({ flow }) => flow);
const isShut = (sim) => {
  const { x, z } = causewayOf(sim);
  const { ix, iz } = sim.floor.navGrid.worldToCell(x, z);
  return sim.floor.navGrid.isBlocked(ix, iz);
};

test('a world opens with the water where it was, in every phase, and tells of nothing', () => {
  for (const phase of Object.keys(TIDE)) {
    const sim = undertow();
    sim.tide.restore({ phase, clock: TIDE[phase] });
    stepFor(sim, 1.31);
    const { tide } = saveOf(sim).world;
    assert.deepEqual(Object.keys(tide).sort(), ['clock', 'phase']);
    assert.equal(tide.phase, phase);
    assert.ok(Math.abs(tide.clock - (TIDE[phase] - 1.31)) < 0.03);

    const next = reloaded(sim);
    assert.deepEqual(next.game.tide, tide);
    assert.deepEqual(saveOf(next).world.tide, tide);
    assert.equal(isShut(next), phase === 'rising' || phase === 'high', phase);
    const heard = [];
    for (const type of ['tideTurning', 'tideTurned']) next.game.events.on(type, () => heard.push(type));
    stepFor(next, 0.2);
    assert.deepEqual(heard, []);
  }
});

test('from one save the floor goes on the same twice', () => {
  const sim = undertow();
  sim.tide.restore({ phase: 'high', clock: 3 });
  const [one, two] = [reloaded(sim), reloaded(sim)];
  for (const each of [one, two]) stepFor(each, 8);
  assert.equal(hashSim(one), hashSim(two));
  assert.equal(one.game.tide.phase, 'low');
});

test('a world from before there was a tide opens at low water, and so does one with a tide there cannot be', () => {
  const { tide, ...before } = json(saveOf(undertow()).world);
  assert.equal(readSave(before).tide, null);
  assert.deepEqual(undertow().game.tide, LOW);
  for (const odd of [{ phase: 'spring', clock: 3 }, { phase: 'high', clock: -1 }, { phase: 'high', clock: 400 }, { phase: 'toString', clock: 1 }]) {
    assert.deepEqual(undertow(odd).game.tide, LOW, JSON.stringify(odd));
  }
  for (const wrong of [{ phase: 'high' }, { phase: 4, clock: 1 }, 'high', []]) assert.equal(readSave({ ...before, tide: wrong }), null, JSON.stringify(wrong));
});

test('a floor with no tide saves none, and is given none', () => {
  const sim = worldSim({ world: { ...newWorld('tide'), floor: 8, tide: { phase: 'high', clock: 3 } } });
  assert.equal(sim.game.tide, null);
  assert.equal(saveOf(sim).world.tide, null);
});

test('the water is no news by itself, whatever it does', () => {
  const sim = undertow();
  stepFor(sim, 6);
  const { saves } = sim.game;
  const turned = [];
  sim.game.events.on('tideTurned', ({ to }) => turned.push(to));
  stepFor(sim, 50);
  assert.deepEqual(turned, ['high', 'low']);
  assert.equal(sim.game.saves, saves);
});

test('what is saved of the last fight, won at her times, is a tide that the floor can have', () => {
  const sim = undertow();
  const { exitRoomId } = sim.floor.dungeon;
  enterRoom(sim, exitRoomId);
  sim.tide.restore({ phase: 'rising', clock: 0.1 });
  stepFor(sim, 0.3);
  assert.ok(sim.game.tide.clock > TIDE.high, 'her high water is longer');
  assert.ok(sim.tide.record().clock <= TIDE.high);
  for (let i = 0; i < 20 && sim.rooms.byId(exitRoomId).state !== 'cleared'; i += 1) {
    killMonsters(sim, exitRoomId);
    stepFor(sim, 0.1);
  }
  settle(sim);
  assert.equal(sim.rooms.byId(exitRoomId).state, 'cleared');
  const next = reloaded(sim);
  assert.deepEqual(next.game.tide, saveOf(sim).world.tide);
  assert.ok(local(next).body.alive);
});
