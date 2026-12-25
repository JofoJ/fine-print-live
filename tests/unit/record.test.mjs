// The record of a run: what is written in it, by whom, and how long it lasts.

import test from 'node:test';
import assert from 'node:assert/strict';
import { hasRecord, slugOf, writeRecord } from '../../src/game/record.js';
import { createSim } from '../../src/game/sim.js';
import { hashSim } from '../../src/game/stateHash.js';
import { clearRoom, floorSim, killMonsters, stepFor } from './helpers.mjs';

const office = (options = {}) => createSim({ seed: 'record', map: 'office', ...options });
const roomNamed = (sim, name) => sim.floor.dungeon.rooms.find((room) => room.name === name).id;

test('an entry is written once, in order, and told of', () => {
  const { game } = office();
  const told = [];
  game.events.on('recordWritten', ({ id }) => told.push(id));
  assert.deepEqual(game.record, []);
  assert.deepEqual(['f3:beat:ringmaster', 'f1:cleared:copy_room', 'f2:favour:swan:done', 'f1:cleared:copy_room']
    .map((id) => writeRecord(game, id)), [true, true, true, false]);
  assert.deepEqual(game.record, ['f1:cleared:copy_room', 'f2:favour:swan:done', 'f3:beat:ringmaster']);
  assert.deepEqual(told, ['f3:beat:ringmaster', 'f1:cleared:copy_room', 'f2:favour:swan:done']);
  assert.deepEqual([hasRecord(game, 'f3:beat:ringmaster'), hasRecord(game, 'f3:beat')], [true, false]);
});

test('what is no entry is refused', () => {
  const { game } = office();
  for (const id of ['', null, 7, 'beat:ringmaster', 'f3', 'f3:beat', 'f3:beat:The Ringmaster', { id: 'f3:beat:x' }]) {
    assert.throws(() => writeRecord(game, id), /Not a record/);
  }
  assert.deepEqual(game.record, []);
});

test('a room is written down by its name', () => {
  assert.equal(slugOf('Cubicle Farm, Row A'), 'cubicle_farm_row_a');
  assert.equal(slugOf('The Midway'), 'the_midway');
  assert.equal(slugOf('Records, Sub-Level'), 'records_sub_level');
});

test('a cleared room is in the record, and so is a mini-boss that fell', () => {
  const sim = office();
  clearRoom(sim, roomNamed(sim, 'Copy Room'));
  assert.deepEqual(sim.game.record, ['f1:cleared:copy_room']);
  stepFor(sim, 1);
  clearRoom(sim, roomNamed(sim, 'The Performance Review'));
  assert.deepEqual(sim.game.record, ['f1:beat:performance_review', 'f1:cleared:copy_room', 'f1:cleared:the_performance_review']);
});

test('nothing is written of a generated floor, whose rooms have no names', () => {
  const sim = floorSim();
  clearRoom(sim, sim.floor.dungeon.rooms.find(({ kind }) => kind === 'sealed').id);
  assert.deepEqual(sim.game.record.filter((id) => id.includes('cleared')), []);
});

test('it is in the hash, goes down the stairs, outlasts a death, and ends with the run', () => {
  const [sim, other] = [office(), office()];
  assert.equal(hashSim(sim), hashSim(other));
  writeRecord(sim.game, 'f1:cleared:copy_room');
  assert.notEqual(hashSim(sim), hashSim(other));
  sim.goToFloor(2);
  assert.ok(hasRecord(sim.game, 'f1:cleared:copy_room'));
  const { body } = sim.game.local();
  sim.combat.hurt(body, { amount: 9999, type: 'blunt', x: body.x, z: body.z });
  stepFor(sim, 6);
  assert.equal(body.dead, false);
  assert.ok(hasRecord(sim.game, 'f1:cleared:copy_room'));
  sim.restartFloor();
  assert.deepEqual(sim.game.record, []);
});

test('each floor writes its own number', () => {
  const sim = office({ floor: 2 });
  const { keyRoomId } = sim.floor.dungeon;
  clearRoom(sim, keyRoomId);
  killMonsters(sim, keyRoomId);
  assert.ok(sim.game.record.length === 2 && sim.game.record.every((id) => id.startsWith('f2:')), `${sim.game.record}`);
});
